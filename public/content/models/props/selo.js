// Selo i predstraze uz staze (voxel 1/10, 10 voxela po polju; lice/ulaz ka +z): kolibica, staja, kovacnica,
// krcma, zvonik (kapela sa zvonom), sitnice sela (tezga, bunarce, kola, bure, sanduci), ruševine spaljenih kuca,
// nasa predstraza (drvena osmatracnica sa strelcima) i njena ruševina, baklja na stubu, nasa zastava, vodopad.
// Tamni, prigušeni tonovi kao ostatak sveta; prozori i vatra svetle sami (glow). Kuce koriste house() iz kuce.js.
import { model } from '../../../engine/voxel/builder.js';
import { fam, noise, line, stoneBox, planks, roofX, attic } from './kit.js';
import { house } from './kuce.js';

const V = 1 / 10;
const meta = name => ({ name, group: 'props' });
const P = {
  ...fam('wood', '#4a3628', 0.7, 1.25),
  ...fam('plank', '#5e4a3a', 0.72, 1.2),
  ...fam('stone', '#6e6a64', 0.74, 1.18),
  ...fam('char', '#2a221e', 0.7, 1.4),
  ...fam('iron', '#3a3c44', 0.72, 1.35),
  ...fam('hay', '#a08a4e', 0.78, 1.15),
  ...fam('cloth', '#2f4f86', 0.72, 1.25), // nase plavo (predstraze, zastave)
  ...fam('awn', '#7a2e2a', 0.75, 1.2),
  ...fam('water', '#3e7a9a', 0.75, 1.35),
  ...fam('roof', '#4a3a32', 0.72, 1.22),
  foam: '#cfe4ea',
  light: '#ffd98a',
  fire: '#ffb040',
  fireL: '#fff0a0',
  fireD: '#ff6a2a',
  ember: '#ff4a20',
  gold: '#d8b24a',
  dark: '#161210',
};
const FIRE = ['light', 'fire', 'fireL', 'fireD', 'ember'];
const still = m => m.anim('idle', { dur: 3, keys: {} });

// Plamen (poseban deo, treperi): slojevi od tamnog ka svetlom u sredini.
function flame(m, parent, at, r, h) {
  const w = Math.ceil(r * 2) + 2,
    f = m.part('flame', { parent, size: [w, h, w], pivot: [w / 2, 0, w / 2], at });
  for (let y = 0; y < h; y++) {
    const rr = r * (1 - y / h) + 0.4;
    for (let z = 0; z < w; z++)
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x + 0.5 - w / 2, z + 0.5 - w / 2);
        if (d <= rr) f.set(x, y, z, d < rr * 0.45 ? 'fireL' : d < rr * 0.8 ? 'fire' : 'fireD');
      }
  }
  return f;
}
const flicker = (extra = {}) => ({
  dur: 0.6,
  keys: {
    flame: [
      [0, { sy: 1, sx: 1, sz: 1 }],
      [0.3, { sy: 1.25, sx: 0.85, sz: 0.9, ry: 15 }],
      [0.6, { sy: 0.85, sx: 1.08, sz: 1.05, ry: -10 }],
    ],
    ...extra,
  },
});

// --- kuce sela (house iz kuce.js: temelj, krec i grede, prozori koji svetle, krov, dimnjak sa dimom)
export const kolibica = house('kolibica', 'Kolibica', 20, 20, 7, 'roof', '#6a5a3a');
export const staja = house('staja', 'Staja', 40, 30, 12, 'roof', '#5a3426', (b, { x0, x1, z1 }) => {
  // velika vrata od dasaka sa krstom, seno na tavanu
  const mx = Math.floor((x0 + x1) / 2);
  planks(b, mx - 4, 2, z1 + 1, mx + 4, 10, z1 + 1, 'wall', 'x', 2);
  line(b, [mx - 4, 2, z1 + 2], [mx + 4, 10, z1 + 2], 0.5, 0.5, 'beamD');
  line(b, [mx + 4, 2, z1 + 2], [mx - 4, 10, z1 + 2], 0.5, 0.5, 'beamD');
});
export const kovacnica = house('kovacnica', 'Kovačnica', 30, 30, 9, 'roof', '#3e3a38', (b, { x0, z1 }) => {
  // nakovanj i ognjiste ispred (zar svetli), kameni zid sa strane
  b.box(x0 - 1, 1, z1 + 2, x0 + 3, 4, z1 + 4, 'stone').box(x0, 4, z1 + 2, x0 + 2, 4, z1 + 3, 'light');
  b.box(x0 + 6, 1, z1 + 3, x0 + 8, 3, z1 + 3, 'beamD').box(x0 + 5, 4, z1 + 3, x0 + 9, 4, z1 + 3, 'stoneD');
});
export const krcma = house('krcma', 'Krčma', 50, 40, 14, 'roof', '#6a2e28', (b, { x1, z1 }) => {
  // drugi sprat (pojas greda) i fenjer sa natpisom
  b.box(2, 10, z1 + 1, x1, 10, z1 + 1, 'beamD');
  b.box(x1 - 2, 9, z1 + 2, x1 - 2, 12, z1 + 4, 'beam').box(x1 - 4, 7, z1 + 4, x1 - 1, 9, z1 + 4, 'beamD');
  b.set(x1 - 3, 8, z1 + 4, 'light').set(x1 - 2, 8, z1 + 4, 'light');
});

