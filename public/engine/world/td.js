// TD mapa (docs/MAPA.md, odeljak "TD mapa"): graf puteva staze (racvanje i spajanje), deterministicki izbor grane
// po cudovistu, zone gradnje po igracu i pravilo da gradnja nikad ne zatvori SVE puteve do bunara. CISTO.
//
// Podaci mape:
//   lanes[]: { id, owner (slot 0-7), color, spawn, path (id prvog dela puta), build: [[x, z, w, h], ...] }
//   paths[]: { id, lane, points: [[x, z], ...], next: [id, ...], split?: 'even' | 'weights', weights?: [...] }
//     - prvi deo staze pocinje kod spawn-a; deo bez `next` (ili prazan niz) zavrsava kod bunara
//     - `next` sa vise id-eva je racvanje; grane se kasnije spajaju tako sto vise delova ima isti `next`
//   starts[]: { slot, x, z } pocetna tacka igraca, u zoni njegove staze
//   build: { near, clear, keep } ZAJEDNICKA gradnja, bez zona: svako gradi od `clear` do `near` polja od bilo kog puta i
//     dalje od `keep` polja od bunara; sam put (`clear`) se nikad ne zazidjuje. Mapa sa `build` nema owner/starts.
import { decodeTerrain, WALK, MAX_STEP } from './format.js';

const isNum = v => typeof v === 'number' && Number.isFinite(v);
const isRect = r => Array.isArray(r) && r.length === 4 && r.every(Number.isInteger) && r[2] > 0 && r[3] > 0;
const list = v => (Array.isArray(v) ? v : []);
const PHI = 0.6180339887498949;
const MAX_ROUTE = 64; // najvise delova puta u jednoj ruti (zastita od petlje u pokvarenoj mapi)
// Tacke dva dela puta koje se nastavljaju smeju biti ovoliko daleko (polja).
export const JOIN_EPS = 1.5;
// Poslednja tacka zavrsnog dela je ovoliko blizu bunara (bunar sam nije prohodan).
export const WELL_REACH = 6;

// Seme grane iz id-a dela puta, da dva racvanja iste rute ne biraju u istom ritmu.
function salt(id) {
  let s = 2166136261;
  for (let i = 0; i < id.length; i++) s = Math.imul(s ^ id.charCodeAt(i), 16777619);
  return (s >>> 0) / 4294967296;
}

// Koja grana na racvanju `p` za k-ti prolaz kroz njega. 'even': redom (0, 1, 2, 0, ...), tacno ravnomerno;
// 'weights': niz sa malom razlikom (zlatni presek), udeo grane tezi weights[i] / zbir.
export function pickBranch(p, k) {
  const n = p.next.length;
  if (n <= 1) return 0;
  if (p.split === 'weights' && Array.isArray(p.weights) && p.weights.length === n) {
    const sum = p.weights.reduce((s, v) => s + v, 0),
      u = ((k + 0.5) * PHI + salt(p.id)) % 1;
    let acc = 0;
    for (let i = 0; i < n; i++) if (u < (acc += p.weights[i] / sum)) return i;
    return n - 1;
  }
  return k % n;
}

// Ruta cudovista broj `monsterIndex` na stazi: { ids: [...], points: [[x, z], ...] } od spawn-a do bunara.
// Deterministicka: isti (mapa, staza, indeks) uvek daje istu rutu. Na svakom racvanju 'even' uzima sledecu
// "cifru" indeksa (k % n, pa k / n), pa su i ugnjezdena racvanja ravnomerna; 'weights' koristi isti k.
export function routeFor(map, laneId, monsterIndex) {
  const lane = list(map.lanes).find(l => l.id === laneId);
  const byId = new Map(list(map.paths).map(p => [p.id, p]));
  const ids = [],
    points = [];
  let p = byId.get(lane?.path),
    k = Math.max(0, Math.floor(monsterIndex) || 0);
  while (p && ids.length < MAX_ROUTE) {
    ids.push(p.id);
    for (const q of p.points) {
      const last = points[points.length - 1];
      if (!last || last[0] !== q[0] || last[1] !== q[1]) points.push([q[0], q[1]]);
    }
    const next = list(p.next);
    if (!next.length) break;
    const b = pickBranch(p, k);
    if (next.length > 1 && p.split !== 'weights') k = Math.floor(k / next.length);
    p = byId.get(next[b]);
  }
  return { ids, points };
}

