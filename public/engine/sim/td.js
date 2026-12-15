// TD mod (docs/TD-REDIZAJN.md i docs/ENGINE.md, odeljak 8): faza `maze` moda, podaci u `mode.td`. Staze i njihovo
// otvaranje, talasi, gradnja lavirinta na celoj mapi, unapredjenje, popravka i prodaja, curenje do bunara. Put kroz
// lavirint je u td-path.js, kule u borbi u td-towers.js. Dogadjaji su { e: 'maze', kind: 'build' | 'sell' | 'upgrade' |
// 'repair' | 'broken' | 'closed' | 'opened' | 'charge' | 'income' | 'leak' | 'cleared' | 'open', ... }.
// Sve je deterministicko (redosled, s.rng), kao i ostatak simulacije.
import { createTdGrid, allRoutes, routeFor, cellWhy } from '../world/td.js';
import { crowdTick, strayCount } from './td-crowd.js';
import { sideOf } from '../../logic/sides.js';
import { MASK_ENEMY } from '../world/nav.js';
import { emit } from './units.js';
import { spawnEnemy } from './spawn.js';
import { giveGold } from './heroes.js';
import { fail } from './shop.js';
import { realSec } from './tempo.js';
import { surgeOf, squadFor, roomLeft, nextChampion, surgeSize, superEvery, ramp, lateHp } from './surge.js';
import {
  setLevel,
  levelRow,
  maxLevel,
  needsBranch,
  priceFor,
  powerOf,
  dropPets,
  guardHook,
  guardOpen,
  hurtTower,
} from './td-towers.js';
import {
  initPath,
  syncTower,
  lanePath,
  laneLines,
  openLanes,
  pathCells,
  coverAt,
  tryCells,
  steer,
  tdSiege,
  watchPaths,
} from './td-path.js';

export { tickTdTowers, chargeTowers, TD_EFFECTS } from './td-towers.js';
export { steer };
const OK = { ok: true };
const r1 = v => Math.round(v * 10) / 10;

const cfg = s => s.mode.td || {};
const buildCfg = s => cfg(s).build || {};
const size = s => buildCfg(s).size ?? 2;
const reach = s => buildCfg(s).reach ?? 3.5;
const typeOf = (s, id) => (cfg(s).towers || []).find(t => t.id === id) || null;

// ---------------------------------------------------------------------------------------------------------------
// pocetak: staze i mreza

// Staze nemaju vlasnika; `lanes.open` = [{ wave, n: [broj staza za 1..8 igraca] }], redom po `order`. `from` je talas u
// kom staza prvi put salje cudovista.
function pickLanes(s) {
  const rows = cfg(s).lanes?.open || [{ wave: 1, n: [1, 2, 3, 4, 5, 6, 7, 8] }],
    k = Math.min(8, Math.max(1, s.heroes.length)) - 1;
  const byOrder = [...(s.map.lanes || [])].filter(l => l.spawn && l.path).sort((a, b) => a.order - b.order);
  const out = [];
  for (const row of rows)
    while (out.length < Math.min(row.n[k], byOrder.length)) out.push({ lane: byOrder[out.length], from: row.wave });
  return out;
}
// staze koje salju cudovista u talasu n
const lanesAt = (s, n) => s.td.lanes.filter(L => L.from <= n);

// najvise kula celog tima; zidovi se broje posebno, da lavirint ne trosi mesta za prave kule
const capOf = (s, M) => (M ? M.base + M.perPlayer * Math.max(1, s.heroes.length) : Infinity);
export const towerCap = s => capOf(s, buildCfg(s).max);
export const wallCap = s => capOf(s, buildCfg(s).walls);
const count = (s, wall) => s.td.towers.reduce((n, t) => n + (!!t.def.wall === wall ? 1 : 0), 0);

export function initTdPhase(s) {
  const W = cfg(s).waves || {};
  const grid = createTdGrid(s.map);
  const T = {
    grid,
    lanes: [],
    towers: [],
    byId: new Map(),
    cell: new Map(), // indeks polja -> kula
    state: 'build',
    t: W.first ?? 30,
    wave: 0,
    open: [], // talasi koji jos nisu ocisceni (talasi se preklapaju kad prethodni kasni)
    gapT: 0,
    spawnT: 0,
    nextId: 1,
    preview: new Map(),
  };
  s.td = T;
  s.enemyMask = MASK_ENEMY;
  s.hooks.steer = steer;
  s.hooks.tower = syncTower; // kula promenila zivot ili stanje (td-towers.js): polje puta
  s.hooks.guard = guardHook;
  s.hooks.guardOpen = guardOpen;
  for (const [idx, { lane, from }] of pickLanes(s).entries())
    T.lanes.push({
      idx,
      lane,
      from,
      routes: allRoutes(s.map, lane.id), // putevi mape: prate ih letaci
      k: 0,
      queue: [],
      spawn: Math.floor(lane.spawn.z) * grid.w + Math.floor(lane.spawn.x),
    });
  // direktor (bot, mini-mapa) vidi aktivne staze kao i u opsadi
  if (s.dir) s.dir.lanes = T.lanes.map(L => ({ lane: L.lane, barracks: null, tower: null }));
  initPath(s);
  announceOpen(s, 1);
}

