// Zgrade-mete uz staze (docs/ENGINE.md 7.12): nase predstraze (map.outposts) i kuce sela (map.villages). Jedan
// sistem sa kapijama i kulama zamka (castle.js): sve su "odbrana" sa zivotom, cudovista ih napadaju (afterEnemyMove),
// junak ih popravlja i podize zlatom (komanda repair { tower: id }), a predstraze same gadjaju hordu (tickCastle).
// Ovde: pravljenje iz podataka, izbor mete za cudoviste (samo zgrade uz SVOJU stazu, u malom krugu, predstraze
// prvo), gorenje -> pepeo, stanje sela (zivo / gori / spaljeno) i njegov efekat (zlato po talasu, jace predstraze),
// obnova posle talasa za zlato tima. Spaljeno selo nikad ne oduzima nista: samo prestaje da daje.
// Sve brojke: `mode.buildings` (content/modes/zgrade.js). Mod bez `buildings` (TD) nema nijednu zgradu.
import { emit } from './units.js';
import { defenseBase } from './castle.js';
import { giveGold } from './heroes.js';

const cfg = s => s.mode.buildings;

export function initBuildings(s) {
  s.outposts = [];
  s.houses = [];
  s.villages = [];
  s.bldAll = [];
  const B = cfg(s);
  if (!B || s.mode.castle?.towers === false) return;
  const hpM = s.mods.structureHp ?? 1;
  const make = (src, K, extra) => {
    const hp = (K.hp ?? 1000) * hpM;
    return defenseBase(s, {
      id: src.id,
      x: src.x,
      z: src.z,
      rot: src.rot ?? 0,
      lane: src.lane ?? null,
      hp,
      maxHp: hp,
      armor: K.armor ?? 0,
      model: K.model,
      ruin: K.ruin ?? null,
      state: 'alive', // alive | burning | ruin
      burnT: 0,
      downWaves: 0, // talasi od kad je srusena (obnova posle talasa)
      costs: { repair: K.repair ?? B.village?.repair ?? 40, rebuild: K.rebuild ?? B.village?.rebuild ?? 90 },
      reward: K.reward ?? 0,
      ...extra,
    });
  };
  for (const o of s.map.outposts || []) {
    const K = B.kinds?.[o.kind];
    if (!K) continue;
    const d = make(o, K, {
      kind: 'outpost',
      name: o.name ?? '',
      r: Math.max(...(K.size ?? [2, 2])) / 2,
      baseDmg: K.dmg ?? 0,
      dmg: K.dmg ?? 0,
      range: K.range ?? 7,
      atkCd: K.atkCd ?? 1,
      level: 0,
    });
    s.outposts.push(d);
  }
  for (const v of s.map.villages || []) {
    const vil = { id: v.id, name: v.name, lane: v.lane, x: v.x, z: v.z, calm: !!v.calm, houses: [], state: 'alive' };
    for (const b of v.buildings || []) {
      const K = B.kinds?.[b.kind];
      if (!K || K.destructible === false) continue;
      const d = make(b, K, { kind: 'house', village: vil, r: Math.min(b.w ?? 2, b.d ?? 2) / 2 + 0.2, w: b.w, d: b.d });
      vil.houses.push(d);
      s.houses.push(d);
    }
    if (vil.houses.length) s.villages.push(vil);
  }
  s.defenses.push(...s.outposts, ...s.houses);
  s.shooters = [...s.towers, ...s.outposts]; // ko gadja u tickCastle (kule zamka i predstraze)
  s.bldAll = [...s.outposts, ...s.houses];
  s.bld = { wave: s.dir?.wave ?? 0 };
  boostOutposts(s);
}

const openLane = (s, id) => !s.dir || s.dir.lanes.some(L => L.lane.id === id);

// Predstraze u blizini zivog sela (otvorene staze) gadjaju jace.
function boostOutposts(s) {
  const V = cfg(s).village || {},
    R = V.near ?? 22;
  for (const o of s.outposts) {
    const near = s.villages.some(
      v => v.state === 'alive' && openLane(s, v.lane) && (v.x - o.x) ** 2 + (v.z - o.z) ** 2 <= R * R,
    );
    o.boosted = near;
    o.dmg = o.baseDmg * (near ? 1 + (V.outpostDmg ?? 0) : 1);
  }
}

function villageState(s, v) {
  const lost = cfg(s).village?.lost ?? 0.5;
  if (v.houses.some(d => d.state === 'burning')) return 'burning';
  return v.houses.filter(d => d.broken).length >= v.houses.length * lost ? 'destroyed' : 'alive';
}