// Zvonik: kamena kapela sa tornjem i zvonom (zvono se njise), krov od skriljca.
export const zvonik = model('zvonik', { voxel: V, meta: meta('Zvonik'), palette: P, glow: FIRE }, m => {
  const b = m.part('chapel', { size: [30, 56, 32], pivot: [15, 0, 16], at: [0, 0, 0] });
  stoneBox(b, 2, 0, 4, 27, 12, 27, 'stone', 4, 3);
  b.box(3, 1, 5, 26, 12, 26, 'stoneD');
  // vrata i prozori koji svetle
  b.box(12, 0, 28, 17, 8, 28, 'wood').box(13, 0, 28, 16, 7, 28, 'woodD').set(15, 4, 29, 'iron');
  for (const x of [5, 22]) b.box(x, 5, 28, x + 2, 9, 28, 'light').box(x, 10, 28, x + 2, 10, 28, 'stoneL');
  const top = roofX(b, 1, 28, 2, 29, 13, 'roof', 1);
  attic(b, 3, 26, 5, 26, 2, 29, 13, 1, 'stoneD');
  // toranj
  stoneBox(b, 10, 12, 8, 19, top + 12, 17, 'stone', 3, 3);
  b.box(11, top + 6, 8, 18, top + 11, 8, null).box(11, top + 6, 17, 18, top + 11, 17, null);
  b.box(10, top + 6, 11, 10, top + 11, 14, null).box(19, top + 6, 11, 19, top + 11, 14, null);
  for (let i = 0; i < 6; i++)
    b.box(10 + i, top + 13 + i, 8 + i, 19 - i, top + 13 + i, 17 - i, i % 2 ? 'roofD' : 'roof');
  b.box(14, top + 19, 12, 15, top + 22, 13, 'gold').box(13, top + 21, 12, 16, top + 21, 13, 'gold');
  const bell = m.part('bell', { parent: 'chapel', size: [6, 6, 6], pivot: [3, 6, 3], at: [14.5, top + 11, 12.5] });
  bell.box(1, 0, 1, 4, 3, 4, 'gold').box(0, 0, 0, 5, 0, 5, 'gold').box(2, 4, 2, 3, 5, 3, 'iron');
  m.anim('idle', {
    dur: 4,
    keys: {
      bell: [
        [0, { rx: -6 }],
        [0.5, { rx: 6 }],
      ],
    },
  });
});

// --- sitnice sela
export const tezga = model('tezga', { voxel: V, meta: meta('Tezga'), palette: P }, m => {
  const b = m.part('stall', { size: [20, 16, 12], pivot: [10, 0, 6], at: [0, 0, 0] });
  for (const x of [1, 18]) for (const z of [1, 10]) b.box(x, 0, z, x, 13, z, 'wood');
  planks(b, 1, 5, 2, 18, 6, 9, 'plank', 'x', 2);
  for (let x = 0; x < 20; x++) b.box(x, 14, 0, x, 15, 11, Math.floor(x / 3) % 2 ? 'awn' : 'hayL');
  for (let x = 3; x < 17; x += 3) b.box(x, 7, 4, x + 1, 8, 6, ['hay', 'awnL', 'gold'][x % 3]);
  still(m);
});