// najava staza koje se otvaraju u talasu n (mini-mapa, natpis)
function announceOpen(s, n) {
  for (const L of s.td.lanes)
    if (L.from === n)
      emit(s, { e: 'maze', kind: 'open', lane: L.lane.id, n, px: r1(L.lane.spawn.x), pz: r1(L.lane.spawn.z) });
}

// ---------------------------------------------------------------------------------------------------------------
// talasi

function waveScale(s, w) {
  const W = cfg(s).waves || {},
    g = W.growth || {};
  return {
    hp:
      (1 + (g.hp || 0) * w + (g.hp2 || 0) * w * w) *
      lateHp(s, w) *
      (1 + ((W.team || 0) * (s.heroes.length - 1) * w) / 10),
    dmg: 1 + (g.dmg || 0) * w,
    gold: (W.gold ?? 1) * (s.heroes.length < 2 ? (W.solo ?? 1) : 1) * (1 + (g.gold || 0) * w),
    xp: 1 + (g.xp || 0) * w,
    count: 1 + (g.count || 0) * w,
  };
}

// Sastav talasa n (1..count): niz { kind, boss } po stazi, vrste ispremestane redom (ne sve iste u gomili).
export function waveUnits(s, n) {
  const W = cfg(s).waves || {},
    w = n - 1,
    sc = waveScale(s, w);
  const tier = [...(W.tiers || [])].reverse().find(t => w >= (t.from ?? 0)) || W.tiers?.[0];
  const boss = W.bossEvery && n % W.bossEvery === 0 ? (W.bosses || [])[(n / W.bossEvery - 1) % W.bosses.length] : null;
  const k = sc.count * (s.mods.count || 1) * (boss ? 0.5 : 1);
  const groups = (tier?.units || []).map(([kind, c]) => ({ kind, left: Math.max(1, Math.round(c * k)) }));
  const out = [];
  while (groups.some(g => g.left > 0))
    for (const g of groups) if (g.left > 0) (out.push({ kind: g.kind, boss: false }), g.left--);
  if (boss) out.push({ kind: boss.unit, boss: true, hp: boss.hp ?? 1 });
  return out;
}

// Visa tezina: na svaku granu staze ide jos jedna ceta (svaka grana drugu), super-creep na svakih N talasa i elitna
// cudovista, pa racvanje mora da se brani na svim putevima. Vraca niz kao waveUnits, sa `route` gde je grana odredjena.
export function surgeUnits(s, L, n) {
  const S = surgeOf(s),
    W = cfg(s).waves || {};
  if (!S) return [];
  const out = [],
    sc = waveScale(s, n - 1);
  let room = Math.floor(roomLeft(s) / Math.max(1, lanesAt(s, n).length));
  for (let r = 0; r < L.routes.length; r++) {
    const q = squadFor(s, n - 1, L.idx + r);
    for (const [kind, c] of q?.units || []) {
      const k = Math.max(
        1,
        Math.round((c * S.squad * sc.count * (s.mods.count || 1) * surgeSize(s) * ramp(s, n)) / L.routes.length),
      );
      for (let i = 0; i < k && room > 0; i++, room--) out.push({ kind, boss: false, route: r });
    }
  }
  const sup = s.mode.surge?.super;
  const boss = W.bossEvery && n % W.bossEvery === 0;
  if (sup && !boss && n > 4 && n % superEvery(s, 4) === 0)
    out.push({
      kind: sup,
      boss: false,
      super: true,
      hp: S.superHp * (s.mode.surge.superHp ?? 1),
      route: n % L.routes.length,
    });
  return out;
}

// dve grupe ravnomerno isprepletane (dodatna ceta ne dolazi tek kad obicna prodje)
function weave(a, b) {
  const out = [];
  for (let i = 0, j = 0; i < a.length || j < b.length;)
    if (j >= b.length || (i < a.length && i * b.length <= j * a.length)) out.push(a[i++]);
    else out.push(b[j++]);
  return out;
}

