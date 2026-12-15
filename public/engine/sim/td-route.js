// Put cudovista po ruti i kontrolnim tackama (TD mod, docs/TD-REDIZAJN.md odeljak 2.0). CISTO i deterministicki.
// - Ruta je niz delova puta mape (`paths`); kraj svakog dela je kontrolna tacka. Cudoviste ih prolazi redom i u
//   svakom delu trazi put samo kroz KORIDOR tog dela (polja do CORRIDOR od linije dela i krug oko obe tacke), pa
//   lavirint izmedju dve tacke ne moze da se zaobidje drugim prstenom ili zrakom.
// - Polje dela je isto polje najkraceg puta kao za Bunar (td-flow.js), ali na isecku mape oko koridora i sa ciljem
//   na sledecoj tacki; posle gradnje se racuna samo izmenjeni deo, i samo u poljima ciji isecak sadrzi to polje.
// - Histereza: cudoviste pamti svoj put (niz polja) i drzi ga dok vazi; novi uzima kad je stari zatvoren, kad je
//   gurnuto daleko od njega ili kad je novi kraci za bar SWITCH.
// - Lutalica (samo u guzvi, td-crowd.js) ide slobodnim poljem dela, bez koridora.
import { createFlow, tracePath } from '../world/td-flow.js';

export const CORRIDOR = 8; // polja od linije dela: koridor je sirok 16 (pod od 12 i ivica)
export const NODE_R = 4; // krug oko kontrolnih tacaka koji pripada koridoru
export const ARRIVE = 2.5; // ovoliko blizu tacke = prosao je
export const SWITCH = 0.82; // novi put se uzima tek kad je bar 18% kraci od zapamcenog
export const OFF_PATH = 2.5; // gurnuto dalje od svog puta: trazi novi
const MARGIN = CORRIDOR + 2;

const segD2 = (x, z, a, b) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    l = dx * dx + dz * dz,
    t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0;
  return (x - a[0] - t * dx) ** 2 + (z - a[1] - t * dz) ** 2;
};
const nearLine = (pts, x, z, r) => {
  for (let k = 0; k + 1 < pts.length; k++) if (segD2(x, z, pts[k], pts[k + 1]) <= r * r) return true;
  return false;
};

// Polje jednog dela puta na isecku mape. free = bez koridora (lutalice), preko cele mape.
function makeField(g, path, free) {
  const pts = path.points,
    end = pts[pts.length - 1];
  let ox = 0,
    oz = 0,
    w = g.w,
    h = g.h;
  if (!free) {
    const xs = pts.map(p => p[0]),
      zs = pts.map(p => p[1]);
    ox = Math.max(0, Math.floor(Math.min(...xs) - MARGIN));
    oz = Math.max(0, Math.floor(Math.min(...zs) - MARGIN));
    w = Math.min(g.w, Math.ceil(Math.max(...xs) + MARGIN)) - ox;
    h = Math.min(g.h, Math.ceil(Math.max(...zs) + MARGIN)) - oz;
  }
  const walk = new Uint8Array(w * h),
    level = new Uint8Array(w * h);
  for (let z = 0; z < h; z++)
    for (let x = 0; x < w; x++) {
      const i = (z + oz) * g.w + x + ox,
        j = z * w + x;
      level[j] = g.level[i];
      if (!g.walk[i]) continue;
      const cx = x + ox + 0.5,
        cz = z + oz + 0.5;
      const inside =
        free ||
        nearLine(pts, cx, cz, CORRIDOR) ||
        (cx - pts[0][0]) ** 2 + (cz - pts[0][1]) ** 2 <= NODE_R * NODE_R ||
        (cx - end[0]) ** 2 + (cz - end[1]) ** 2 <= NODE_R * NODE_R;
      if (inside) walk[j] = 1;
    }
  const flow = createFlow({ w, h, walk, level, well: { x: end[0] - ox, z: end[1] - oz } });
  return {
    id: path.id,
    free,
    ox,
    oz,
    w,
    h,
    tx: end[0],
    tz: end[1],
    start: pts[0],
    flow,
    ver: 0,
    // indeks polja mape -> indeks u isecku (-1 = van isecka)
    local(i) {
      const x = (i % g.w) - ox,
        z = Math.floor(i / g.w) - oz;
      return x < 0 || z < 0 || x >= w || z >= h ? -1 : z * w + x;
    },
    world: j => (Math.floor(j / w) + oz) * g.w + (j % w) + ox,
    // izmene cena (polja mape): samo one u isecku
    apply(changes) {
      const loc = [];
      for (const [i, c] of changes) {
        const j = this.local(i);
        if (j >= 0) loc.push([j, c]);
      }
      if (loc.length && flow.update(loc)) return (this.ver++, true);
      return false;
    },
  };
}