// Sve rute staze (svaka kombinacija grana): za proveru i za editor.
export function allRoutes(map, laneId) {
  const lane = list(map.lanes).find(l => l.id === laneId);
  const byId = new Map(list(map.paths).map(p => [p.id, p]));
  const out = [];
  const walk = (id, acc) => {
    const p = byId.get(id);
    if (!p || acc.length >= MAX_ROUTE || acc.includes(id)) return out.push([...acc, id]);
    const next = list(p.next);
    if (!next.length) return out.push([...acc, id]);
    for (const n of next) walk(n, [...acc, id]);
  };
  if (lane?.path) walk(lane.path, []);
  return out;
}

// Greske grafa puteva, zona i pocetnih tacaka (prazno = ispravno). `walkAt(x, z)` je nav.walkable.
export function tdErrors(map, walkAt, where = `mapa '${map.id}'`) {
  const err = [];
  const lanes = list(map.lanes),
    paths = list(map.paths),
    byId = new Map();
  for (const p of paths) {
    if (typeof p.id !== 'string' || byId.has(p.id)) err.push(`${where}: put ima los ili ponovljen id '${p.id}'`);
    byId.set(p.id, p);
  }
  const ptOk = q => Array.isArray(q) && q.length === 2 && isNum(q[0]) && isNum(q[1]);
  for (const p of paths) {
    if (!lanes.some(l => l.id === p.lane)) err.push(`${where}: put '${p.id}' pominje nepostojecu stazu '${p.lane}'`);
    const pts = list(p.points);
    if (pts.length < 2 || !pts.every(ptOk)) {
      err.push(`${where}: put '${p.id}' mora imati bar 2 tacke [x, z]`);
      continue;
    }
    // svaki odsecak je ceo na prohodnim poljima (cudoviste moze da ga prati bez zaobilazenja)
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, z0] = pts[i],
        [x1, z1] = pts[i + 1],
        len = Math.hypot(x1 - x0, z1 - z0),
        steps = Math.max(1, Math.ceil(len / 0.25));
      for (let s = 0; s <= steps; s++) {
        const x = x0 + ((x1 - x0) * s) / steps,
          z = z0 + ((z1 - z0) * s) / steps;
        if (!walkAt(x, z)) {
          err.push(`${where}: put '${p.id}' prelazi neprohodno polje kod (${Math.floor(x)}, ${Math.floor(z)})`);
          s = steps;
          i = pts.length;
        }
      }
    }
    const next = list(p.next);
    for (const n of next) {
      const q = byId.get(n);
      if (!q) err.push(`${where}: put '${p.id}' vodi u nepostojeci '${n}'`);
      else if (q.lane !== p.lane) err.push(`${where}: put '${p.id}' prelazi na drugu stazu ('${n}')`);
      else if (ptOk(q.points?.[0])) {
        const a = pts[pts.length - 1],
          b = q.points[0];
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) > JOIN_EPS)
          err.push(`${where}: put '${n}' ne pocinje gde se '${p.id}' zavrsava`);
      }
    }
    if (next.length > 1) {
      if (p.split !== undefined && p.split !== 'even' && p.split !== 'weights')
        err.push(`${where}: put '${p.id}': split mora biti 'even' ili 'weights'`);
      if (p.split === 'weights' && !(list(p.weights).length === next.length && p.weights.every(v => v > 0)))
        err.push(`${where}: put '${p.id}': weights mora imati ${next.length} pozitivnih brojeva`);
    }
    if (!next.length && map.well) {
      const a = pts[pts.length - 1];
      if (Math.hypot(a[0] - map.well.x, a[1] - map.well.z) > WELL_REACH)
        err.push(`${where}: put '${p.id}' se zavrsava daleko od bunara`);
    }
  }
  // svaka staza: prvi deo pocinje kod spawn-a, graf bez petlji, svaka ruta stize do bunara
  const owners = new Set();
  for (const l of lanes) {
    const first = byId.get(l.path);
    if (!first) {
      err.push(`${where}: staza '${l.id}' nema put (path)`);
      continue;
    }
    if (first.lane !== l.id) err.push(`${where}: staza '${l.id}' pocinje tudjim putem '${l.path}'`);
    const a = first.points?.[0];
    if (ptOk(a) && l.spawn && Math.hypot(a[0] - l.spawn.x, a[1] - l.spawn.z) > JOIN_EPS)
      err.push(`${where}: put staze '${l.id}' ne pocinje kod spawn-a`);
    const routes = allRoutes(map, l.id);
    for (const r of routes) {
      const end = byId.get(r[r.length - 1]);
      if (new Set(r).size !== r.length) err.push(`${where}: staza '${l.id}' ima petlju u putevima (${r.join(' > ')})`);
      else if (!end || list(end.next).length)
        err.push(`${where}: staza '${l.id}': ruta ${r.join(' > ')} ne stize do kraja`);
    }
    if (map.mode === 'td' && routes.length < 2) err.push(`${where}: staza '${l.id}' nema racvanje (TD staza se grana)`);
  }
  if (map.build) {
    const { near, clear, keep = 0 } = map.build;
    if (!(isNum(near) && isNum(clear) && isNum(keep) && clear > 0 && near >= clear + 2 && keep >= 0))
      err.push(`${where}: build mora biti { near, clear, keep } sa near >= clear + 2`);
    if (lanes.some(l => l.owner !== undefined) || list(map.starts).length)
      err.push(`${where}: zajednicka mapa (build) nema owner ni starts`);
  }
  // vlasnici i zone gradnje
  for (const l of lanes) {
    if (l.owner === undefined) continue;
    if (!Number.isInteger(l.owner) || l.owner < 0 || l.owner > 7)
      err.push(`${where}: staza '${l.id}': owner mora biti slot 0-7`);
    else if (owners.has(l.owner)) err.push(`${where}: slot ${l.owner} vec ima stazu`);
    owners.add(l.owner);
    if (l.color !== undefined && !/^#[0-9a-f]{6}$/i.test(l.color))
      err.push(`${where}: staza '${l.id}': color mora biti #rrggbb`);
    for (const r of list(l.build)) {
      if (!isRect(r)) {
        err.push(`${where}: staza '${l.id}': los build ${JSON.stringify(r)}`);
        continue;
      }
      let bad = null;
      for (let z = r[1]; z < r[1] + r[3] && !bad; z++)
        for (let x = r[0]; x < r[0] + r[2]; x++) if (!walkAt(x + 0.5, z + 0.5)) ((bad = [x, z]), (x = Infinity));
      if (bad) err.push(`${where}: staza '${l.id}': polje gradnje (${bad[0]}, ${bad[1]}) nije prohodno`);
    }
  }
  const rects = lanes.flatMap(l =>
    list(l.build)
      .filter(isRect)
      .map(r => [l, r]),
  );
  for (let i = 0; i < rects.length; i++)
    for (let j = i + 1; j < rects.length; j++) {
      const [la, a] = rects[i],
        [lb, b] = rects[j];
      if (la !== lb && a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3])
        err.push(`${where}: zone gradnje staza '${la.id}' i '${lb.id}' se preklapaju`);
    }
  const slots = new Set();
  for (const s of list(map.starts)) {
    if (!Number.isInteger(s.slot) || !isNum(s.x) || !isNum(s.z)) {
      err.push(`${where}: losa pocetna tacka ${JSON.stringify(s)}`);
      continue;
    }
    if (slots.has(s.slot)) err.push(`${where}: slot ${s.slot} ima dve pocetne tacke`);
    slots.add(s.slot);
    const lane = lanes.find(l => l.owner === s.slot);
    if (!lane) err.push(`${where}: pocetna tacka slota ${s.slot} nema svoju stazu`);
    else if (!list(lane.build).some(r => isRect(r) && inRect(r, s.x, s.z)))
      err.push(`${where}: pocetna tacka slota ${s.slot} nije u zoni staze '${lane.id}'`);
    else if (!walkAt(s.x, s.z)) err.push(`${where}: pocetna tacka slota ${s.slot} nije na prohodnom polju`);
  }
  return err;
}
const inRect = (r, x, z) => x >= r[0] && z >= r[1] && x < r[0] + r[2] && z < r[1] + r[3];