// Posle tickCastle: gorenje, stanje sela, zlato i obnova na pocetku talasa.
export function tickBuildings(s, dt) {
  if (!s.villages?.length && !s.outposts?.length) return;
  const V = cfg(s).village || {};
  let changed = false;
  for (const d of s.bldAll) {
    if (d.broken && d.state === 'alive') {
      d.state = 'burning';
      d.burnT = V.burnT ?? 18;
      d.downWaves = 0;
      changed = true; // dogadjaj 'broken' (sa imenom) salje castle.hitDefense
    } else if (d.state === 'burning' && (d.burnT -= dt) <= 0) {
      d.state = 'ruin';
      changed = true;
    } else if (!d.broken && d.state !== 'alive') {
      d.state = 'alive';
      changed = true;
      emit(s, { e: d.kind, id: d.id, phase: 'rebuilt', name: d.name ?? '', x: d.x, z: d.z });
    }
  }
  if (changed) updateVillages(s);
  // novi talas: zlato od zivih sela otvorenih staza, odbrojavanje i obnova srusenih zgrada
  const wave = s.dir?.wave ?? 0;
  if (wave === s.bld.wave) return;
  s.bld.wave = wave;
  const gold = V.gold ?? 0,
    alive = s.villages.filter(v => v.state === 'alive' && openLane(s, v.lane)).length;
  if (gold > 0 && alive) {
    for (const h of s.heroes) giveGold(s, h, gold * alive);
    emit(s, { e: 'village', phase: 'gold', n: gold * alive, villages: alive });
  }
  const R = V.rebuild || {};
  if (!(R.waves > 0)) return;
  for (const d of s.bldAll) {
    if (!d.broken || d.state !== 'ruin' || d.repairBy) continue;
    if (++d.downWaves < R.waves) continue;
    if (enemyNear(s, d, R.safeR ?? 8)) continue;
    const n = Math.max(1, s.heroes.length),
      share = Math.ceil(((d.kind === 'outpost' ? d.costs.rebuild : (R.cost ?? 60)) * (s.mods.repairCost ?? 1)) / n);
    if (s.heroes.some(h => h.gold < share)) continue; // tim nema zlata: ceka sledeci talas
    for (const h of s.heroes) h.gold -= share;
    d.broken = false;
    d.dead = false;
    d.hp = d.maxHp * 0.5;
    d.state = 'alive';
    emit(s, { e: d.kind, id: d.id, phase: 'rebuilt', auto: true, cost: share * n, name: d.name ?? '', x: d.x, z: d.z });
  }
  updateVillages(s);
}

function updateVillages(s) {
  for (const v of s.villages) {
    const st = villageState(s, v);
    if (st === v.state) continue;
    // "spaljeno" posle gorenja se ne najavljuje ponovo (vec je pisalo "gori"); "gori" i "obnovljeno" da
    const was = v.state;
    v.state = st;
    if (!(was === 'burning' && st === 'destroyed'))
      emit(s, { e: 'village', id: v.id, name: v.name, state: st, x: v.x, z: v.z });
  }
  boostOutposts(s);
}

function enemyNear(s, d, r) {
  return s.enemies.some(e => !e.dead && e.area === 'main' && (e.x - d.x) ** 2 + (e.z - d.z) ** 2 < r * r);
}

// Zgrada uz stazu koju cudoviste napada (ili null: ide dalje ka bunaru). Samo zgrade uz SVOJU stazu, do `seek.r`
// polja od ivice zgrade (bez dugih skretanja), predstraze pre kuca. Zaglavljeno (nema udarca `seek.leash` s) odustaje
// i tu zgradu vise ne bira. Bosovi, letaci, finalni talas i logori ne skrecu.
export function seekBuilding(s, e) {
  if (e.fly || e.final || e.boss || e.camp || e.td || !e.lane || e.lane === -1) return null;
  const S = cfg(s)?.seek || {},
    R = S.r ?? 6,
    leash = S.leash ?? 6;
  let t = e.bt;
  if (t && (t.broken || s.t - Math.max(e.btT, e.btHit ?? 0) > leash)) {
    if (!t.broken) (e.btSkip ||= []).push(t);
    t = e.bt = null;
  }
  if (t || (s.tick + e.id) % 6 !== 0) return t;
  const pick = list => {
    let best = null,
      bd = Infinity;
    for (const d of list) {
      if (d.broken || d.lane !== e.lane || e.btSkip?.includes(d)) continue;
      const dd = Math.hypot(d.x - e.x, d.z - e.z) - d.r;
      if (dd <= R && dd < bd) ((bd = dd), (best = d));
    }
    return best;
  };
  t = pick(s.outposts) || (s.houses.length ? pick(houseLanes(s, e.lane)) : null);
  if (t) ((e.bt = t), (e.btT = s.t));
  return t;
}

// kuce sela uz stazu (selo nosi stazu)
function houseLanes(s, lane) {
  s.bld.byLane ||= new Map();
  let l = s.bld.byLane.get(lane);
  if (!l) s.bld.byLane.set(lane, (l = s.houses.filter(d => d.village.lane === lane)));
  return l;
}

// Za mini-mapu: predstraze [x, z, ziva 1/0], sela [x, z, stanje 0 zivo / 1 gori / 2 spaljeno].
const VSTATE = { alive: 0, burning: 1, destroyed: 2 };
export const minimapBuildings = (s, q) => ({
  outposts: (s.outposts || []).map(o => [...q(o.x, o.z), o.broken ? 0 : 1]),
  villages: (s.villages || []).map(v => [...q(v.x, v.z), VSTATE[v.state] ?? 0]),
});

// Stanje zgrade za crtanje (teren): 0 cela, 1 gori, 2 ruševina (pepeo). Mapa id -> zgrada pravi se jednom.
export function buildingStateOf(s) {
  const byId = new Map([...(s.outposts || []), ...(s.houses || [])].map(d => [d.id, d]));
  const N = { alive: 0, burning: 1, ruin: 2 };
  return id => N[byId.get(id)?.state] ?? 0;
}
