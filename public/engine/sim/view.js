// Pogled za telefon: sve sto kontroler treba da prikaze, u malom i stabilnom obliku (salje se ~10x/s).
import { xpToNext, abilityCd } from './heroes.js';
import { shopsInReach, priceOf, sellValue, recipeSlots, quickSlots } from './shop.js';
import { phaseOf, voters } from './director.js';
import { recallView } from './recall.js';
import { choiceView } from './upgrades.js';
import { talentsView, slotMod, isOpen, levelMark } from './talents.js';
import { campsView } from './camps.js';
import { defensesView, jobView, minimapDefenses } from './castle.js';
import { tdView, nextGates } from './td.js';
import { sideOf } from '../../logic/sides.js';

const sideOfMap = (s, p) => sideOf(p.x, p.z, s.well?.x ?? s.w / 2, s.well?.z ?? s.h / 2);
import { bossesView } from './bosses.js';
import { realSec } from './tempo.js';
import { komboView } from './kombo.js';

export const MINIMAP = 64; // mini-mapa je mreza 64x64 (kvantizovano, da poruka bude mala)

const r1 = v => Math.round(v * 10) / 10;
const secs = t => r1(realSec(t)); // sva vremena u pogledu su prave sekunde (tempo.js)

function itemView(s, it) {
  return { id: it.id, name: it.name, desc: it.desc, kind: it.kind };
}

// ---------------- oznake za mini-mape (veliki ekran i telefon), u jedinicama sveta. CISTO.
// Stanje zgrada se cita iz simulacije gde postoji; polja mape koja jos nemaju simulaciju (zamak, kule, sobe) se
// crtaju kao zive/neutralne, pa mini-mapa radi i pre i posle nove mape.
const near = (a, x, z, r) => Math.abs(a.x - x) <= r && Math.abs(a.z - z) <= r;
// zgrada iz simulacije za tacku mape: po id-u (gate/tower/mapId) ili najbliza iste vrste
function structAt(s, kinds, id, x, z, r = 2.5) {
  for (const st of s.structures || [])
    if (kinds.includes(st.kind) && (st.gate === id || st.tower === id || st.mapId === id || near(st, x, z, r)))
      return st;
  return null;
}
const stateOf = st => (!st ? null : st.dead || st.hp <= 0 ? 'dead' : 'alive');