// ---- gradnja: mreza polja (prohodno, cija zona, zauzeto) i provera da put ostaje otvoren

// { w, h, walk, level, zone (slot + 1 po polju, 0 = ne gradi se), blocked, well: [cx, cz], spawns: [indeksi] }
export function createTdGrid(map) {
  const { w, h, kind, level } = decodeTerrain(map);
  const n = w * h,
    walk = new Uint8Array(n),
    zone = new Uint8Array(n),
    blocked = new Uint8Array(n);
  for (let i = 0; i < n; i++) walk[i] = WALK[kind[i]];
  for (const l of list(map.lanes))
    for (const r of list(l.build))
      if (isRect(r))
        for (let z = Math.max(0, r[1]); z < Math.min(h, r[1] + r[3]); z++)
          for (let x = Math.max(0, r[0]); x < Math.min(w, r[0] + r[2]); x++)
            if (walk[z * w + x]) zone[z * w + x] = (Number.isInteger(l.owner) ? l.owner : 7) + 1;
  const path = map.build ? sharedZone(map, { w, h, walk, zone }) : null;
  const cellOf = p => Math.floor(p.z) * w + Math.floor(p.x);
  const spawns = list(map.lanes)
    .filter(l => l.spawn)
    .map(l => cellOf(l.spawn));
  return { w, h, walk, level, zone, path, blocked, well: map.well, spawns };
}

