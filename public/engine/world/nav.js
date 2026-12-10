// Navigacija po mapi: hodanje, visina, kolizija sa klizanjem, flow field ka bunaru i ka bilo kojoj tacki.
// CISTO (bez DOM-a). Sve sto se zove po cudovistu po tiku (move, dirToWell, height, walkable) je O(1):
// polja su unapred dekodirana u tipizovane nizove, a flow field se racuna jednom i kesira.
import { decodeTerrain, HEIGHT_STEP, MAX_STEP, WALK, STEP_COST } from './format.js';

export { validateMap } from './validate.js';
export { gateCells, gateFront } from './castle.js';

const SQRT2 = Math.SQRT2;
// 8 suseda: prva cetiri su ortogonalna (dijagonala se gleda samo ako su oba ortogonalna prolazna).
const NX = [1, -1, 0, 0, 1, 1, -1, -1];
const NZ = [0, 0, 1, -1, 1, -1, 1, -1];
const COST = [1, 1, 1, 1, SQRT2, SQRT2, SQRT2, SQRT2];
const EPS = 1e-7;
const MAX_SUB = 0.45; // najveci korak u jednom podkoraku: manji od pola polja, pa nema prolaska kroz zid
const FIELD_CACHE = 48; // flowTo cuva ovoliko polja (arene, bosovi, okupljanja)
// Maske strana za dinamicke prepreke (nav.setBlock): ziva kapija blokira neprijatelje, junaci prolaze.
export const MASK_ENEMY = 1;
export const MASK_HERO = 2;

