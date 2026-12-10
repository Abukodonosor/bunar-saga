// Generator mape "Dolina osam staza", raspored v3 (docs/MAPA.md): izduzena mapa po uzoru na zanr hero siege, nasa
// sira verzija sa 8 staza. Odozgo nadole: arena bosova, tabor sa 8 kasarni, 8 gornjih hodnika, centralni trg
// (rusevine), 8 donjih hodnika, zamak sa bunarom u dvoristu, mreza soba za dogadjaje. Deterministicki; ponovo se
// pravi sa:
//   node public/content/maps/gen/build.mjs && npx prettier --write public/content/maps/dolina-osam.js
// Nije u registru: igra ucitava samo gotov podatak.
import { encodeTerrain, CODE } from '../../../engine/world/format.js';

export const W = 232,
  H = 370;
const PLAY = [0, 60, 232, 264]; // z 60..323
const Z_TABOR = 61,
  Z_UP = 92,
  Z_PLAZA = 150,
  Z_LOW = 196,
  Z_CASTLE = 256,
  Z_PLAY_END = 324;
const CASTLE = [8, 256, 216, 64];
const WELL = { x: 116, z: 290 };
const ARENA = [56, 4, 120, 54];
const LANE_X = i => 32 + 24 * i; // sredina hodnika (izmedju polja cx-1 i cx)
// Redosled otvaranja: svaki pocetni niz sto ravnomernije rasporedjen (2: 3. i 6. staza, 4: + krajnje...)
const ORDER_SEQ = [2, 5, 0, 7, 3, 4, 1, 6];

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

// Svetla props-a (ENGINE.md 7.11): render ih skuplja i osvetljava noc. flicker = koliko treperi (vatra).
const LIGHTS = {
  baklja: { color: '#ff9a3c', r: 5, flicker: 0.35 },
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
};

// Oblasti: drvece po temi (trees = unutra, edgeTrees = uz prohodna polja, nize da ne zaklanjaju) i sitni ukrasi
// [model, znakovi tla, gustina]; teren ih bira po polju (deterministicki), pa mapa ne nosi hiljade props-a.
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
    rect: [0, 92, 116, 58],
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
    rect: [116, 92, 116, 58],
    trees: ['jela', 'jela-mala', 'bor'],
    edgeTrees: ['jela-mala'],
    decor: [
      ['kamen', '#', 0.05],
      ['kamen', '.', 0.04],
      ['grm', '.', 0.03],
    ],
  },
  {
    id: 'rusevine',
    theme: 'rusevine',
    rect: [0, 150, 232, 46],
    trees: ['hrast', 'breza', 'hrast-mali'],
    edgeTrees: ['hrast-mali', 'breza'],
    decor: [
      ['kamen-mahovina', '.', 0.025],
      ['cvece', '.', 0.04],
      ['paprat', '.', 0.03],
    ],
  },
  {
    id: 'suma',
    theme: 'suma',
    rect: [0, 196, 116, 60],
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
    id: 'polje',
    theme: 'polje',
    rect: [116, 196, 116, 60],
    trees: ['vocka', 'hrast', 'breza'],
    edgeTrees: ['vocka', 'hrast-mali'],
    decor: [
      ['cvece', '.', 0.06],
      ['grm', '.', 0.015],
      ['stog', 'f', 0.004],
    ],
  },
  {
    id: 'zamak',
    theme: 'dvor',
    rect: [0, 256, 232, 68],
    trees: ['vocka', 'hrast', 'breza'],
    edgeTrees: ['vocka', 'hrast-mali'],
    decor: [['cvece', '.', 0.035]],
  },
];

