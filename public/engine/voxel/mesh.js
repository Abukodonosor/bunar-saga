// Mreza trouglova iz dela voxel modela. CISTO (testira se u node-u).
// - samo vidljiva lica (sused prazan),
// - ambient occlusion po temenu (tri suseda oko ugla: uvuceni uglovi su tamniji, kao u pravim voxel igrama),
// - blaga varijacija tona po voxelu (deterministicki hash), da velike povrsine ne budu ravne kao plastika,
// - dijagonala kvadrata se bira po AO, da prelaz bude gladak.
// Izlaz: { verts: Float32Array [x,y,z, nx,ny,nz, r,g,b, glow]*, index: Uint16/Uint32Array, faces }
// Boje koje svetle (glow) nemaju AO ni varijaciju tona: treba da izgledaju kao izvor svetla.
export const STRIDE = 10;

const FACES = [
  // normala, cetiri ugla (u jedinicnoj kocki), osa "u" i "v" za AO susede
  {
    n: [1, 0, 0],
    c: [
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
      [1, 0, 1],
    ],
    u: [0, 1, 0],
    v: [0, 0, 1],
  },
  {
    n: [-1, 0, 0],
    c: [
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
      [0, 0, 0],
    ],
    u: [0, 1, 0],
    v: [0, 0, -1],
  },
  {
    n: [0, 1, 0],
    c: [
      [0, 1, 0],
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
    ],
    u: [0, 0, 1],
    v: [1, 0, 0],
  },
  {
    n: [0, -1, 0],
    c: [
      [0, 0, 1],
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
    ],
    u: [0, 0, -1],
    v: [1, 0, 0],
  },
  {
    n: [0, 0, 1],
    c: [
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
      [0, 0, 1],
    ],
    u: [0, 1, 0],
    v: [-1, 0, 0],
  },
  {
    n: [0, 0, -1],
    c: [
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
      [1, 0, 0],
    ],
    u: [0, 1, 0],
    v: [1, 0, 0],
  },
];
// Jacina svetla po broju zaklonjenih suseda ugla (0 = potpuno uvucen ugao).
const AO = [0.52, 0.7, 0.86, 1];

const hash = (x, y, z) => {
  let n = Math.imul(x + 11, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(z + 3, 2147483647);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const rgb = hex => {
  const v = parseInt(hex.slice(1), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
};

export function meshPart(part, palette, { tone = 0.06, glow = [] } = {}) {
  const [w, h, d] = part.size,
    get = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= w || y >= h || z >= d ? 0 : part.data[x + w * (y + h * z)]),
    colors = palette.map(c => (c ? rgb(c) : null));
  const verts = [],
    index = [];
  let faces = 0;
  for (let z = 0; z < d; z++)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const ci = get(x, y, z);
        if (!ci) continue;
        const base = colors[ci],
          k = 1 + (hash(x, y, z) - 0.5) * 2 * tone;
        for (const f of FACES) {
          const [nx, ny, nz] = f.n;
          if (get(x + nx, y + ny, z + nz)) continue;
          const start = verts.length / STRIDE,
            lit = glow[ci] ? 1 : 0,
            ao = [];
          for (const [cx, cy, cz] of f.c) {
            // susedi ugla u sloju ispred lica: dve strane i dijagonala
            const su = [cx ? 1 : -1, cy ? 1 : -1, cz ? 1 : -1].map((s, i) => s * Math.abs(f.u[i])),
              sv = [cx ? 1 : -1, cy ? 1 : -1, cz ? 1 : -1].map((s, i) => s * Math.abs(f.v[i]));
            const ox = x + nx,
              oy = y + ny,
              oz = z + nz;
            const s1 = get(ox + su[0], oy + su[1], oz + su[2]) ? 1 : 0,
              s2 = get(ox + sv[0], oy + sv[1], oz + sv[2]) ? 1 : 0,
              cr = get(ox + su[0] + sv[0], oy + su[1] + sv[1], oz + su[2] + sv[2]) ? 1 : 0;
            const level = s1 && s2 ? 0 : 3 - (s1 + s2 + cr);
            ao.push(level);
            const b = lit ? 1 : AO[level] * k;
            verts.push(x + cx, y + cy, z + cz, nx, ny, nz, base[0] * b, base[1] * b, base[2] * b, lit);
          }
          // dijagonala ide kroz svetliji par uglova (inace AO pravi "rascep" na kvadratu)
          if (ao[0] + ao[2] >= ao[1] + ao[3]) index.push(start, start + 1, start + 2, start, start + 2, start + 3);
          else index.push(start + 1, start + 2, start + 3, start + 1, start + 3, start);
          faces++;
        }
      }
  const vcount = verts.length / STRIDE;
  return {
    verts: new Float32Array(verts),
    index: vcount > 65535 ? new Uint32Array(index) : new Uint16Array(index),
    faces,
  };
}