// Oznaci polja (sredina) na najvise r od izlomljene linije: fn(indeks, kvadrat udaljenosti).
function nearPath(g, points, r, fn) {
  for (let k = 0; k + 1 < points.length; k++) {
    const a = points[k],
      b = points[k + 1];
    for (let z = Math.max(0, Math.floor(Math.min(a[1], b[1]) - r)); z < Math.min(g.h, Math.max(a[1], b[1]) + r); z++)
      for (
        let x = Math.max(0, Math.floor(Math.min(a[0], b[0]) - r));
        x < Math.min(g.w, Math.max(a[0], b[0]) + r);
        x++
      ) {
        const d = segD2(x + 0.5, z + 0.5, a, b);
        if (d <= r * r) fn(z * g.w + x, d);
      }
  }
}

// Zajednicka gradnja (map.build): zona 1 = dozvoljeno polje. Vraca masku puta (tu idu samo zamke).
function sharedZone(map, g) {
  const { near = 6, clear = 2, keep = 0 } = map.build;
  const path = new Uint8Array(g.w * g.h);
  for (const p of list(map.paths))
    nearPath(g, list(p.points), near, (i, d) => {
      if (!g.walk[i]) return;
      const x = (i % g.w) + 0.5 - map.well.x,
        z = Math.floor(i / g.w) + 0.5 - map.well.z;
      if (x * x + z * z < keep * keep) return;
      g.zone[i] = 1;
      if (d < clear * clear) path[i] = 1;
    });
  return path;
}

// Rute staze na zajednickoj mapi: svaka ruta sme samo polja uz svoj put (i krug oko bunara). Kule tamo ne mogu da
// stoje, pa se polje rute racuna jednom i gradnja ga ne menja. Isti oblik kao laneDeny.
export function laneCorridors(map, g, laneId) {
  const byId = new Map(list(map.paths).map(p => [p.id, p]));
  const routes = allRoutes(map, laneId),
    r = map.build?.clear ?? 2;
  const deny = routes.map(ids => {
    const a = new Uint8Array(g.w * g.h).fill(1);
    for (const id of ids) nearPath(g, list(byId.get(id)?.points), r, i => (a[i] = 0));
    return a;
  });
  return { routes, deny };
}

