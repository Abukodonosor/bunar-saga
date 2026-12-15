// Put cudovista kroz lavirint (TD mod, docs/TD-REDIZAJN.md odeljak 2): jedno zajednicko polje najkraceg puta za celu mapu
// (engine/world/td-flow.js), put svake otvorene staze i njegova duzina, i ponasanje kad slobodnog puta nema: cudoviste
// ide do prve kule na najjeftinijem putu i rusi je. Letaci ne gledaju kule. Junaci prolaze kroz kule (nav maska).
import { createFlow, tracePath, turns, BLOCK } from '../world/td-flow.js';
import { routeFor } from '../world/td.js';
import { initRoutes, applyRoutes, routeTrace, currentSeg, followSeg } from './td-route.js';
import { MASK_ENEMY } from '../world/nav.js';
import { emit, setAnim, buffSum } from './units.js';

const r1 = v => Math.round(v * 10) / 10;

// ---------------------------------------------------------------------------------------------------------------
// polje i putevi staza

export function initPath(s) {
  const T = s.td;
  T.flow = createFlow(T.grid); // zajednicko polje: poslednji deo do Bunara (posle poslednje kontrolne tacke)
  T.ver = 0; // menja se kad se promeni put (gradnja, prodaja, rusenje, popravka)
  initRoutes(s); // polja delova puta izmedju kontrolnih tacaka (td-route.js)
  for (const L of T.lanes) L.base = laneTrace(s, L).len;
}

// Cena prolaska: ziva kula je prepreka; jaca kosta vise, pa se bira najslabija. Zivot se gleda u cetvrtinama, da se
// polje ne racuna posle svakog udarca.
const tollOf = t => (t.def.trap || t.broken ? 0 : BLOCK + Math.round((t.maxHp * Math.ceil((4 * t.hp) / t.maxHp)) / 80));

// posle svake promene kule (sagradjena, unapredjena, ostecena, srusena, popravljena, uklonjena)
export function syncTower(s, t, gone = false) {
  const T = s.td,
    c = gone ? 0 : tollOf(t);
  if (c === (t.toll ?? 0)) return;
  const solid = c > 0,
    was = (t.toll ?? 0) > 0;
  t.toll = c;
  if (solid !== was) {
    if (solid) s.nav.setBlock?.(t.id, t.cells, MASK_ENEMY);
    else s.nav.clearBlock?.(t.id);
  }
  const changes = t.cells.map(i => [i, c]);
  const a = T.flow.update(changes),
    b = applyRoutes(s, changes);
  if (a || b) T.ver++;
}

// Put staze po njenim rutama (sve grane), deo po deo: { cells (svi delovi), segs: [{ id, cells, len, open, wall }],
// len (prosek ruta: cudovista se ravnomerno dele), open (sve rute slobodne), wall (polje prve kule koju bi rusili) }
function laneTrace(s, L) {
  const seen = new Map();
  let sum = 0,
    open = true,
    wall = -1;
  for (const ids of L.routes) {
    const r = routeTrace(s, ids);
    sum += r.len;
    open &&= r.open;
    for (const g of r.segs) {
      if (!seen.has(g.id)) seen.set(g.id, g);
      if (!g.open && wall < 0) wall = g.wall;
    }
  }
  const segs = [...seen.values()];
  return { segs, cells: segs.flatMap(g => g.cells), len: L.routes.length ? sum / L.routes.length : 0, open, wall };
}

// put staze (kes do sledece promene): { cells, len, open, tower (koju ce rusiti) }
export function lanePath(s, L) {
  if (L.path?.ver === s.td.ver) return L.path;
  const p = laneTrace(s, L);
  L.path = { ...p, ver: s.td.ver, tower: p.wall >= 0 ? s.td.cell.get(p.wall) : null };
  return L.path;
}
// delovi puta staze za crtanje: [{ id, len, open, tower, line: [x, z, x, z, ...] }] (tacke skretanja)
export function laneLines(s, L) {
  const p = lanePath(s, L),
    g = { w: s.td.grid.w };
  return (p.lines ??= p.segs.map(q => ({
    id: q.id,
    len: Math.round(q.len),
    open: q.open,
    tower: q.wall >= 0 ? (s.td.cell.get(q.wall) ?? null) : null,
    line: turns(g, q.cells).flatMap(([x, z]) => [r1(x), r1(z)]),
  })));
}
export const openLanes = s => s.td.lanes.filter(L => L.from <= s.td.wave + 1);

