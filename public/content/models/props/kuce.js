// Zgrade sela i krajeva (voxel 1/10, 10 voxela po polju): kuca sa crvenim krovom, mala kuca sa plavim, koliba na
// stubovima u mocvari, vetrenjaca (orijentir polja) i osmatracnica (orijentir planine). Lice (vrata) ka +z.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, stoneBox, planks, roofX, attic, noise, line } from './kit.js';

const V = 1 / 10;
const meta = name => ({ name, group: 'props' });
const WALLS = {
  ...fam('wall', '#b4aa96', 0.84, 1.08),
  ...fam('beam', '#4a3628', 0.7, 1.25),
  ...fam('stone', '#7a7670', 0.74, 1.18),
  ...fam('shut', '#3a5a80', 0.74, 1.25),
  ...fam('flower', '#b85a6a', 0.8, 1.15),
  leaf: '#4a6a3a',
  light: '#ffd98a',
  dark: '#241a14',
};

// Kuca: kameni temelj, kreč i grede, vrata i dva prozora sa kapcima na +z, krov na dve vode, dimnjak.
export function house(id, name, w, d, wallTop, roofKey, roofHex, extra) {
  return model(
    id,
    {
      voxel: V,
      meta: meta(name),
      palette: { ...WALLS, ...fam(roofKey, roofHex, 0.72, 1.22), smoke: '#8a8a8a' },
      glow: ['light'],
    },
    m => {
      const b = m.part('house', {
        size: [w, wallTop + Math.ceil(d / 2) + 6, d + 2],
        pivot: [w / 2, 0, d / 2],
        at: [0, 0, 0],
      });
      const x0 = 2,
        x1 = w - 3,
        z0 = 3,
        z1 = d - 3;
      stoneBox(b, x0 - 1, 0, z0 - 1, x1 + 1, 1, z1 + 1, 'stone', 3, 2);
      b.box(x0, 2, z0, x1, wallTop, z1, 'wall');
      for (let y = 2; y <= wallTop; y++)
        for (let x = x0; x <= x1; x++) if (noise(x, y, 1) < 0.08) b.set(x, y, z1, 'wallD').set(x, y, z0, 'wallD');
      // grede: uglovi, pojas, krst na zabatu
      for (const x of [x0, x1]) for (const z of [z0, z1]) b.box(x, 2, z, x, wallTop, z, 'beam');
      b.box(x0, wallTop, z0, x1, wallTop, z1, 'beamD')
        .box(x0, 6, z1, x1, 6, z1, 'beam')
        .box(x0, 6, z0, x1, 6, z0, 'beam');
      for (let x = x0 + 5; x < x1; x += 6) b.box(x, 2, z1, x, wallTop, z1, 'beamD');
      // vrata
      const dx = Math.floor(w / 2) - 2;
      b.box(dx - 1, 2, z1 + 1, dx + 4, 9, z1 + 1, 'beamD').box(dx, 2, z1 + 1, dx + 3, 8, z1 + 1, 'beam');
      b.box(dx + 1, 2, z1 + 1, dx + 1, 8, z1 + 1, 'beamD')
        .set(dx + 3, 5, z1 + 2, 'light')
        .box(dx - 1, 1, z1 + 2, dx + 4, 1, z1 + 2, 'stoneL');
      // prozori sa kapcima i saksijom
      for (const wx of [x0 + 3, x1 - 6]) {
        b.box(wx, 4, z1 + 1, wx + 3, 8, z1 + 1, 'beam').box(wx + 1, 5, z1 + 1, wx + 2, 7, z1 + 1, 'light');
        b.box(wx - 1, 4, z1 + 1, wx - 1, 8, z1 + 1, 'shut').box(wx + 4, 4, z1 + 1, wx + 4, 8, z1 + 1, 'shutD');
        b.box(wx, 3, z1 + 2, wx + 3, 3, z1 + 2, 'beamD')
          .set(wx, 4, z1 + 2, 'flower')
          .set(wx + 2, 4, z1 + 2, 'flowerL');
        b.set(wx + 1, 4, z1 + 2, 'leaf').set(wx + 3, 4, z1 + 2, 'leaf');
      }
      // bocni prozor
      b.box(x1, 4, Math.floor(d / 2) - 1, x1, 7, Math.floor(d / 2) + 1, 'beam').box(
        x1,
        5,
        Math.floor(d / 2),
        x1,
        6,
        Math.floor(d / 2),
        'light',
      );
      // krov sa prepustom i zabati
      const top = roofX(b, 0, w - 1, 1, d, wallTop + 1, roofKey, 1.5);
      attic(b, x0, x1, z0, z1, 1, d, wallTop + 1, 1.5, 'wall');
      for (const gx of [x0, x1])
        b.box(gx, wallTop + 1, Math.floor((z0 + z1) / 2), gx, top - 2, Math.floor((z0 + z1) / 2) + 1, 'beam');
      // dimnjak
      const cx = x1 - 4,
        cz = z0 + 3;
      stoneBox(b, cx, wallTop + 2, cz, cx + 2, top + 1, cz + 2, 'stone', 3, 2);
      b.box(cx, top + 2, cz, cx + 2, top + 2, cz + 2, 'dark');
      if (extra) extra(b, { x0, x1, z0, z1, top });
      const smoke = m.part('smoke', {
        parent: 'house',
        size: [4, 3, 4],
        pivot: [2, 0, 2],
        at: [cx + 1.5, top + 3, cz + 1.5],
      });
      smoke.box(1, 0, 1, 2, 1, 2, 'smoke').box(0, 1, 1, 1, 2, 2, 'smoke').set(2, 2, 2, 'smoke');
      m.anim('idle', {
        dur: 2.4,
        keys: {
          smoke: [
            [0, { y: 0, sx: 0.6, sy: 0.6, sz: 0.6 }],
            [0.8, { y: 5, sx: 1.3, sy: 1.3, sz: 1.3 }],
            [0.99, { y: 6, sx: 0.01, sy: 0.01, sz: 0.01 }],
          ],
        },
      });
    },
  );
}