// BFS od bunara (4 pravca, stepenik <= 1) preko prohodnih, nezauzetih polja; `extra` = polje (ili niz polja) koje
// se proverava kao da je vec zauzeto. Vraca Uint8Array posecenih polja.
function reachFromWell(g, extraIn = -1) {
  const many = Array.isArray(extraIn) && extraIn.length > 1,
    extra = Array.isArray(extraIn) ? (extraIn.length === 1 ? extraIn[0] : -1) : extraIn;
  const isExtra = many ? new Set(extraIn) : null;
  const { w, h, walk, level, blocked } = g,
    seen = new Uint8Array(w * h),
    queue = new Int32Array(w * h);
  let head = 0,
    tail = 0;
  const wx = g.well.x,
    wz = g.well.z;
  for (let r = 2.5; !tail && r < 8; r += 1)
    for (let cz = Math.floor(wz - r); cz <= wz + r; cz++)
      for (let cx = Math.floor(wx - r); cx <= wx + r; cx++) {
        if (cx < 0 || cz < 0 || cx >= w || cz >= h) continue;
        const i = cz * w + cx;
        if (seen[i] || !walk[i] || blocked[i] || i === extra || isExtra?.has(i)) continue;
        if (Math.hypot(cx + 0.5 - wx, cz + 0.5 - wz) <= r) ((seen[i] = 1), (queue[tail++] = i));
      }
  while (head < tail) {
    const i = queue[head++],
      x = i % w;
    for (let d = 0; d < 4; d++) {
      const ax = x + (d === 0 ? 1 : d === 1 ? -1 : 0),
        j = d < 2 ? i + (ax - x) : i + (d === 2 ? w : -w);
      if (ax < 0 || ax >= w || j < 0 || j >= w * h || seen[j] || !walk[j] || blocked[j] || j === extra) continue;
      if (isExtra?.has(j)) continue;
      if (Math.abs(level[j] - level[i]) > MAX_STEP) continue;
      seen[j] = 1;
      queue[tail++] = j;
    }
  }
  return seen;
}

// Moze li prepreka (kula) na polje (cx, cz)? Kao grid.canPlace sa main grane, ali nad TD mapom: samo u zoni
// gradnje (i samo u svojoj, ako je dat `owner`), ne na zauzetom polju ni ispod cudovista (`occupied` = indeksi
// polja), i posle gradnje svaki spawn i svako cudoviste i dalje stize do bunara bar jednom granom.
// Vraca { ok: true } ili { ok: false, reason: 'bounds' | 'zone' | 'owner' | 'occupied' | 'mob' | 'blocks' }.
export function canBuild(g, cx, cz, { owner, occupied = [] } = {}) {
  if (!Number.isInteger(cx) || !Number.isInteger(cz) || cx < 0 || cz < 0 || cx >= g.w || cz >= g.h)
    return { ok: false, reason: 'bounds' };
  const i = cz * g.w + cx;
  if (!g.zone[i]) return { ok: false, reason: 'zone' };
  if (owner !== undefined && g.zone[i] !== owner + 1) return { ok: false, reason: 'owner' };
  if (g.blocked[i]) return { ok: false, reason: 'occupied' };
  if (occupied.includes(i)) return { ok: false, reason: 'mob' };
  const seen = reachFromWell(g, i);
  for (const s of [...g.spawns, ...occupied]) if (!seen[s]) return { ok: false, reason: 'blocks' };
  return { ok: true };
}

export function build(g, cx, cz, opts) {
  const r = canBuild(g, cx, cz, opts);
  if (r.ok) g.blocked[cz * g.w + cx] = 1;
  return r;
}

export function unbuild(g, cx, cz) {
  const i = cz * g.w + cx;
  if (!g.blocked[i]) return false;
  g.blocked[i] = 0;
  return true;
}

// Da li svaki spawn trenutno stize do bunara (posle niza gradnji; za testove i editor).
export function allSpawnsReach(g) {
  const seen = reachFromWell(g);
  return g.spawns.every(s => seen[s] === 1);
}

// ---- kule vece od jednog polja i putanje cudovista kroz lavirint