export const bunarce = model('bunarce', { voxel: V, meta: meta('Seoski bunar'), palette: P }, m => {
  const b = m.part('well', { size: [12, 20, 12], pivot: [6, 0, 6], at: [0, 0, 0] });
  for (let y = 0; y < 5; y++)
    for (let z = 0; z < 12; z++)
      for (let x = 0; x < 12; x++) {
        const d = Math.hypot(x + 0.5 - 6, z + 0.5 - 6);
        if (d < 5.8 && d > 3.8) b.set(x, y, z, (x + y + z) % 3 ? 'stone' : 'stoneD');
      }
  b.box(4, 3, 4, 7, 3, 7, 'water');
  b.box(1, 5, 5, 1, 14, 6, 'wood').box(10, 5, 5, 10, 14, 6, 'wood').box(1, 12, 5, 10, 12, 6, 'woodD');
  for (let i = 0; i < 4; i++) b.box(0, 14 + i, 3 + i, 11, 14 + i, 8 - i, 'roof');
  b.box(5, 8, 5, 6, 11, 6, 'iron');
  still(m);
});

export const kola = model('kola', { voxel: V, meta: meta('Kola sa senom'), palette: P }, m => {
  const b = m.part('cart', { size: [14, 14, 22], pivot: [7, 0, 11], at: [0, 0, 0] });
  planks(b, 1, 4, 2, 12, 5, 17, 'plank', 'z', 2);
  b.box(1, 6, 2, 1, 8, 17, 'wood').box(12, 6, 2, 12, 8, 17, 'wood');
  for (const z of [5, 14]) for (const x of [0, 13]) b.cylinder('x', 4, z, 3.5, x, x, 'woodD');
  b.ellipsoid(6.5, 9, 9.5, 5.5, 3.5, 7, 'hay').ellipsoid(6, 11, 9, 4, 2, 5, 'hayL');
  b.box(6, 4, 18, 7, 5, 21, 'wood');
  still(m);
});

export const bure = model('bure', { voxel: V, meta: meta('Burad'), palette: P }, m => {
  const b = m.part('barrels', { size: [14, 9, 12], pivot: [7, 0, 6], at: [0, 0, 0] });
  for (const [cx, cz, h] of [
    [3.5, 3.5, 8],
    [9.5, 4.5, 7],
    [5.5, 9, 6],
  ])
    for (let y = 0; y < h; y++)
      b.cylinder('y', cx, cz, y === 1 || y === h - 2 ? 3 : 2.6, y, y, y === 1 || y === h - 2 ? 'iron' : 'plank');
  still(m);
});

export const sanduci = model('sanduci', { voxel: V, meta: meta('Sanduci'), palette: P }, m => {
  const b = m.part('crates', { size: [14, 10, 12], pivot: [7, 0, 6], at: [0, 0, 0] });
  planks(b, 0, 0, 0, 6, 6, 6, 'plank', 'x', 2);
  planks(b, 7, 0, 2, 13, 5, 9, 'plank', 'z', 2);
  planks(b, 2, 7, 1, 7, 9, 6, 'wood', 'x', 2);
  b.box(0, 3, 0, 6, 3, 0, 'woodD').box(7, 2, 9, 13, 2, 9, 'woodD');
  still(m);
});