function startWave(s) {
  const T = s.td,
    W = cfg(s).waves || {};
  T.wave++;
  const units = waveUnits(s, T.wave);
  const open = lanesAt(s, T.wave);
  let longest = units.length;
  for (const L of open) {
    const all = weave(units, surgeUnits(s, L, T.wave));
    longest = Math.max(longest, all.length);
    L.queue.push(...all.map(u => ({ ...u, wave: T.wave })));
  }
  // vise cudovista izlazi gusce, ne duze: talas traje skoro kao na tezini 1
  T.every = (W.every ?? 0.8) * Math.max(0.5, (units.length / longest) ** 0.8);
  T.open.push(T.wave);
  T.state = 'wave';
  T.gapT = W.gap ?? 35;
  T.spawnT = 0;
  const boss = units.find(u => u.boss);
  emit(s, { e: 'wave', n: T.wave, of: W.count ?? 1, td: true, boss: boss ? boss.kind : null, lanes: open.length });
  // ulazi koji se bas sada otvaraju: bljesak i zvuk na kapiji (fx.js)
  for (const L of open)
    if (L.from === T.wave)
      emit(s, {
        e: 'maze',
        kind: 'gate',
        lane: L.lane.id,
        side: sideAt(s, L),
        px: r1(L.lane.spawn.x),
        pz: r1(L.lane.spawn.z),
      });
}

const sideAt = (s, L) => sideOf(L.lane.spawn.x, L.lane.spawn.z, s.well?.x ?? s.w / 2, s.well?.z ?? s.h / 2);

// Sledeci ulazi koji se otvaraju: najmanji talas posle tekuceg u kom se otvara bar jedna staza, i sve staze tog
// talasa (isto pravilo kao spawn: staza salje cudovista od talasa `from`). t = sekundi do otvaranja dok traje gradnja
// pred tim talasom, inace null (otvara se posle tekuceg talasa). null kad su svi ulazi otvoreni.
export function nextGates(s) {
  const T = s.td;
  if (!T) return null;
  const later = T.lanes.filter(L => L.from > T.wave);
  if (!later.length) return null;
  const n = Math.min(...later.map(L => L.from));
  return {
    n,
    t: T.state === 'build' && n === T.wave + 1 ? r1(realSec(Math.max(0, T.t))) : null,
    lanes: later
      .filter(L => L.from === n)
      .map(L => ({ id: L.lane.id, side: sideAt(s, L), x: L.lane.spawn.x, z: L.lane.spawn.z })),
  };
}

// Redni broj cudovista na stazi (bira granu po pravilu mape). Sa zadatom granom: najmanji broj koji vodi u nju, a
// brojac staze stoji, pa obicna cudovista i dalje idu granama istim redom.
function routeIndex(s, L, want) {
  if (want === undefined) return L.k++;
  const key = L.routes[want].join('>');
  for (let k = 0; k < 24; k++) if (routeFor(s.map, L.lane.id, k).ids.join('>') === key) return k;
  return L.k++;
}

function spawnOne(s, L, u) {
  const sc = waveScale(s, u.wave - 1),
    k = routeIndex(s, L, u.route);
  const ids = routeFor(s.map, L.lane.id, k).ids.join('>');
  const r = Math.max(
    0,
    L.routes.findIndex(x => x.join('>') === ids),
  );
  const p = L.lane.spawn;
  let x = p.x,
    z = p.z;
  for (let a = 0; a < 6; a++) {
    const nx = p.x + (s.rng.next() * 2 - 1) * 1.2,
      nz = p.z + (s.rng.next() * 2 - 1) * 1.2;
    if (s.nav.walkable(nx, nz)) ((x = nx), (z = nz), (a = 6));
  }
  const scale = u.hp ? { hp: sc.hp * u.hp, dmg: sc.dmg, gold: sc.gold, xp: sc.xp } : sc;
  const e = spawnEnemy(s, u.kind, x, z, {
    scale,
    lane: L.lane.id,
    aggroR: u.boss ? 5 : 3.5,
    champion: !u.boss && !u.super && nextChampion(s),
  });
  if (!e) return null;
  e.td = { lane: L.idx, route: r, wave: u.wave, k };
  // dvostruki stit: puna steta tek kad ga udaraju i junak i kula (td-towers.js)
  if ((u.boss || u.super) && cfg(s).guard) e.guard = { hero: -1e9, tower: -1e9 };
  return e;
}

