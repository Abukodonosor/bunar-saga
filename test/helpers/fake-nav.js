// Jednostavna verzija nav API-ja iz docs/ENGINE.md (odeljak 3) nad mrezom polja, samo za testove simulacije.
// Pravi nav pravi deo za mapu (public/engine/world); simulacija koristi samo ove funkcije.
const N8 = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
];

// grid: Uint8Array w*h, 1 = hoda se. well: { x, z, r }
export function createFakeNav({ w, h, grid, well }) {
  const ok = (x, z) => {
    const cx = Math.floor(x),
      cz = Math.floor(z);
    return cx >= 0 && cz >= 0 && cx < w && cz < h && grid[cz * w + cx] === 1;
  };
  const free = (x, z, r) => ok(x - r, z - r) && ok(x + r, z - r) && ok(x - r, z + r) && ok(x + r, z + r);

  function bfs(sources) {
    const dist = new Int32Array(w * h).fill(-1),
      next = new Int32Array(w * h).fill(-1),
      q = new Int32Array(w * h);
    let head = 0,
      tail = 0;
    for (const i of sources) {
      dist[i] = 0;
      q[tail++] = i;
    }
    while (head < tail) {
      const i = q[head++],
        x = i % w,
        z = (i - x) / w;
      for (const [dx, dz] of N8) {
        const nx = x + dx,
          nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
        const j = nz * w + nx;
        if (grid[j] !== 1 || dist[j] !== -1) continue;
        // dijagonala ne sece ugao zida
        if (dx && dz && (grid[z * w + nx] !== 1 || grid[nz * w + x] !== 1)) continue;
        dist[j] = dist[i] + 1;
        next[j] = i;
        q[tail++] = j;
      }
    }
    return { dist, next };
  }

  const cellsAround = (x, z, r) => {
    const out = [];
    for (let cz = Math.floor(z - r); cz <= Math.floor(z + r); cz++)
      for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++)
        if (
          cx >= 0 &&
          cz >= 0 &&
          cx < w &&
          cz < h &&
          grid[cz * w + cx] === 1 &&
          (cx + 0.5 - x) ** 2 + (cz + 0.5 - z) ** 2 <= r * r
        )
          out.push(cz * w + cx);
    return out.length ? out : [Math.floor(z) * w + Math.floor(x)];
  };

  // Dinamicke prepreke (docs/ENGINE.md 7.10): id -> { cells: Set(indeks polja), mask }. Blok vazi samo za
  // `move(..., mask)` cija maska ima zajednicki bit sa blokom; bez maske (stari pozivi) blokovi se ne vide.
  const blocks = new Map();
  const blocked = (x, z, r, mask) => {
    if (!mask || !blocks.size) return false;
    for (const b of blocks.values()) {
      if (!(b.mask & mask)) continue;
      for (const [px, pz] of [
        [x - r, z - r],
        [x + r, z - r],
        [x - r, z + r],
        [x + r, z + r],
      ])
        if (b.cells.has(Math.floor(pz) * w + Math.floor(px))) return true;
    }
    return false;
  };

  return {
    walkable: ok,
    height: () => 0,
    move(x, z, dx, dz, radius = 0.4, mask = 0) {
      const r = Math.min(radius, 0.45);
      let nx = x,
        nz = z;
      if (free(x + dx, z, r) && !blocked(x + dx, z, r, mask)) nx = x + dx;
      if (free(nx, z + dz, r) && !blocked(nx, z + dz, r, mask)) nz = z + dz;
      return { x: nx, z: nz };
    },
    setBlock(id, cells, mask = 0xff) {
      blocks.set(id, { cells: new Set(cells.map(([cx, cz]) => cz * w + cx)), mask });
    },
    clearBlock(id) {
      blocks.delete(id);
    },
    blocks, // za testove
    flowToWell: () => bfs(cellsAround(well.x, well.z, well.r ?? 1.5)),
    flowTo: (x, z) => bfs(cellsAround(x, z, 0.8)),
    dirToWell(field, x, z) {
      const i = Math.floor(z) * w + Math.floor(x);
      const n = field.next[i];
      if (n < 0) return { x: 0, z: 0 };
      const tx = (n % w) + 0.5,
        tz = Math.floor(n / w) + 0.5,
        dx = tx - x,
        dz = tz - z,
        l = Math.hypot(dx, dz) || 1;
      return { x: dx / l, z: dz / l };
    },
    regionAt: () => 'livada',
  };
}
