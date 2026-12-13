// TD rezim (docs/TD-REDIZAJN.md i docs/ENGINE.md, odeljak 8): faza `maze` moda, podaci u `mode.td`. Staze i njihovo
// otvaranje, talasi po rutama (racvanje po indeksu cudovista), gradnja, unapredjenje, popravka i prodaja kula, curenje
// do bunara. Kule u borbi su u td-towers.js. Dogadjaji su { e: 'maze', kind: 'build' | 'sell' | 'upgrade' | 'repair' |
// 'broken' | 'charge' | 'income' | 'leak' | 'cleared' | 'open' | 'reroute', ... }.
// Dve vrste mapa: zajednicka (map.build: svako gradi uz sve puteve, put je slobodan) i stara sa zonama po igracu.
// Sve je deterministicko (redosled, s.rng), kao i ostatak simulacije.
import { createTdGrid, canBuildCells, routeField, laneDeny, laneCorridors, routeFor } from '../world/td.js';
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
} from './td-towers.js';

export { tickTdTowers, chargeTowers, TD_EFFECTS } from './td-towers.js';
// maska dinamicke prepreke (nav.setBlock): kula zaustavlja neprijatelje, junaci prolaze (nikad nisu zarobljeni)
const MASK_ENEMY = 1;
const OK = { ok: true };
const r1 = v => Math.round(v * 10) / 10;

const cfg = s => s.mode.td || {};
const buildCfg = s => cfg(s).build || {};
const size = s => buildCfg(s).size ?? 2;
const reach = s => buildCfg(s).reach ?? 3.5;
const shared = s => !!s.map.build;
const heroLane = (s, h) => (Number.isInteger(h.tdLane) ? s.td.lanes[h.tdLane] : null);
const typeOf = (s, id) => (cfg(s).towers || []).find(t => t.id === id) || null;

// ---------------------------------------------------------------------------------------------------------------
// pocetak: staze, mreza gradnje, polja puteva

// Aktivne staze: staza ciji je `owner` slot junaka pripada tom junaku; junak bez svoje staze dobija sledecu slobodnu
// po `order`; dok je staza manje od `lanes.min`, dodaju se staze bez vlasnika (zajednicke: svako sme da gradi).
function pickLanes(s) {
  if (shared(s)) return sharedLanes(s);
  const L = cfg(s).lanes || {},
    max = Math.min(L.max ?? 8, 8),
    min = Math.min(L.min ?? 2, max);
  const all = (s.map.lanes || []).filter(l => l.spawn && l.path);
  const byOrder = [...all].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const out = [],
    used = new Set();
  const take = (lane, owner) => {
    used.add(lane);
    out.push({ lane, owner });
  };
  for (const h of s.heroes) {
    if (out.length >= max) break;
    const lane = all.find(l => l.owner === h.slot && !used.has(l));
    if (lane) take(lane, h);
  }
  for (const h of s.heroes) {
    if (out.length >= max || out.some(o => o.owner === h)) continue;
    const lane = byOrder.find(l => !used.has(l));
    if (lane) take(lane, h);
  }
  while (out.length < min) {
    const lane = byOrder.find(l => !used.has(l));
    if (!lane) break;
    take(lane, null);
  }
  return out;
}

// Zajednicka mapa: staze nemaju vlasnika; `lanes.open` = [{ wave, n: [broj staza za 1..8 igraca] }], redom po `order`.
// `from` je talas u kom staza prvi put salje cudovista.
function sharedLanes(s) {
  const rows = cfg(s).lanes?.open || [{ wave: 1, n: [1, 2, 3, 4, 5, 6, 7, 8] }],
    k = Math.min(8, Math.max(1, s.heroes.length)) - 1;
  const byOrder = [...(s.map.lanes || [])].filter(l => l.spawn && l.path).sort((a, b) => a.order - b.order);
  const out = [];
  for (const row of rows)
    while (out.length < Math.min(row.n[k], byOrder.length))
      out.push({ lane: byOrder[out.length], owner: null, from: row.wave });
  return out;
}
// staze koje salju cudovista u talasu n
const lanesAt = (s, n) => s.td.lanes.filter(L => L.from <= n);

