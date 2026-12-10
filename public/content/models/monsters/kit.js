// Zajednicki alati za modele cudovista i predmeta: porodice tonova, ciklusi kljuceva i deljenje animacija
// izmedju punog modela i LOD-a (isti pokreti na obe rezolucije, pa horda izgleda kao i pojedinac).
import { shade } from '../../../engine/voxel/builder.js';

// Porodica od tri tona: osnova, tamni (D) i svetli (L), kao u Adventure Pack paleti.
export const fam = (name, hex, d = 0.7, l = 1.3) => ({
  [name]: hex,
  [`${name}D`]: shade(hex, d),
  [`${name}L`]: shade(hex, l),
});

// Petlja od ravnomerno rasporedjenih poza: cyc(a, b) = [[0, a], [0.5, b]] (zatvara se sama ka prvoj).
export const cyc = (...poses) => poses.map((p, i) => [i / poses.length, p]);

// Deterministicki "sum" 0-1 po koordinati (sare krzna, oblaci), isti na svakom pokretanju.
export const noise = (x, y, z) => {
  let n = Math.imul(x + 97, 73856093) ^ Math.imul(y + 13, 19349663) ^ Math.imul(z + 5, 83492791);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

// Sare: postojeci voxeli boje `only` se po sumu prebojavaju u `dark` / `light` (krzno, kamen, oblak).
export function mottle(part, only, dark, light, amount = 0.25) {
  const [w, h, d] = part.size;
  for (let z = 0; z < d; z++)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const v = noise(x, y, z);
        if (v < amount) part.paint(x, y, z, x, y, z, dark, only);
        else if (light && v > 1 - amount) part.paint(x, y, z, x, y, z, light, only);
      }
  return part;
}

// Doda animacije u model. U LOD-u ostaju samo kljucevi delova koji postoje, a pomeraji se skaliraju
// (LOD ima dvostruko veci voxel, pa je isti pomeraj u svetu pola voxela).
export function addAnims(m, anims, move = 1) {
  for (const [name, a] of Object.entries(anims)) {
    const keys = {};
    for (const [part, ks] of Object.entries(a.keys))
      if (m.get(part))
        keys[part] = ks.map(([t, v]) => {
          const o = { ...v };
          for (const c of ['x', 'y', 'z']) if (o[c] !== undefined) o[c] *= move;
          return [t, o];
        });
    m.anim(name, { ...a, keys });
  }
}