export function createNav(map) {
  const { w, h, kind, level } = decodeTerrain(map);
  const n = w * h,
    walk = new Uint8Array(n),
    cost = new Float32Array(n),
    block = new Uint8Array(n); // OR maski svih dinamickih prepreka po polju (kapije)
  for (let i = 0; i < n; i++) ((walk[i] = WALK[kind[i]]), (cost[i] = STEP_COST[kind[i]]));

  const inside = (cx, cz) => cx >= 0 && cz >= 0 && cx < w && cz < h;
  const cellWalk = (cx, cz) => inside(cx, cz) && walk[cz * w + cx] === 1;
  // Moze li se preci iz polja a u susedno polje b (oba prolazna, bez litice).
  const step = (a, b) => walk[b] === 1 && Math.abs(level[b] - level[a]) <= MAX_STEP;

  const walkable = (x, z) => cellWalk(Math.floor(x), Math.floor(z));

  // Visina: bilinearno izmedju centara polja, ali samo ka prohodnim susedima preko stepenika; uz liticu, zid i
  // vodu ostaje ravno, pa junak na ivici ne "propada".
  function height(x, z) {
    const cx = Math.floor(x),
      cz = Math.floor(z);
    if (!inside(cx, cz)) return 0;
    const i0 = cz * w + cx,
      l0 = level[i0];
    const fx = x - cx - 0.5,
      fz = z - cz - 0.5,
      ox = fx < 0 ? -1 : 1,
      oz = fz < 0 ? -1 : 1,
      tx = Math.abs(fx),
      tz = Math.abs(fz);
    const lv = (dx, dz) => {
      const ax = cx + dx,
        az = cz + dz;
      if (!inside(ax, az)) return l0;
      const j = az * w + ax;
      return walk[j] === 1 && Math.abs(level[j] - l0) <= MAX_STEP ? level[j] : l0;
    };
    const a = l0 + (lv(ox, 0) - l0) * tx,
      b = lv(0, oz) + (lv(ox, oz) - lv(0, oz)) * tx;
    return (a + (b - a) * tz) * HEIGHT_STEP;
  }

  // Blokirano gledano iz polja `from` (indeks): zid, voda, praznina, van mape, litica ili dinamicka prepreka cija
  // maska se poklapa sa maskom onoga ko se krece (iz blokiranog polja se uvek moze izaci).
  const blockedFrom = (from, cx, cz, mask) => {
    if (!inside(cx, cz)) return true;
    const i = cz * w + cx;
    return i !== from && (!step(from, i) || (block[i] & mask) !== 0);
  };

  // ---- dinamicke prepreke (kapije zamka): id -> { cells, mask }; block[] je OR svih, racuna se samo pri promeni
  const blocks = new Map();
  function rebuildBlock(cells) {
    for (const i of cells) block[i] = 0;
    for (const b of blocks.values()) for (const i of b.cells) block[i] |= b.mask;
  }
  const cellIndex = c => (Array.isArray(c) ? c[1] * w + c[0] : c);
  // cells: indeksi polja ili [cx, cz]; mask: koga blokira (MASK_ENEMY, MASK_HERO ili oba).
  function setBlock(id, cells, mask = MASK_ENEMY) {
    const old = blocks.get(id)?.cells ?? [];
    const list = cells.map(cellIndex).filter(i => Number.isInteger(i) && i >= 0 && i < n);
    blocks.set(id, { cells: list, mask });
    rebuildBlock([...old, ...list]);
  }
  function clearBlock(id) {
    const b = blocks.get(id);
    if (!b) return;
    blocks.delete(id);
    rebuildBlock(b.cells);
  }
  // Da li dinamicka prepreka sa ovom maskom zauzima polje u tacki (za AI: "stojim pred kapijom").
  const blockedAt = (x, z, mask = MASK_ENEMY) => {
    const cx = Math.floor(x),
      cz = Math.floor(z);
    return inside(cx, cz) && (block[cz * w + cx] & mask) !== 0;
  };

  // Pomeraj sa kolizijom: posebno po x pa po z (kvadrat oko kruga protiv polja), pa se uz zid klizi a uglovi ne
  // zapinju. Blokira se samo kolona/red u koji se tek ulazi. Iz neprolaznog polja (npr. stvoren u zidu) kretanje je
  // slobodno dok ne izadje.
  // mask: ko se krece (MASK_ENEMY / MASK_HERO); 0 = dinamicke prepreke se ne gledaju.
  function move(x, z, dx, dz, radius = 0.3, mask = 0) {
    const r = Math.min(Math.max(radius, 0), 0.49);
    const len = Math.hypot(dx, dz),
      subs = len > MAX_SUB ? Math.ceil(len / MAX_SUB) : 1,
      sx = dx / subs,
      sz = dz / subs;
    for (let s = 0; s < subs; s++) {
      const cx = Math.floor(x),
        cz = Math.floor(z);
      if (!cellWalk(cx, cz)) {
        x += sx;
        z += sz;
        continue;
      }
      const from = cz * w + cx;
      if (sx !== 0) {
        let nx = x + sx;
        const z0 = Math.floor(z - r + EPS),
          z1 = Math.floor(z + r - EPS);
        if (sx > 0) {
          const col = Math.floor(nx + r - EPS);
          if (col > Math.floor(x + r - EPS))
            for (let rz = z0; rz <= z1; rz++) if (blockedFrom(from, col, rz, mask)) ((nx = col - r), (rz = z1));
        } else {
          const col = Math.floor(nx - r + EPS);
          if (col < Math.floor(x - r + EPS))
            for (let rz = z0; rz <= z1; rz++) if (blockedFrom(from, col, rz, mask)) ((nx = col + 1 + r), (rz = z1));
        }
        x = nx;
      }
      if (sz !== 0) {
        let nz = z + sz;
        const x0 = Math.floor(x - r + EPS),
          x1 = Math.floor(x + r - EPS);
        if (sz > 0) {
          const row = Math.floor(nz + r - EPS);
          if (row > Math.floor(z + r - EPS))
            for (let rx = x0; rx <= x1; rx++) if (blockedFrom(from, rx, row, mask)) ((nz = row - r), (rx = x1));
        } else {
          const row = Math.floor(nz - r + EPS);
          if (row < Math.floor(z - r + EPS))
            for (let rx = x0; rx <= x1; rx++) if (blockedFrom(from, rx, row, mask)) ((nz = row + 1 + r), (rx = x1));
        }
        z = nz;
      }
    }
    return { x, z };
  }

  // ---- flow field: Dijkstra u 8 pravaca od ciljnih polja; svako polje pamti jedinicni smer ka boljem susedu.

  function buildField(seeds, tx, tz) {
    const dist = new Float32Array(n).fill(Infinity),
      dirX = new Float32Array(n),
      dirZ = new Float32Array(n),
      heap = new MinHeap(n * 2);
    for (const i of seeds) {
      dist[i] = 0;
      heap.push(i, 0);
    }
    while (heap.size) {
      const d = heap.topKey(),
        i = heap.pop();
      if (d > dist[i]) continue;
      const x = i % w,
        z = (i - x) / w;
      for (let k = 0; k < 8; k++) {
        const ax = x + NX[k],
          az = z + NZ[k];
        if (!inside(ax, az)) continue;
        const j = az * w + ax;
        if (!step(j, i)) continue;
        // dijagonala samo kad su oba ortogonalna polja prolazna iz j (bez secenja uglova zida)
        if (k >= 4 && (!step(j, az * w + x) || !step(j, z * w + ax))) continue;
        const nd = d + COST[k] * (cost[i] + cost[j]) * 0.5;
        if (nd < dist[j]) {
          dist[j] = nd;
          heap.push(j, nd);
        }
      }
    }
    // smer: ka najboljem susedu (najmanja udaljenost + cena koraka); ciljna polja gledaju pravo ka tacki cilja
    for (let i = 0; i < n; i++) {
      if (!Number.isFinite(dist[i])) continue;
      const x = i % w,
        z = (i - x) / w;
      if (dist[i] === 0) {
        const vx = tx - (x + 0.5),
          vz = tz - (z + 0.5),
          l = Math.hypot(vx, vz);
        if (l > 1e-6) ((dirX[i] = vx / l), (dirZ[i] = vz / l));
        continue;
      }
      let best = dist[i],
        bk = -1;
      for (let k = 0; k < 8; k++) {
        const ax = x + NX[k],
          az = z + NZ[k];
        if (!inside(ax, az)) continue;
        const j = az * w + ax;
        if (!step(i, j)) continue;
        if (k >= 4 && (!step(i, az * w + x) || !step(i, z * w + ax))) continue;
        const v = dist[j] + COST[k] * 1e-3; // mala kazna: pri jednakoj udaljenosti radije pravo nego dijagonalno
        if (v < best) ((best = v), (bk = k));
      }
      if (bk >= 0) {
        const inv = bk >= 4 ? 1 / SQRT2 : 1;
        dirX[i] = NX[bk] * inv;
        dirZ[i] = NZ[bk] * inv;
      }
    }
    return { w, h, tx, tz, dist, dirX, dirZ };
  }

  let wellField = null;
  // Cilj bunara: prolazna polja do 3 polja od centra bunara (sam bunar je prepreka, cudovista ga napadaju spolja).
  function flowToWell() {
    if (wellField) return wellField;
    const { x: wx, z: wz } = map.well,
      seeds = [];
    for (let r = 2.5; !seeds.length && r < 8; r += 1)
      for (let cz = Math.floor(wz - r); cz <= wz + r; cz++)
        for (let cx = Math.floor(wx - r); cx <= wx + r; cx++)
          if (cellWalk(cx, cz) && Math.hypot(cx + 0.5 - wx, cz + 0.5 - wz) <= r) seeds.push(cz * w + cx);
    wellField = buildField(seeds, wx, wz);
    return wellField;
  }

  // Jedinicni smer iz tacke: bilinearno izmedju smerova 4 najbliza centra polja (samo dostizna polja), pa je
  // kretanje glatko i ne cik-cak po 45 stepeni. Nedostizna tacka vraca { x: 0, z: 0 }.
  function dirToWell(field, x, z, out = { x: 0, z: 0 }) {
    const fx = x - 0.5,
      fz = z - 0.5,
      x0 = Math.floor(fx),
      z0 = Math.floor(fz),
      tx = fx - x0,
      tz = fz - z0;
    const { dist, dirX, dirZ } = field;
    let vx = 0,
      vz = 0;
    for (let k = 0; k < 4; k++) {
      const cx = x0 + (k & 1),
        cz = z0 + (k >> 1);
      if (!inside(cx, cz)) continue;
      const i = cz * w + cx;
      if (!Number.isFinite(dist[i])) continue;
      const wt = (k & 1 ? tx : 1 - tx) * (k >> 1 ? tz : 1 - tz);
      vx += dirX[i] * wt;
      vz += dirZ[i] * wt;
    }
    let l = Math.hypot(vx, vz);
    if (l < 1e-4) {
      // smerovi se poniste (ili nema suseda): uzmi smer polja u kome je tacka
      const cx = Math.floor(x),
        cz = Math.floor(z);
      if (inside(cx, cz) && Number.isFinite(dist[cz * w + cx])) {
        vx = dirX[cz * w + cx];
        vz = dirZ[cz * w + cx];
        l = Math.hypot(vx, vz);
      }
    }
    if (l < 1e-4) ((out.x = 0), (out.z = 0));
    else ((out.x = vx / l), (out.z = vz / l));
    return out;
  }

  // Udaljenost po putu do cilja (u poljima; trava i plicak se racunaju skuplje); Infinity ako se ne stize.
  function distTo(field, x, z) {
    const cx = Math.floor(x),
      cz = Math.floor(z);
    return inside(cx, cz) ? field.dist[cz * w + cx] : Infinity;
  }

  const cache = new Map();
  // Flow field ka proizvoljnoj tacki; kes po ciljnom polju (stari se izbacuju kad ih ima previse).
  function flowTo(x, z) {
    const cx = Math.floor(x),
      cz = Math.floor(z),
      key = cz * w + cx;
    let f = cache.get(key);
    if (f) {
      cache.delete(key);
      cache.set(key, f);
      return f;
    }
    const seed = nearestWalkable(cx, cz);
    f = buildField(seed < 0 ? [] : [seed], cx + 0.5, cz + 0.5);
    cache.set(key, f);
    if (cache.size > FIELD_CACHE) cache.delete(cache.keys().next().value);
    return f;
  }

  // Najblize prolazno polje (cilj u zidu, npr. boss stoji uz stenu).
  function nearestWalkable(cx, cz) {
    for (let r = 0; r < 6; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          if (cellWalk(cx + dx, cz + dz)) return (cz + dz) * w + cx + dx;
        }
    return -1;
  }

  // Oblasti: indeks po polju (0 = nijedna). Arene su takodje oblasti (svoja tema).
  const areas = [...(map.regions ?? []), ...(map.arenas ?? []), ...(map.rooms ?? [])],
    regionIdx = new Uint8Array(n);
  areas.forEach((a, k) => {
    const [rx, rz, rw, rh] = a.rect;
    for (let cz = Math.max(0, rz); cz < Math.min(h, rz + rh); cz++)
      for (let cx = Math.max(0, rx); cx < Math.min(w, rx + rw); cx++) regionIdx[cz * w + cx] ||= k + 1;
  });
  const areaAt = (x, z) => {
    const cx = Math.floor(x),
      cz = Math.floor(z);
    return inside(cx, cz) ? areas[regionIdx[cz * w + cx] - 1] : undefined;
  };
  const regionAt = (x, z) => areaAt(x, z)?.id ?? null;
  const themeAt = (x, z) => areaAt(x, z)?.theme ?? null;

  return {
    w,
    h,
    kind,
    level,
    walkable,
    height,
    move,
    flowToWell,
    dirToWell,
    dirTo: dirToWell, // isto za bilo koji field (flowTo); ime jasnije u kodu bosova
    distTo,
    flowTo,
    regionAt,
    themeAt,
    setBlock,
    clearBlock,
    blockedAt,
  };
}

