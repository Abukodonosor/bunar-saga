// Alati za props modele nivoa (drvece, kuce, rusevine, zamak): krosnje u tri tona, kora, linije grana, kamen
// sa fugama, daske, krov na dve vode i jednostavne animacije njihanja. Nije u registru (samo pomocnik).
import { noise } from '../monsters/kit.js';

export { fam, cyc, mottle, noise } from '../monsters/kit.js';

// Krosnja (elipsoid sa neravnom ivicom): gornji deo svetliji, donji tamniji, mrlje po sumu. `k` je kljuc porodice
// boja (k, kD, kL); `seed` menja raspored mrlja izmedju vrsta.
export function leafBlob(p, cx, cy, cz, rx, ry, rz, k, seed = 0, rough = 0.1) {
  for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++)
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const u = (x + 0.5 - cx) / rx,
          v = (y + 0.5 - cy) / ry,
          q = (z + 0.5 - cz) / rz,
          d = u * u + v * v + q * q,
          n = noise(x + seed * 7, y, z + seed * 13);
        if (d > 1 || (d > 1 - rough && n < 0.45)) continue;
        let c = k;
        if (v > 0.25 + n * 0.3) c = `${k}L`;
        else if (v < -0.35 + n * 0.25) c = `${k}D`;
        else if (n > 0.86) c = `${k}L`;
        else if (n < 0.1) c = `${k}D`;
        p.set(x, y, z, c);
      }
  return p;
}

// Stablo (valjak po y) sa prugama kore: svetle i tamne vertikalne trake po sumu.
export function trunk(p, cx, cz, r, y0, y1, k, seed = 0) {
  for (let y = y0; y <= y1; y++)
    for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if ((x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2 > r * r) continue;
        const n = noise(x + seed, Math.floor(y / 3), z);
        p.set(x, y, z, n < 0.25 ? `${k}D` : n > 0.85 ? `${k}L` : k);
      }
  return p;
}

// Debela linija (grana, korenje): niz kugli od a do b, poluprecnik od r0 do r1.
export function line(p, a, b, r0, r1, c) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 2) + 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      r = r0 + (r1 - r0) * t,
      x = a[0] + (b[0] - a[0]) * t,
      y = a[1] + (b[1] - a[1]) * t,
      z = a[2] + (b[2] - a[2]) * t;
    if (r < 0.75) p.set(Math.floor(x), Math.floor(y), Math.floor(z), c);
    else p.sphere(x, y, z, r, c);
  }
  return p;
}

// Kamena kutija sa fugama: redovi blokova (svaki drugi red pomeren), fuga tamnija, blokovi u dva tona.
export function stoneBox(p, x0, y0, z0, x1, y1, z1, k, bw = 4, bh = 3) {
  for (let y = y0; y <= y1; y++)
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) {
        const ly = y - y0,
          row = Math.floor(ly / bh),
          off = row % 2 ? Math.floor(bw / 2) : 0,
          bxi = Math.floor((x + z + off) / bw),
          mortar = ly % bh === bh - 1 || (x + z + off) % bw === 0;
        const n = noise(bxi, row, 3);
        p.set(x, y, z, mortar ? `${k}D` : n < 0.3 ? `${k}L` : k);
      }
  return p;
}

// Daske: kutija sa trakama duz ose ('x' | 'z' | 'y'), naizmenicni tonovi i tamna fuga.
export function planks(p, x0, y0, z0, x1, y1, z1, k, axis = 'y', wdt = 2) {
  for (let y = y0; y <= y1; y++)
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) {
        const across = axis === 'y' ? x + z : axis === 'x' ? y + z : x + y,
          s = Math.floor(across / wdt),
          edge = across % wdt === 0 && wdt > 1;
        p.set(x, y, z, edge ? `${k}D` : s % 3 === 1 ? `${k}L` : k);
      }
  return p;
}

// Krov na dve vode sa slemenom duz x: od (x0..x1, z0..z1) na visini y0 penje se po jedan red na svaka `run`
// voxela ka sredini; crep u redovima (svaki drugi red tamniji), sleme svetlije.
export function roofX(p, x0, x1, z0, z1, y0, k, run = 1) {
  const half = Math.floor((z1 - z0 + 1) / 2);
  for (let i = 0; i < half; i++) {
    const y = y0 + Math.floor(i / run),
      c = i % 2 ? `${k}D` : k;
    p.box(x0, y, z0 + i, x1, y, z0 + i, c).box(x0, y, z1 - i, x1, y, z1 - i, c);
    for (let x = x0 + (i % 2); x <= x1; x += 3) p.set(x, y, z0 + i, `${k}L`).set(x, y, z1 - i, `${k}L`);
  }
  const top = y0 + Math.floor((half - 1) / run) + 1;
  p.box(x0, top - 1, z0 + half - 1, x1, top - 1, z1 - half + 1, `${k}L`);
  return top;
}

// Zabat (trougao zida ispod krova sa slemenom duz x) na x = xs, od z0 do z1, od y0 nagore.
export function gable(p, xs, z0, z1, y0, c, run = 1) {
  const half = Math.floor((z1 - z0 + 1) / 2);
  for (let i = 0; i < half; i++) p.box(xs, y0, z0 + i, xs, y0 + Math.floor(i / run), z1 - i, c);
}

// Njihanje dela u mirovanju (krosnja, trska, zastava): rz/rx u stepenima.
export const swayKeys = (a = 2, b = 1.2) => [
  [0, { rz: -a, rx: b * 0.5 }],
  [0.5, { rz: a, rx: -b * 0.5 }],
];

// Puno potkrovlje ispod krova roofX (isti z0/z1 i run): zidovi zabata i unutrasnjost, pa donja strana krova nema
// vidljivih lica osim prepusta (manje lica, isti izgled spolja).
export function attic(p, xa, xb, za, zb, rz0, rz1, y0, run, c) {
  for (let z = za; z <= zb; z++) {
    const i = Math.min(z - rz0, rz1 - z),
      top = y0 + Math.floor(i / run) - 1;
    if (top >= y0) p.box(xa, y0, z, xb, top, z, c);
  }
}

// Brise usamljene voxele (bez ijednog suseda, ni dijagonalnog): ostaci linija i mrlja koji bi lebdeli.
export function cleanup(p) {
  const [w, h, d] = p.size;
  for (let z = 0; z < d; z++)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!p.get(x, y, z)) continue;
        let n = 0;
        for (let dz = -1; dz <= 1 && !n; dz++)
          for (let dy = -1; dy <= 1 && !n; dy++)
            for (let dx = -1; dx <= 1 && !n; dx++) if ((dx || dy || dz) && p.get(x + dx, y + dy, z + dz)) n++;
        if (!n) p.set(x, y, z, null);
      }
  return p;
}