export default function generate() {
  const kind = new Array(W * H).fill('_'),
    level = new Uint8Array(W * H),
    lock = new Uint8Array(W * H); // 1 = staza/trg/zid: kasniji koraci ga ne diraju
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
      ...(LIGHTS[model] ? { light: LIGHTS[model] } : {}),
    });
  // Pravougaonik polja kao prepreka ispod props-a (X) ili druge vrste.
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
  const regionOf = (x, z) =>
    z < Z_UP
      ? 'tabor'
      : z < Z_PLAZA
        ? x < 116
          ? 'mocvara'
          : 'planina'
        : z < Z_LOW
          ? 'rusevine'
          : z < Z_CASTLE
            ? x < 116
              ? 'suma'
              : 'polje'
            : 'zamak';

  // 1) filer po oblasti: gust "zid" prirode izmedju hodnika (voda, drvece, stene, njive)
  for (let z = PLAY[1]; z < Z_PLAY_END; z++)
    for (let x = 0; x < W; x++) {
      const r = regionOf(x, z),
        n = noise(x, z, 8, 1),
        m = noise(x, z, 5, 2),
        k = hash(x, z, 3);
      if (r === 'mocvara') {
        if (n < 0.42) set(x, z, '~', 0);
        else if (n < 0.5) set(x, z, 's', 0);
        else set(x, z, k < 0.5 ? 'T' : '.', m > 0.78 ? 2 : 1);
      } else if (r === 'planina') {
        const l = Math.min(4, 2 + Math.floor(n * 3.4));
        if (m > 0.6 && l <= 3) set(x, z, k < 0.45 ? 'T' : '.', l);
        else set(x, z, '#', l);
      } else if (r === 'suma') {
        const l = 1 + (n > 0.58 ? 1 : 0) + (n > 0.74 ? 1 : 0);
        set(x, z, m > 0.7 && k < 0.75 ? '.' : k < 0.88 ? 'T' : '.', l);
      } else if (r === 'polje') {
        // njive u parcelama, izmedju njih zivice; ponegde livada
        const px = Math.floor((x + 3) / 9),
          pz = Math.floor((z + 2) / 7),
          edge = (x + 3) % 9 === 0 || (z + 2) % 7 === 0,
          field = hash(px, pz, 8) < 0.6;
        set(x, z, edge ? (k < 0.55 ? 'T' : '.') : field ? 'f' : n > 0.72 && k < 0.4 ? 'T' : '.', 1);
      } else if (r === 'rusevine') set(x, z, n > 0.7 && k < 0.6 ? 'T' : '.', 1);
      else if (r === 'tabor') set(x, z, '#', 2);
      else set(x, z, k < 0.75 ? 'T' : '.', 1); // oko zamka: sumarak
    }

  // 2) reka kroz planinu (kanjon preko gornjih hodnika 5-8), sa plicakom i liticama uz obalu
  for (let x = 116; x < W; x++) {
    const zc = 121 + Math.sin(x * 0.09) * 3 + Math.sin(x * 0.23) * 1.2;
    for (let z = Math.floor(zc - 7); z <= zc + 7; z++) {
      const d = Math.abs(z + 0.5 - zc);
      if (d < 2.3) set(x, z, '~', 0);
      else if (d < 3.2) set(x, z, 's', 0);
      else if (d < 5.5 && get(x, z) !== '~') set(x, z, '#', 3 + (hash(x, z, 5) < 0.4 ? 1 : 0));
    }
  }

  // 3) hodnici: put sa ivicom od kaldrme i niski zidovi; preko reke most (b), voda ispod zidova
  const lanes = [];
  for (let i = 0; i < 8; i++) {
    const cx = LANE_X(i);
    for (const [z0, z1] of [
      [Z_UP, Z_PLAZA],
      [Z_LOW, Z_CASTLE],
    ])
      for (let z = z0; z < z1; z++)
        for (let x = cx - 5; x <= cx + 4; x++) {
          // u mocvari je hodnik nasip (suvo), preko reke u planini most
          const wet = regionOf(x, z) !== 'mocvara' && (get(x, z) === '~' || get(x, z) === 's');
          if (x === cx - 5 || x === cx + 4) carve(x, z, wet ? '~' : 'Z', wet ? 0 : 1, true);
          else carve(x, z, wet ? 'b' : x === cx - 4 || x === cx + 3 ? 'c' : ',', 1, true);
        }
    // baklje na zidovima hodnika (svakih 12 polja, naizmenicno levo/desno)
    for (const [z0, z1] of [
      [Z_UP, Z_PLAZA],
      [Z_LOW, Z_CASTLE],
    ])
      for (let z = z0 + 6; z < z1 - 3; z += 12) {
        const x = (z / 12) % 2 < 1 ? cx - 5 : cx + 4;
        if (get(x, z) === 'Z') prop('baklja', x + 0.5, z + 0.5, 0);
      }
  }
  // mostovi preko reke (jedan prop po hodniku, duz z)
  for (let i = 4; i < 8; i++) {
    const cx = LANE_X(i);
    const zs = [];
    for (let z = Z_UP; z < Z_PLAZA; z++) if (get(cx, z) === 'b') zs.push(z);
    if (zs.length) prop('most', cx, (zs[0] + zs[zs.length - 1] + 1) / 2, 0, { far: 1, dy: -0.83 }); // dy: paluba modela je 0,83 iznad korena
  }

  // 4) tabor: 8 dvorista kasarni u nizu, palisade i satori izmedju njih
  for (let x = 0; x < W; x++) for (let z = PLAY[1]; z < Z_TABOR + 1; z++) carve(x, z, '#', 2, true);
  for (let i = 0; i < 8; i++) {
    const cx = LANE_X(i);
    for (let z = Z_TABOR + 1; z < Z_UP; z++)
      for (let x = cx - 8; x < cx + 8; x++) {
        const d = Math.hypot(x + 0.5 - cx, (z + 0.5 - 70) * 1.15);
        const road = x >= cx - 3 && x < cx + 3 && z >= 74;
        carve(x, z, d < 5.5 ? '=' : road ? ',' : '.', 1, true);
      }
    // palisade sa strane dvorista, prepreka sa satorima izmedju dva dvorista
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
    const order = ORDER_SEQ.indexOf(i) + 1;
    lanes.push({
      id: `staza-${i + 1}`,
      order,
      spawn: { x: cx, z: 84 },
      barracks: { x: cx, z: 69.5 },
      iceTower: { x: cx + 5, z: 79.5 },
      gate: `kapija-${i + 1}`,
      corridor: [
        [cx - 4, Z_UP, 8, Z_PLAZA - Z_UP],
        [cx - 4, Z_LOW, 8, Z_CASTLE - Z_LOW],
      ],
    });
  }
  // levo i desno od tabora: stene
  for (let z = Z_TABOR + 1; z < Z_UP; z++)
    for (let x = 0; x < W; x++)
      if (x < LANE_X(0) - 9 || x > LANE_X(7) + 8) carve(x, z, '#', 2 + (hash(x, z) < 0.3), true);

  // 5) centralni trg (rusevine): 8 pravih puteva od gornjeg do donjeg hodnika, trava izmedju (skuplja za flow
  // field, pa cudovista ne prelaze na susednu stazu), kameni trg u sredini sa kipom i retkom prodavnicom
  for (let z = Z_PLAZA; z < Z_LOW; z++)
    for (let x = 0; x < W; x++) {
      const edge = x < 2 || x >= W - 2;
      if (edge) carve(x, z, '#', 2, true);
    }
  for (let i = 0; i < 8; i++) {
    const cx = LANE_X(i);
    for (let z = Z_PLAZA; z < Z_LOW; z++)
      for (let x = cx - 3; x < cx + 3; x++) carve(x, z, x === cx - 3 || x === cx + 2 ? 'c' : ',', 1, true);
  }
  const PZ = 173; // sredina trga
  disc(116, PZ, 9.5, (x, z) => carve(x, z, '=', 1, true));
  for (let z = Z_PLAZA; z < Z_LOW; z++)
    for (let x = 107; x < 125; x++) if (get(x, z) !== '=' && !lock[at(x, z)]) carve(x, z, '.', 1, true);
  block(115, 162, 3, 3, 'X'); // kip
  prop('kip', 116.5, 163.5, 0, { far: 1 });
  block(114, 178, 4, 4, 'S'); // retka prodavnica
  prop('kula-retko', 116, 180, 0, { far: 1 });
  for (const [x, z] of [
    [109.5, 167.5],
    [122.5, 167.5],
    [109.5, 182.5],
    [122.5, 182.5],
  ])
    prop('fenjer', x, z, 0);
  // rusevine po trgu: lukovi, stubovi, zidovi (na X poljima izmedju puteva, uz ivice trga)
  for (let i = 0; i < 7; i++) {
    const mx = LANE_X(i) + 12; // sredina trake izmedju dva puta
    if (mx > 100 && mx < 132) continue; // sredina je trg
    const top = hash(i, 9) < 0.5;
    if (top) {
      block(mx - 3, Z_PLAZA + 1, 5, 1);
      prop('luk', mx - 0.5, Z_PLAZA + 1.5, 0, { far: 1 });
    } else {
      block(mx - 2, Z_LOW - 3, 3, 1);
      prop('zid-rusevina', mx - 0.5, Z_LOW - 2.5, 0);
    }
    for (const [dx, dz, m] of [
      [-3, 9, 'stub'],
      [3, 13, 'stub-srusen'],
      [-2, 31, 'stub-srusen'],
      [3, 27, 'stub'],
    ]) {
      const x = mx + dx,
        z = Z_PLAZA + dz;
      block(x, z, 1, 1);
      prop(m, x + 0.5, z + 0.5, hash(x, z) * 6);
    }
    block(mx - 1, Z_PLAZA + 20, 3, 1);
    prop('zid-rusevina', mx + 0.5, Z_PLAZA + 20.5, 0);
  }

  // 6) zamak: zidine (2 polja), kapije prema hodnicima, dvoriste sa kamenim trgom oko bunara i 4 kule-prodavnice
  const [kx, kz, kw, kh] = CASTLE;
  for (let z = kz; z < kz + kh; z++)
    for (let x = kx; x < kx + kw; x++) {
      const wall = z < kz + 2 || z >= kz + kh - 2 || x < kx + 2 || x >= kx + kw - 2;
      carve(x, z, wall ? 'Z' : '.', 1, true);
    }
  const gates = [],
    towers = [];
  for (let i = 0; i < 8; i++) {
    const cx = LANE_X(i);
    for (let z = kz; z < kz + 2; z++) for (let x = cx - 3; x < cx + 3; x++) carve(x, z, 'k', 1, true);
    gates.push({ id: `kapija-${i + 1}`, x: cx, z: kz + 1, w: 6, rot: r1(Math.PI), lane: `staza-${i + 1}` });
    for (const [side, dx] of [
      ['l', -4],
      ['d', 4],
    ])
      towers.push({ id: `odbrana-${i + 1}-${side}`, x: cx + dx, z: kz + 1, kind: 'odbrana', wall: `kapija-${i + 1}` });
  }
  // ugaone kule zamka (ukras, ne pucaju) na 3x3 zida
  for (const [x, z] of [
    [kx, kz],
    [kx + kw - 3, kz],
    [kx, kz + kh - 3],
    [kx + kw - 3, kz + kh - 3],
  ]) {
    block(x, z, 3, 3, 'Z');
    prop('kula-zamak', x + 1.5, z + 1.5, z > kz ? Math.PI : 0, { far: 1 });
  }
  // putevi od kapija ka trgu oko bunara (kaldrma), pa cudovista idu putem, ne kroz travu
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
  for (let i = 0; i < 8; i++) {
    const cx = LANE_X(i);
    road(cx, kz + 2, cx, kz + 7);
    road(cx, kz + 7, WELL.x + (cx - WELL.x) * 0.4, WELL.z - 11);
  }
  disc(WELL.x, WELL.z, 12.5, (x, z, d) => carve(x, z, d > 11.5 ? 'c' : '=', 1, true));
  for (let z = WELL.z - 2; z < WELL.z + 2; z++) for (let x = WELL.x - 2; x < WELL.x + 2; x++) carve(x, z, 'W', 1, true);
  prop('well', WELL.x, WELL.z, 0, { far: 1 });
  const SHOP_KINDS = [
    ['oruzje', -18.5, -8.5],
    ['oklop', 18.5, -8.5],
    ['knjige', -18.5, 8.5],
    ['napici', 18.5, 8.5],
  ];
  const shops = [];
  for (const [k, dx, dz] of SHOP_KINDS) {
    const x = WELL.x + dx,
      z = WELL.z + dz;
    disc(x, z, 3.4, (cx, cz) => carve(cx, cz, '=', 1, true));
    road(x - Math.sign(dx) * 2, z, WELL.x + Math.sign(dx) * 11, WELL.z + Math.sign(dz) * 3, 1.2);
    block(Math.floor(x - 1.5), Math.floor(z - 1.5), 3, 3, 'S');
    prop(`kula-${k}`, x, z, dz < 0 ? 0 : 0, { far: 1 });
    shops.push({ id: `prodavnica-${k}`, kind: k, x, z, r: 3.5 });
  }
  shops.push({ id: 'prodavnica-retko', kind: 'retko', x: 116, z: 180, r: 4 });
  for (let a = 0; a < 8; a++) {
    const ang = ((a + 0.5) / 8) * Math.PI * 2;
    prop('fenjer', WELL.x + Math.cos(ang) * 6.5, WELL.z + Math.sin(ang) * 6.5, 0);
  }
  // juzni deo dvorista: kuce uz juzni zid, bastice i vocke; sever ostaje prazan za borbu kod kapija
  for (const hx of [16, 30, 44, 160, 174, 188, 202]) {
    block(hx, kz + kh - 8, 4, 3, 'B');
    prop(hash(hx, 1) < 0.5 ? 'kuca' : 'kuca-mala', hx + 2, kz + kh - 6.5, 0, { far: 1 });
    for (let x = hx - 1; x < hx + 5; x++) carve(x, kz + kh - 4, 'f', 1, true);
  }
  // vocnjaci i bastice u juznim uglovima dvorista (ograde, stogovi), cvetne leje uz trg
  for (const [ox, oz] of [
    [34, 298],
    [66, 306],
    [166, 306],
    [198, 298],
  ]) {
    disc(ox, oz, 5, (x, z) => {
      if (!lock[at(x, z)] && (x + z) % 3 === 0 && hash(x, z, 51) < 0.7) carve(x, z, 'T', 1, true);
    });
    prop('stog', ox + 6.5, oz - 3.5, hash(ox, oz) * 3);
  }
  for (const [gx, gz] of [
    [80, 304],
    [146, 304],
  ]) {
    for (let z = gz; z < gz + 5; z++) for (let x = gx; x < gx + 8; x++) carve(x, z, 'f', 1, true);
    for (let x = gx; x < gx + 8; x++) (prop('ograda', x + 0.5, gz - 0.4, 0), prop('ograda', x + 0.5, gz + 5.4, 0));
  }
  // baklje na juznom zidu (zid je nizi prema kameri, baklje ga oznacavaju)
  for (let x = kx + 10; x < kx + kw - 8; x += 14) prop('baklja', x + 0.5, kz + kh - 1.5, 0);

  // 7) bocne staze do farmi (levo i desno od hodnika): sa krila trga gore u mocvaru/planinu, dole u sumu/polje
  const farms = [],
    teleports = [];
  const trail = pts => {
    for (let k = 0; k + 1 < pts.length; k++) {
      const [x0, z0] = pts[k],
        [x1, z1] = pts[k + 1],
        len = Math.hypot(x1 - x0, z1 - z0);
      for (let s = 0; s <= len; s += 0.3) {
        const px = x0 + ((x1 - x0) * s) / len,
          pz = z0 + ((z1 - z0) * s) / len;
        disc(px, pz, 1.7, (x, z) => {
          if (x > 1 && x < W - 2) carve(x, z, ',', 1, true);
        });
        disc(px, pz, 3, (x, z) => {
          if (x > 1 && x < W - 2 && !lock[at(x, z)]) carve(x, z, '.', 1);
        });
      }
    }
  };
  const camp = (id, x, z, tier, theme) => {
    disc(x, z, 7, (cx, cz, d) => {
      if (cx > 1 && cx < W - 2 && !(lock[at(cx, cz)] && get(cx, cz) !== ',')) carve(cx, cz, d < 3 ? ',' : '.', 1, true);
    });
    farms.push({ id, x, z, r: 6, tier });
    block(Math.floor(x) - 1, Math.floor(z) - 1, 1, 1);
    prop('lomaca', Math.floor(x) - 0.5, Math.floor(z) - 0.5, 0, { fx: 'dim' });
    const side = x < W / 2 ? -1 : 1;
    block(Math.floor(x + side * 4) - 1, Math.floor(z) - 4, 2, 2);
    prop(theme === 'mocvara' ? 'koliba' : 'sator', Math.floor(x + side * 4), Math.floor(z) - 3, side > 0 ? 0.4 : -0.4, {
      far: 1,
    });
    prop('kosti', x + 2.5, z + 2.5, 1.2);
  };
  const pad = (id, x, z) => {
    for (let cz = Math.floor(z) - 1; cz <= Math.floor(z) + 1; cz++)
      for (let cx = Math.floor(x) - 1; cx <= Math.floor(x) + 1; cx++) carve(cx, cz, '=', 1, true);
    teleports.push({ id, x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5 });
    prop('teleport-kamen', Math.floor(x) + 0.5, Math.floor(z) + 0.5, 0, { far: 1 });
  };
  for (const side of [-1, 1]) {
    const sx = side < 0 ? 13 : W - 13,
      s = side < 0 ? 'z' : 'i';
    trail([
      [sx, 172],
      [sx + side * 2, 160],
      [sx - side * 3, 140],
      [sx + side * 2, 122],
      [sx, 112],
    ]);
    trail([
      [sx, 172],
      [sx - side * 2, 190],
      [sx + side * 3, 208],
      [sx - side * 2, 222],
      [sx, 230],
    ]);
    camp(`farma-${s}-gore`, sx, 110, 3, side < 0 ? 'mocvara' : 'planina');
    camp(`farma-${s}-trg`, sx, 172, 2, 'rusevine');
    camp(`farma-${s}-dole`, sx, 232, 1, side < 0 ? 'suma' : 'polje');
    pad(`teleport-${s}-gore`, sx, 117);
    pad(`teleport-${s}-trg`, sx, 180);
    pad(`teleport-${s}-dole`, sx, 239);
  }
  pad('teleport-trg', 116, 189);
  for (let i = 0; i < 8; i++) pad(`teleport-staza-${i + 1}`, LANE_X(i), 226);

  // 8) orijentiri u trakama izmedju hodnika (clearing + prop), jedan po oblasti
  const landmarks = [
    { id: 'kip-junaka', kind: 'kip', x: 116.5, z: 163.5, name: 'Kip junaka' },
    { id: 'retka-kula', kind: 'prodavnica', x: 116, z: 180, name: 'Retka prodavnica' },
  ];
  const landmark = (id, model, name, x, z, fw, fh, l = 1) => {
    disc(x, z, Math.max(fw, fh) / 2 + 2.5, (cx, cz) => carve(cx, cz, '.', l));
    block(Math.floor(x - fw / 2), Math.floor(z - fh / 2), fw, fh, 'X', l);
    prop(model, x, z, 0, { far: 1 });
    landmarks.push({ id, kind: model, x, z, name });
  };
  landmark('stari-hrast', 'stari-hrast', 'Stari hrast', 68, 226, 5, 5);
  landmark('vetrenjaca', 'vetrenjaca', 'Vetrenjača', 164.5, 220.5, 3, 3);
  landmark('osmatracnica', 'osmatracnica', 'Osmatračnica', 188.5, 104.5, 3, 3, 3);
  landmark('koliba-vestice', 'koliba', 'Koliba u močvari', 68.5, 134.5, 3, 3);

  // 9) kuce i ograde u polju (traka izmedju hodnika), rusevine u mocvari
  for (let i = 4; i < 8; i++) {
    const mx = LANE_X(i) + 12;
    if (mx > W - 6) continue;
    for (const [dz, rot] of [
      [204, 0],
      [244, Math.PI],
    ]) {
      if (Math.abs(mx - 164.5) < 6 && Math.abs(dz - 220) < 10) continue;
      for (let z = dz - 3; z < dz + 5; z++) for (let x = mx - 5; x < mx + 5; x++) carve(x, z, '.', 1);
      block(mx - 2, dz, 4, 3, 'B');
      prop(hash(mx, dz) < 0.5 ? 'kuca' : 'kuca-mala', mx, dz + 1.5, rot, { far: 1 });
      for (let x = mx - 4; x < mx + 4; x++) prop('ograda', x + 0.5, dz + 4.5, 0);
    }
  }
  for (let i = 0; i < 4; i++) {
    const mx = LANE_X(i) + 12;
    if (mx > 100) continue;
    const z = 100 + Math.floor(hash(i, 4) * 10);
    if (Math.abs(mx - 68.5) < 4) continue;
    for (let q = 0; q < 3; q++) {
      const x = mx - 3 + q * 2,
        zz = z + (q % 2) * 2;
      carve(x, zz, 'X', 1, true);
      prop(q === 1 ? 'stub' : 'stub-srusen', x + 0.5, zz + 0.5, hash(x, zz) * 6);
    }
  }
  // stene u planini kao formacije (trupci i kamenje u sumi idu kroz decor oblasti)
  for (let i = 0; i < 4; i++) {
    const mx = LANE_X(i) + 12,
      z = 238 + Math.floor(hash(i, 6) * 10);
    if (mx > 100) continue;
    carve(mx, z, 'X', level[at(mx, z)] || 1, true);
    carve(mx + 1, z, 'X', level[at(mx, z)] || 1, true);
    prop('trupac', mx + 1, z + 0.5, 0);
  }

  // 10) obod play dela: uvek prepreka
  for (let x = 0; x < W; x++)
    for (const z of [PLAY[1], Z_PLAY_END - 1]) if (!lock[at(x, z)]) set(x, z, z < 100 ? '#' : 'T', 2);
  for (let z = PLAY[1]; z < Z_PLAY_END; z++)
    for (const x of [0, W - 1]) {
      const r = regionOf(x, z);
      set(x, z, r === 'planina' || r === 'tabor' || r === 'rusevine' ? '#' : 'T', 2);
    }

  // 11) velika arena bosova (gore, samo teleportom): pravougaona, 4 masivna stuba, zarovi u uglovima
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
  // podijum za bosa (nivo vise, stepenik), rusevine uz zidove, kamenje po podu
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

  // 12) mreza soba ispod zamka (dogadjaji: farma, prezivljavanje, retki predmet, dvoboj), samo teleportom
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
    layout: 'siege-v3',
    size: [W, H],
    play: PLAY,
    regions,
    well: WELL,
    shop: { x: legacyShop.x, z: legacyShop.z, r: legacyShop.r },
    castle: { rect: CASTLE, gates },
    plaza: { rect: [0, Z_PLAZA, W, Z_LOW - Z_PLAZA], x: 116, z: PZ },
    shops,
    towers,
    lanes,
    teleports,
    farms,
    landmarks,
    arenas,
    rooms,
    props,
    terrain: encodeTerrain(W, H, codes, level),
  };
}