// Kao canBuild, ali za vise polja odjednom (kula 2x2): sva polja u zoni (i svojoj), slobodna, bez cudovista, i
// posle gradnje SVIH svaki spawn i svako cudoviste i dalje stize do bunara. cells: [[cx, cz], ...].
export function canBuildCells(g, cells, { owner, occupied = [] } = {}) {
  const idx = [];
  for (const c of cells) {
    const [cx, cz] = c;
    if (!Number.isInteger(cx) || !Number.isInteger(cz) || cx < 0 || cz < 0 || cx >= g.w || cz >= g.h)
      return { ok: false, reason: 'bounds' };
    idx.push(cz * g.w + cx);
  }
  if (!idx.length) return { ok: false, reason: 'bounds' };
  for (const i of idx) if (!g.zone[i]) return { ok: false, reason: 'zone' };
  if (owner !== undefined) for (const i of idx) if (g.zone[i] !== owner + 1) return { ok: false, reason: 'owner' };
  for (const i of idx) if (g.blocked[i]) return { ok: false, reason: 'occupied' };
  for (const i of idx) if (occupied.includes(i)) return { ok: false, reason: 'mob' };
  const seen = reachFromWell(g, idx);
  for (const s of [...g.spawns, ...occupied]) if (!seen[s]) return { ok: false, reason: 'blocks' };
  return { ok: true };
}

const SQ = Math.SQRT1_2;
const DX = [1, -1, 0, 0, 1, 1, -1, -1],
  DZ = [0, 0, 1, -1, 1, -1, 1, -1];

// Polje puta ka bunaru nad TD mrezom (kule su prepreke), u obliku nav polja { dist, dirX, dirZ } koje cita
// nav.dirToWell. Dial (kante) sa celobrojnom cenom 2 pravo / 3 dijagonalno: ~2 ms na celoj TD mapi, pa se sme
// racunati posle svake gradnje. deny: Uint8Array polja kojima ova ruta ne sme (tudja grana), ili null.
export function routeField(g, deny = null) {
  const { w, h, walk, level, blocked } = g,
    n = w * h,
    D = new Int32Array(n).fill(-1),
    free = new Uint8Array(n);
  for (let i = 0; i < n; i++) free[i] = walk[i] === 1 && !blocked[i] && !(deny && deny[i]) ? 1 : 0;
  // 4 kante (cena koraka je 2 ili 3, pa se kanta koja se prazni ne puni dok se prazni)
  const cap = n * 2,
    bq = [new Int32Array(cap), new Int32Array(cap), new Int32Array(cap), new Int32Array(cap)],
    bn = [0, 0, 0, 0];
  const wx = g.well.x,
    wz = g.well.z;
  let left = 0;
  for (let r = 2.5; !left && r < 8; r += 1)
    for (let cz = Math.floor(wz - r); cz <= wz + r; cz++)
      for (let cx = Math.floor(wx - r); cx <= wx + r; cx++) {
        if (cx < 0 || cz < 0 || cx >= w || cz >= h) continue;
        const i = cz * w + cx;
        if (D[i] >= 0 || !free[i]) continue;
        if (Math.hypot(cx + 0.5 - wx, cz + 0.5 - wz) <= r) ((D[i] = 0), (bq[0][bn[0]++] = i), left++);
      }
  // prelaz a -> b: b slobodno i bez litice
  const pass = (a, b) => free[b] === 1 && Math.abs(level[b] - level[a]) <= MAX_STEP;
  for (let d = 0; left > 0; d++) {
    const k4 = d & 3,
      q = bq[k4],
      qn = bn[k4];
    bn[k4] = 0;
    left -= qn;
    for (let k = 0; k < qn; k++) {
      const i = q[k];
      if (D[i] !== d) continue; // zastareo unos (kasnije nadjen kraci put)
      const x = i % w,
        z = (i - x) / w;
      for (let e = 0; e < 8; e++) {
        const ax = x + DX[e],
          az = z + DZ[e];
        if (ax < 0 || az < 0 || ax >= w || az >= h) continue;
        const j = az * w + ax;
        if (!pass(i, j)) continue;
        if (e >= 4 && (!pass(i, z * w + ax) || !pass(i, az * w + x))) continue; // bez secenja uglova
        const nd = d + (e < 4 ? 2 : 3);
        if (D[j] >= 0 && D[j] <= nd) continue;
        D[j] = nd;
        const kb = nd & 3;
        if (bn[kb] < cap) ((bq[kb][bn[kb]++] = j), left++);
      }
    }
  }
  const dist = new Float32Array(n).fill(Infinity),
    dirX = new Float32Array(n),
    dirZ = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const di = D[i];
    if (di < 0) continue;
    dist[i] = di / 2;
    const x = i % w,
      z = (i - x) / w;
    if (di === 0) {
      const vx = wx - (x + 0.5),
        vz = wz - (z + 0.5),
        l = Math.hypot(vx, vz) || 1;
      dirX[i] = vx / l;
      dirZ[i] = vz / l;
      continue;
    }
    let best = di,
      be = -1;
    for (let e = 0; e < 8; e++) {
      const ax = x + DX[e],
        az = z + DZ[e];
      if (ax < 0 || az < 0 || ax >= w || az >= h) continue;
      const j = az * w + ax;
      if (D[j] < 0 || D[j] >= best || !pass(i, j)) continue;
      if (e >= 4 && (!pass(i, z * w + ax) || !pass(i, az * w + x))) continue;
      best = D[j];
      be = e;
    }
    if (be >= 0) {
      const k = be >= 4 ? SQ : 1;
      dirX[i] = DX[be] * k;
      dirZ[i] = DZ[be] * k;
    }
  }
  return { w, h, tx: wx, tz: wz, dist, dirX, dirZ };
}

