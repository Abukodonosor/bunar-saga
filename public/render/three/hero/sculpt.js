// Vajanje u kodu za realisticne junake (docs/REALISTICNI-MODELI.md, put 1): glava iz jedne guste kugle sa oblicima lica
// (cone, obrve, duplje, nos, jagodice, usne, brada, cetvrtasta vilica) umesto spojenih kugli, i kosa/brada od mnogo
// pramenova spojenih u jednu mrezu (jedan poziv crtanja po materijalu). Sve CISTO osim THREE geometrija.
import { taperedTube, merge } from './kit.js';

const G = (d2, s) => Math.exp(-d2 / (2 * s * s));
const bump = (x, y, z, c, sx, sy, sz = sx) =>
  G(((x - c[0]) / sx) ** 2 + ((y - c[1]) / sy) ** 2 + ((z - c[2]) / sz) ** 2, 1);

// Oblik lica nad jedinicnom kuglom: pomeraj duz poluprecnika za pravac (x desno, y gore, z napred).
// face: { nose, brow, jaw, chin, cheek } jacine (1 = podrazumevano herojsko lice).
export function faceDisp(x, y, z, f = {}) {
  const k = (n, d = 1) => f[n] ?? d;
  let d = 0;
  // cvrsta obrva: traka iznad ociju, samo spreda
  d +=
    0.075 *
    k('brow') *
    Math.exp(-(((y - 0.3) / 0.075) ** 2)) *
    Math.max(0, z - 0.55) *
    Math.max(0, 1 - (x / 0.72) ** 2) *
    2.2;
  // duplje ociju
  for (const s of [-1, 1]) d -= 0.07 * bump(x, y, z, [s * 0.33, 0.15, 0.94], 0.13, 0.09, 0.2);
  // nos: koren, greben i vrh; krila nozdrva
  d += 0.1 * k('nose') * bump(x, y, z, [0, 0.07, 1], 0.07, 0.13, 0.3);
  d += 0.24 * k('nose') * bump(x, y, z, [0, -0.13, 1], 0.075, 0.1, 0.3);
  for (const s of [-1, 1]) d += 0.06 * k('nose') * bump(x, y, z, [s * 0.1, -0.2, 0.97], 0.055, 0.05, 0.3);
  // jagodice
  for (const s of [-1, 1]) d += 0.055 * k('cheek') * bump(x, y, z, [s * 0.52, -0.02, 0.82], 0.15, 0.1, 0.3);
  // usta: plitka linija, gornja i donja usna
  d -= 0.03 * bump(x, y, z, [0, -0.42, 0.95], 0.2, 0.035, 0.3);
  d += 0.035 * bump(x, y, z, [0, -0.375, 0.97], 0.15, 0.03, 0.3);
  d += 0.04 * bump(x, y, z, [0, -0.47, 0.96], 0.13, 0.035, 0.3);
  // brada i cetvrtasta vilica
  d += 0.08 * k('chin') * bump(x, y, z, [0, -0.72, 0.7], 0.17, 0.13, 0.3);
  for (const s of [-1, 1]) d += 0.07 * k('jaw') * bump(x, y, z, [s * 0.62, -0.55, 0.45], 0.2, 0.18, 0.3);
  // potiljak i ravne slepoocnice
  d += 0.05 * bump(x, y, z, [0, 0.12, -0.95], 0.4, 0.35, 0.3);
  for (const s of [-1, 1]) d -= 0.03 * bump(x, y, z, [s * 0.92, 0.25, 0.25], 0.2, 0.2, 0.3);
  return d;
}

// Tacka na povrsini vajane glave za pravac (dx, dy, dz), u koordinatama glave (centar 0). opts: { r, sx, sy, sz, face }
export function headPoint(dx, dy, dz, { r = 0.115, sx = 0.86, sy = 1.1, sz = 0.98, face = {} } = {}) {
  const l = Math.hypot(dx, dy, dz) || 1,
    x = dx / l,
    y = dy / l,
    z = dz / l,
    k = 1 + faceDisp(x, y, z, face);
  return [x * k * r * sx, y * k * r * sy, z * k * r * sz];
}

export function sculptHead(T, opts = {}) {
  const seg = opts.seg ?? 96,
    g = new T.SphereGeometry(1, seg, Math.round(seg * 0.75)),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...headPoint(p.getX(i), p.getY(i), p.getZ(i), opts));
  g.computeVertexNormals();
  return g;
}

// Mnogo pramenova u jednoj mrezi: list = [{ pts: [[x,y,z]...], r0, r1, flat }]
export function strands(T, list, { seg = 14, radial = 7 } = {}) {
  return merge(
    T,
    list.map(s => taperedTube(T, s.pts, s.r0, s.r1, { seg, radial, flat: s.flat ?? 1 })),
  );
}

// Deterministicki "slucajan" broj (isti lik svaki put)
export const rnd = n => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