// --- ruševine spaljenih kuca (pepeo, ugljenisane grede, kameni temelj)
function ruin(id, name, w, d, beams) {
  return model(id, { voxel: V, meta: meta(name), palette: P, glow: ['ember'] }, m => {
    const b = m.part('ruin', { size: [w, 14, d], pivot: [w / 2, 0, d / 2], at: [0, 0, 0] });
    stoneBox(b, 1, 0, 1, w - 2, 1, d - 2, 'stone', 3, 2);
    b.box(2, 2, 2, w - 3, 2, d - 3, 'char');
    // ostaci zidova (razlicite visine), pepeo i zar
    for (let x = 1; x < w - 1; x++)
      for (const z of [1, d - 2]) {
        const h = 2 + Math.floor(noise(x, z, 5) * 6);
        if (noise(x, z, 9) < 0.7) b.box(x, 2, z, x, h, z, h > 5 ? 'stoneD' : 'stone');
      }
    for (let z = 2; z < d - 2; z++) {
      const h = 2 + Math.floor(noise(1, z, 6) * 5);
      b.box(1, 2, z, 1, h, z, 'stoneD');
    }
    for (const [a, c] of beams) line(b, a, c, 0.7, 0.6, 'char');
    for (let k = 0; k < 6; k++) b.set(3 + ((k * 5) % (w - 6)), 3, 3 + ((k * 7) % (d - 6)), k % 2 ? 'ember' : 'charL');
    still(m);
  });
}
export const rusevinaMala = ruin('rusevina-mala', 'Spaljena koliba', 24, 22, [
  [
    [3, 3, 4],
    [18, 9, 16],
  ],
  [
    [20, 3, 4],
    [8, 7, 18],
  ],
]);
export const rusevinaVelika = ruin('rusevina-velika', 'Spaljena kuća', 40, 30, [
  [
    [3, 3, 4],
    [30, 11, 22],
  ],
  [
    [36, 3, 6],
    [14, 9, 24],
  ],
  [
    [6, 2, 24],
    [22, 6, 8],
  ],
]);

// --- predstraza: drvena kula na cetiri stuba, platforma sa ogradom, krov, nasa plava zastava; strelac gadja
export const predstraza = model('predstraza', { voxel: V, meta: meta('Predstraža'), palette: P, glow: FIRE }, m => {
  const b = m.part('tower', { size: [22, 18, 22], pivot: [11, 0, 11], at: [0, 0, 0] });
  stoneBox(b, 1, 0, 1, 20, 2, 20, 'stone', 3, 2);
  for (const x of [3, 17]) for (const z of [3, 17]) b.box(x, 3, z, x + 1, 13, z + 1, 'wood');
  line(b, [4, 4, 4], [17, 11, 4], 0.5, 0.5, 'woodD');
  line(b, [17, 4, 18], [4, 11, 18], 0.5, 0.5, 'woodD');
  planks(b, 1, 12, 1, 20, 13, 20, 'plank', 'x', 2);
  for (let x = 1; x <= 20; x++) for (const z of [1, 20]) if (x % 3) b.box(x, 14, z, x, 16, z, 'plankD');
  for (let z = 1; z <= 20; z++) for (const x of [1, 20]) if (z % 3) b.box(x, 14, z, x, 16, z, 'plankD');
  b.box(9, 14, 20, 12, 15, 21, 'light');
  // ljestve napred
  for (let y = 3; y < 12; y += 2) b.box(8, y, 21, 13, y, 21, 'woodL');
  b.box(8, 3, 21, 8, 12, 21, 'wood').box(13, 3, 21, 13, 12, 21, 'wood');
  const top = m.part('top', { parent: 'tower', size: [22, 10, 22], pivot: [11, 0, 11], at: [11, 17, 11] });
  for (const x of [2, 19]) for (const z of [2, 19]) top.box(x, 0, z, x, 3, z, 'wood');
  for (let i = 0; i < 6; i++) top.box(i, 4 + i, i, 21 - i, 4 + i, 21 - i, i % 2 ? 'roofD' : 'roof');
  // strelac (plavi ogrtac) i zastava
  top.box(9, 0, 9, 12, 2, 12, 'cloth').box(10, 3, 10, 11, 3, 11, 'stoneL').box(13, 1, 10, 13, 3, 10, 'woodD');
  const flag = m.part('flag', { parent: 'top', size: [1, 9, 7], pivot: [0, 0, 0], at: [11, 8, 11] });
  flag.box(0, 0, 0, 0, 8, 0, 'woodD').box(0, 4, 1, 0, 8, 6, 'cloth').box(0, 5, 3, 0, 6, 4, 'gold');
  m.anim('idle', {
    dur: 2.2,
    keys: {
      flag: [
        [0, { ry: -8 }],
        [0.5, { ry: 8 }],
      ],
    },
  });
  m.anim('attack', {
    dur: 0.4,
    keys: {
      top: [
        [0, { rx: 0 }],
        [0.3, { rx: -3 }],
        [1, { rx: 0 }],
      ],
    },
  });
});

