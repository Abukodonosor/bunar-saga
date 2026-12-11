// Seme -> uvek ista "slucajnost": muzika se menja iz takta u takt, ali isti seed daje isti komad (testovi, renderi).
// mulberry32: brz, 32-bitni, dovoljno dobar za note (nije za kriptografiju).
export function createRng(seed = 1) {
  let a = seed >>> 0 || 0x9e3779b9;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    // ceo broj u [lo, hi]
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    chance: p => next() < p,
    pick: arr => arr[Math.floor(next() * arr.length)],
    // tezinski izbor: { kljuc: tezina } ili [[vrednost, tezina], ...]
    weighted(w) {
      const list = Array.isArray(w) ? w : Object.entries(w);
      let sum = 0;
      for (const [, x] of list) sum += x;
      let r = next() * sum;
      for (const [v, x] of list) if ((r -= x) < 0) return v;
      return list[list.length - 1][0];
    },
  };
}

// Mesanje vise brojeva/niski u jedno seme (npr. tema + sekcija + ponavljanje).
export function mixSeed(...parts) {
  let h = 0x811c9dc5;
  for (const p of parts) {
    const s = String(p);
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    h = Math.imul(h ^ 0xff, 0x01000193);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  return (h ^ (h >>> 15)) >>> 0;
}
