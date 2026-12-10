// Zajednicki alati za modele bosova: porodice tonova za paletu i "pocepane" ivice. Nije model (nije u registru).
import { shade } from '../../../engine/voxel/builder.js';

// Svaka boja dobija porodicu tonova, kao u Adventure Pack-u: ime (osnova), imeL (odsjaj), imeD (senka),
// imeK (duboka senka za konture i uvucena mesta).
export function tones(base) {
  const out = {};
  for (const [k, hex] of Object.entries(base)) {
    out[k] = hex;
    out[`${k}L`] = shade(hex, 1.3);
    out[`${k}D`] = shade(hex, 0.7);
    out[`${k}K`] = shade(hex, 0.48);
  }
  return out;
}

// Deterministicki "slucajan" broj 0-1 za (a, b, seed): pocepani rubovi i pege izgledaju isto pri svakom ucitavanju.
export const noise = (a, b, seed = 0) => {
  let n = Math.imul(a + 31, 73856093) ^ Math.imul(b + 17, 19349663) ^ Math.imul(seed + 5, 83492791);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

// Pocepan donji rub: u svakoj koloni x (i sloju z) brise do `depth` voxela odozdo, po sumu.
export function ragBottom(part, depth, seed = 1) {
  const [w, , d] = part.size;
  for (let x = 0; x < w; x++) {
    const cut = Math.floor(noise(x, 0, seed) * (depth + 1));
    for (let y = 0; y < cut; y++) for (let z = 0; z < d; z++) part.set(x, y, z, null);
  }
  return part;
}