export const predstrazaRusevina = model(
  'predstraza-rusevina',
  { voxel: V, meta: meta('Srušena predstraža'), palette: P, glow: ['ember'] },
  m => {
    const b = m.part('ruin', { size: [22, 14, 22], pivot: [11, 0, 11], at: [0, 0, 0] });
    stoneBox(b, 1, 0, 1, 20, 2, 20, 'stone', 3, 2);
    b.box(3, 3, 3, 4, 11, 4, 'char').box(17, 3, 3, 18, 7, 4, 'char').box(3, 3, 17, 4, 5, 18, 'char');
    line(b, [5, 3, 6], [19, 8, 16], 0.7, 0.6, 'charL');
    line(b, [16, 3, 4], [6, 5, 18], 0.7, 0.6, 'char');
    planks(b, 7, 3, 8, 15, 3, 14, 'char', 'x', 2);
    b.set(9, 4, 10, 'ember').set(13, 4, 12, 'ember').set(11, 4, 9, 'charL');
    b.box(15, 3, 15, 16, 4, 16, 'cloth');
    still(m);
  },
);

// --- uz put
export const bakljaStub = model(
  'baklja-stub',
  { voxel: V, meta: meta('Baklja na stubu'), palette: P, glow: FIRE },
  m => {
    const b = m.part('post', { size: [6, 15, 6], pivot: [3, 0, 3], at: [0, 0, 0] });
    b.box(1, 0, 1, 4, 1, 4, 'stone').box(2, 2, 2, 3, 11, 3, 'wood').box(2, 2, 2, 2, 11, 2, 'woodD');
    b.box(1, 11, 1, 4, 12, 4, 'iron').box(2, 13, 2, 3, 13, 3, 'ember');
    flame(m, 'post', [3, 13, 3], 1.6, 4);
    m.anim('idle', flicker());
  },
);

export const zastava = model('zastava', { voxel: V, meta: meta('Naša zastava'), palette: P }, m => {
  const b = m.part('pole', { size: [6, 24, 6], pivot: [3, 0, 3], at: [0, 0, 0] });
  b.box(1, 0, 1, 4, 1, 4, 'stone').box(2, 2, 2, 3, 23, 3, 'wood').box(2, 23, 2, 3, 23, 3, 'gold');
  const c = m.part('cloth', { parent: 'pole', size: [9, 11, 1], pivot: [0, 10, 0], at: [3.5, 22, 3] });
  c.box(0, 1, 0, 7, 10, 0, 'cloth').box(0, 1, 0, 0, 10, 0, 'clothD').box(3, 4, 0, 4, 7, 0, 'gold');
  c.box(1, 0, 0, 2, 0, 0, 'cloth').box(5, 0, 0, 6, 0, 0, 'cloth');
  m.anim('idle', {
    dur: 2,
    keys: {
      cloth: [
        [0, { ry: -10, rz: -2 }],
        [0.5, { ry: 10, rz: 2 }],
      ],
    },
  });
});

// Vodopad: voda pada niz liticu u jezerce, pena dole (pena se dize i spusta).
export const vodopad = model('vodopad', { voxel: V, meta: meta('Vodopad'), palette: P, glow: ['foam'] }, m => {
  const b = m.part('fall', { size: [26, 26, 14], pivot: [13, 0, 7], at: [0, 0, 0] });
  for (let y = 0; y < 26; y++)
    for (let x = 8; x < 18; x++) {
      const n = noise(x, Math.floor(y / 2), 4);
      b.box(x, y, 4, x, y, 5, n < 0.25 ? 'waterL' : n > 0.8 ? 'foam' : 'water');
    }
  stoneBox(b, 2, 0, 6, 7, 25, 9, 'stone', 3, 3);
  stoneBox(b, 18, 0, 6, 23, 23, 9, 'stone', 3, 3);
  b.box(0, 0, 0, 25, 1, 3, 'stoneD').box(6, 1, 0, 19, 1, 3, 'water');
  const foam = m.part('foam', { parent: 'fall', size: [14, 3, 5], pivot: [7, 0, 2.5], at: [13, 1, 2] });
  foam.box(1, 0, 0, 12, 1, 4, 'foam').box(4, 2, 1, 9, 2, 3, 'waterL');
  m.anim('idle', {
    dur: 0.8,
    keys: {
      foam: [
        [0, { sy: 0.8, sx: 1 }],
        [0.5, { sy: 1.3, sx: 1.05 }],
        [1, { sy: 0.8, sx: 1 }],
      ],
    },
  });
});