// Talas n je ociscen kad nijedno njegovo cudoviste vise ne ceka izlazak niti je zivo (ubijeno ili iscurelo).
function waveDone(s, n) {
  if (s.td.lanes.some(L => L.queue.some(u => u.wave === n))) return false;
  return !s.enemies.some(e => !e.dead && e.td?.wave === n);
}

function clearWaves(s) {
  const T = s.td,
    W = cfg(s).waves || {},
    B = W.bonus || {};
  for (const n of [...T.open]) {
    if (!waveDone(s, n)) continue;
    T.open.splice(T.open.indexOf(n), 1);
    const gold = Math.round(((B.gold ?? 0) + (B.perWave ?? 0) * n) * (s.mods.gold || 1));
    for (const h of s.heroes) giveGold(s, h, gold);
    emit(s, { e: 'maze', kind: 'cleared', n, of: W.count ?? 1, gold });
  }
}

// Faza `maze` direktora: gradnja -> talas (izlazak po stazama) -> ocisceno (nagrada) -> gradnja ...; vraca true kad
// je poslednji talas ociscen (pobeda).
export function tickTdPhase(s, ph, dt) {
  const T = s.td,
    W = cfg(s).waves || {},
    count = W.count ?? 1;
  if (!T || T.state === 'done') return false;
  if (s.tick % 15 === 0) watchPaths(s);
  crowdTick(s, dt); // guzva u koridoru: deo cudovista izlazi na bok (td-crowd.js)
  if (T.state === 'build') {
    if ((T.t -= dt) <= 0) startWave(s);
    return false;
  }
  if ((T.spawnT -= dt) <= 0) {
    T.spawnT += T.every ?? W.every ?? 0.8;
    for (const L of T.lanes) if (L.queue.length) spawnOne(s, L, L.queue.shift());
  }
  if (s.tick % 10 === 0) clearWaves(s);
  if (T.lanes.some(L => L.queue.length)) return false;
  if (!T.open.length) {
    if (T.wave >= count) {
      T.state = 'done';
      return true;
    }
    T.state = 'build';
    T.t = W.pause ?? 8;
    announceOpen(s, T.wave + 1);
    return false;
  }
  if (T.wave < count && (T.gapT -= dt) <= 0) startWave(s);
  return false;
}

// Cudoviste TD talasa koje stigne do bunara (pre tickEnemy): udari bunar jednom i nestaje, bez zlata.
export function tdLeak(s, e) {
  if (!e.td || e.dead || !s.td) return false;
  const w = s.well,
    R = w.r + e.r + Math.max(1, e.range);
  if ((e.x - w.x) ** 2 + (e.z - w.z) ** 2 > R * R) return false;
  const K = cfg(s).leak || {},
    n = (K.dmg ?? 60) * (e.boss ? (K.boss ?? 10) : e.guard ? (K.super ?? 5) : e.elite ? (K.elite ?? 3) : 1);
  w.hp = Math.max(0, w.hp - n);
  e.dead = true;
  e.leaked = true;
  e.hp = 0;
  e.deadT = 1; // nestaje odmah (bez animacije smrti i bez nagrade)
  emit(s, { e: 'maze', kind: 'leak', id: e.id, unit: e.kind, x: r1(e.x), z: r1(e.z), n: Math.round(n) });
  emit(s, { e: 'hit', id: w.id, x: w.x, z: w.z, n: Math.round(n), src: e.id, well: true });
  return true;
}

// ---------------------------------------------------------------------------------------------------------------
// gradnja

// Mesto ispred junaka: kula size x size cije je sredina ~1,6 polja ispred njega (gornji levi ugao).
export function frontSpot(s, h) {
  const n = size(s),
    px = h.x + Math.cos(h.face || 0) * 1.6,
    pz = h.z + Math.sin(h.face || 0) * 1.6;
  return { cx: Math.round(px - n / 2), cz: Math.round(pz - n / 2) };
}

const footprint = (s, cx, cz) => {
  const n = size(s),
    out = [];
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) out.push([cx + x, cz + z]);
  return out;
};
const centerOf = (s, cx, cz) => ({ x: cx + size(s) / 2, z: cz + size(s) / 2 });