export function mapMarkers(s) {
  const map = s.map || {};
  const dirLanes = s.dir?.lanes || [];
  const open = new Map(dirLanes.map(L => [L.lane.id, L]));
  const enemyBase = (kind, key) =>
    (map.lanes || []).flatMap(l => {
      const p = kind === 'iceTower' ? l.iceTower || l.barracks : l.barracks;
      if (!p) return []; // staza bez kasarne (npr. TD mapa bez portala kao zgrade)
      const L = open.get(l.id);
      // kasarna/kula koju je direktor napravio cuva `dead` i posle ciscenja liste
      const st = L?.[key] || structAt(s, [kind], null, p.x, p.z, 1.5);
      return [{ x: p.x, z: p.z, lane: l.id, state: stateOf(st) ?? (L ? 'idle' : 'closed') }];
    });
  const anyGate = (s.structures || []).some(st => st.kind === 'gate');
  // mod bez kapija i kula zamka (TD): mapa ih ima, ali ih nema ni na mini-mapi
  const C = s.mode?.castle || {};
  const gates = (C.gates === false ? [] : map.castle?.gates || []).map(g => {
    const st = structAt(s, ['gate'], g.id, g.x, g.z, Math.max(2, (g.w || 2) / 2 + 1));
    // dok simulacija nema kapije, kapija je cela; kad ih ima, nestala kapija je srusena
    const state = stateOf(st) ?? (anyGate ? 'dead' : 'alive');
    return { id: g.id, x: g.x, z: g.z, w: g.w || 3, rot: g.rot || 0, state, hp: st ? st.hp / (st.maxHp || 1) : 1 };
  });
  const towers = (C.towers === false ? [] : map.towers || []).map(t => {
    const st = structAt(s, ['tower', 'odbrana', t.kind].filter(Boolean), t.id, t.x, t.z, 1.5);
    return { id: t.id, x: t.x, z: t.z, state: stateOf(st) ?? 'alive', level: st?.level ?? t.level ?? 1 };
  });
  const shops = map.shops?.length ? map.shops.map(o => ({ x: o.x, z: o.z, kind: o.kind })) : map.shop ? [map.shop] : [];
  // predstraze i sela (buildings.js): iz simulacije, a pre partije (lobi, editor) iz mape, cele
  const VST = { alive: 'alive', burning: 'burning', destroyed: 'dead' };
  const outposts = s.outposts?.length
    ? s.outposts.map(o => ({ id: o.id, x: o.x, z: o.z, state: o.broken ? 'dead' : 'alive' }))
    : (map.outposts || []).map(o => ({ id: o.id, x: o.x, z: o.z, state: 'alive' }));
  const villages = s.villages?.length
    ? s.villages.map(v => ({ id: v.id, x: v.x, z: v.z, state: VST[v.state] ?? 'alive' }))
    : (map.villages || []).map(v => ({ id: v.id, x: v.x, z: v.z, state: 'alive' }));
  return {
    heroes: (s.heroes || []).map(h => ({
      id: h.id,
      x: h.x,
      z: h.z,
      color: h.color,
      dead: h.dead,
      area: h.area,
      mark: levelMark(h), // nepotroseni poeni talenta (zvezdica)
    })),
    bosses: (s.enemies || []).filter(e => e.boss && !e.dead).map(e => ({ x: e.x, z: e.z, area: e.area })),
    barracks: enemyBase('barracks', 'barracks'),
    ice: enemyBase('iceTower', 'tower'),
    gates,
    towers,
    outposts,
    villages,
    shops,
    well: s.well ? { x: s.well.x, z: s.well.z, hp: s.well.hp / (s.well.maxHp || 1) } : null,
    // kule igraca (TD rezim): polozaj, nivo i boja vlasnika
    td: (s.td?.towers || []).map(t => ({
      x: t.x,
      z: t.z,
      level: t.level,
      color: t.broken ? '#55545a' : (t.owner?.color ?? null),
    })),
    // TD: ulazi cudovista (otvoreni i onaj koji se otvara sledeci), za mini-mapu
    // (svi otvoreni, a od zatvorenih samo oni iz najblizeg talasa; strana sveta za oznaku uz ivicu)
    tdIn: (() => {
      const nx = s.td ? nextGates(s) : null;
      return (s.td?.lanes || [])
        .filter(L => L.from <= s.td.wave || L.from === nx?.n)
        .map(L => ({
          x: L.lane.spawn.x,
          z: L.lane.spawn.z,
          next: L.from > s.td.wave,
          side: sideOfMap(s, L.lane.spawn),
        }));
    })(),
    // opsada: ulazi aktivnih staza (sve su otvorene od pocetka), sa stranom sveta
    laneIn: s.td
      ? []
      : (s.dir?.lanes || [])
          .map(L => L.lane.spawn ?? L.lane.barracks)
          .filter(Boolean)
          .map(p => ({ x: p.x, z: p.z, side: sideOfMap(s, p) })),
  };
}

// Predmet u ponudi kule (sazeto: ime, opis i statove dopunjuje phone-view iz sadrzaja): cena, da li moze, knjiga,
// recept („iz: ...", `from` sa oznakom koje delove junak vec ima, `ready` = svi delovi su u torbi).
function offerView(s, h, id) {
  const d = s.content.item(id),
    cost = priceOf(s, h, d);
  const o = { id, cost, canAfford: h.gold >= cost, book: !!d.permanent };
  if (d.permanent) o.owned = h.books[id] || 0;
  if (d.recipe) {
    const taken = new Map();
    o.from = d.recipe.map(pid => {
      const slot = h.inv.findIndex((x, i) => x && x.id === pid && (taken.get(i) || 0) < x.n);
      if (slot >= 0) taken.set(slot, (taken.get(slot) || 0) + 1);
      return { id: pid, have: slot >= 0 };
    });
    o.ready = !!recipeSlots(h, d.recipe);
    o.canAfford = o.canAfford && o.ready;
  }
  return o;
}