export const kuca = house('kuca', 'Kuća', 40, 30, 10, 'roof', '#7a3430', (b, { x0, z1 }) => {
  // klupa i bure ispred kuce
  b.box(x0 + 1, 2, z1 + 3, x0 + 5, 3, z1 + 3, 'beam').box(x0 + 1, 2, z1 + 3, x0 + 1, 2, z1 + 3, 'beamD');
});
export const kucaMala = house('kuca-mala', 'Mala kuća', 30, 30, 9, 'roof', '#3a5a80');

// Koliba na stubovima (mocvara): platforma od dasaka, zidovi od pruca, krov od trske, merdevine napred.
export const koliba = model(
  'koliba',
  {
    voxel: V,
    meta: meta('Koliba na stubovima'),
    palette: {
      ...fam('wood', '#4e3e2e', 0.7, 1.25),
      ...fam('reed', '#8a7a4a', 0.75, 1.18),
      ...fam('wick', '#6a5a3e', 0.75, 1.2),
      light: '#ffcf6a',
      moss: '#3e5a34',
      net: '#9a9480',
    },
    glow: ['light'],
  },
  m => {
    const b = m.part('hut', { size: [30, 30, 32], pivot: [15, 0, 16], at: [0, 0, 0] });
    for (const x of [3, 25]) for (const z of [4, 26]) b.box(x, 0, z, x + 1, 9, z + 1, 'woodD').set(x, 1, z, 'moss');
    line(b, [4, 1, 5], [25, 8, 5], 0.5, 0.5, 'wood');
    line(b, [4, 8, 27], [25, 1, 27], 0.5, 0.5, 'wood');
    planks(b, 1, 9, 2, 28, 10, 29, 'wood', 'x', 2);
    // zidovi od pruca (vodoravne trake)
    for (let y = 11; y <= 17; y++) {
      const c = y % 2 ? 'wick' : 'wickD';
      b.box(5, y, 7, 24, y, 7, c).box(5, y, 24, 24, y, 24, c).box(5, y, 7, 5, y, 24, c).box(24, y, 7, 24, y, 24, c);
    }
    b.box(6, 11, 8, 23, 17, 23, 'wickD');
    b.box(12, 11, 24, 17, 16, 25, 'woodD').box(13, 11, 25, 16, 15, 25, 'dark' in {} ? 'wood' : 'woodD');
    b.box(19, 13, 25, 21, 15, 25, 'light').box(8, 13, 25, 10, 15, 25, 'light');
    // krov od trske: strmo, sa resama
    const top = roofX(b, 2, 27, 3, 28, 18, 'reed', 1.4);
    attic(b, 5, 24, 7, 24, 3, 28, 18, 1.4, 'wick');
    for (let x = 2; x <= 27; x += 2) b.set(x, 17, 3, 'reedD').set(x + 1, 17, 28, 'reedD');
    b.box(14, top, 15, 15, top + 1, 16, 'reedL');
    // merdevine i mreza
    for (let y = 0; y < 9; y += 2) b.box(13, y, 30, 16, y, 30, 'woodL');
    b.box(12, 0, 30, 12, 9, 30, 'woodD').box(17, 0, 30, 17, 9, 30, 'woodD');
    for (let y = 1; y < 8; y++) for (let z = 10; z < 20; z += 2) b.set(29, y, z + (y % 2), 'net');
    m.anim('idle', { dur: 3, keys: {} });
  },
);