// Pravila mesta: domet junaka, prohodno tlo van malog kruga oko Bunara i ulaza, slobodno. Nikakvih zona: gradi se
// bilo gde gde junak stigne. Put sme da se zatvori (cudovista tada ruse kule).
// Vraca { ok } ili { ok: false, reason: 'far' | 'bounds' | 'terrain' | 'well' | 'gate' | 'occupied' }.
function spotRules(s, h, cx, cz) {
  const T = s.td,
    g = T.grid,
    c = centerOf(s, cx, cz);
  if ((c.x - h.x) ** 2 + (c.z - h.z) ** 2 > reach(s) ** 2) return fail('far');
  const cells = footprint(s, cx, cz);
  for (const [x, z] of cells) {
    if (x < 0 || z < 0 || x >= g.w || z >= g.h) return fail('bounds');
    if (!g.zone[z * g.w + x]) return fail(cellWhy(g, z * g.w + x));
  }
  for (const [x, z] of cells) if (T.cell.has(z * g.w + x)) return fail('occupied');
  return OK;
}

// Ogranicenja koja ne zavise od mesta: broj kula tima, broj te vrste po igracu, nivo junaka.
function typeRules(s, h, def) {
  if (def.wall) return count(s, true) >= wallCap(s) ? fail('limitWall') : OK;
  if (count(s, false) >= towerCap(s)) return fail('limit');
  if (def.heroLevel && h.level < def.heroLevel) return fail('heroLevel');
  if (def.limit && s.td.towers.filter(t => t.def === def && t.owner === h).length >= def.limit)
    return fail('limitType');
  return OK;
}

function mobOnSpot(s, cx, cz) {
  const n = size(s);
  return s.enemies.some(
    e =>
      !e.dead &&
      !e.fly &&
      e.area === 'main' &&
      e.x + e.r > cx &&
      e.x - e.r < cx + n &&
      e.z + e.r > cz &&
      e.z - e.r < cz + n,
  );
}

// Pregled za telefon i ekran (kes po polju i verziji puta). Vrsta je ona koju je junak izabrao (h.tdPick, komanda
// `pick`). cover = koliko polja puta je u dometu (na zavojima vise), grow = koliko bi se put produzio, closes = put bi
// ostao zatvoren, pa bi ova kula postala meta.
export function buildPreview(s, h, spot = frontSpot(s, h)) {
  const T = s.td;
  if (!T) return null;
  const def = typeOf(s, h.tdPick);
  const key = `${spot.cx},${spot.cz},${T.ver},${h.tdPick ?? ''},${openLanes(s).length}`;
  let c = T.preview.get(h.id);
  if (!c || c.key !== key || c.hx !== Math.round(h.x * 2) || c.hz !== Math.round(h.z * 2)) {
    const r = spotRules(s, h, spot.cx, spot.cz),
      range = def && !def.wall ? def.levels[0].range : 0,
      mid = centerOf(s, spot.cx, spot.cz);
    const w = T.grid.w,
      way =
        r.ok && def && !def.trap
          ? tryCells(
              s,
              footprint(s, spot.cx, spot.cz).map(([x, z]) => z * w + x),
            )
          : null;
    c = {
      key,
      hx: Math.round(h.x * 2),
      hz: Math.round(h.z * 2),
      res: {
        ...spot,
        ok: r.ok,
        reason: r.reason ?? null,
        range,
        cover: range ? coverAt(s, mid.x, mid.z, range) : 0,
        grow: Math.round(way?.grow ?? 0),
        closes: way?.closes ?? false,
      },
    };
    T.preview.set(h.id, c);
  }
  return c.res;
}

// pick { type | null }: vrsta koju igrac drzi u ruci (krug dometa i pregled mesta)
export function pickTower(s, h, type) {
  h.tdPick = typeOf(s, type)?.id ?? null;
  return OK;
}
// select { tower } | { x, z } | { tower: null }: kula ili zid koji je igrac kliknuo (panel uz nju). Gleda se bilo koja
// kula na mapi; prodaja i unapredjenje i dalje traze domet (sellTower, upgradeTd). Klik na prazno tlo zatvara panel.
export function selectTower(s, h, { tower, x, z } = {}) {
  const T = s.td;
  if (!T) return fail('noTd');
  let t = null;
  if (tower !== undefined && tower !== null) t = T.byId.get(tower) ?? null;
  else if (Number.isFinite(x) && Number.isFinite(z)) {
    const cx = Math.floor(x),
      cz = Math.floor(z);
    if (cx >= 0 && cz >= 0 && cx < T.grid.w && cz < T.grid.h) t = T.cell.get(cz * T.grid.w + cx) ?? null;
  }
  h.tdSel = t?.id ?? null;
  return { ok: true, id: h.tdSel };
}
// path { on }: igrac gleda put cudovista kroz lavirint (linija i duzina)
export function showPath(s, h, on) {
  h.tdPath = !!on;
  return OK;
}