// najvise kula celog tima (stara mapa: bez granice)
export const towerCap = s => {
  const M = buildCfg(s).max;
  return M ? M.base + M.perPlayer * Math.max(1, s.heroes.length) : Infinity;
};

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
    ver: 0, // menja se sa svakom gradnjom/prodajom (kes provere gradnje)
    global: null,
    preview: new Map(),
    can: new Map(), // kes provere puta po polju (pregled), vazi za verziju `canVer`
    canVer: -1,
  };
  s.td = T;
  s.enemyMask = MASK_ENEMY;
  s.hooks.steer = steer;
  s.hooks.guard = guardHook;
  s.hooks.guardOpen = guardOpen;
  for (const [idx, { lane, owner, from = 1 }] of pickLanes(s).entries()) {
    const { routes, deny } = (shared(s) ? laneCorridors : laneDeny)(s.map, grid, lane.id);
    T.lanes.push({
      idx,
      lane,
      owner,
      from,
      routes,
      deny,
      fields: routes.map(() => null),
      ver: 0,
      k: 0,
      queue: [],
      spawn: Math.floor(lane.spawn.z) * grid.w + Math.floor(lane.spawn.x),
    });
    if (owner) owner.tdLane = idx;
  }
  // zona polja (slot vlasnika + 1) -> aktivna staza; zajednicka mapa ima jednu zonu bez vlasnika
  if (shared(s)) T.zoneLane = new Map([[1, { idx: -1, owner: null }]]);
  else T.zoneLane = new Map(T.lanes.map(L => [(Number.isInteger(L.lane.owner) ? L.lane.owner : 7) + 1, L]));
  // junak krece iz svoje sobe (pocetna tacka slota staze)
  for (const L of T.lanes) {
    const h = L.owner,
      st = (s.map.starts || []).find(p => p.slot === L.lane.owner);
    if (h && st) ((h.x = st.x), (h.z = st.z));
  }
  // direktor (bot, mini-mapa) vidi aktivne staze kao i u opsadi
  if (s.dir) s.dir.lanes = T.lanes.map(L => ({ lane: L.lane, barracks: null, tower: null }));
  for (const L of T.lanes) for (let r = 0; r < L.routes.length; r++) fieldOf(s, L, r);
  globalField(s);
  announceOpen(s, 1);
}

// najava staza koje se otvaraju u talasu n (mini-mapa, natpis)
function announceOpen(s, n) {
  for (const L of s.td.lanes)
    if (L.from === n)
      emit(s, { e: 'maze', kind: 'open', lane: L.lane.id, n, px: r1(L.lane.spawn.x), pz: r1(L.lane.spawn.z) });
}

// Junak koji udje usred partije: dobija svoju stazu ako je zona njegovog slota jos slobodna (talasi od sledeceg),
// inace pomaze (gradi samo na zajednickim stazama).
export function tdJoin(s, h) {
  const T = s.td;
  if (!T || shared(s) || T.lanes.some(L => L.owner === h)) return;
  const free = T.lanes.find(L => !L.owner && L.lane.owner === h.slot);
  if (free) ((free.owner = h), (h.tdLane = free.idx));
}

// Polje rute r staze L (kes po verziji staze); open = sa spawn-a se stize do bunara ovom granom.
function fieldOf(s, L, r) {
  let F = L.fields[r];
  if (!F || F.ver !== L.ver) {
    const f = routeField(s.td.grid, L.deny[r]);
    F = L.fields[r] = { f, ver: L.ver, open: Number.isFinite(f.dist[L.spawn]) };
  }
  return F;
}

function globalField(s) {
  const T = s.td;
  if (!T.global || T.global.ver !== T.ver) T.global = { f: routeField(T.grid, null), ver: T.ver };
  return T.global.f;
}

