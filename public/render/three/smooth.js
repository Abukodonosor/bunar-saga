// Glatka mreza iz voxel dela (surface nets), za realisticnu fantaziju u Three backendu. CISTO (testira se u node-u).
// Isti ulaz kao engine/voxel/mesh.js (deo modela + paleta), isti koordinatni sistem (voxeli dela), pa animacije i
// matrice delova ostaju iste. Razlika: umesto kocki je zaobljena povrs sa glatkim normalama.
//  - uzorci su centri voxela; teme celije je prosek preseka ivica (povrs prolazi izmedju punog i praznog);
//  - par koraka opustanja (Laplace) zaobljava uglove, teme ostaje u svojoj celiji (detalji se ne gube);
//  - boja ostaje ostra po voxelu: svaki cetvorougao nosi boju svog punog voxela (temena se ne dele preko boja);
//  - zatamnjenje udubljenja iz broja punih uglova celije (umesto AO kocki);
//  - klasa materijala po boji iz imena kljuca palete (koza, tkanina, metal...) za PBR u shaderu.
// Izlaz: { verts: Float32Array [x,y,z, nx,ny,nz, r,g,b, glow, cls]*, index, quads }.
export const SMOOTH_STRIDE = 11;

// klase materijala (shader: render/three/materials.js, charMat)
export const CLS = {
  cloth: 0,
  skin: 1,
  leather: 2,
  fur: 3,
  hair: 4,
  metal: 5,
  gold: 6,
  wood: 7,
  stone: 8,
  eye: 9,
  glow: 10,
  plant: 11,
};
const RULES = [
  [/eye|pupil|iris|zenic/i, 'eye'],
  [/gold|brass|bronze|copper|crown|zlat/i, 'gold'],
  [/iron|steel|metal|blade|silver|chain|armou?r|plate|helm|sword|axe|coil|knife|dagger|tin|spear|pick/i, 'metal'],
  [/skin|face|hand|flesh|blush|lip|mouth/i, 'skin'],
  [/fur|pelt|mane|wool|tuft|krzn/i, 'fur'],
  [/hair|beard|brow|mustach|brk|lock|braid/i, 'hair'],
  [/boot|leather|belt|strap|pouch|glove|saddle|koz/i, 'leather'],
  [/wood|staff|handle|bow|club|bark|log|plank|trunk|drv/i, 'wood'],
  [/stone|rock|boulder|moss|pebble|kamen|cliff|brick/i, 'stone'],
  [/leaf|leaves|grass|vine|flower|petal|sprout|sheaf|wreath|plant|lisc/i, 'plant'],
];
export function classOf(name, glow) {
  if (glow) return CLS.glow;
  const base = (name ?? '').replace(/[LD]$/, '');
  for (const [re, c] of RULES) if (re.test(base)) return CLS[c];
  return CLS.cloth;
}

