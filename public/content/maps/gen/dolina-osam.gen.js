// Generator mape "Dolina osam staza", raspored v4 (docs/MAPA.md): izduzena hero siege mapa sa 8 staza koje ne idu
// pravo na bunar. Odozgo nadole: arena bosova, tabor sa 8 kasarni, mocvara i planina, reka sa mostovima, suma /
// ruševine / brda, zgariste pred zamkom, zamak sa 4 kapije (2 na severu, zapadna i istocna), mreza soba.
// Staze krivudaju (zajednicki talas doline + svoje krivine), racvaju se oko jezera, brda i ruševina, razlicite su
// duzine i spajaju se tek pred kapijom (po dve staze na kapiju). Izmedju staza je uvek pojas prepreke (drvece,
// stene, voda), pa cudovista ne prelaze na tudju stazu; junaci prelaze kroz zamak i teleportima.
// Uz staze: nase predstraze (2-4 po stazi), sela sa kucama koje se ruse (BUILDING_KINDS), baklje, ograde, barjaci.
// Deterministicki; ponovo se pravi sa:
//   node public/content/maps/gen/build.mjs dolina-osam && npx prettier --write public/content/maps/dolina-osam.js
// Nije u registru: igra ucitava samo gotov podatak.
import { encodeTerrain, CODE } from '../../../engine/world/format.js';
import { BUILDING_KINDS, DECOR_KINDS } from '../../modes/zgrade.js';

export const W = 232,
  H = 370;
const PLAY = [0, 60, 232, 264]; // z 60..323
const Z_TABOR = 61,
  Z_UP = 92,
  Z_PLAY_END = 324;
const CASTLE = [52, 266, 128, 54]; // x 52..179, z 266..319
const WELL = { x: 116, z: 294 };
const ARENA = [56, 4, 120, 54];
const LANE_X = i => 32 + 24 * i; // sredina izlaza iz dvorista kasarne
const ORDER_SEQ = [2, 5, 0, 7, 3, 4, 1, 6]; // redosled otvaranja: 3. i 6. staza prve, pa krajnje...
const M = 5; // pola sirine prohodnog pojasa staze (put 3 + trava 2)
const RING = 2.5; // pojas prepreke oko svake staze: odvaja staze jednu od druge
const THIN = 0.85; // deo drveca u dubini (daleko od puta) koji postaje tlo sume: budzet grubog sloja
const Z_BODY = [88, 246]; // telo staze (krivine i racve); posle toga rep do kapije