// Smer cudovista TD talasa (s.hooks.steer, zove ga ai.js umesto flow field-a bunara): polje njegove rute; kad je
// ruta zatvorena, prelazi na sledecu otvorenu granu iste staze; kad je cudoviste van svoje rute (gurnuto, skok) ili
// su sve rute zatvorene, ide najkracim putem do bunara (pravilo gradnje garantuje da on postoji).
const dirOut = { x: 0, z: 0 };
export function steer(s, e) {
  const st = e.td,
    T = s.td;
  if (!st || !T) return null;
  const L = T.lanes[st.lane];
  // letac prati tacke svoje rute (preko kula i zidova), da prodje kroz sobu igraca kao i ostali
  if (e.fly) {
    st.pts ||= routeFor(s.map, L?.lane.id, st.k ?? 0).points;
    st.wp ??= 0;
    let p = st.pts[st.wp];
    while (p && st.wp < st.pts.length - 1 && (p[0] - e.x) ** 2 + (p[1] - e.z) ** 2 < 2.25) p = st.pts[++st.wp];
    const tx = p ? p[0] : s.well.x,
      tz = p ? p[1] : s.well.z,
      l = Math.hypot(tx - e.x, tz - e.z) || 1;
    dirOut.x = (tx - e.x) / l;
    dirOut.z = (tz - e.z) / l;
    return dirOut;
  }
  let f = null;
  if (L) {
    let F = fieldOf(s, L, st.route);
    if (!F.open)
      for (let k = 1; k < L.routes.length; k++) {
        const r = (st.route + k) % L.routes.length,
          G = fieldOf(s, L, r);
        if (G.open) {
          emit(s, { e: 'maze', kind: 'reroute', id: e.id, lane: L.lane.id, from: st.route, to: r });
          st.route = r;
          F = G;
          break;
        }
      }
    if (F.open) f = F.f;
  }
  const i = Math.floor(e.z) * T.grid.w + Math.floor(e.x);
  if (!f || !Number.isFinite(f.dist[i])) f = globalField(s);
  return s.nav.dirToWell(f, e.x, e.z, dirOut);
}

// ---------------------------------------------------------------------------------------------------------------
// talasi