// build { type, cx?, cz? }: kula vrste `type` na polju (gornji levi ugao) ili ispred junaka.
export function buildTower(s, h, cmd) {
  const T = s.td;
  if (!T) return fail('noTd');
  if (h.dead) return fail('dead');
  if (s.area !== 'main') return fail('inArena');
  const def = typeOf(s, cmd.type);
  if (!def) return fail('unknownTower');
  const given = Number.isInteger(cmd.cx) && Number.isInteger(cmd.cz);
  const { cx, cz } = given ? { cx: cmd.cx, cz: cmd.cz } : frontSpot(s, h);
  const lim = typeRules(s, h, def);
  if (!lim.ok) return lim;
  if (!def.trap && mobOnSpot(s, cx, cz)) return fail('mob');
  const r = spotRules(s, h, cx, cz);
  if (!r.ok) return r;
  const cost = priceFor(s, h, def, def.levels[0].cost);
  if (h.gold < cost) return fail('noGold');
  h.gold -= cost;
  const g = T.grid,
    cells = footprint(s, cx, cz).map(([x, z]) => z * g.w + x),
    c = centerOf(s, cx, cz);
  const t = {
    id: `td-${T.nextId++}`,
    uid: s.nextId++, // broj za snimke telefona (id je niska zbog komandi)
    type: 'tower',
    kind: def.id,
    def,
    side: 0,
    area: 'main',
    owner: h,
    branch: null,
    broken: false,
    chargeT: 0,
    cx,
    cz,
    cells,
    x: c.x,
    z: c.z,
    r: size(s) / 2,
    face: Math.PI / 2,
    anim: 'idle',
    animT: 0,
    animLock: 0,
    atkT: 0.5,
    spent: cost,
    dead: false,
  };
  setLevel(s, t, 1);
  T.towers.push(t);
  T.byId.set(t.id, t);
  for (const i of cells) T.cell.set(i, t);
  syncTower(s, t);
  emit(s, { e: 'maze', kind: 'build', id: t.id, tower: def.id, level: 1, hero: h.id, x: t.x, z: t.z, cost });
  return { ok: true, id: t.id };
}

// Kula koju junak "drzi" (najbliza u dometu gradnje): za prodaju i unapredjenje sa telefona.
export function towerNear(s, h) {
  const T = s.td;
  if (!T) return null;
  let best = null,
    bd = (reach(s) + 0.6) ** 2;
  for (const t of T.towers) {
    const d = (t.x - h.x) ** 2 + (t.z - h.z) ** 2;
    if (d <= bd) ((bd = d), (best = t));
  }
  return best;
}

const findTower = (s, h, id) => (id !== undefined && id !== null ? s.td?.byId.get(id) : towerNear(s, h)) || null;
const nearTower = (s, h, t) => (t.x - h.x) ** 2 + (t.z - h.z) ** 2 <= (reach(s) + 1) ** 2;
const upCost = (s, h, t, branch = t.branch) => {
  const row = levelRow(t.def, t.level + 1, branch ?? 0);
  return row ? priceFor(s, h, t.def, row.cost) : null;
};
const refundOf = (s, t) => Math.floor(t.spent * (buildCfg(s).refund ?? 0.7));
// prodaje graditelj, a kulu igraca koji je otisao svako
const canSell = (s, h, t) => t.owner === h || !s.heroes.includes(t.owner);
const repairCost = (s, t) =>
  t.hp >= t.maxHp ? null : Math.max(5, Math.ceil(t.spent * (buildCfg(s).repair ?? 0.35) * (1 - t.hp / t.maxHp)));

export const isTdTower = (s, id) => !!s.td?.byId.has(id);

// branch: 0 | 1, obavezno tacno na prelazu na prvi nivo grane
export function upgradeTd(s, h, id, branch) {
  const t = findTower(s, h, id);
  if (!t) return fail('unknownDefense');
  if (h.dead) return fail('dead');
  if (!nearTower(s, h, t)) return fail('far');
  if (t.broken) return fail('broken');
  if (t.level >= maxLevel(t.def)) return fail('maxLevel');
  const choose = needsBranch(t);
  if (choose && !t.def.branches[branch]) return fail('branch');
  const c = upCost(s, h, t, choose ? branch : t.branch);
  if (h.gold < c) return fail('noGold');
  h.gold -= c;
  t.spent += c;
  if (choose) t.branch = branch;
  setLevel(s, t, t.level + 1);
  syncTower(s, t);
  emit(s, {
    e: 'maze',
    kind: 'upgrade',
    id: t.id,
    tower: t.kind,
    level: t.level,
    branch: t.def.branches?.[t.branch]?.id ?? null,
    hero: h.id,
    x: t.x,
    z: t.z,
    cost: c,
  });
  return OK;
}

