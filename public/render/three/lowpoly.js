// Low-poly mreza u stilu Warcraft 3 iz istog dela voxel modela (docs/STILOVI-MODELA.md). CISTO (testira se u node-u).
// Isti koordinatni sistem kao engine/voxel/mesh.js (voxeli dela), pa animacije, pivot i matrice delova ostaju iste.
//  - deo se prvo ukrupni (blok 2x2x2 -> jedna celija, cela kad ima bar 2 puna voxela): manje poligona, deblji oblici;
//  - povrs je surface nets (smooth.js) sa par koraka opustanja: zaobljeni oblici, a fasete se vide;
//  - delovi sa licem (glava, vilica, brada) ostaju u punoj rezoluciji, da oci i usta ne nestanu;
//  - svaki trougao ima svoju normalu (flat shading, vidljive fasete) i jednu boju;
//  - boje su zasicenije i ravne (bez AO i sitne varijacije tona), kao rucno bojene teksture.
// Izlaz kao meshPart: { verts: Float32Array [x,y,z, nx,ny,nz, r,g,b, glow]*, index, tris }.
import { smoothPart } from './smooth.js';

export const LOWPOLY_STRIDE = 10;
const MIN_COARSE = 6; // deo tanji od ovoga ostaje u punoj rezoluciji (ruke, oruzje), inace bi nestao
const FACE = /^(head|jaw|beard|face|nose)/; // lice: crta se voxel po voxel (oci su 1 voxel)

// Ukrupnjavanje dela: najcesca boja bloka; blok je pun kad ima bar `keep` punih voxela.
export function coarsen(part, step = 2, keep = 2) {
  const [w, h, d] = part.size,
    W = Math.ceil(w / step),
    H = Math.ceil(h / step),
    D = Math.ceil(d / step),
    data = new Uint8Array(W * H * D),
    count = new Map();
  for (let z = 0; z < D; z++)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        count.clear();
        let n = 0;
        for (let k = 0; k < step; k++)
          for (let j = 0; j < step; j++)
            for (let i = 0; i < step; i++) {
              const X = x * step + i,
                Y = y * step + j,
                Z = z * step + k;
              if (X >= w || Y >= h || Z >= d) continue;
              const c = part.data[X + w * (Y + h * Z)];
              if (!c) continue;
              n++;
              count.set(c, (count.get(c) ?? 0) + 1);
            }
        if (n < keep) continue;
        let best = 0,
          bc = 0;
        for (const [c, m] of count) if (m > best) ((best = m), (bc = c));
        data[x + W * (y + H * z)] = bc;
      }
  return { size: [W, H, D], data };
}

// zasicenje oko sive (sat > 1 = jace boje) i blago posvetljenje
export function paint(r, g, b, sat = 1.35, gain = 1.06) {
  const m = (r + g + b) / 3,
    f = v => Math.max(0, Math.min(1, (m + (v - m) * sat) * gain));
  return [f(r), f(g), f(b)];
}

export function lowPolyPart(part, palette, { glow = [], sat = 1.35, gain = 1.06, relax = 3 } = {}) {
  const step = Math.min(...part.size) >= MIN_COARSE && !FACE.test(part.name ?? '') ? 2 : 1;
  const src = step > 1 ? coarsen(part, step) : part;
  const sm = smoothPart(src, palette, { glow, relax, tone: 0 }),
    S = 11; // SMOOTH_STRIDE
  const tris = sm.index.length / 3,
    verts = new Float32Array(tris * 3 * LOWPOLY_STRIDE);
  const p = [0, 0, 0].map(() => [0, 0, 0]);
  for (let t = 0; t < tris; t++) {
    let cr = 0,
      cg = 0,
      cb = 0,
      lit = 0;
    for (let c = 0; c < 3; c++) {
      const o = sm.index[t * 3 + c] * S;
      p[c][0] = sm.verts[o] * step;
      p[c][1] = sm.verts[o + 1] * step;
      p[c][2] = sm.verts[o + 2] * step;
      cr += sm.verts[o + 6];
      cg += sm.verts[o + 7];
      cb += sm.verts[o + 8];
      lit = Math.max(lit, sm.verts[o + 9]);
    }
    const ax = p[1][0] - p[0][0],
      ay = p[1][1] - p[0][1],
      az = p[1][2] - p[0][2],
      bx = p[2][0] - p[0][0],
      by = p[2][1] - p[0][1],
      bz = p[2][2] - p[0][2];
    let nx = ay * bz - az * by,
      ny = az * bx - ax * bz,
      nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz) || 1;
    ((nx /= l), (ny /= l), (nz /= l));
    // boja trougla: prosek temena (svi iz istog punog voxela) pa zasicenje; svetle boje ostaju kakve jesu
    const col = lit ? [cr / 3, cg / 3, cb / 3] : paint(cr / 3, cg / 3, cb / 3, sat, gain);
    for (let c = 0; c < 3; c++) {
      const o = (t * 3 + c) * LOWPOLY_STRIDE;
      verts.set([p[c][0], p[c][1], p[c][2], nx, ny, nz, col[0], col[1], col[2], lit], o);
    }
  }
  const n = tris * 3,
    index = n > 65535 ? new Uint32Array(n) : new Uint16Array(n);
  for (let i = 0; i < n; i++) index[i] = i;
  return { verts, index, tris };
}