function waveScale(s, w) {
  const W = cfg(s).waves || {},
    g = W.growth || {};
  return {
    hp: (1 + (g.hp || 0) * w) * lateHp(s, w) * (1 + ((W.team || 0) * (s.heroes.length - 1) * w) / 10),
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
    out.push({ kind: sup, boss: false, super: true, hp: S.superHp, route: n % L.routes.length });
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

// Pravila koja ne zavise od cudovista: domet, zona, put, vlasnik, slobodno, ne zatvara sve puteve. Zamka (def.trap) ide
// samo NA put i nije prepreka; ostale kule samo PORED puta (zajednicka mapa).
// Vraca { ok } ili { ok: false, reason: 'far' | 'bounds' | 'zone' | 'path' | 'offPath' | 'owner' | 'occupied' | 'blocks' }.
function spotRules(s, h, cx, cz, def = null, occupied = []) {
  const T = s.td,
    g = T.grid,
    c = centerOf(s, cx, cz),
    trap = !!def?.trap;
  if ((c.x - h.x) ** 2 + (c.z - h.z) ** 2 > reach(s) ** 2) return fail('far');
  const cells = footprint(s, cx, cz);
  let L = null,
    onPath = 0;
  for (const [x, z] of cells) {
    if (x < 0 || z < 0 || x >= g.w || z >= g.h) return fail('bounds');
    const i = z * g.w + x,
      zl = T.zoneLane.get(g.zone[i]);
    if (!zl || (L && zl !== L)) return fail('zone');
    L = zl;
    if (g.path?.[i]) onPath++;
  }
  if (L.owner && L.owner !== h) return fail('owner');
  for (const [x, z] of cells) if (T.cell.has(z * g.w + x)) return fail('occupied');
  if (trap) return g.path && onPath < cells.length ? fail('offPath') : OK;
  if (onPath) return fail('path');
  if (occupied.length) return canBuildCells(g, cells, { occupied });
  // bez cudovista (pregled): BFS se kesira po polju dok se mreza ne promeni (vise junaka, 60 frejmova u sekundi)
  if (T.canVer !== T.ver) ((T.canVer = T.ver), T.can.clear());
  const key = cz * g.w + cx;
  let r = T.can.get(key);
  if (!r) T.can.set(key, (r = canBuildCells(g, cells)));
  return r;
}

// Ogranicenja koja ne zavise od mesta: broj kula tima, broj te vrste po igracu, nivo junaka.
function typeRules(s, h, def) {
  if (s.td.towers.length >= towerCap(s)) return fail('limit');
  if (def.heroLevel && h.level < def.heroLevel) return fail('heroLevel');
  if (def.limit && s.td.towers.filter(t => t.def === def && t.owner === h).length >= def.limit)
    return fail('limitType');
  return OK;
}

// Polja ispod zivih cudovista na zemlji (gradnja ne sme da zazida cudoviste).
function mobCells(s) {
  const g = s.td.grid,
    out = [];
  for (const e of s.enemies)
    if (!e.dead && !e.fly && e.area === 'main') {
      const cx = Math.floor(e.x),
        cz = Math.floor(e.z);
      if (cx >= 0 && cz >= 0 && cx < g.w && cz < g.h) out.push(cz * g.w + cx);
    }
  return out;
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

// Pregled za telefon i ekran (bez cudovista; kes po polju i verziji mreze, pa ~10 pogleda u sekundi ne trosi BFS).
// Vrsta je ona koju je junak izabrao (h.tdPick, komanda `pick`), pa pregled zna domet i da li je to zamka.
export function buildPreview(s, h, spot = frontSpot(s, h)) {
  const T = s.td;
  if (!T) return null;
  const def = typeOf(s, h.tdPick);
  const key = `${spot.cx},${spot.cz},${T.ver},${h.tdPick ?? ''}`;
  let c = T.preview.get(h.id);
  if (!c || c.key !== key || c.hx !== Math.round(h.x * 2) || c.hz !== Math.round(h.z * 2)) {
    const r = spotRules(s, h, spot.cx, spot.cz, def);
    const range = def ? def.levels[0].range : 0;
    c = {
      key,
      hx: Math.round(h.x * 2),
      hz: Math.round(h.z * 2),
      res: { ...spot, ok: r.ok, reason: r.reason ?? null, range },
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
  const r = spotRules(s, h, cx, cz, def, def.trap ? [] : mobCells(s));
  if (!r.ok) return r;
  const cost = priceFor(s, h, def, def.levels[0].cost);
  if (h.gold < cost) return fail('noGold');
  h.gold -= cost;
  const g = T.grid,
    cells = footprint(s, cx, cz).map(([x, z]) => z * g.w + x),
    c = centerOf(s, cx, cz),
    L = T.zoneLane.get(g.zone[cells[0]]);
  if (!def.trap) for (const i of cells) g.blocked[i] = 1;
  const t = {
    id: `td-${T.nextId++}`,
    uid: s.nextId++, // broj za snimke telefona (id je niska zbog komandi)
    type: 'tower',
    kind: def.id,
    def,
    side: 0,
    area: 'main',
    owner: h,
    lane: L.idx,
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
  if (!def.trap) s.nav.setBlock?.(t.id, cells, MASK_ENEMY);
  changed(s, L);
  emit(s, { e: 'maze', kind: 'build', id: t.id, tower: def.id, level: 1, hero: h.id, x: t.x, z: t.z, cost });
  return { ok: true, id: t.id };
}

function changed(s, L) {
  s.td.ver++;
  if (L && L.idx >= 0) L.ver++; // zajednicka mapa: kule ne stoje na putu, pa rute ostaju iste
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
// prodaje graditelj; svako kad graditelja vise nema ili je staza stare mape zajednicka
const canSell = (s, h, t) => t.owner === h || !s.heroes.includes(t.owner) || (!shared(s) && !s.td.lanes[t.lane]?.owner);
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
  if (h.gold < c) return fail('noGold');
  h.gold -= c;
  t.hp = t.maxHp;
  t.broken = false;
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
  for (const i of t.cells) {
    if (!t.def.trap) T.grid.blocked[i] = 0;
    T.cell.delete(i);
  }
  if (!t.def.trap) s.nav.clearBlock?.(t.id);
  dropPets(t);
  t.dead = true;
  T.towers.splice(T.towers.indexOf(t), 1);
  T.byId.delete(t.id);
  changed(s, T.zoneLane.get(T.grid.zone[t.cells[0]]));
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
  const L = heroLane(s, h);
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
    lane: L ? { id: L.lane.id, color: L.lane.color ?? null } : null,
    towers: T.towers.length,
    cap: Number.isFinite(cap) ? cap : null,
    mine: T.towers.filter(x => x.owner === h).length,
    pick: h.tdPick ?? null,
    spot: spot ? { ...spot } : null,
    types: (cfg(s).towers || []).map(d => {
      const cost = priceFor(s, h, d, d.levels[0].cost),
        why = typeRules(s, h, d).reason ?? null;
      return { id: d.id, name: d.name, cat: d.cat, cost, can: !why && h.gold >= cost, why };
    }),
    here: t && !h.dead ? towerView(s, h, t) : null,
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
    mine: t.owner === h,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// za botove: mesta za kule duz puteva staze (sa strane puta, u zoni staze), redom od sobe igraca ka izlazu

// Zajednicka mapa: najbolja su mesta odakle kula srednjeg dometa pokriva najvise puteva otvorenih staza (racvanja i
// spajanja), a blize Bunaru pre daljih (da tim ostane na okupu). `trap` = mesta na putu. Kes do otvaranja sledece staze.
export function sharedCandidates(s, trap = false) {
  const T = s.td,
    g = T.grid,
    n = size(s),
    lanes = lanesAt(s, T.wave + 1);
  const key = `${lanes.length}${trap ? 't' : ''}`;
  T.cands ||= new Map();
  if (T.cands.has(key)) return T.cands.get(key);
  const pts = [];
  for (const L of lanes)
    for (let r = 0; r < L.routes.length; r++) {
      const line = routeFor(s.map, L.lane.id, r).points;
      for (let k = 0; k + 1 < line.length; k++) {
        const [a, b] = [line[k], line[k + 1]],
          len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let d = 0; d < len; d += 2) pts.push([a[0] + ((b[0] - a[0]) * d) / len, a[1] + ((b[1] - a[1]) * d) / len]);
      }
    }
  const out = [],
    R = trap ? 1.6 : 6;
  for (let cz = 0; cz + n <= g.h; cz += n)
    for (let cx = 0; cx + n <= g.w; cx += n) {
      const cells = footprint(s, cx, cz).map(([x, z]) => z * g.w + x);
      if (!cells.every(i => g.zone[i] && !!g.path?.[i] === trap)) continue;
      const x = cx + n / 2,
        z = cz + n / 2;
      let score = 0;
      for (const [px, pz] of pts) if ((px - x) ** 2 + (pz - z) ** 2 <= R * R) score++;
      if (score) out.push({ cx, cz, x, z, score: score - Math.hypot(x - s.well.x, z - s.well.z) * (trap ? 0.2 : 0.6) });
    }
  out.sort((a, b) => b.score - a.score || a.cz - b.cz || a.cx - b.cx);
  T.cands.set(key, out);
  return out;
}

export function tdCandidates(s, L) {
  if (L.cands) return L.cands;
  const T = s.td,
    g = T.grid,
    n = size(s),
    zone = (Number.isInteger(L.lane.owner) ? L.lane.owner : 7) + 1;
  const seen = new Set(),
    out = [];
  const st = (s.map.starts || []).find(p => p.slot === L.lane.owner) || L.lane.spawn;
  for (const p of (s.map.paths || []).filter(q => q.lane === L.lane.id))
    for (let k = 0; k + 1 < p.points.length; k++) {
      const [x0, z0] = p.points[k],
        [x1, z1] = p.points[k + 1],
        len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 1e-6) continue;
      const nx = -(z1 - z0) / len,
        nz = (x1 - x0) / len;
      for (let d = 0; d <= len; d += n + 1)
        for (const off of [3, -3]) {
          const cx = Math.round(x0 + ((x1 - x0) * d) / len + nx * off - n / 2),
            cz = Math.round(z0 + ((z1 - z0) * d) / len + nz * off - n / 2),
            key = cz * g.w + cx;
          if (seen.has(key)) continue;
          seen.add(key);
          if (
            footprint(s, cx, cz).every(
              ([x, z]) => x >= 0 && z >= 0 && x < g.w && z < g.h && g.zone[z * g.w + x] === zone,
            )
          )
            out.push({ cx, cz, x: cx + n / 2, z: cz + n / 2 });
        }
    }
  out.sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z));
  L.cands = out;
  return out;
}

// Staza na kojoj bot gradi: svoja, ili zajednicka sa najmanje kula; null = nema gde.
export function tdBotLane(s, h) {
  const T = s.td;
  if (!T) return null;
  if (Number.isInteger(h.tdLane)) return T.lanes[h.tdLane];
  const shared = T.lanes.filter(L => !L.owner);
  if (!shared.length) return null;
  const n = L => T.towers.filter(t => t.lane === L.idx).length;
  return shared.reduce((a, b) => (n(b) < n(a) ? b : a));
}

export const tdTypes = s => cfg(s).towers || [];
export const isShared = shared;
export const costFor = (s, h, def) => priceFor(s, h, def, def.levels[0].cost);
export const canPlaceType = (s, h, def) => typeRules(s, h, def).ok;
export { needsBranch, maxLevel, upCost, repairCost };