function hash(a, b, s = 0) {
  let n = Math.imul(a + 1 + s * 31, 374761393) ^ Math.imul(b + 7, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
// Glatki sum (value noise, dve oktave): mrlje sume, bare, brda.
function noise(x, z, scale, seed) {
  const f = (sx, sz, s) => {
    const x0 = Math.floor(sx),
      z0 = Math.floor(sz),
      tx = sx - x0,
      tz = sz - z0,
      u = tx * tx * (3 - 2 * tx),
      v = tz * tz * (3 - 2 * tz);
    const a = hash(x0, z0, s),
      b = hash(x0 + 1, z0, s),
      c = hash(x0, z0 + 1, s),
      d = hash(x0 + 1, z0 + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return f(x / scale, z / scale, seed) * 0.7 + f((x * 2.3) / scale, (z * 2.3) / scale, seed + 9) * 0.3;
}
const r1 = v => Math.round(v * 10) / 10;
const r3 = v => Math.round(v * 1000) / 1000;
const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const bump = (z, a, b) => (z <= a || z >= b ? 0 : Math.sin(((z - a) / (b - a)) * Math.PI) ** 2);

// Svetla props-a (ENGINE.md 7.11): render ih skuplja i osvetljava noc. flicker = koliko treperi (vatra).
const LIGHTS = {
  baklja: { color: '#ff9a3c', r: 5, flicker: 0.35 },
  'baklja-stub': { color: '#ff9a3c', r: 5, flicker: 0.35 },
  zar: { color: '#ff7a2a', r: 6, flicker: 0.3 },
  lomaca: { color: '#ff8a3a', r: 7, flicker: 0.4 },
  fenjer: { color: '#ffd27a', r: 5, flicker: 0.1 },
  well: { color: '#7fd8ff', r: 9, flicker: 0 },
  'teleport-kamen': { color: '#7fc8ff', r: 4, flicker: 0.05 },
  'kula-retko': { color: '#9ff0e0', r: 6, flicker: 0 },
  'kula-napici': { color: '#8aff9a', r: 4, flicker: 0.1 },
  'kula-knjige': { color: '#c9a0ff', r: 4, flicker: 0.05 },
  kuca: { color: '#ffb35a', r: 3, flicker: 0.1 },
  'kuca-mala': { color: '#ffb35a', r: 3, flicker: 0.1 },
  krcma: { color: '#ffb35a', r: 4, flicker: 0.1 },
  kovacnica: { color: '#ff7a2a', r: 4, flicker: 0.3 },
  zvonik: { color: '#ffd27a', r: 3, flicker: 0.05 },
  predstraza: { color: '#ffb35a', r: 4, flicker: 0.2 },
};

const SMOKE = new Set(['krcma', 'kovacnica']); // gust dim iz dimnjaka (ostale kuce imaju svoj mali dim u modelu)

// Oblasti (ne preklapaju se, pokrivaju svako prohodno polje): drvece po temi (edgeTrees = nize, uz puteve) i sitni
// ukrasi [model, znakovi tla, gustina]; teren ih bira po polju (deterministicki).
const REGIONS = [
  {
    id: 'tabor',
    theme: 'tabor',
    rect: [0, 60, 232, 32],
    trees: ['suvo-drvo', 'bor-mali'],
    edgeTrees: ['suvo-drvo'],
    decor: [
      ['kosti', '.', 0.02],
      ['kamen', '.', 0.03],
    ],
  },
  {
    id: 'mocvara',
    theme: 'mocvara',
    rect: [0, 92, 116, 66],
    trees: ['vrba', 'suvo-drvo', 'vrba', 'bor-mali'],
    edgeTrees: ['suvo-drvo', 'bor-mali'],
    decor: [
      ['trska', 's', 0.22],
      ['lokvanj', '~', 0.07],
      ['pecurke', '.', 0.04],
      ['paprat', '.', 0.05],
    ],
  },
  {
    id: 'planina',
    theme: 'planina',
    rect: [116, 92, 116, 66],
    trees: ['jela', 'jela-mala', 'bor'],
    edgeTrees: ['jela-mala'],
    decor: [
      ['kamen', '#', 0.05],
      ['kamen', '.', 0.04],
      ['grm', '.', 0.03],
    ],
  },
  {
    id: 'reka',
    theme: 'reka',
    rect: [0, 158, 232, 26],
    trees: ['vrba', 'breza', 'hrast-mali'],
    edgeTrees: ['vrba', 'hrast-mali'],
    decor: [
      ['trska', 's', 0.2],
      ['lokvanj', '~', 0.05],
      ['kamen-mahovina', '.', 0.03],
      ['paprat', '.', 0.04],
    ],
  },
  {
    id: 'suma',
    theme: 'suma',
    rect: [0, 184, 92, 52],
    trees: ['hrast', 'bor', 'breza', 'hrast', 'bor-mali', 'hrast-mali'],
    edgeTrees: ['hrast-mali', 'bor-mali', 'breza'],
    decor: [
      ['pecurke', '.', 0.05],
      ['paprat', '.', 0.08],
      ['grm', '.', 0.04],
      ['panj', '.', 0.01],
    ],
  },
  {
    id: 'rusevine',
    theme: 'rusevine',
    rect: [92, 184, 48, 52],
    trees: ['hrast', 'breza', 'hrast-mali'],
    edgeTrees: ['hrast-mali', 'breza'],
    decor: [
      ['kamen-mahovina', '.', 0.03],
      ['cvece', '.', 0.03],
      ['paprat', '.', 0.03],
    ],
  },
  {
    id: 'brda',
    theme: 'polje',
    rect: [140, 184, 92, 52],
    trees: ['vocka', 'hrast', 'breza'],
    edgeTrees: ['vocka', 'hrast-mali'],
    decor: [
      ['cvece', '.', 0.05],
      ['grm', '.', 0.015],
      ['stog', 'f', 0.004],
    ],
  },
  {
    id: 'zgariste',
    theme: 'zgariste',
    rect: [0, 236, 232, 30],
    trees: ['suvo-drvo', 'hrast-mali', 'suvo-drvo'],
    edgeTrees: ['suvo-drvo'],
    decor: [
      ['kosti', '.', 0.01],
      ['kamen', '.', 0.03],
      ['panj', '.', 0.02],
    ],
  },
  {
    id: 'zapad',
    theme: 'suma',
    rect: [0, 266, 52, 58],
    trees: ['hrast', 'bor', 'breza', 'hrast-mali'],
    edgeTrees: ['hrast-mali', 'breza'],
    decor: [
      ['paprat', '.', 0.05],
      ['pecurke', '.', 0.03],
    ],
  },
  {
    id: 'zamak',
    theme: 'dvor',
    rect: [52, 266, 128, 58],
    trees: ['vocka', 'hrast', 'breza'],
    edgeTrees: ['vocka', 'hrast-mali'],
    decor: [['cvece', '.', 0.035]],
  },
  {
    id: 'istok',
    theme: 'polje',
    rect: [180, 266, 52, 58],
    trees: ['vocka', 'hrast', 'breza'],
    edgeTrees: ['vocka', 'hrast-mali'],
    decor: [
      ['cvece', '.', 0.04],
      ['grm', '.', 0.02],
    ],
  },
];

// Staze: tela (z 88..246) su x(z) = pocetak -> kraj (glatko) + zajednicki talas doline + svoje krivine; racva
// (fork) je ostrvo izmedju dve grane (+-off). Rep vodi do kapije. Kapije: [id, x, z, rot, ime strane].
const GATES = [
  { id: 'kapija-zapad', x: 53, z: 292, rot: -Math.PI / 2, side: 'zapad' },
  { id: 'kapija-sever-z', x: 80, z: 267, rot: Math.PI, side: 'severozapad' },
  { id: 'kapija-sever-i', x: 152, z: 267, rot: Math.PI, side: 'severoistok' },
  { id: 'kapija-istok', x: 179, z: 292, rot: Math.PI / 2, side: 'istok' },
];
const wiggle = (a, f) => z => a * bump(z, 150, 240) * Math.sin((z - 150) * f);
const LANES = [
  {
    end: 18,
    gate: 0,
    wig: wiggle(4, 0.16),
    tail: [
      [16, 262],
      [22, 278],
      [34, 290],
      [46, 292],
    ],
  },
  {
    end: 40,
    gate: 0,
    wig: wiggle(4, 0.16),
    tail: [
      [42, 260],
      [40, 276],
      [42, 288],
      [46, 292],
    ],
  },
  {
    end: 78,
    gate: 1,
    fork: [188, 238, 10, 'selo'],
    tail: [
      [79, 256],
      [80, 262],
    ],
  },
  {
    end: 100,
    gate: 1,
    wig: z => 4 * bump(z, 182, 244),
    tail: [
      [92, 256],
      [82, 262],
    ],
  },
  {
    end: 132,
    gate: 2,
    wig: z => -3 * bump(z, 180, 242),
    tail: [
      [140, 256],
      [150, 262],
    ],
  },
  {
    end: 154,
    gate: 2,
    fork: [186, 236, 9, 'brdo'],
    tail: [
      [154, 256],
      [152, 262],
    ],
  },
  {
    end: 192,
    gate: 3,
    wig: z => 10 * bump(z, 176, 248),
    tail: [
      [190, 260],
      [192, 276],
      [190, 288],
      [186, 292],
    ],
  },
  {
    end: 214,
    gate: 3,
    wig: z => wiggle(3, 0.12)(z) + 4 * bump(z, 176, 246),
    tail: [
      [216, 262],
      [210, 278],
      [198, 290],
      [186, 292],
    ],
  },
];
const valleyX = (i, z) => {
  const L = LANES[i],
    top = LANE_X(i),
    u = smooth((z - Z_BODY[0]) / (Z_BODY[1] - Z_BODY[0])),
    ramp = smooth((z - 88) / 16) * smooth((246 - z) / 18),
    // gore (mocvara, planina) velike zajednicke krivine (serpentine), uz reku i dole mirnije
    amp = 3 + 10 * smooth((z - 94) / 12) * smooth((182 - z) / 12) + 3.5 * bump(z, 178, 252),
    x = top + (L.end - top) * u + ramp * amp * Math.sin((z - 88) * 0.115) + (L.wig ? L.wig(z) : 0);
  return Math.min(223, Math.max(9, x));
};

// Polilinija staze (gusta, korak ~1): grana k (-1, 0, +1) oko racve; rep do kapije ide pravim delovima.
function lanePath(i, k = 0) {
  const L = LANES[i],
    g = GATES[L.gate],
    pts = [];
  for (let z = Z_BODY[0]; z <= Z_BODY[1]; z++) {
    let x = valleyX(i, z);
    if (L.fork && k) x += k * L.fork[2] * bump(z, L.fork[0], L.fork[1]);
    pts.push([x, z]);
  }
  for (const p of [...L.tail, [g.x, g.z]]) {
    const [x0, z0] = pts[pts.length - 1],
      n = Math.ceil(Math.hypot(p[0] - x0, p[1] - z0));
    for (let s = 1; s <= n; s++) pts.push([x0 + ((p[0] - x0) * s) / n, z0 + ((p[1] - z0) * s) / n]);
  }
  return pts;
}
const pathLen = pts => pts.reduce((a, p, j) => (j ? a + Math.hypot(p[0] - pts[j - 1][0], p[1] - pts[j - 1][1]) : 0), 0);
// tacka na delu `f` (0..1) duzine i jedinicna normala (levo od smera kretanja: iduci na jug, +1 je zapad)
function along(pts, f) {
  const total = pathLen(pts);
  let acc = 0;
  for (let j = 1; j < pts.length; j++) {
    const [x0, z0] = pts[j - 1],
      [x1, z1] = pts[j],
      l = Math.hypot(x1 - x0, z1 - z0);
    if (acc + l >= f * total || j === pts.length - 1) {
      const t = l ? (f * total - acc) / l : 0;
      return {
        x: x0 + (x1 - x0) * t,
        z: z0 + (z1 - z0) * t,
        nx: -(z1 - z0) / l,
        nz: (x1 - x0) / l,
        dx: (x1 - x0) / l,
        dz: (z1 - z0) / l,
      };
    }
    acc += l;
  }
  return null;
}

export default function generate() {
  const kind = new Array(W * H).fill('_'),
    level = new Uint8Array(W * H),
    lock = new Uint8Array(W * H); // 1 = staza/zid/zgrada: kasniji koraci ga ne diraju
  const props = [];
  const at = (x, z) => z * W + x;
  const ok = (x, z) => x >= 0 && z >= 0 && x < W && z < H;
  const set = (x, z, k, l) => {
    if (!ok(x, z)) return;
    kind[at(x, z)] = k;
    if (l !== undefined) level[at(x, z)] = l;
  };
  const get = (x, z) => (ok(x, z) ? kind[at(x, z)] : '_');
  const carve = (x, z, k, l, force = false) => {
    if (!ok(x, z) || (lock[at(x, z)] && !force)) return;
    set(x, z, k, l);
    lock[at(x, z)] = 1;
  };
  const prop = (model, x, z, rot = 0, extra = {}) =>
    props.push({
      model,
      x: r1(x),
      z: r1(z),
      rot: r1(rot),
      ...extra,
      ...(LIGHTS[model] && !extra.light ? { light: LIGHTS[model] } : {}),
    });
  const block = (x0, z0, w, h, k = 'X', l) => {
    for (let z = z0; z < z0 + h; z++)
      for (let x = x0; x < x0 + w; x++) carve(x, z, k, l ?? (level[at(x, z)] || 1), true);
  };
  const disc = (cx, cz, r, fn) => {
    for (let z = Math.floor(cz - r - 1); z <= cz + r + 1; z++)
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
        if (d <= r && ok(x, z)) fn(x, z, d);
      }
  };
  const regionOf = (x, z) => {
    for (const r of REGIONS) {
      const [rx, rz, rw, rh] = r.rect;
      if (x >= rx && z >= rz && x < rx + rw && z < rz + rh) return r.id;
    }
    return null;
  };
  const inCastle = (x, z) => x >= CASTLE[0] && z >= CASTLE[1] && x < CASTLE[0] + CASTLE[2] && z < CASTLE[1] + CASTLE[3];

  // 1) staze kao polilinije; udaljenost svakog polja do svake staze (do 24 polja), za put, travu i pojas prepreke
  const paths = LANES.map((L, i) => (L.fork ? [lanePath(i, -1), lanePath(i, 1)] : [lanePath(i)]));
  const FAR = 36;
  const dist = paths.map(() => new Float32Array(W * H).fill(FAR));
  // tacna udaljenost do duzi (kvadrati, koren samo za bolje), u okviru +-FAR oko svake duzi
  paths.forEach((ps, i) => {
    const D = dist[i];
    for (const pts of ps)
      for (let j = 1; j < pts.length; j++) {
        const [x0, z0] = pts[j - 1],
          [x1, z1] = pts[j],
          ex = x1 - x0,
          ez = z1 - z0,
          ll = ex * ex + ez * ez || 1e-9;
        const bx0 = Math.max(0, Math.floor(Math.min(x0, x1) - FAR)),
          bx1 = Math.min(W - 1, Math.ceil(Math.max(x0, x1) + FAR)),
          bz0 = Math.max(0, Math.floor(Math.min(z0, z1) - FAR)),
          bz1 = Math.min(H - 1, Math.ceil(Math.max(z0, z1) + FAR));
        for (let z = bz0; z <= bz1; z++)
          for (let x = bx0; x <= bx1; x++) {
            const px = x + 0.5 - x0,
              pz = z + 0.5 - z0,
              t = Math.max(0, Math.min(1, (px * ex + pz * ez) / ll)),
              dx = px - t * ex,
              dz = pz - t * ez,
              d2 = dx * dx + dz * dz,
              q = z * W + x,
              cur = D[q];
            if (d2 < cur * cur) D[q] = Math.sqrt(d2);
          }
      }
  });
  const dmin = new Float32Array(W * H).fill(FAR),
    owner = new Int8Array(W * H).fill(-1);
  for (let q = 0; q < W * H; q++)
    for (let i = 0; i < 8; i++) if (dist[i][q] < dmin[q]) ((dmin[q] = dist[i][q]), (owner[q] = i));
  // udaljenost do najblize staze osim `i` (sela i farme jedne staze ne smeju prici drugoj)
  const dOther = (q, i) => {
    let m = FAR;
    for (let j = 0; j < 8; j++) if (j !== i && dist[j][q] < m) m = dist[j][q];
    return m;
  };
  // polje sme da bude prohodno za stazu i (proplanak) samo daleko od drugih staza i sa njene strane granice
  // (Voronoi sa pojasom 3): dva proplanka razlicitih staza se tako nikad ne dodirnu
  const mine = (q, i) => {
    const o = dOther(q, i);
    return o > M + RING + 0.5 && dist[i][q] < o - 3;
  };
  const laneLevel = (x, z) => (x >= 116 && z >= Z_UP && z < 158 ? 2 : 1);
  const riverZ = x => 168 + 4 * Math.sin(x * 0.045) + 1.5 * Math.sin(x * 0.13);

  // 2) filer po oblasti (dubina, iza pojasa prepreke): drvece, stene, voda, ruševine; nista prohodno, pa se kroz
  //    njega ne prelazi sa staze na stazu. Prohodna polja prave samo staze i proplanci (sela, farme) ispod.
  for (let z = Z_UP; z < Z_PLAY_END; z++)
    for (let x = 0; x < W; x++) {
      const r = regionOf(x, z),
        n = noise(x, z, 8, 1),
        m = noise(x, z, 5, 2);
      if (r === 'mocvara') set(x, z, n < 0.45 ? '~' : 'T', n < 0.45 ? 0 : 1);
      else if (r === 'planina') {
        const l = Math.min(4, 3 + Math.floor(n * 2.2));
        set(x, z, m > 0.62 && l <= 3 ? 'T' : '#', m > 0.62 && l <= 3 ? 2 : l);
      } else if (r === 'reka') set(x, z, 'T', 1);
      else if (r === 'suma') set(x, z, 'T', 1 + (n > 0.66 ? 1 : 0));
      else if (r === 'rusevine') set(x, z, m > 0.55 ? 'R' : 'T', 1 + (n > 0.6 ? 1 : 0));
      else if (r === 'brda') {
        const l = 1 + Math.floor(n * 2.6);
        set(x, z, l >= 3 && m > 0.72 ? '#' : 'T', Math.min(l, 2));
      } else if (r === 'zgariste') set(x, z, m > 0.68 ? 'R' : 'T', 1);
      else if (r === 'zapad' || r === 'istok') set(x, z, 'T', 1);
      else set(x, z, 'T', 1);
    }
  // reka preko cele sirine (izmedju staza je voda, staze je prelaze mostom)
  for (let x = 0; x < W; x++) {
    const zc = riverZ(x);
    for (let z = Math.floor(zc - 4); z <= zc + 4; z++) {
      const d = Math.abs(z + 0.5 - zc);
      if (d < 2.6) set(x, z, '~', 0);
      else if (d < 3.6 && hash(x, z, 7) < 0.6) set(x, z, 'T', 1);
    }
  }
  // vodopad: potok sa planine (litica izmedju 6. i 7. staze) pada u reku
  const FALL = { x: 164.5, z: 146 };
  for (let z = 132; z < 166; z++)
    for (let x = 161; x < 168; x++) {
      const q = at(x, z);
      if (dmin[q] <= M + RING) continue;
      const cx = 164 + Math.sin(z * 0.3) * 0.6,
        d = Math.abs(x + 0.5 - cx);
      if (d < 1.6) set(x, z, '~', z < FALL.z ? 3 : 0);
      else set(x, z, '#', z < FALL.z ? 4 : 2);
    }
  // ostrva racvi: jezero, brdo sa osmatracnicom, ruševina
  LANES.forEach((L, i) => {
    if (!L.fork) return;
    const [z0, z1, off, what] = L.fork;
    for (let z = z0; z <= z1; z++) {
      const cx = valleyX(i, z),
        half = off * bump(z, z0, z1);
      for (let x = Math.floor(cx - half); x <= cx + half; x++) {
        const q = at(x, z);
        if (dmin[q] <= M) continue;
        if (what === 'selo') set(x, z, z > z1 - 14 && dmin[q] > M + 1.2 ? '~' : 'T', z > z1 - 14 ? 0 : 1);
        else if (what === 'brdo') set(x, z, dmin[q] > M + 2 ? '#' : 'T', dmin[q] > M + 2 ? 3 : 2);
        else set(x, z, dmin[q] > M + 1.5 ? 'R' : 'T', 2);
      }
    }
  });

  // 3) tabor: 8 dvorista kasarni u nizu, palisade i satori izmedju njih (isto kao v3)
  const lanes = [];
  for (let x = 0; x < W; x++) for (let z = PLAY[1]; z < Z_TABOR + 1; z++) carve(x, z, '#', 2, true);
  for (let i = 0; i < 8; i++) {
    const cx = LANE_X(i);
    for (let z = Z_TABOR + 1; z < Z_UP; z++)
      for (let x = cx - 8; x < cx + 8; x++) {
        const d = Math.hypot(x + 0.5 - cx, (z + 0.5 - 70) * 1.15);
        const road = x >= cx - 3 && x < cx + 3 && z >= 74;
        carve(x, z, d < 5.5 ? '=' : road ? ',' : '.', 1, true);
      }
    for (let z = Z_TABOR + 1; z < Z_UP; z++) {
      carve(cx - 9, z, 'Z', 1, true);
      carve(cx + 8, z, 'Z', 1, true);
      if (z % 2 === 0)
        (prop('palisada', cx - 8.5, z + 0.5, Math.PI / 2), prop('palisada', cx + 8.5, z + 1, Math.PI / 2));
    }
    for (let z = Z_TABOR + 1; z < Z_UP; z++) for (let x = cx + 9; x < cx + 15; x++) carve(x, z, 'X', 1, true);
    prop('zar', cx - 6.5, 76.5, 0, { fx: 'dim' });
    prop('zar', cx + 6.5, 76.5, 0, { fx: 'dim' });
    prop('barjak', cx - 6.5, 64.5, 0, { far: 1 });
    prop('barjak', cx + 6.5, 64.5, 0, { far: 1 });
    if (i < 7) {
      prop('sator', cx + 12, 67, hash(i, 1) * 0.6 - 0.3, { far: 1 });
      prop('lomaca', cx + 12, 74.5, 0, { fx: 'dim' });
      prop('sator', cx + 12, 82, Math.PI + hash(i, 2) * 0.6 - 0.3, { far: 1 });
      prop('kosti', cx + 10.5, 88.5, hash(i, 3) * 6);
    }
  }
  for (let z = Z_TABOR + 1; z < Z_UP; z++)
    for (let x = 0; x < W; x++)
      if (x < LANE_X(0) - 9 || x > LANE_X(7) + 8) carve(x, z, '#', 2 + (hash(x, z) < 0.3), true);

  // 4) zamak: zidine (2 polja), 4 kapije, dvoriste sa kamenim trgom oko bunara i 4 kule-prodavnice
  const [kx, kz, kw, kh] = CASTLE;
  for (let z = kz; z < kz + kh; z++)
    for (let x = kx; x < kx + kw; x++) {
      const wall = z < kz + 2 || z >= kz + kh - 2 || x < kx + 2 || x >= kx + kw - 2;
      carve(x, z, wall ? 'Z' : '.', 1, true);
    }
  for (let z = kz + kh; z < Z_PLAY_END; z++) for (let x = kx; x < kx + kw; x++) carve(x, z, 'T', 1, true);
  const gates = [],
    towers = [];
  GATES.forEach((g, gi) => {
    const fz = Math.round(Math.cos(g.rot));
    // otvor 6 polja preko zida
    for (let a = -3; a < 3; a++)
      for (let d = 0; d < 2; d++) {
        const x = fz ? g.x + a : g.x - 1 + d,
          z = fz ? g.z - 1 + d : g.z + a;
        carve(Math.floor(x), Math.floor(z), 'k', 1, true);
      }
    const served = LANES.map((L, i) => (L.gate === gi ? `staza-${i + 1}` : null)).filter(Boolean);
    gates.push({ id: g.id, x: g.x, z: g.z, w: 6, rot: r3(g.rot), lane: served[0], lanes: served });
    for (const [side, s] of [
      ['l', -1],
      ['d', 1],
    ])
      towers.push({
        id: `odbrana-${g.side}-${side}`,
        x: fz ? g.x + s * 4 : g.x,
        z: fz ? g.z : g.z + s * 4.5,
        kind: 'odbrana',
        wall: g.id,
      });
  });
  for (const [x, z] of [
    [kx, kz],
    [kx + kw - 3, kz],
    [kx, kz + kh - 3],
    [kx + kw - 3, kz + kh - 3],
  ]) {
    block(x, z, 3, 3, 'Z');
    prop('kula-zamak', x + 1.5, z + 1.5, z > kz ? Math.PI : 0, { far: 1 });
  }
  const road = (x0, z0, x1, z1, wdt = 1.6) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    for (let s = 0; s <= len; s += 0.3) {
      const px = x0 + ((x1 - x0) * s) / len,
        pz = z0 + ((z1 - z0) * s) / len;
      disc(px, pz, wdt, (x, z) => {
        if (get(x, z) === '.' || get(x, z) === 'T') carve(x, z, 'c', 1, true);
      });
    }
  };
  for (const g of GATES) {
    const fx = Math.round(Math.sin(g.rot)),
      fz = Math.round(Math.cos(g.rot)),
      ix = g.x - fx * 6,
      iz = g.z - fz * 6; // 6 polja unutra
    road(g.x - fx * 2, g.z - fz * 2, ix, iz);
    road(ix, iz, WELL.x + (ix - WELL.x) * 0.35, WELL.z + (iz - WELL.z) * 0.35);
  }
  disc(WELL.x, WELL.z, 12.5, (x, z, d) => carve(x, z, d > 11.5 ? 'c' : '=', 1, true));
  for (let z = WELL.z - 2; z < WELL.z + 2; z++) for (let x = WELL.x - 2; x < WELL.x + 2; x++) carve(x, z, 'W', 1, true);
  prop('well', WELL.x, WELL.z, 0, { far: 1 });
  const shops = [];
  for (const [k, dx, dz] of [
    ['oruzje', -18.5, -8.5],
    ['oklop', 18.5, -8.5],
    ['knjige', -18.5, 8.5],
    ['napici', 18.5, 8.5],
  ]) {
    const x = WELL.x + dx,
      z = WELL.z + dz;
    disc(x, z, 3.4, (cx, cz) => carve(cx, cz, '=', 1, true));
    road(x - Math.sign(dx) * 2, z, WELL.x + Math.sign(dx) * 11, WELL.z + Math.sign(dz) * 3, 1.2);
    block(Math.floor(x - 1.5), Math.floor(z - 1.5), 3, 3, 'S');
    prop(`kula-${k}`, x, z, 0, { far: 1 });
    shops.push({ id: `prodavnica-${k}`, kind: k, x, z, r: 3.5 });
  }
  for (let a = 0; a < 8; a++) {
    const ang = ((a + 0.5) / 8) * Math.PI * 2;
    prop('fenjer', WELL.x + Math.cos(ang) * 6.5, WELL.z + Math.sin(ang) * 6.5, 0);
  }
  // juzni deo dvorista: kuce uz juzni zid i bastice (sever ostaje prazan za borbu kod kapija)
  for (const hx of [60, 72, 152, 164]) {
    block(hx, kz + kh - 8, 4, 3, 'B');
    prop(hash(hx, 1) < 0.5 ? 'kuca' : 'kuca-mala', hx + 2, kz + kh - 6.5, 0, { far: 1, fx: 'dim' });
    for (let x = hx - 1; x < hx + 5; x++) carve(x, kz + kh - 4, 'f', 1, true);
  }
  for (const [gx, gz] of [
    [86, 308],
    [138, 308],
  ]) {
    for (let z = gz; z < gz + 4; z++) for (let x = gx; x < gx + 8; x++) carve(x, z, 'f', 1, true);
    for (let x = gx; x < gx + 8; x++) (prop('ograda', x + 0.5, gz - 0.4, 0), prop('ograda', x + 0.5, gz + 4.4, 0));
  }
  for (let x = kx + 10; x < kx + kw - 8; x += 14) prop('baklja', x + 0.5, kz + kh - 1.5, 0);

  // 5) staze: put (kaldrma uz ivicu), trava do M, pa pojas prepreke; preko reke most. Nivo: planina 2, inace 1.
  for (let z = Z_UP; z < Z_PLAY_END; z++)
    for (let x = 1; x < W - 1; x++) {
      const q = at(x, z);
      if (lock[q]) continue;
      const d = dmin[q];
      if (d > M + RING) continue;
      if (d > M) {
        // pojas prepreke: drvo ili stena po oblasti (voda ostaje voda)
        if (kind[q] !== '~' && kind[q] !== '#' && kind[q] !== 'R') set(x, z, 'T', Math.max(level[q], 1));
        continue;
      }
      // reka: put preko nje je most, trava uz most ostaje voda; u mocvari je staza nasip (bara uz nju je plicak)
      const wet = kind[q] === '~',
        river = wet && Math.abs(z + 0.5 - riverZ(x)) < 2.7;
      const lv = laneLevel(x, z);
      if (d <= 2.2) carve(x, z, river ? 'b' : ',', lv);
      else if (d <= 3.0) carve(x, z, river ? 'b' : 'c', lv);
      else if (!river) carve(x, z, wet ? 's' : '.', wet ? 0 : lv);
    }

  // 6) mostovi (jedan prop po prelazu reke), baklje uz put
  const meta = paths.map(ps => ps[0]);
  meta.forEach(pts => {
    let run = [];
    const flush = () => {
      if (run.length > 2) {
        const a = run[0],
          b = run[run.length - 1];
        prop('most', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[0] - a[0], b[1] - a[1]), { far: 1, dy: -0.83 });
      }
      run = [];
    };
    for (const p of pts) {
      if (get(Math.floor(p[0]), Math.floor(p[1])) === 'b') run.push(p);
      else flush();
    }
    flush();
    // baklje na stubu uz put, naizmenicno levo/desno (svakih ~16 polja)
    for (let f = 0.04, k = 0; f < 0.97; f += 16 / pathLen(pts), k++) {
      const p = along(pts, f),
        s = k % 2 ? 1 : -1,
        x = p.x + p.nx * s * 4.2,
        z = p.z + p.nz * s * 4.2;
      if (get(Math.floor(x), Math.floor(z)) === '.' && !inCastle(x, z)) prop('baklja-stub', x, z, 0);
    }
  });

  // 6b) orijentiri i ukrasi u dubini (iza pojasa prepreke, ne prohodni): kip, osmatracnice, stari hrast,
  //    vodopad, ruševine tvrdjave pred zamkom, spaljene kuce na zgaristu, koliba u mocvari
  const landmarks = [];
  const deep = (x, z) => dmin[at(Math.floor(x), Math.floor(z))] > M + RING + 0.5;
  const landmark = (id, model, name, x, z, fw, fh, l) => {
    disc(x, z, Math.max(fw, fh) / 2 + 2, (cx, cz) => {
      if (deep(cx, cz) && !lock[at(cx, cz)]) set(cx, cz, 'R', l ?? level[at(cx, cz)]);
    });
    block(Math.floor(x - fw / 2), Math.floor(z - fh / 2), fw, fh, 'X', l);
    prop(model, x, z, 0, { far: 1 });
    landmarks.push({ id, kind: model, x, z, name });
  };
  landmark('kip-junaka', 'kip', 'Kip junaka', 116.5, 250.5, 3, 3);
  landmark('osmatracnica', 'osmatracnica', 'Osmatračnica', valleyX(5, 210) + 0.5, 210.5, 3, 3, 3);
  landmark('osmatracnica-planina', 'osmatracnica', 'Stara stražara', 188.5, 104.5, 3, 3, 3);
  landmark('stari-hrast', 'stari-hrast', 'Stari hrast', 62, 214, 5, 5);
  landmark('koliba-vestice', 'koliba', 'Koliba u močvari', 92.5, 136.5, 3, 3);
  landmarks.push({ id: 'vodopad', kind: 'vodopad', x: FALL.x, z: FALL.z, name: 'Vodopad' });
  prop('vodopad', FALL.x, FALL.z, 0, { far: 1 });
  // 7) proplanci uz stazu (sela, farme, prodavnica): prohodno samo daleko od drugih staza (pojas ostaje)
  const clearing = (i, cx, cz, r, k = '.') =>
    disc(cx, cz, r, (x, z) => {
      const q = at(x, z);
      if (lock[q] || x < 2 || x > W - 3 || inCastle(x, z)) return;
      if (!mine(q, i)) return;
      carve(x, z, k, laneLevel(x, z));
    });
  const trail = (i, x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    for (let s = 0; s <= len; s += 0.4) clearing(i, x0 + ((x1 - x0) * s) / len, z0 + ((z1 - z0) * s) / len, 1.4, ',');
  };
  // tacka pored staze i: deo duzine f, sa strane `side` (+1 desno od smera), na udaljenosti off
  const beside = (i, f, side, off) => {
    const p = along(meta[i], f);
    return { x: p.x + p.nx * side * off, z: p.z + p.nz * side * off, p };
  };

  // 7a) predstraze: 2-4 po stazi (duze staze vise), na proplanku uz put, otisak 2x2 (zatvara polja)
  const OUTPOSTS = [
    [0.22, 0.5, 0.78],
    [0.3, 0.7],
    [0.2, 0.46, 0.66, 0.86],
    [0.35, 0.8],
    [0.4, 0.78],
    [0.2, 0.42, 0.62, 0.86],
    [0.32, 0.78],
    [0.25, 0.55, 0.82],
  ];
  const OUTPOST_NAMES = {
    mocvara: 'u močvari',
    planina: 'na planini',
    reka: 'kod reke',
    suma: 'u šumi',
    rusevine: 'kod ruševina',
    brda: 'na brdima',
    zgariste: 'na zgarištu',
    zapad: 'na zapadu',
    istok: 'na istoku',
  };
  const outposts = [];
  OUTPOSTS.forEach((fs, i) => {
    fs.forEach((f, n) => {
      // strana sa vise mesta (dalje od druge staze)
      let best = null;
      for (const side of [1, -1]) {
        const c = beside(i, f, side, 6.2),
          q = at(Math.floor(c.x), Math.floor(c.z)),
          room = dOther(q, i);
        if (!best || room > best.room) best = { ...c, side, room };
      }
      const x = Math.round(best.x),
        z = Math.round(best.z);
      clearing(i, x, z, 2.8);
      block(Math.floor(x) - 1, Math.floor(z) - 1, 2, 2, 'X');
      const region = regionOf(Math.floor(x), Math.floor(z)),
        base = `${OUTPOST_NAMES[region] ?? 'uz stazu'} (${i + 1}. staza)`,
        same = outposts.filter(o => o.lane === `staza-${i + 1}` && o.name.startsWith(base)).length;
      outposts.push({
        id: `predstraza-${i + 1}-${n + 1}`,
        kind: 'predstraza',
        lane: `staza-${i + 1}`,
        name: same ? `${base.slice(0, -1)}, ${['', 'II', 'III', 'IV'][same]})` : base, // "u močvari (3. staza, II)"
        model: BUILDING_KINDS.predstraza.model,
        ruin: BUILDING_KINDS.predstraza.ruin,
        light: LIGHTS.predstraza,
        x,
        z,
        rot: r1(Math.atan2(best.p.x - x, best.p.z - z)),
      });
      prop('zastava', x + best.p.dx * 2.2, z + best.p.dz * 2.2, 0);
    });
  });

  // 7b) sela: proplanak uz stazu (prednja sela blizu puta, mirna dalje, stazicom), kuce na krugu oko sredine
  // Selo: { lane, f, side, off } = pored staze (deo duzine, strana, udaljenost od puta), { zc, dx } = od sredine
  // doline staze na visini zc (racva: dx 0 je ostrvo izmedju grana) ili { at: [x, z] }. calm = dalje od puta,
  // stazicom (cudovista ga ne vide sa puta, pa retko gori).
  const VILLAGES = [
    {
      id: 'vrbica',
      name: 'Vrbica',
      lane: 0,
      f: 0.17,
      side: 1,
      off: 15,
      calm: true,
      r: 7.5,
      houses: ['koliba', 'koliba', 'kuca-mala', 'koliba'],
      decor: ['stog', 'lomaca', 'bure'],
    },
    {
      id: 'seliste',
      name: 'Selište',
      lane: 0,
      at: [24, 306],
      calm: true,
      r: 7.5,
      houses: ['kuca', 'kuca-mala', 'staja', 'koliba'],
      decor: ['stog', 'kola', 'sanduci'],
    },
    {
      id: 'brezje',
      name: 'Brezje',
      lane: 2,
      zc: 210,
      dx: 0,
      r: 10,
      houses: ['krcma', 'kuca', 'koliba', 'koliba'],
      decor: ['bunarce', 'tezga', 'stog', 'kola'],
    },
    {
      id: 'dubrava',
      name: 'Dubrava',
      lane: 2,
      f: 0.88,
      side: 1,
      off: 11,
      r: 7.5,
      houses: ['krcma', 'kuca', 'kovacnica', 'kuca-mala'],
      decor: ['tezga', 'bure', 'sanduci', 'kola'],
    },
    {
      id: 'lipovac',
      name: 'Lipovac',
      lane: 4,
      f: 0.84,
      side: 1,
      off: 11,
      r: 7,
      houses: ['kuca', 'kovacnica', 'kuca-mala', 'koliba'],
      decor: ['bunarce', 'stog'],
    },
    {
      id: 'zabrdje',
      name: 'Zabrđe',
      lane: 5,
      zc: 211,
      dx: 22,
      calm: true,
      r: 8.5,
      houses: ['vetrenjaca', 'kuca', 'zvonik', 'kuca-mala'],
      decor: ['stog', 'stog', 'kola', 'bunarce'],
    },
    {
      id: 'rakita',
      name: 'Rakita',
      lane: 5,
      f: 0.9,
      side: -1,
      off: 11,
      r: 7,
      houses: ['kuca', 'kovacnica', 'kuca-mala', 'koliba'],
      decor: ['tezga', 'bure', 'sanduci'],
    },
    {
      id: 'jasenovo',
      name: 'Jasenovo',
      lane: 7,
      at: [208, 306],
      calm: true,
      r: 7.5,
      houses: ['kuca', 'krcma', 'kuca-mala', 'staja'],
      decor: ['stog', 'kola', 'bure'],
    },
  ];
  const villages = [];
  for (const v of VILLAGES) {
    let c;
    if (v.zc !== undefined) {
      const vx = valleyX(v.lane, v.zc),
        F = LANES[v.lane].fork,
        half = F ? F[2] * bump(v.zc, F[0], F[1]) : 0;
      c = { x: vx + v.dx, z: v.zc, p: { x: vx + (v.dx ? Math.sign(v.dx) * half : -half), z: v.zc } };
    } else if (v.at) {
      // zadata sredina; stazica do najblize tacke puta
      const p = meta[v.lane].reduce((b, q) =>
        Math.hypot(q[0] - v.at[0], q[1] - v.at[1]) < Math.hypot(b[0] - v.at[0], b[1] - v.at[1]) ? q : b,
      );
      c = { x: v.at[0], z: v.at[1], p: { x: p[0], z: p[1] } };
    } else c = beside(v.lane, v.f, v.side, v.off);
    const cx = Math.floor(c.x) + 0.5,
      cz = Math.floor(c.z) + 0.5;
    const owned = (x, z) => mine(at(x, z), v.lane);
    if (v.calm) trail(v.lane, c.p.x, c.p.z, cx, cz);
    clearing(v.lane, cx, cz, v.r);
    const buildings = [];
    // kuce: prvo mesto (od sredine ka ivici) gde ceo otisak i jedno polje oko njega su slobodna trava sela i
    // daleko od puta; ulaz gleda ka sredini sela
    const a0 = Math.atan2(c.p.z - cz, c.p.x - cx);
    v.houses.forEach((hk, n) => {
      const K = BUILDING_KINDS[hk],
        [w, d] = K.size;
      const cand = [];
      for (let hz = Math.floor(cz - v.r); hz <= cz + v.r; hz++)
        for (let hx = Math.floor(cx - v.r); hx <= cx + v.r; hx++) {
          const bx = hx + w / 2,
            bz = hz + d / 2,
            ang = Math.atan2(bz - cz, bx - cx),
            spread = Math.abs(
              ((ang - a0 - (n + 0.5) * ((Math.PI * 2) / v.houses.length) + Math.PI * 5) % (Math.PI * 2)) - Math.PI,
            );
          cand.push({ hx, hz, k: Math.abs(Math.hypot(bx - cx, bz - cz) - v.r * 0.55) + (Math.PI - spread) * 1.5 });
        }
      cand.sort((p, q) => p.k - q.k);
      for (const { hx, hz } of cand) {
        let fits = true;
        for (let z = hz - 1; z <= hz + d && fits; z++)
          for (let x = hx - 1; x <= hx + w && fits; x++) {
            const q = at(x, z);
            if (kind[q] !== '.' || !owned(x, z) || dmin[q] <= M + 0.5) fits = false;
          }
        if (!fits) continue;
        if (K.blocks) block(hx, hz, w, d, 'B');
        const bx = hx + w / 2,
          bz = hz + d / 2,
          rot = r1(Math.atan2(cx - bx, cz - bz));
        buildings.push({
          id: `${v.id}-${n + 1}`,
          kind: hk,
          model: K.model,
          ruin: K.ruin,
          x: bx,
          z: bz,
          rot,
          w,
          d,
          ...(LIGHTS[K.model] ? { light: LIGHTS[K.model] } : {}),
          ...(SMOKE.has(K.model) ? { smoke: 1 } : {}),
        });
        break;
      }
    });
    // sitnice: na slobodna polja proplanka (bez otiska), ograda na ivici
    v.decor.forEach((m, n) => {
      const ang = a0 + (n / v.decor.length) * Math.PI * 2 + 0.6,
        x = cx + Math.cos(ang) * 2.4,
        z = cz + Math.sin(ang) * 2.4;
      const fx = Math.floor(x),
        fz = Math.floor(z);
      if (get(fx, fz) !== '.' || dmin[at(fx, fz)] <= M + 0.5) return;
      if (DECOR_KINDS[m]?.blocks) block(fx, fz, 1, 1, 'X');
      prop(m, fx + 0.5, fz + 0.5, hash(n, v.lane) * 6, m === 'lomaca' ? { fx: 'dim' } : {});
    });
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2,
        x = cx + Math.cos(ang) * (v.r - 0.6),
        z = cz + Math.sin(ang) * (v.r - 0.6);
      if (Math.abs(((ang - a0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.8) continue; // ulaz sa staze
      if (get(Math.floor(x), Math.floor(z)) === '.' && hash(a, v.lane, 5) < 0.75)
        prop('ograda', x, z, r1(ang + Math.PI / 2));
    }
    prop('fenjer', cx + 0.5, cz - 0.5, 0);
    villages.push({
      id: v.id,
      name: v.name,
      lane: `staza-${v.lane + 1}`,
      calm: !!v.calm,
      x: cx,
      z: cz,
      r: v.r,
      buildings,
    });
  }

  // 7c) farme (logori) uz spoljne staze, sa stazicom; teleport ploce uz svaku farmu i na sredini svake staze
  const farms = [],
    teleports = [];
  const pad = (id, x, z) => {
    for (let cz = Math.floor(z) - 1; cz <= Math.floor(z) + 1; cz++)
      for (let cx = Math.floor(x) - 1; cx <= Math.floor(x) + 1; cx++)
        if ('.,cs='.includes(get(cx, cz))) carve(cx, cz, '=', level[at(cx, cz)] || 1, true); // zgrade ostaju
    teleports.push({ id, x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5 });
    prop('teleport-kamen', Math.floor(x) + 0.5, Math.floor(z) + 0.5, 0, { far: 1 });
  };
  const FARMS = [
    ['farma-z-gore', 0, 0.36, 1, 14, 3, 'mocvara'],
    ['farma-z-trg', 0, 0.6, 1, 13, 2, 'suma'],
    ['farma-z-dole', 0, 0.78, 1, 12, 1, 'suma'],
    ['farma-i-gore', 7, 0.2, -1, 12, 3, 'planina'],
    ['farma-i-trg', 7, 0.5, -1, 11, 2, 'polje'],
    ['farma-i-dole', 7, 0.78, 1, 13, 1, 'polje'],
  ];
  for (const [id, i, f, side, off, tier, theme] of FARMS) {
    const c = beside(i, f, side, off),
      x = Math.min(W - 9, Math.max(8, c.x)),
      z = c.z;
    trail(i, c.p.x, c.p.z, x, z);
    clearing(i, x, z, 6.5);
    disc(x, z, 2.5, (cx, cz) => {
      if (get(cx, cz) === '.') carve(cx, cz, ',', level[at(cx, cz)] || 1, true);
    });
    farms.push({ id, x: r1(x), z: r1(z), r: 6, tier });
    block(Math.floor(x) - 1, Math.floor(z) - 1, 1, 1);
    prop('lomaca', Math.floor(x) - 0.5, Math.floor(z) - 0.5, 0, { fx: 'dim' });
    const s2 = x < W / 2 ? -1 : 1;
    if (get(Math.floor(x + s2 * 4) - 1, Math.floor(z) - 4) === '.') {
      block(Math.floor(x + s2 * 4) - 1, Math.floor(z) - 4, 2, 2);
      prop(theme === 'mocvara' ? 'koliba' : 'sator', Math.floor(x + s2 * 4), Math.floor(z) - 3, s2 > 0 ? 0.4 : -0.4, {
        far: 1,
      });
    }
    prop('kosti', x + 2.5, z + 2.5, 1.2);
    // ploca na stazici izmedju puta i logora (prvo slobodno mesto, ne na predstrazi)
    const t = [0.55, 0.45, 0.65, 0.35, 0.75].find(k =>
      '.,cs='.includes(get(Math.floor(c.p.x + (x - c.p.x) * k), Math.floor(c.p.z + (z - c.p.z) * k))),
    );
    pad(`teleport-${id.slice(6)}`, c.p.x + (x - c.p.x) * (t ?? 0.55), c.p.z + (z - c.p.z) * (t ?? 0.55));
  }
  for (let i = 0; i < 8; i++) {
    const p = along(meta[i], 0.58);
    pad(`teleport-staza-${i + 1}`, p.x, p.z);
  }

  // 7d) retka prodavnica: proplanak uz 3. stazu (zapadna strana), daleko od bunara
  {
    const c = beside(1, 0.6, -1, 11.5),
      x = Math.floor(c.x) + 0.5,
      z = Math.floor(c.z) + 0.5;
    trail(1, c.p.x, c.p.z, x, z);
    clearing(1, x, z, 5.5, '=');
    block(Math.floor(x) - 2, Math.floor(z) - 2, 4, 4, 'S');
    prop('kula-retko', Math.floor(x), Math.floor(z), 0, { far: 1 });
    shops.push({ id: 'prodavnica-retko', kind: 'retko', x: Math.floor(x), z: Math.floor(z), r: 4 });
    prop('fenjer', x - 3.5, z + 3, 0);
    prop('fenjer', x + 3.5, z + 3, 0);
  }

  // 8) ruševine pred zamkom: lukovi, stubovi i zidovi na R polju izmedju 4. i 5. staze; spaljene kuce na zgaristu
  for (let k = 0; k < 60; k++) {
    const x = 6 + Math.floor(hash(k, 1, 77) * (W - 12)),
      z = 190 + Math.floor(hash(k, 2, 77) * 72);
    if (!deep(x, z) || lock[at(x, z)] || inCastle(x, z)) continue;
    const r = regionOf(x, z);
    const m =
      r === 'rusevine'
        ? ['stub', 'stub-srusen', 'zid-rusevina', 'luk'][k % 4]
        : r === 'zgariste'
          ? ['rusevina-velika', 'rusevina-mala', 'stub-srusen'][k % 3]
          : null;
    if (!m) continue;
    block(x, z, 1, 1, 'X');
    prop(m, x + 0.5, z + 0.5, hash(x, z) * 6, m.startsWith('rusevina') ? { far: 1 } : {});
  }

  // 8b) dubina sume: proredi drvece daleko od puta (tlo sume, X), pa grubi sloj (pogled na celu mapu) ima
  //     isto kocki kao stara mapa; uz puteve i u pojasu prepreke sume ostaje gusta
  for (let z = Z_UP; z < Z_PLAY_END; z++)
    for (let x = 0; x < W; x++) {
      const q = at(x, z);
      if (kind[q] === 'T' && !lock[q] && dmin[q] > M + RING + 2 && hash(x, z, 99) < THIN) set(x, z, 'X');
    }

  // 9) obod play dela: uvek prepreka
  for (let x = 0; x < W; x++)
    for (const z of [PLAY[1], Z_PLAY_END - 1]) if (!lock[at(x, z)]) set(x, z, z < 100 ? '#' : 'T', 2);
  for (let z = PLAY[1]; z < Z_PLAY_END; z++)
    for (const x of [0, W - 1]) {
      const r = regionOf(x, z);
      set(x, z, r === 'planina' || r === 'tabor' ? '#' : 'T', 2);
    }

  // staze za podatak: spawn, kasarna, kapija, put (prorediti za mini-mapu i editor)
  for (let i = 0; i < 8; i++) {
    const cx = LANE_X(i),
      g = GATES[LANES[i].gate];
    const pts = meta[i].filter((p, j) => j % 6 === 0 || j === meta[i].length - 1).map(p => [r1(p[0]), r1(p[1])]);
    lanes.push({
      id: `staza-${i + 1}`,
      order: ORDER_SEQ.indexOf(i) + 1,
      spawn: { x: cx, z: 84 },
      barracks: { x: cx, z: 69.5 },
      iceTower: { x: cx + 5, z: 79.5 },
      gate: g.id,
      length: Math.round(pathLen(meta[i])),
      path: [[cx, 84], ...pts],
      ...(LANES[i].fork ? { fork: { from: LANES[i].fork[0], to: LANES[i].fork[1], around: LANES[i].fork[3] } } : {}),
    });
  }

  // 10) velika arena bosova (gore, samo teleportom): pravougaona, 4 masivna stuba, zarovi u uglovima
  const [ax, az, aw, ah] = ARENA;
  for (let z = az; z < az + ah; z++)
    for (let x = ax; x < ax + aw; x++) {
      const edge = x < ax + 2 || z < az + 2 || x >= ax + aw - 2 || z >= az + ah - 2;
      const ring = Math.abs(Math.hypot((x + 0.5 - (ax + aw / 2)) / 2.1, z + 0.5 - (az + ah / 2)) - 18) < 1;
      set(x, z, edge ? '#' : ring ? 'c' : '=', edge ? 3 : 1);
    }
  const pillars = [];
  for (const [dx, dz] of [
    [28, 15],
    [aw - 28, 15],
    [28, ah - 15],
    [aw - 28, ah - 15],
  ]) {
    const x = ax + dx,
      z = az + dz;
    for (let q = z - 2; q < z + 1; q++) for (let p = x - 2; p < x + 1; p++) set(p, q, 'X', 1);
    pillars.push({ x: x - 0.5, z: z - 0.5 });
    prop('stub-arena', x - 0.5, z - 0.5, 0, { far: 1 });
  }
  for (const [x, z] of [
    [ax + 4, az + 4],
    [ax + aw - 5, az + 4],
    [ax + 4, az + ah - 5],
    [ax + aw - 5, az + ah - 5],
  ]) {
    set(x, z, 'X', 1);
    prop('zar', x + 0.5, z + 0.5, 0);
  }
  for (let x = ax + 12; x < ax + aw - 10; x += 16) prop('barjak', x + 0.5, az + 2.5, 0, { far: 1 });
  disc(ax + aw / 2, az + 16, 7.5, (x, z, d) => set(x, z, d > 6.6 ? 'c' : '=', 2));
  for (let k = 0; k < 14; k++) {
    const side = k % 2,
      x = side ? ax + 3 + Math.floor(hash(k, 1) * 3) : ax + aw - 4 - Math.floor(hash(k, 2) * 3),
      z = az + 6 + Math.floor((k / 14) * (ah - 12));
    if (get(x, z) !== '=') continue;
    set(x, z, 'X', 1);
    prop(['stub-srusen', 'kamen-mahovina', 'stub', 'kamen'][k % 4], x + 0.5, z + 0.5, hash(x, z) * 6);
  }
  const arenas = [
    {
      id: 'arena-bosova',
      theme: 'rusevine',
      trees: ['suvo-drvo'],
      decor: [
        ['kamen-mahovina', '.=', 0.012],
        ['kosti', '=', 0.006],
      ],
      rect: ARENA,
      entry: { x: ax + aw / 2, z: az + ah - 4.5 },
      bossSpawn: { x: ax + aw / 2, z: az + 16 },
      pillars,
    },
  ];

  // 11) mreza soba ispod zamka (dogadjaji: farma, prezivljavanje, retki predmet, dvoboj), samo teleportom
  const ROOM_KINDS = ['farma', 'prezivljavanje', 'retko', 'dvoboj'];
  const ROOM_FLORA = {
    farma: {
      trees: ['hrast', 'bor', 'breza', 'hrast-mali'],
      decor: [
        ['pecurke', '.', 0.05],
        ['paprat', '.', 0.06],
      ],
    },
    prezivljavanje: { trees: ['suvo-drvo'], decor: [['kosti', '=', 0.03]] },
    retko: { trees: ['suvo-drvo'], decor: [['kamen-mahovina', '=', 0.02]] },
    dvoboj: { trees: ['hrast-mali'], decor: [['cvece', '.', 0.05]] },
  };
  const ROOM_THEME = { farma: 'suma', prezivljavanje: 'tabor', retko: 'rusevine', dvoboj: 'polje' };
  const rooms = [];
  for (let row = 0; row < 2; row++)
    for (let c = 0; c < 8; c++) {
      const x0 = 4 + c * 28,
        z0 = 328 + row * 21,
        rw = 24,
        rh = 19,
        kindR = ROOM_KINDS[(c + row * 2) % 4],
        n = rooms.length + 1;
      for (let z = z0; z < z0 + rh; z++)
        for (let x = x0; x < x0 + rw; x++) {
          const lx = x - x0,
            lz = z - z0,
            edge = lx === 0 || lz === 0 || lx === rw - 1 || lz === rh - 1,
            inner = lx === 1 || lz === 1 || lx === rw - 2 || lz === rh - 2,
            k = hash(x, z, 41);
          let ch;
          if (edge) ch = kindR === 'farma' ? 'T' : '#';
          else if (kindR === 'farma') ch = inner && k < 0.6 ? 'T' : '.';
          else if (kindR === 'dvoboj') ch = Math.hypot(lx - rw / 2 + 0.5, (lz - rh / 2 + 0.5) * 1.2) < 7.5 ? ',' : '.';
          else ch = '=';
          set(x, z, ch, edge ? 3 : 1);
        }
      const cxr = x0 + rw / 2,
        czr = z0 + rh / 2;
      if (kindR === 'retko') {
        set(Math.floor(cxr), Math.floor(czr), 'X', 1);
        prop('skrinja', Math.floor(cxr) + 0.5, Math.floor(czr) + 0.5, 0);
      }
      if (kindR === 'prezivljavanje' || kindR === 'dvoboj')
        for (const [dx, dz] of [
          [-8, -5],
          [8, -5],
        ]) {
          set(Math.floor(cxr + dx), Math.floor(czr + dz), 'X', 1);
          prop(kindR === 'dvoboj' ? 'barjak' : 'zar', Math.floor(cxr + dx) + 0.5, Math.floor(czr + dz) + 0.5, 0);
        }
      rooms.push({
        id: `soba-${n}`,
        kind: kindR,
        theme: ROOM_THEME[kindR],
        ...ROOM_FLORA[kindR],
        rect: [x0, z0, rw, rh],
        entry: { x: cxr, z: z0 + rh - 3.5 },
      });
    }

  const codes = Uint8Array.from(kind, c => CODE[c]);
  const regions = REGIONS.map(r => ({ ...r }));
  const legacyShop = shops.find(s => s.kind === 'napici');
  return {
    id: 'dolina-osam',
    name: 'Dolina osam staza',
    layout: 'siege-v4',
    size: [W, H],
    play: PLAY,
    regions,
    well: WELL,
    shop: { x: legacyShop.x, z: legacyShop.z, r: legacyShop.r },
    castle: { rect: CASTLE, gates },
    shops,
    towers,
    lanes,
    outposts,
    villages,
    teleports,
    farms,
    landmarks,
    arenas,
    rooms,
    props,
    terrain: encodeTerrain(W, H, codes, level),
  };
}