// polja puteva otvorenih staza (za pokrivenost dometa i za pitanje da li nova kula uopste menja put)
export function pathCells(s) {
  const T = s.td;
  const key = `${T.ver}:${openLanes(s).length}`;
  if (T.onPath?.key !== key) {
    const set = new Set();
    for (const L of openLanes(s)) for (const i of lanePath(s, L).cells) set.add(i);
    T.onPath = { key, set };
  }
  return T.onPath.set;
}
// koliko polja puta je u krugu r oko tacke: na zavojima lavirinta vise
export function coverAt(s, x, z, r) {
  const w = s.td.grid.w;
  let n = 0;
  for (const i of pathCells(s)) if (((i % w) + 0.5 - x) ** 2 + (Math.floor(i / w) + 0.5 - z) ** 2 <= r * r) n++;
  return n;
}

// Sta bi kula na tim poljima uradila putu: { closes: neka staza ostaje bez slobodnog puta, grow: najvece produzenje }.
// Polja van sadasnjih puteva ne menjaju nista, pa se prava proba (i vracanje) radi samo kad treba.
export function tryCells(s, cells) {
  const T = s.td,
    on = pathCells(s),
    lanes = openLanes(s);
  if (T.tried?.ver !== T.ver) T.tried = { ver: T.ver, map: new Map() };
  const key = `${cells[0]}:${cells.length}:${lanes.length}`;
  let r = T.tried.map.get(key);
  if (r) return r;
  if (!cells.some(i => on.has(i))) r = { closes: false, grow: 0 };
  else {
    const before = lanes.map(L => lanePath(s, L));
    const old = cells.map(i => [i, T.cell.get(i)?.toll ?? 0]);
    T.flow.update(cells.map(i => [i, BLOCK]));
    applyRoutes(
      s,
      cells.map(i => [i, BLOCK]),
    );
    r = { closes: false, grow: 0 };
    for (const [k, L] of lanes.entries()) {
      const p = laneTrace(s, L);
      if (!p.open) r.closes = true;
      else if (before[k].open) r.grow = Math.max(r.grow, p.len - before[k].len);
    }
    T.flow.update(old);
    applyRoutes(s, old);
  }
  T.tried.map.set(key, r);
  return r;
}

// ---------------------------------------------------------------------------------------------------------------
// kretanje i rusenje

const out = { x: 0, z: 0, stop: false };
const boxD = (t, e) => Math.hypot(Math.max(0, Math.abs(t.x - e.x) - t.r), Math.max(0, Math.abs(t.z - e.z) - t.r));
const hitReach = e => Math.min(e.r || 0.4, 0.5) + Math.max(0.5, Math.min(e.range, 5));

// prva kula na putu od polja i (kes po polju do sledece promene puta)
function siegeAt(s, i) {
  const T = s.td;
  if (T.siege?.ver !== T.ver) T.siege = { ver: T.ver, map: new Map() };
  let t = T.siege.map.get(i);
  if (t === undefined) {
    const p = tracePath(T.flow, i);
    t = p.wall >= 0 ? T.cell.get(p.wall) : null;
    for (const c of p.cells) T.siege.map.set(c, t);
  }
  return t;
}