// kombo za pogled: vremena u pravim sekundama
function komboFor(s, h) {
  const k = komboView(s, h);
  return k && { ...k, cd: secs(k.cd), cdMax: secs(k.cdMax) };
}

export function viewFor(s, pid) {
  const h = s?.players?.[pid];
  if (!h) return null;
  const content = s.content;
  const near = shopsInReach(s, h);
  const reach = near.length > 0;
  const q = (x, z) => [
    Math.max(0, Math.min(MINIMAP - 1, Math.floor((x / s.w) * MINIMAP))),
    Math.max(0, Math.min(MINIMAP - 1, Math.floor((z / s.h) * MINIMAP))),
  ];
  // neprijatelji: jedna tacka po polju mini-mape (horda od 400 ne pravi poruku od 400 tacaka)
  const seen = new Set(),
    enemies = [];
  let boss = null;
  const keys = [];
  for (const e of s.enemies) {
    if (e.dead || e.area !== s.area) continue;
    const p = q(e.x, e.z);
    if (e.boss) boss = [...p, e.id];
    if (e.def.tags?.includes('key')) keys.push([...p, e.id]);
    const k = p[0] * MINIMAP + p[1];
    if (!seen.has(k)) {
      seen.add(k);
      enemies.push(p);
    }
  }
  const lock = h.target ? s.byId.get(h.target) : null;
  const ph = phaseOf(s);
  const E = s.dir.event;
  return {
    t: Math.floor(realSec(s.t)),
    over: s.over,
    area: s.area,
    hero: {
      id: h.id,
      heroId: h.heroId,
      name: h.name,
      color: h.color,
      level: h.level,
      xp: Math.floor(h.xp),
      xpNext: xpToNext(s, h.level),
      gold: Math.floor(h.gold),
      hp: Math.ceil(h.hp),
      maxHp: Math.ceil(h.maxHp),
      shield: Math.ceil(h.shield),
      dead: h.dead,
      respawn: h.dead ? secs(Math.max(0, h.respawnT)) : 0,
      transformed: h.transformed,
      model: h.model,
      stats: {
        dmg: Math.round(h.dmg),
        armor: r1(h.armor),
        speed: r1(h.speed),
        atkSpeed: r1(1 / h.atkCd),
        power: r1(h.power),
      },
      books: { ...h.books },
      kills: h.kills,
      abilities: h.def.abilities.map((ab, slot) => ({
        slot,
        id: ab.id,
        name: ab.name,
        desc: ab.desc,
        cd: secs(h.cds[slot]),
        cdMax: secs(abilityCd(h, ab) * slotMod(h, slot).cd),
        ready: h.cds[slot] <= 0 && !h.dead && isOpen(h, slot),
        locked: !isOpen(h, slot),
        rank: h.tal ? h.tal.rank[slot] : null,
        ult: slot === 3,
      })),
      statuses: h.statuses.map(st => ({ id: st.id, t: secs(st.t) })),
      // parry/izmicanje/kombo (kombo.js); iskljuceno = polja nema, pogled je isti kao bez ove mogucnosti
      ...(s.kombo ? { kombo: komboFor(s, h) } : {}),
    },
    inventory: h.inv.map((it, slot) => {
      if (!it) return null;
      const d = content.item(it.id);
      return { slot, ...itemView(s, d), n: it.n, sell: sellValue(s, d), usable: !!d.use, cd: secs(it.cd) };
    }),
    // stari oblik (jedna prodavnica): ponuda svih kula u dometu, ili ponuda moda kad nijedna nije blizu
    shop: {
      inReach: reach,
      items: [...new Set(reach ? near.flatMap(sh => sh.items) : s.mode.shop.items)].map(id => {
        const d = content.item(id),
          cost = priceOf(s, h, d);
        return { ...itemView(s, d), cost, canAfford: h.gold >= cost, owned: d.permanent ? h.books[id] || 0 : 0 };
      }),
    },
    // kule-prodavnice u dometu (dugme „Prodavnica"); kupovina { kind: 'buy', item, shop: id }
    shops: near.map(sh => ({
      id: sh.id,
      kind: sh.kind,
      name: sh.name,
      far: sh.far,
      near: true,
      items: sh.items.map(id => offerView(s, h, id)),
    })),
    quick: quickSlots(s, h),
    recall: recallView(s, h),
    choice: choiceView(s, h),
    talents: talentsView(h),
    ...defensesView(s, h),
    // predstraze i kuce sela koje nisu cele [id, 1 gori | 2 ruševina] (telefon menja model u ruševinu)
    bld: [...(s.outposts || []), ...(s.houses || [])]
      .filter(d => d.state !== 'alive')
      .map(d => [d.id, d.state === 'burning' ? 1 : 2]),
    job: jobView(s, h),
    // TD rezim: talas, gradnja ispred junaka, vrste kula, kula u blizini (null u opsadi)
    td: s.td ? tdView(s, h) : null,
    mode: { difficulty: s.difficulty, modifiers: s.modifiers },
    target:
      lock && !lock.dead
        ? { id: lock.id, kind: lock.kind, hp: Math.ceil(lock.hp), maxHp: Math.ceil(lock.maxHp) }
        : null,
    minimap: {
      size: MINIMAP,
      enemies,
      boss,
      heroes: s.heroes.filter(o => !o.dead).map(o => [...q(o.x, o.z), o.color, o === h ? 1 : 0, levelMark(o)]),
      structures: s.structures.filter(o => !o.dead && s.area === 'main').map(o => [...q(o.x, o.z), o.kind]),
      well: s.area === 'main' ? q(s.well.x, s.well.z) : null,
      shop: s.area === 'main' && s.map.shop ? q(s.map.shop.x, s.map.shop.z) : null,
      // v2: vrste oznaka za citljivu mini-mapu telefona (stari kljucevi ostaju za postojece telefone)
      ...(() => {
        const mk = mapMarkers(s),
          at = (list, f) => list.filter(f).map(o => q(o.x, o.z));
        const rect = r => [...q(r[0], r[1]), ...q(r[0] + r[2], r[1] + r[3])];
        const c = s.map.castle;
        return {
          colors: s.heroes.filter(o => !o.dead).map(o => o.color),
          bosses: at(mk.bosses, b => (b.area ?? 'main') === s.area),
          barracks: at(mk.barracks, b => b.state === 'alive' || b.state === 'idle'),
          ice: at(mk.ice, b => b.state === 'alive'),
          ruins: [...at(mk.barracks, b => b.state === 'dead'), ...at(mk.ice, b => b.state === 'dead')],
          towers: mk.towers.map(t => [...q(t.x, t.z), t.state === 'alive' ? t.level : 0]),
          gates: mk.gates.map(g => [...q(g.x, g.z), g.state === 'alive' ? 1 : 0]),
          // predstraze [qx, qz, ziva 1/0], sela [qx, qz, 0 zivo / 1 gori / 2 spaljeno]
          outposts: mk.outposts.map(o => [...q(o.x, o.z), o.state === 'alive' ? 1 : 0]),
          villages: mk.villages.map(v => [...q(v.x, v.z), v.state === 'burning' ? 1 : v.state === 'dead' ? 2 : 0]),
          shops: mk.shops.map(o => q(o.x, o.z)),
          castle: c?.rect ? rect(c.rect) : null,
          rooms: (s.map.rooms || []).map(r => rect(r.rect)),
          arenas: (s.map.arenas || []).map(r => rect(r.rect)),
          // ulazi cudovista [qx, qz, strana 0..7 + 8 ako se otvara sledeci]
          ins: [...(mk.tdIn ?? []), ...(mk.laneIn ?? [])].map(o => [...q(o.x, o.z), (o.side ?? 0) + (o.next ? 8 : 0)]),
        };
      })(),
      // sve kule-prodavnice [qx, qz, vrsta, daleka 0|1], farme [qx, qz, tier, ziva 0|1], kljucne jedinice
      // (npr. ptica bosa) [qx, qz, id], teleport ploce [qx, qz], kapije [qx, qz, ziva], kule [qx, qz, nivo|0]
      shops: s.area === 'main' ? s.shops.map(sh => [...q(sh.x, sh.z), sh.kind, sh.far ? 1 : 0]) : [],
      farms: s.area === 'main' ? campsView(s, q) : [],
      keys,
      teleports: s.area === 'main' ? (s.map.teleports || []).map(p => q(p.x, p.z)) : [],
      // kule igraca (TD) [qx, qz, nivo]
      tdTowers: s.area === 'main' && s.td ? s.td.towers.map(t => [...q(t.x, t.z), t.level]) : [],
      // kapije i kule iz simulacije; dok ih simulacija nema (stara mapa), iz podataka mape (oznake iznad)
      ...(() => {
        const d = s.area === 'main' ? minimapDefenses(s, q) : { gates: [], towers: [] };
        const mk = mapMarkers(s);
        return {
          gates: d.gates.length ? d.gates : mk.gates.map(g => [...q(g.x, g.z), g.state === 'alive' ? 1 : 0]),
          towers: d.towers.length ? d.towers : mk.towers.map(t => [...q(t.x, t.z), t.state === 'alive' ? t.level : 0]),
        };
      })(),
    },
    vote: voteView(s, pid),
    wish: wishView(s),
    phase: ph ? { id: ph.id, kind: ph.kind, text: ph.text, objective: ph.objective } : null,
    event: E ? eventView(s, E) : null,
    // zivi bosovi u oblasti (traka zivota, faza, oklop); najvise 4 (dupli bosovi, vise glava)
    bosses: bossesView(s),
    well: { hp: Math.ceil(s.well.hp), maxHp: Math.ceil(s.well.maxHp) },
    kills: s.kills,
    wave: s.dir.wave,
  };
}