// T.routes: { byId (deo puta), fields (kes polja: id -> polje), free (kes slobodnih polja, najvise FREE_KEEP) }
const FREE_KEEP = 8;
export function initRoutes(s) {
  const T = s.td;
  T.routes = { byId: new Map((s.map.paths ?? []).map(p => [p.id, p])), fields: new Map(), free: new Map() };
}

// polje dela puta (pravi se kad zatreba i odmah dobija cene postojecih kula)
export function segField(s, id, free = false) {
  const R = s.td.routes,
    cache = free ? R.free : R.fields;
  let f = cache.get(id);
  if (f) {
    if (free) (cache.delete(id), cache.set(id, f)); // poslednje korisceno ide na kraj
    return f;
  }
  const p = R.byId.get(id);
  if (!p) return null;
  f = makeField(s.td.grid, p, free);
  const tolls = [];
  for (const t of s.td.towers) if (t.toll) for (const i of t.cells) tolls.push([i, t.toll]);
  if (tolls.length) f.apply(tolls);
  f.ver = 0;
  cache.set(id, f);
  if (free && cache.size > FREE_KEEP) cache.delete(cache.keys().next().value);
  return f;
}

// posle promene kule: sva polja delova koja sadrze ta polja; true = neko se promenilo
export function applyRoutes(s, changes) {
  const R = s.td.routes;
  if (!R) return false;
  let any = false;
  for (const f of R.fields.values()) any = f.apply(changes) || any;
  for (const f of R.free.values()) any = f.apply(changes) || any;
  return any;
}

// put dela od tacke (x, z): { cells (polja mape), len, open, wall (polje mape ili -1) }
export function segTrace(f, x, z) {
  const li = localAt(f, x, z);
  if (li < 0 || !f.flow.reaches(li)) return { cells: [], len: Infinity, open: false, wall: -1 };
  const p = tracePath(f.flow, li);
  return {
    cells: p.cells.map(c => f.world(c)),
    len: p.len,
    open: p.open,
    wall: p.wall >= 0 ? f.world(p.wall) : -1,
  };
}
export const localAt = (f, x, z) => {
  const cx = Math.floor(x) - f.ox,
    cz = Math.floor(z) - f.oz;
  return cx < 0 || cz < 0 || cx >= f.w || cz >= f.h ? -1 : cz * f.w + cx;
};

// ---------------------------------------------------------------------------------------------------------------
// kretanje: ruta, kontrolne tacke, zapamcen put

const out = { x: 0, z: 0 };
const cellX = (s, i) => (i % s.td.grid.w) + 0.5,
  cellZ = (s, i) => Math.floor(i / s.td.grid.w) + 0.5;

// trenutni deo rute cudovista (posle prolaska tacke prelazi na sledeci); null = ruta je gotova (dalje do Bunara)
export function currentSeg(s, e) {
  const st = e.td,
    route = s.td.lanes[st.lane]?.routes[st.route] ?? [];
  st.seg ??= 0;
  while (st.seg < route.length) {
    const p = s.td.routes.byId.get(route[st.seg]);
    const end = p?.points[p.points.length - 1];
    if (!end || (end[0] - e.x) ** 2 + (end[1] - e.z) ** 2 > ARRIVE * ARRIVE) break;
    st.seg++;
    st.path = null; // novi deo: nov put
    // tacka zasvetli dok talas prolazi (veliki ekran, mini-mapa, telefon)
    (s.td.cpT ??= new Map()).set(`${end[0]},${end[1]}`, s.t ?? 0);
  }
  return st.seg < route.length ? route[st.seg] : null;
}