// Binarni heap (indeks, kljuc) bez alokacije po elementu; dupli unosi su dozvoljeni (lenjo brisanje u Dijkstri).
class MinHeap {
  constructor(cap) {
    this.ids = new Int32Array(cap);
    this.keys = new Float32Array(cap);
    this.size = 0;
  }
  push(id, key) {
    if (this.size === this.ids.length) {
      const ids = new Int32Array(this.size * 2),
        keys = new Float32Array(this.size * 2);
      ids.set(this.ids);
      keys.set(this.keys);
      this.ids = ids;
      this.keys = keys;
    }
    let i = this.size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.keys[p] <= key) break;
      this.ids[i] = this.ids[p];
      this.keys[i] = this.keys[p];
      i = p;
    }
    this.ids[i] = id;
    this.keys[i] = key;
  }
  topKey() {
    return this.keys[0];
  }
  pop() {
    const top = this.ids[0],
      id = this.ids[--this.size],
      key = this.keys[this.size];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= this.size) break;
      if (c + 1 < this.size && this.keys[c + 1] < this.keys[c]) c++;
      if (this.keys[c] >= key) break;
      this.ids[i] = this.ids[c];
      this.keys[i] = this.keys[c];
      i = c;
    }
    this.ids[i] = id;
    this.keys[i] = key;
    return top;
  }
}
