// Prostorni hes (celije 2x2): svi upiti "ko je blizu" idu kroz njega, nikad O(n^2) po svim jedinicama.
// Povezane liste u tipiziranim nizovima: punjenje svakog koraka je jeftino i ne pravi smece.
export function createHash(w, h, cell = 2) {
  const cw = Math.max(1, Math.ceil(w / cell)),
    ch = Math.max(1, Math.ceil(h / cell));
  const head = new Int32Array(cw * ch).fill(-1);
  const items = new Array(512);
  let next = new Int32Array(512),
    n = 0;
  const cellOf = (x, z) => {
    const cx = Math.min(cw - 1, Math.max(0, Math.floor(x / cell))),
      cz = Math.min(ch - 1, Math.max(0, Math.floor(z / cell)));
    return cz * cw + cx;
  };
  return {
    clear() {
      head.fill(-1);
      n = 0;
    },
    insert(e) {
      if (n === items.length) {
        const nn = new Int32Array(n * 2);
        nn.set(next);
        next = nn;
        items.length = n * 2;
      }
      const c = cellOf(e.x, e.z);
      items[n] = e;
      next[n] = head[c];
      head[c] = n++;
    },
    // fn(e, d2) za svaku jedinicu ciji centar je u krugu r (+ njen poluprecnik); fn vrati true = stani
    query(x, z, r, fn) {
      const reach = r + 2;
      const x0 = Math.max(0, Math.floor((x - reach) / cell)),
        x1 = Math.min(cw - 1, Math.floor((x + reach) / cell)),
        z0 = Math.max(0, Math.floor((z - reach) / cell)),
        z1 = Math.min(ch - 1, Math.floor((z + reach) / cell));
      for (let cz = z0; cz <= z1; cz++)
        for (let cx = x0; cx <= x1; cx++)
          for (let i = head[cz * cw + cx]; i !== -1; i = next[i]) {
            const e = items[i],
              dx = e.x - x,
              dz = e.z - z,
              rr = r + (e.r || 0),
              d2 = dx * dx + dz * dz;
            if (d2 <= rr * rr && fn(e, d2)) return;
          }
    },
    get size() {
      return n;
    },
  };
}

// Najbliza jedinica u krugu koja prolazi filter (ili null). Jednake udaljenosti: pobedjuje manji id (determinizam).
export function nearest(hash, x, z, r, filter) {
  let best = null,
    bd = Infinity;
  hash.query(x, z, r, (e, d2) => {
    if ((d2 < bd || (d2 === bd && e.id < best.id)) && (!filter || filter(e))) {
      bd = d2;
      best = e;
    }
  });
  return best;
}