const pathLen = (s, cells, from) => {
  let len = 0;
  for (let k = from; k + 1 < cells.length; k++) {
    const a = cells[k],
      b = cells[k + 1];
    len += a % s.td.grid.w !== b % s.td.grid.w && Math.floor(a / s.td.grid.w) !== Math.floor(b / s.td.grid.w) ? 1.5 : 1;
  }
  return len;
};

// Smer po zapamcenom putu u delu `id`. Vraca { x, z } ili { wall: polje mape } kad je deo zatvoren i cudoviste je
// stiglo do kule koju treba rusiti, ili null kad ne zna kuda (van isecka).
export function followSeg(s, e, id) {
  const st = e.td,
    f = segField(s, id, !!st.stray);
  if (!f) return null;
  const li = localAt(f, e.x, e.z);
  if (li < 0 || !Number.isFinite(f.flow.cost[li]) || !f.flow.reaches(li)) {
    // izvan koridora (guranje): slobodno polje istog dela ga vraca
    if (!st.stray) {
      const g = segField(s, id, true),
        gi = localAt(g, e.x, e.z);
      if (gi >= 0 && g.flow.reaches(gi)) return plan(s, e, g, true);
    }
    return null;
  }
  return plan(s, e, f, false);
}

function plan(s, e, f, temp) {
  const st = e.td;
  let p = st.path;
  // novi put: nema ga, drugo polje, ili se polje promenilo pa stari vise ne vazi / novi je mnogo kraci
  if (!p || p.f !== f.id + (f.free ? '*' : '') || temp) p = null;
  else if (p.ver !== f.ver) {
    const blocked = p.cells.some((i, k) => k >= p.k && f.flow.toll[f.local(i)] > 0),
      li = localAt(f, e.x, e.z),
      fresh = li >= 0 ? f.flow.cost[li] / 2 : Infinity,
      own = pathLen(s, p.cells, p.k);
    if (blocked || (p.open && fresh < own * SWITCH) || (!p.open && f.flow.isOpen(li))) p = null;
    else p.ver = f.ver;
  }
  if (p) {
    // napredak po putu; gurnut daleko od puta trazi novi
    const d = k => (cellX(s, p.cells[k]) - e.x) ** 2 + (cellZ(s, p.cells[k]) - e.z) ** 2;
    for (let n = 0; n < 6 && p.k + 1 < p.cells.length && d(p.k + 1) <= d(p.k); n++) p.k++;
    if (d(p.k) > OFF_PATH * OFF_PATH) p = null;
  }
  if (!p) {
    const t = segTrace(f, e.x, e.z);
    p = { f: f.id + (f.free ? '*' : ''), ver: f.ver, cells: t.cells, k: 0, open: t.open, wall: t.wall };
    if (!temp) st.path = p;
  }
  // zatvoren deo: posle poslednjeg slobodnog polja je kula koju treba rusiti
  if (!p.open && p.wall >= 0 && p.k >= p.cells.length - 2) return { wall: p.wall };
  const k = Math.min(p.k + 2, p.cells.length - 1),
    tx = k > p.k ? cellX(s, p.cells[k]) : f.tx,
    tz = k > p.k ? cellZ(s, p.cells[k]) : f.tz,
    l = Math.hypot(tx - e.x, tz - e.z) || 1;
  out.x = (tx - e.x) / l;
  out.z = (tz - e.z) / l;
  delete out.wall;
  return out;
}

// Put cele rute (za prikaz i duzinu): delovi redom, svaki od svoje pocetne tacke. { segs: [{ id, cells, len, open,
// wall }], len, open }
export function routeTrace(s, ids) {
  const segs = [];
  let len = 0,
    open = true;
  for (const id of ids) {
    const f = segField(s, id);
    if (!f) continue;
    const t = segTrace(f, f.start[0], f.start[1]);
    segs.push({ id, ...t });
    len += Number.isFinite(t.len) ? t.len : 0;
    open &&= t.open;
  }
  return { segs, len, open };
}