// s.hooks.steer (ai.js, jedinice sa e.td): smer po zajednickom polju; { stop } = stoji i rusi kulu pred sobom.
export function steer(s, e) {
  const st = e.td,
    T = s.td;
  if (!st || !T) return null;
  out.stop = false;
  st.hit = null;
  if (e.fly) {
    // letac prati puteve mape preko svih kula i zidova
    st.pts ||= routeFor(s.map, T.lanes[st.lane]?.lane.id, st.k ?? 0).points;
    st.wp ??= 0;
    let p = st.pts[st.wp];
    // posle poslednje tacke (5 polja od Bunara) pravo na Bunar
    while (p && (p[0] - e.x) ** 2 + (p[1] - e.z) ** 2 < 2.25) p = st.pts[++st.wp];
    const tx = p ? p[0] : s.well.x,
      tz = p ? p[1] : s.well.z,
      l = Math.hypot(tx - e.x, tz - e.z) || 1;
    out.x = (tx - e.x) / l;
    out.z = (tz - e.z) / l;
    return out;
  }
  // ruta: deo po deo izmedju kontrolnih tacaka, u koridoru dela (td-route.js); zatvoren deo = rusi kulu
  const seg = currentSeg(s, e);
  if (seg !== null) {
    const r = followSeg(s, e, seg);
    if (r && r.wall !== undefined) {
      const t = T.cell.get(r.wall);
      if (t && boxD(t, e) <= hitReach(e)) {
        st.hit = t;
        out.x = out.z = 0;
        out.stop = true;
        return out;
      }
      if (t) {
        const l = Math.hypot(t.x - e.x, t.z - e.z) || 1;
        out.x = (t.x - e.x) / l;
        out.z = (t.z - e.z) / l;
        return out;
      }
    } else if (r) {
      st.dx = r.x; // smer kretanja: guzva se meri ispred (td-crowd.js)
      st.dz = r.z;
      return r;
    }
  }
  const i = Math.floor(e.z) * T.grid.w + Math.floor(e.x);
  if (!Number.isFinite(T.flow.dist[i])) return null; // gurnuto van poda: obicno polje bunara
  if (!T.flow.isOpen(i)) {
    const t = siegeAt(s, i);
    if (t && boxD(t, e) <= hitReach(e)) {
      st.hit = t;
      out.x = out.z = 0;
      out.stop = true;
      return out;
    }
  }
  return s.nav.dirToWell(T.flow, e.x, e.z, out);
}

// Posle kretanja: udari kulu koja zatvara put, ili onu o koju je cudoviste zapelo dok juri junaka (junak prolazi i
// stoji izmedju kula, cudovista ne). hurt = hurtTower iz td-towers.js.
export function tdSiege(s, e, px, pz, dt, hurt) {
  const st = e.td;
  if (!st || e.dead || e.fly) return;
  let t = st.hit;
  if (!t) {
    const still = (e.x - px) ** 2 + (e.z - pz) ** 2 < 1e-4 && !e.root && !e.stun && !(e.holdT > 0);
    const foe = e.aggro ? s.byId.get(e.aggro) : null;
    const busy = foe && Math.hypot(foe.x - e.x, foe.z - e.z) <= e.range + e.r + foe.r + 0.05;
    st.stuck = still && !busy ? (st.stuck || 0) + dt : 0;
    if (st.stuck < (foe ? 0.5 : 2.5)) return;
    let bd = 0.6;
    for (const q of s.td.towers) {
      const d = q.toll > 0 ? boxD(q, e) - Math.min(e.r || 0.4, 0.5) : Infinity;
      if (d < bd) ((bd = d), (t = q));
    }
  }
  if (!t || t.broken || e.atkT > 0) return;
  e.atkT = e.atkCd / (1 + buffSum(e, 'atkSpeed'));
  e.face = Math.atan2(t.z - e.z, t.x - e.x);
  setAnim(e, 'attack', Math.min(0.5, e.atkT));
  hurt(s, t, e.dmg * (1 + buffSum(e, 'dmg')), e);
}

// Dogadjaj kad se put neke staze zatvori ili otvori (natpis, crvena linija); zove se svakih nekoliko koraka.
export function watchPaths(s) {
  const T = s.td;
  if (T.watched === T.ver) return;
  T.watched = T.ver;
  const shut = openLanes(s).filter(L => !lanePath(s, L).open);
  if (!!shut.length === !!T.shut) return;
  T.shut = shut.length > 0;
  const t = shut[0] && lanePath(s, shut[0]).tower;
  emit(s, { e: 'maze', kind: T.shut ? 'closed' : 'opened', id: t?.id ?? null, tower: t?.kind ?? null });
}
