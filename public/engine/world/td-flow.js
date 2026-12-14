// Polje najkraceg puta do Bunara kroz lavirint od kula (TD mod). CISTO i deterministicki.
// - slobodno polje kosta 2 pravo / 3 dijagonalno (pola polja = 1), bez secenja uglova;
// - polje sa zivom kulom moze da se "prodje" uz ogromnu cenu (BLOCK + zivot kule), pa put vodi kroz kule samo kad
//   slobodnog puta nema, i tada kroz najmanje kula, najslabiju i najblizu;
// - posle gradnje, rusenja ili popravke update() ponovo racuna samo polja ciji je put isao preko izmenjenih i ona
//   kojima se otvorio kraci: rezultat je isti kao da je sve racunato iz pocetka (test/td-flow.test.js).
import { MAX_STEP } from './format.js';

export const BLOCK = 20000; // vece od svakog slobodnog puta na mapi (u jedinicama od pola polja)
const INF = 0x3fffffff;
const DX = [1, -1, 0, 0, 1, 1, -1, -1],
  DZ = [0, 0, 1, -1, 1, -1, 1, -1];
const SQ = Math.SQRT1_2;

// binarni heap (polje, kljuc); dupli unosi su dozvoljeni
function createHeap() {
  let ids = new Int32Array(1024),
    keys = new Int32Array(1024),
    n = 0;
  return {
    get size() {
      return n;
    },
    push(id, key) {
      if (n === ids.length) {
        const a = new Int32Array(n * 2),
          b = new Int32Array(n * 2);
        a.set(ids);
        b.set(keys);
        ids = a;
        keys = b;
      }
      let i = n++;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (keys[p] <= key) break;
        ids[i] = ids[p];
        keys[i] = keys[p];
        i = p;
      }
      ids[i] = id;
      keys[i] = key;
    },
    pop(out) {
      out.id = ids[0];
      out.key = keys[0];
      const id = ids[--n],
        key = keys[n];
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && keys[c + 1] < keys[c]) c++;
        if (keys[c] >= key) break;
        ids[i] = ids[c];
        keys[i] = keys[c];
        i = c;
      }
      ids[i] = id;
      keys[i] = key;
    },
  };
}