// Vetrenjaca: kameni podnozje, drveni vrh, kupast krov, cetiri krila na prednjoj strani (okrecu se u mirovanju).
export const vetrenjaca = model(
  'vetrenjaca',
  {
    voxel: V,
    meta: meta('Vetrenjača'),
    palette: {
      ...fam('stone', '#807a70', 0.76, 1.15),
      ...fam('wood', '#5e4430', 0.72, 1.25),
      ...fam('roof', '#6e3430', 0.72, 1.22),
      ...fam('sail', '#b8b0a0', 0.84, 1.06),
      light: '#ffd98a',
      flour: '#ffffff',
    },
    glow: ['light'],
  },
  m => {
    const b = m.part('mill', { size: [30, 42, 30], pivot: [15, 0, 15], at: [0, 0, 0] });
    for (let y = 0; y < 30; y++) {
      const r = 12.5 - y * 0.15;
      for (let z = 0; z < 30; z++)
        for (let x = 0; x < 30; x++) {
          const d = Math.hypot(x + 0.5 - 15, z + 0.5 - 15);
          if (d > r || d < r - 2.2) continue;
          if (y < 14) {
            const ang = Math.atan2(z - 15, x - 15),
              row = Math.floor(y / 3),
              blk = Math.floor(ang * 4 + (row % 2) * 0.5),
              mortar = y % 3 === 2;
            b.set(x, y, z, mortar ? 'stoneD' : noise(blk, row, 4) < 0.35 ? 'stoneL' : 'stone');
          } else
            b.set(x, y, z, y % 4 === 0 ? 'woodD' : Math.floor(Math.atan2(z - 15, x - 15) * 6) % 2 ? 'wood' : 'woodL');
        }
    }
    // vrata, prozori, ograda galerije
    b.box(13, 0, 26, 16, 7, 27, 'woodD').box(14, 0, 27, 15, 6, 27, 'wood').set(16, 3, 27, 'light');
    b.box(14, 18, 25, 15, 20, 26, 'light').box(5, 10, 14, 6, 12, 15, 'light').box(24, 20, 14, 25, 22, 15, 'light');
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      b.box(
        Math.floor(15 + Math.cos(ang) * 13),
        14,
        Math.floor(15 + Math.sin(ang) * 13),
        Math.floor(15 + Math.cos(ang) * 13),
        16,
        Math.floor(15 + Math.sin(ang) * 13),
        a % 2 ? 'wood' : 'woodD',
      );
    }
    // kupast krov
    for (let y = 30; y < 41; y++) {
      const r = 11.5 * (1 - (y - 30) / 11) + 0.4;
      for (let z = 0; z < 30; z++)
        for (let x = 0; x < 30; x++) {
          const d = Math.hypot(x + 0.5 - 15, z + 0.5 - 15);
          if (d <= r && d > r - 2.2)
            b.set(x, y, z, (y + Math.floor(Math.atan2(z - 15, x - 15) * 5)) % 3 ? 'roof' : 'roofD');
        }
    }
    b.box(14, 41, 14, 15, 41, 15, 'roofL').box(14, 28, 25, 15, 30, 29, 'woodD');
    // krila: deo na prednjoj strani, osovina u sredini
    const bl = m.part('blades', { parent: 'mill', size: [36, 36, 3], pivot: [18, 18, 1], at: [15, 28, 29] });
    bl.box(17, 17, 0, 18, 18, 2, 'woodD');
    for (let k = 0; k < 4; k++) {
      const ax = [1, 0, -1, 0][k],
        ay = [0, 1, 0, -1][k];
      for (let s = 2; s < 18; s++) {
        const x = 17 + ax * s + (ax ? 0 : 0),
          y = 17 + ay * s;
        bl.box(x, y, 1, x + (ax ? 0 : 1), y + (ay ? 0 : 1), 1, 'wood');
        if (s > 4)
          for (let t = 2; t <= 5; t++) {
            const sx = x + (ay ? (ay > 0 ? t : -t + 1) : 0),
              sy = y + (ax ? (ax > 0 ? -t + 1 : t) : 0);
            bl.set(sx, sy, 0, s % 3 === 0 ? 'wood' : t === 5 ? 'sailD' : 'sail');
          }
      }
    }
    const turns = [];
    for (let i = 0; i <= 8; i++) turns.push([i / 8, { rz: (i / 8) * 360 }]);
    m.anim('idle', { dur: 8, keys: { blades: turns } });
  },
);