// Popravka svake kule tima, odmah; ne dok je neko upravo rusi (poslednji udarac pre manje od `calm` s).
export function repairTd(s, h, id) {
  const t = findTower(s, h, id);
  if (!t) return fail('unknownDefense');
  if (h.dead) return fail('dead');
  if (!nearTower(s, h, t)) return fail('far');
  const c = repairCost(s, t);
  if (c === null) return fail('full');
  if (s.t - (t.hurtT ?? -1e9) < (buildCfg(s).calm ?? 2)) return fail('unsafe');
  // rusevina se prolazi: ne podize se dok cudoviste stoji na njoj
  if (t.broken && !t.def.trap && mobOnSpot(s, t.cx, t.cz)) return fail('mob');
  if (h.gold < c) return fail('noGold');
  h.gold -= c;
  t.hp = t.maxHp;
  t.broken = false;
  syncTower(s, t);
  emit(s, { e: 'maze', kind: 'repair', id: t.id, tower: t.kind, hero: h.id, x: t.x, z: t.z, cost: c });
  return OK;
}

export function sellTower(s, h, id) {
  const T = s.td;
  if (!T) return fail('noTd');
  const t = findTower(s, h, id);
  if (!t) return fail('unknownDefense');
  if (h.dead) return fail('dead');
  if (!nearTower(s, h, t)) return fail('far');
  if (!canSell(s, h, t)) return fail('owner');
  const gold = refundOf(s, t);
  h.gold += gold;
  syncTower(s, t, true);
  for (const i of t.cells) T.cell.delete(i);
  dropPets(t);
  t.dead = true;
  T.towers.splice(T.towers.indexOf(t), 1);
  T.byId.delete(t.id);
  emit(s, { e: 'maze', kind: 'sell', id: t.id, tower: t.kind, hero: h.id, x: t.x, z: t.z, gold });
  return OK;
}

// ---------------------------------------------------------------------------------------------------------------
// pogled

// Sta telefon i panel racunara treba za gradnju (mali oblik, ~10x u sekundi). Opis i domet vrste klijent cita iz
// sadrzaja po id-u; ovde je samo ono sto zavisi od partije (cena za ovog junaka, sme li, zasto ne).
export function tdView(s, h) {
  const T = s.td;
  if (!T) return null;
  const W = cfg(s).waves || {};
  const spot = !h.dead && s.area === 'main' ? buildPreview(s, h) : null;
  const t = towerNear(s, h);
  const next = T.state === 'build' ? T.wave + 1 : T.wave,
    cap = towerCap(s);
  return {
    state: T.state,
    size: size(s),
    t: T.state === 'build' ? r1(realSec(Math.max(0, T.t))) : 0,
    wave: T.wave,
    of: W.count ?? 1,
    boss: !!(W.bossEvery && next % W.bossEvery === 0),
    towers: count(s, false),
    cap: Number.isFinite(cap) ? cap : null,
    walls: count(s, true),
    wallCap: Number.isFinite(wallCap(s)) ? wallCap(s) : null,
    path: pathView(s, h),
    mine: T.towers.filter(x => x.owner === h).length,
    pick: h.tdPick ?? null,
    spot: spot ? { ...spot } : null,
    strays: strayCount(s), // lutalice van koridora (telefon: kratka poruka kad se pojave)
    next: nextGates(s), // ulazi koji se otvaraju sledeci (najava, mini-mapa, strelica na ivici ekrana)
    // kontrolne tacke koje upravo svetle (cudoviste ih je proslo u poslednjih 1,2 s): [[x, z], ...]
    lit: [...(T.cpT ?? [])]
      .filter(([, t0]) => (s.t ?? 0) - t0 < 1.2)
      .slice(0, 32)
      .map(([k]) => k.split(',').map(Number)),
    // krugovi pri otvorenoj gradnji: domet junaka i mali krug oko Bunara u kom se ne gradi
    reach: reach(s),
    keep: T.grid.well ? { x: T.grid.well.x, z: T.grid.well.z, r: T.grid.keep } : null,
    types: (cfg(s).towers || []).map(d => {
      const cost = priceFor(s, h, d, d.levels[0].cost),
        why = typeRules(s, h, d).reason ?? null;
      return { id: d.id, name: d.name, cat: d.cat, cost, can: !why && h.gold >= cost, why };
    }),
    here: t && !h.dead ? towerView(s, h, t) : null,
    sel: selView(s, h),
  };
}