const rgb = hex => {
  const v = parseInt(hex.slice(1), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
};
const hash = (x, y, z) => {
  let n = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

export function smoothPart(part, palette, { glow = [], names = [], relax = 2, tone = 0.05 } = {}) {
  const [w, h, d] = part.size;
  const get = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= w || y >= h || z >= d ? 0 : part.data[x + w * (y + h * z)]);
  const colors = palette.map(c => (c ? rgb(c) : null)),
    cls = palette.map((c, i) => (c ? classOf(names[i], glow[i]) : 0));
  // celija (i, j, k) ima uglove u uzorcima (i..i+1, j..j+1, k..k+1), i od -1 do w-1
  const CW = w + 1,
    CH = h + 1,
    cid = (i, j, k) => i + 1 + CW * (j + 1 + CH * (k + 1));
  const cellV = new Map(); // id celije -> [x, y, z, punih uglova]
  for (let k = -1; k < d; k++)
    for (let j = -1; j < h; j++)
      for (let i = -1; i < w; i++) {
        let n = 0,
          sx = 0,
          sy = 0,
          sz = 0,
          c = 0;
        const s = [];
        for (let q = 0; q < 8; q++) {
          const v = get(i + (q & 1), j + ((q >> 1) & 1), k + ((q >> 2) & 1)) ? 1 : 0;
          s.push(v);
          n += v;
        }
        if (n === 0 || n === 8) continue;
        // preseci 12 ivica: sredina izmedju punog i praznog uzorka
        for (const [a, b] of EDGES) {
          if (s[a] === s[b]) continue;
          sx += ((a & 1) + (b & 1)) / 2;
          sy += (((a >> 1) & 1) + ((b >> 1) & 1)) / 2;
          sz += (((a >> 2) & 1) + ((b >> 2) & 1)) / 2;
          c++;
        }
        // + 0.5: uzorak je centar voxela
        cellV.set(cid(i, j, k), [i + 0.5 + sx / c, j + 0.5 + sy / c, k + 0.5 + sz / c, n, i, j, k]);
      }
  // opustanje: teme ka proseku suseda (6 susednih celija), ali ostaje u svojoj celiji
  const N6 = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  for (let it = 0; it < relax; it++) {
    const next = new Map();
    for (const [id, v] of cellV) {
      let ax = 0,
        ay = 0,
        az = 0,
        m = 0;
      for (const [dx, dy, dz] of N6) {
        const u = cellV.get(cid(v[4] + dx, v[5] + dy, v[6] + dz));
        if (!u) continue;
        ax += u[0];
        ay += u[1];
        az += u[2];
        m++;
      }
      if (!m) {
        next.set(id, v);
        continue;
      }
      const lo = [v[4] + 0.5, v[5] + 0.5, v[6] + 0.5];
      const clamp = (val, l) => Math.min(l + 1, Math.max(l, val));
      next.set(id, [
        clamp(v[0] * 0.5 + (ax / m) * 0.5, lo[0]),
        clamp(v[1] * 0.5 + (ay / m) * 0.5, lo[1]),
        clamp(v[2] * 0.5 + (az / m) * 0.5, lo[2]),
        v[3],
        v[4],
        v[5],
        v[6],
      ]);
    }
    for (const [id, v] of next) cellV.set(id, v);
  }
  // cetvorouglovi: za svaku ivicu izmedju punog i praznog uzorka, cetiri celije oko nje
  const quads = []; // [c0, c1, c2, c3, boja, x, y, z (puni voxel)]
  const nrm = new Map(); // id celije -> zbir normala
  for (let z = -1; z < d; z++)
    for (let y = -1; y < h; y++)
      for (let x = -1; x < w; x++) {
        const a = get(x, y, z);
        for (let ax = 0; ax < 3; ax++) {
          const bx = x + (ax === 0),
            by = y + (ax === 1),
            bz = z + (ax === 2),
            b = get(bx, by, bz);
          if (!a === !b) continue;
          // celije koje dele ivicu: pomeraj -1/0 po druge dve ose
          const [u, v] = ax === 0 ? [1, 2] : ax === 1 ? [2, 0] : [0, 1];
          const off = (du, dv) => {
            const o = [x, y, z];
            o[u] -= du;
            o[v] -= dv;
            return cid(o[0], o[1], o[2]);
          };
          let ids = [off(1, 1), off(0, 1), off(0, 0), off(1, 0)];
          if (ids.some(id => !cellV.has(id))) continue;
          // povrs gleda od punog ka praznom
          if (!a) ids = ids.reverse();
          const solid = a ? [x, y, z, a] : [bx, by, bz, b];
          quads.push([...ids, solid[3], solid[0], solid[1], solid[2]]);
          const p = ids.map(id => cellV.get(id));
          const e1 = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]],
            e2 = [p[3][0] - p[1][0], p[3][1] - p[1][1], p[3][2] - p[1][2]],
            n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
          for (const id of ids) {
            const acc = nrm.get(id) ?? [0, 0, 0];
            acc[0] += n[0];
            acc[1] += n[1];
            acc[2] += n[2];
            nrm.set(id, acc);
          }
        }
      }
  const verts = new Float32Array(quads.length * 4 * SMOOTH_STRIDE),
    index = quads.length * 4 > 65535 ? new Uint32Array(quads.length * 6) : new Uint16Array(quads.length * 6);
  quads.forEach((q, qi) => {
    const ci = q[4],
      base = colors[ci],
      lit = glow[ci] ? 1 : 0,
      k = 1 + (hash(q[5], q[6], q[7]) - 0.5) * 2 * tone;
    for (let c = 0; c < 4; c++) {
      const v = cellV.get(q[c]),
        n = nrm.get(q[c]),
        l = Math.hypot(n[0], n[1], n[2]) || 1,
        // udubljenja (mnogo punih uglova) tamnija, ispupcenja ne
        cav = lit ? 1 : 1 - 0.32 * Math.max(0, (v[3] - 4) / 4),
        o = (qi * 4 + c) * SMOOTH_STRIDE;
      verts[o] = v[0];
      verts[o + 1] = v[1];
      verts[o + 2] = v[2];
      verts[o + 3] = n[0] / l;
      verts[o + 4] = n[1] / l;
      verts[o + 5] = n[2] / l;
      verts[o + 6] = base[0] * k * cav;
      verts[o + 7] = base[1] * k * cav;
      verts[o + 8] = base[2] * k * cav;
      verts[o + 9] = lit;
      verts[o + 10] = cls[ci];
    }
    // namotaj trouglova u smeru normale (Three ne crta zadnja lica)
    const s = qi * 4,
      P = c => cellV.get(q[c]),
      a0 = P(0),
      a1 = P(1),
      a2 = P(2),
      n0 = nrm.get(q[0]),
      cx = (a1[1] - a0[1]) * (a2[2] - a0[2]) - (a1[2] - a0[2]) * (a2[1] - a0[1]),
      cy = (a1[2] - a0[2]) * (a2[0] - a0[0]) - (a1[0] - a0[0]) * (a2[2] - a0[2]),
      cz = (a1[0] - a0[0]) * (a2[1] - a0[1]) - (a1[1] - a0[1]) * (a2[0] - a0[0]);
    if (cx * n0[0] + cy * n0[1] + cz * n0[2] >= 0) index.set([s, s + 1, s + 2, s, s + 2, s + 3], qi * 6);
    else index.set([s, s + 2, s + 1, s, s + 3, s + 2], qi * 6);
  });
  return { verts, index, quads: quads.length };
}

// 12 ivica celije kao parovi uglova (bitovi x, y, z)
const EDGES = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
];