// Osmatracnica (planina): kameno podnozje, cetiri drvene noge sa ukrstenim podupiracima, platforma sa ogradom,
// krov na cetiri vode i zastava na vrhu koja se vijori.
export const osmatracnica = model(
  'osmatracnica',
  {
    voxel: V,
    meta: meta('Osmatračnica'),
    palette: {
      ...fam('stone', '#6a707a', 0.74, 1.18),
      ...fam('wood', '#57402e', 0.72, 1.25),
      ...fam('roof', '#3e4660', 0.72, 1.25),
      ...fam('flag', '#3a5a8a', 0.75, 1.25),
      gold: '#b8963e',
      snow: '#dce4ec',
      light: '#ffcf6a',
    },
    glow: ['light'],
  },
  m => {
    const b = m.part('tower', { size: [30, 44, 30], pivot: [15, 0, 15], at: [0, 0, 0] });
    stoneBox(b, 2, 0, 2, 27, 5, 27, 'stone', 4, 3);
    b.box(2, 6, 2, 27, 6, 27, 'snow');
    for (const x of [5, 23])
      for (const z of [5, 23]) b.box(x, 6, z, x + 1, 26, z + 1, 'woodD').box(x + 1, 6, z, x + 1, 26, z, 'wood');
    for (let k = 0; k < 2; k++) {
      const y0 = 8 + k * 9,
        y1 = y0 + 9;
      line(b, [5.5, y0, 5.5], [23.5, y1, 5.5], 0.5, 0.5, 'wood');
      line(b, [23.5, y0, 23.5], [5.5, y1, 23.5], 0.5, 0.5, 'wood');
      line(b, [5.5, y0, 23.5], [5.5, y1, 5.5], 0.5, 0.5, 'woodD');
      line(b, [23.5, y0, 5.5], [23.5, y1, 23.5], 0.5, 0.5, 'woodD');
    }
    planks(b, 3, 26, 3, 26, 27, 26, 'wood', 'x', 2);
    for (let x = 3; x <= 26; x += 2) b.box(x, 28, 3, x, 30, 3, 'woodD').box(x, 28, 26, x, 30, 26, 'woodD');
    for (let z = 3; z <= 26; z += 2) b.box(3, 28, z, 3, 30, z, 'woodD').box(26, 28, z, 26, 30, z, 'woodD');
    b.box(3, 30, 3, 26, 30, 3, 'wood')
      .box(3, 30, 26, 26, 30, 26, 'wood')
      .box(3, 30, 3, 3, 30, 26, 'wood')
      .box(26, 30, 3, 26, 30, 26, 'wood');
    for (const x of [4, 25]) for (const z of [4, 25]) b.box(x, 28, z, x, 32, z, 'woodD');
    b.box(13, 28, 14, 16, 29, 15, 'light');
    // krov na cetiri vode
    for (let i = 0; i < 8; i++) {
      const lo = 2 + i,
        hi = 27 - i;
      b.box(lo, 33 + i, lo, hi, 33 + i, hi, i % 2 ? 'roofD' : 'roof');
      b.box(lo + 1, 33 + i, lo + 1, hi - 1, 33 + i, hi - 1, null);
    }
    b.box(10, 40, 10, 19, 40, 19, 'roofL');
    // merdevine
    for (let y = 6; y < 26; y += 2) b.box(13, y, 24, 16, y, 24, 'woodL');
    const flag = m.part('flag', { parent: 'tower', size: [10, 12, 1], pivot: [0, 0, 0], at: [15, 40, 15] });
    flag
      .box(0, 0, 0, 0, 11, 0, 'woodD')
      .box(1, 6, 0, 8, 10, 0, 'flag')
      .box(1, 6, 0, 8, 6, 0, 'flagD')
      .box(4, 8, 0, 5, 9, 0, 'gold');
    m.anim('idle', { dur: 1.6, keys: { flag: cyc({ ry: -10 }, { ry: 10 }) } });
  },
);