// Izabrana kula (h.tdSel) za panel uz nju: sve iz towerView, plus mesto, sme li junak da radi sa njom (domet), zasto
// ne moze unapredjenje i sta ono daje. sellConfirm: skupa kula (nivo 4+) se prodaje tek posle brze potvrde.
function selView(s, h) {
  const t = h.tdSel ? s.td.byId.get(h.tdSel) : null;
  if (!t || h.dead) return null;
  const v = towerView(s, h, t),
    near = nearTower(s, h, t),
    cost = v.up ?? Math.min(...(v.branches ?? []).map(b => b.cost ?? Infinity));
  const upWhy = t.broken ? 'broken' : t.level >= v.max ? 'maxLevel' : !near ? 'far' : h.gold < cost ? 'noGold' : null;
  const next = !v.branches && t.level < v.max ? levelRow(t.def, t.level + 1, t.branch ?? 0) : null,
    grown = buildCfg(s).hp ?? [1],
    hpAt = L => (t.def.hp ?? 400) * grown[Math.min(grown.length, L) - 1];
  return {
    ...v,
    x: t.x,
    z: t.z,
    wall: !!t.def.wall,
    near,
    reach: reach(s) + 1,
    upWhy,
    sellWhy: v.sell === null ? 'owner' : near ? null : 'far',
    sellConfirm: t.level >= 4,
    gain: next
      ? {
          dmg: Math.round((next.dmg ?? 0) - (t.st.dmg ?? 0)),
          range: r1((next.range ?? 0) - (t.st.range ?? 0)),
          hp: Math.round(hpAt(t.level + 1) - hpAt(t.level)),
        }
      : null,
  };
}

// Put otvorenih staza: duzina u poljima i koliko je produzen u odnosu na praznu mapu. Linije se salju samo onome ko ih
// gleda (h.tdPath), a zatvorena staza uvek, sa kulom koju cudovista ruse.
// Put ide po delovima izmedju kontrolnih tacaka: `lanes` su DELOVI puta otvorenih staza (svaki jednom, iako ga dele
// staze), sa svojom duzinom, bojom i kulom koju rusi kad je zatvoren; duzina i produzenje su po stazi.
export function pathView(s, h = null) {
  const totals = openLanes(s).map(L => {
    const p = lanePath(s, L);
    return { len: Math.round(p.len), base: Math.round(L.base), open: p.open };
  });
  const seen = new Set(),
    lanes = [];
  for (const L of openLanes(s))
    for (const g of laneLines(s, L)) {
      if (seen.has(g.id)) continue;
      seen.add(g.id);
      const t = g.tower;
      lanes.push({
        id: g.id,
        len: g.len,
        open: g.open,
        target: t ? { id: t.id, name: t.def.name, x: t.x, z: t.z } : null,
        line: !g.open || !h || h.tdPath ? g.line : null,
      });
    }
  const free = totals.filter(L => L.open);
  return {
    on: !!h?.tdPath,
    len: free.length ? Math.min(...free.map(L => L.len)) : 0,
    grow: free.length ? Math.min(...free.map(L => L.len - L.base)) : 0,
    closed: totals.length - free.length,
    totals, // po stazi: { len, base, open }
    lanes,
  };
}

function towerView(s, h, t) {
  const choose = needsBranch(t);
  return {
    id: t.id,
    type: t.kind,
    name: t.def.branches?.[t.branch]?.name ?? t.def.name,
    level: t.level,
    max: maxLevel(t.def),
    up: choose || t.broken ? null : upCost(s, h, t),
    branches:
      choose && !t.broken
        ? t.def.branches.map((b, i) => ({ id: b.id, name: b.name, desc: b.desc, cost: upCost(s, h, t, i) }))
        : null,
    sell: canSell(s, h, t) ? refundOf(s, t) : null,
    repair: repairCost(s, t),
    hp: Math.round(t.hp),
    maxHp: Math.round(t.maxHp),
    broken: t.broken,
    power: Math.round(powerOf(s, t) * 100),
    range: t.range,
    cover: t.def.wall || t.broken ? 0 : coverAt(s, t.x, t.z, t.range),
    mine: t.owner === h,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// za botove (bot.js)

export const tdTypes = s => cfg(s).towers || [];
export const costFor = (s, h, def) => priceFor(s, h, def, def.levels[0].cost);
export const canPlaceType = (s, h, def) => typeRules(s, h, def).ok;
export const tdFootprint = footprint;
export { needsBranch, maxLevel, upCost, repairCost, openLanes, lanePath, pathCells, coverAt, tryCells };
export { refundOf };
export const siegeStep = (s, e, px, pz, dt) => tdSiege(s, e, px, pz, dt, hurtTower);