// Udaljenost kvadrata tacke od odsecka.
function segD2(px, pz, a, b) {
  const vx = b[0] - a[0],
    vz = b[1] - a[1],
    L = vx * vx + vz * vz,
    t = L > 0 ? Math.max(0, Math.min(1, ((px - a[0]) * vx + (pz - a[1]) * vz) / L)) : 0;
  const x = a[0] + vx * t - px,
    z = a[1] + vz * t - pz;
  return x * x + z * z;
}

const JOINT_R = 3.5; // poluprecnik zajednickog prostora oko racvanja i spajanja (polja)

// Zabrane za rute staze: svako polje zone staze pripada najblizem delu puta; ruta ne sme na polja delova koji
// nisu u njoj (druga grana oko ostrva). Vraca { routes: [[id, ...]], deny: [Uint8Array | null] } istim redom kao
// allRoutes. Polja van zone (prolazi, grla, dvoriste) su dozvoljena svima.
export function laneDeny(map, g, laneId) {
  const lane = list(map.lanes).find(l => l.id === laneId);
  const routes = allRoutes(map, laneId);
  const segs = list(map.paths).filter(p => p.lane === laneId && list(p.points).length >= 2);
  const owned = new Map(); // indeks polja -> id najblizeg dela puta
  // racvanja i spajanja: tacke gde se delovi puta dodiruju su zajednicke (inace bi jednake udaljenosti od vise
  // grana zatvorile prolaz kroz samo racvanje)
  const joints = [];
  for (const p of segs) {
    if (p.id !== lane?.path) joints.push(p.points[0]);
    if (list(p.next).length) joints.push(p.points[p.points.length - 1]);
  }
  for (const r of list(lane?.build))
    if (isRect(r))
      for (let z = Math.max(0, r[1]); z < Math.min(g.h, r[1] + r[3]); z++)
        for (let x = Math.max(0, r[0]); x < Math.min(g.w, r[0] + r[2]); x++) {
          const i = z * g.w + x;
          if (!g.walk[i]) continue;
          if (joints.some(q => (q[0] - x - 0.5) ** 2 + (q[1] - z - 0.5) ** 2 <= JOINT_R * JOINT_R)) continue;
          let best = Infinity,
            id = null;
          for (const p of segs)
            for (let k = 0; k + 1 < p.points.length; k++) {
              const d = segD2(x + 0.5, z + 0.5, p.points[k], p.points[k + 1]);
              if (d < best) ((best = d), (id = p.id));
            }
          if (id) owned.set(i, id);
        }
  const deny = routes.map(ids => {
    const set = new Set(ids);
    let any = false;
    const a = new Uint8Array(g.w * g.h);
    for (const [i, id] of owned) if (!set.has(id)) ((a[i] = 1), (any = true));
    return any ? a : null;
  });
  return { routes, deny };
}