// g: mreza iz createTdGrid. Polje { w, h, dist, dirX, dirZ } ima oblik koji cita nav.dirToWell.
export function createFlow(g) {
  const { w, h, walk, level } = g,
    n = w * h;
  const D = new Int32Array(n).fill(INF), // cena do Bunara
    par = new Int8Array(n).fill(-1), // smer ka sledecem polju (-1 = cilj ili nedostizno)
    toll = new Int32Array(n), // cena prolaska kroz kulu (0 = slobodno)
    goal = new Uint8Array(n),
    dist = new Float32Array(n).fill(Infinity),
    dirX = new Float32Array(n),
    dirZ = new Float32Array(n);
  const heap = createHeap(),
    top = { id: 0, key: 0 };
  const wx = g.well.x,
    wz = g.well.z;
  let any = false;
  for (let r = 2.5; !any && r < 8; r += 1)
    for (let cz = Math.max(0, Math.floor(wz - r)); cz <= Math.min(h - 1, wz + r); cz++)
      for (let cx = Math.max(0, Math.floor(wx - r)); cx <= Math.min(w - 1, wx + r); cx++)
        if (walk[cz * w + cx] && Math.hypot(cx + 0.5 - wx, cz + 0.5 - wz) <= r) ((goal[cz * w + cx] = 1), (any = true));

  // sused polja i u smeru e, ili -1 (zid, litica, ugao zida ili kule)
  function next(i, e) {
    const x = i % w,
      ax = x + DX[e],
      j = i + DX[e] + DZ[e] * w;
    if (ax < 0 || ax >= w || j < 0 || j >= n || !walk[j] || Math.abs(level[j] - level[i]) > MAX_STEP) return -1;
    if (e >= 4) {
      const a = i + DX[e],
        b = i + DZ[e] * w;
      if (!walk[a] || !walk[b] || toll[a] || toll[b] || toll[i] || toll[j]) return -1;
      if (Math.abs(level[a] - level[i]) > MAX_STEP || Math.abs(level[b] - level[i]) > MAX_STEP) return -1;
    }
    return j;
  }
  // najbolji sledeci korak iz polja i (stalan redosled suseda: isto polje uvek isti izbor)
  function bestStep(i) {
    let bd = INF,
      be = -1;
    for (let e = 0; e < 8; e++) {
      const j = next(i, e);
      if (j < 0 || D[j] >= INF) continue;
      const d = D[j] + (e < 4 ? 2 : 3) + toll[j];
      if (d < bd) ((bd = d), (be = e));
    }
    return { d: bd, e: be };
  }

  const mark = new Uint32Array(n); // poslednje preracunavanje u kom je polje dirnuto
  let run = 0,
    touched = [];
  const touch = i => {
    if (mark[i] !== run) ((mark[i] = run), touched.push(i));
  };
  function relax() {
    while (heap.size) {
      heap.pop(top);
      const j = top.id;
      if (top.key !== D[j]) continue; // zastareo unos
      for (let e = 0; e < 8; e++) {
        // susedstvo je simetricno: i = polje iz kog se ulazi u j
        const i = next(j, e);
        if (i < 0) continue;
        const d = top.key + (e < 4 ? 2 : 3) + toll[j];
        if (d >= D[i]) continue;
        D[i] = d;
        par[i] = e ^ (e < 4 ? 1 : 3); // suprotan smer
        touch(i);
        heap.push(i, d);
      }
    }
  }
  // smerovi za kretanje: dirnuta polja i njihovi susedi
  function finish() {
    const seen = new Set(touched);
    for (const i of touched)
      for (let e = 0; e < 8; e++) {
        const j = i + DX[e] + DZ[e] * w;
        if (j >= 0 && j < n) seen.add(j);
      }
    for (const i of seen) {
      if (!walk[i] || D[i] >= INF) {
        dist[i] = Infinity;
        dirX[i] = dirZ[i] = 0;
        continue;
      }
      // u kuli se ne stoji: susedna polja ne smeju da mesaju njen smer u svoj
      dist[i] = toll[i] ? Infinity : D[i] / 2;
      if (goal[i]) {
        const vx = wx - ((i % w) + 0.5),
          vz = wz - (Math.floor(i / w) + 0.5),
          l = Math.hypot(vx, vz) || 1;
        dirX[i] = vx / l;
        dirZ[i] = vz / l;
        continue;
      }
      const { e } = bestStep(i);
      par[i] = e;
      const k = e >= 4 ? SQ : 1;
      dirX[i] = e < 0 ? 0 : DX[e] * k;
      dirZ[i] = e < 0 ? 0 : DZ[e] * k;
    }
    stats.cells = touched.length;
  }

  const stats = { cells: 0 };
  for (let i = 0; i < n; i++) if (goal[i]) ((D[i] = 0), heap.push(i, 0));
  run++;
  for (let i = 0; i < n; i++) if (walk[i]) touch(i);
  relax();
  finish();

  // changes: [[indeks polja, cena (0 = slobodno)], ...]
  function update(changes) {
    const list = changes.filter(([i, c]) => walk[i] && toll[i] !== c);
    if (!list.length) return false;
    run++;
    touched = [];
    // 1) odbaci izmenjena polja, njihove susede (uglovi) i sve ciji put ide preko njih
    const stack = [];
    const drop = i => {
      if (i < 0 || i >= n || !walk[i] || goal[i] || mark[i] === run) return;
      touch(i);
      stack.push(i);
    };
    for (const [i] of list) {
      if (goal[i]) touch(i);
      drop(i);
      for (let e = 0; e < 8; e++) drop(i + DX[e] + DZ[e] * w);
    }
    for (const [i, c] of list) toll[i] = c;
    while (stack.length) {
      const i = stack.pop();
      for (let e = 0; e < 8; e++) {
        const j = i + DX[e] + DZ[e] * w;
        if (j < 0 || j >= n || par[j] < 0 || mark[j] === run) continue;
        if (j + DX[par[j]] + DZ[par[j]] * w === i) drop(j);
      }
    }
    const lost = touched.slice();
    for (const i of lost) if (!goal[i]) ((D[i] = INF), (par[i] = -1));
    // 2) obod odbacenog dela krece od ispravnih suseda; dalje se siri dok ima kraceg puta
    for (const i of lost) {
      if (goal[i]) {
        heap.push(i, 0);
        continue;
      }
      const { d, e } = bestStep(i);
      if (e >= 0 && d < D[i]) ((D[i] = d), (par[i] = e), heap.push(i, d));
    }
    relax();
    finish();
    return true;
  }

  return {
    w,
    h,
    tx: wx,
    tz: wz,
    dist,
    dirX,
    dirZ,
    cost: D,
    toll,
    stats,
    update,
    // sledece polje na putu (-1 = Bunar ili nema puta)
    step: i => (par[i] < 0 ? -1 : i + DX[par[i]] + DZ[par[i]] * w),
    isOpen: i => D[i] < BLOCK,
    reaches: i => D[i] < INF,
  };
}

// Put od polja `from`: { cells, len (polja), open, wall (polje prve kule na putu ili -1) }. Zatvoren put staje pred kulom.
export function tracePath(f, from) {
  const cells = [from];
  let i = from,
    len = 0,
    wall = -1;
  for (let k = 0; k < f.w * f.h; k++) {
    const j = f.step(i);
    if (j < 0) break;
    if (f.toll[j]) {
      wall = j;
      break;
    }
    len += j % f.w !== i % f.w && Math.floor(j / f.w) !== Math.floor(i / f.w) ? 1.5 : 1;
    cells.push((i = j));
  }
  return { cells, len, open: wall < 0 && f.reaches(from), wall };
}
// samo tacke u kojima put skrece (za crtanje i slanje telefonu): [[x, z], ...]
export function turns(f, cells) {
  const out = [];
  let last = null;
  for (let k = 0; k < cells.length; k++) {
    const d = k + 1 < cells.length ? cells[k + 1] - cells[k] : null;
    if (k === 0 || d !== last) out.push([(cells[k] % f.w) + 0.5, Math.floor(cells[k] / f.w) + 0.5]);
    last = d;
  }
  return out;
}