// Glasanje za zelju: ponuda sa brojem glasova, preostalo vreme i koliko je igraca glasalo (pid null = samo gleda).
export function voteView(s, pid) {
  const v = s.vote;
  if (!v) return null;
  const all = Object.values(v.votes);
  return {
    t: secs(Math.max(0, v.t)),
    dur: secs(v.dur),
    options: v.options.map((id, i) => {
      const w = wishDef(s, id);
      return {
        id,
        name: w.name,
        desc: w.desc,
        votes: all.filter(x => x === i).length,
        by: Object.keys(v.votes).filter(p => v.votes[p] === i),
      };
    }),
    mine: v.votes[pid] ?? null,
    voted: all.length,
    of: voters(s).length,
  };
}

// Izabrana zelja, par sekundi posle glasanja. Zelje su trajne (do kraja partije).
export function wishView(s) {
  const L = s.lastWish;
  if (!L || s.vote || s.t > L.until) return null;
  const w = wishDef(s, L.id);
  return { id: L.id, name: w.name, desc: w.desc, votes: L.votes, tied: L.tied };
}
const wishDef = (s, id) => s.mode.wishes.pool.find(x => x.id === id);

// Dogadjaj: cilj (kljuc teksta), preostalo vreme i napredak (ubistva prema cilju, ziv boss, uhvaceni).
function eventView(s, E) {
  const ev = E.def;
  const out = {
    id: ev.id,
    kind: ev.kind,
    text: ev.text,
    objective: ev.objective ?? null,
    t: secs(Math.max(0, (ev.dur || 0) - E.t)),
    kills: E.kills,
    goal: ev.goal ?? null,
    reward: ev.reward ? { gold: ev.reward.gold ?? ev.reward.alive ?? 0, item: ev.reward.item ?? null } : null,
  };
  if (ev.kind === 'guardian' || ev.kind === 'survive') {
    const b = E.boss.find(u => !u.dead);
    out.boss = b ? { hp: Math.ceil(b.hp), maxHp: Math.ceil(b.maxHp) } : null;
  }
  if (ev.kind === 'hunt') out.left = E.boss.filter(u => !u.dead).length;
  return out;
}
