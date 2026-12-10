// Kule-prodavnice (voxel 1/10): kamena osnova, kula sa drvenim gredama, tezga sa prugastom tendom na +z, krov u
// boji vrste i VELIKA tabla sa znakom koja se njise (macevi, stit, knjiga, napitak, dragulj). Svaka ima svoj ukras:
// stalak sa oruzjem, lutka sa oklopom, knjiga koja lebdi, kazan koji kljuca, dragulj koji se okrece.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, stoneBox, planks } from './kit.js';

const V = 1 / 10;
const BASE = {
  ...fam('stone', '#6e6c6a', 0.76, 1.12),
  ...fam('wall', '#a89e8a', 0.84, 1.08),
  ...fam('beam', '#4a3628', 0.7, 1.25),
  ...fam('board', '#7a5a3a', 0.76, 1.18),
  ...fam('steel', '#9aa2ac', 0.72, 1.15),
  ...fam('gold', '#b8963e', 0.78, 1.18),
  white: '#cfc6b4',
  light: '#ffd98a',
  dark: '#241a14',
};

// Zajednicki kostur kule-prodavnice. S = sirina dela u voxelima (30 za 3x3, 40 za 4x4); roof = kljuc boje krova.
function shopTower(id, name, palette, { S = 30, roof = 'roof', glow = [] }, icon, extra, anims = {}) {
  return model(
    id,
    { voxel: V, meta: { name, group: 'props' }, palette: { ...BASE, ...palette }, glow: ['light', ...glow] },
    m => {
      const H = S === 30 ? 30 : 36,
        b = m.part('tower', { size: [S, H, S], pivot: [S / 2, 0, S / 2], at: [0, 0, 0] }),
        a = 3,
        z1 = S - 7,
        bodyTop = Math.round(H * 0.58);
      stoneBox(b, a, 0, a, S - 1 - a, 3, z1, 'stone', 4, 2);
      // telo kule: kreč i grede, sprat malo izbacen
      b.box(a + 3, 4, a + 3, S - 4 - a, bodyTop - 7, z1 - 3, 'wall');
      b.box(a + 2, bodyTop - 6, a + 2, S - 3 - a, bodyTop, z1 - 2, 'wall');
      for (const x of [a + 3, S - 4 - a]) for (const z of [a + 3, z1 - 3]) b.box(x, 4, z, x, bodyTop - 7, z, 'beam');
      for (const x of [a + 2, S - 3 - a])
        for (const z of [a + 2, z1 - 2]) b.box(x, bodyTop - 6, z, x, bodyTop, z, 'beam');
      b.box(a + 2, bodyTop - 6, a + 2, S - 3 - a, bodyTop - 6, z1 - 2, 'beamD').box(
        a + 2,
        bodyTop,
        a + 2,
        S - 3 - a,
        bodyTop,
        z1 - 2,
        'beamD',
      );
      for (let x = a + 6; x < S - 4 - a; x += 5) b.box(x, bodyTop - 5, z1 - 2, x + 1, bodyTop - 1, z1 - 2, 'beam');
      // prozori gornjeg sprata (svetle)
      for (const x of [a + 5, S - 8 - a])
        b.box(x, bodyTop - 4, z1 - 1, x + 2, bodyTop - 2, z1 - 1, 'light').box(
          x - 1,
          bodyTop - 5,
          z1 - 1,
          x + 3,
          bodyTop - 5,
          z1 - 1,
          'beamD',
        );
      // krov na cetiri vode u boji vrste, sa zlatnim vrhom
      const rw = S - 2 * a + 2;
      for (let i = 0; i * 2 < rw; i++) {
        const lo = a - 1 + i,
          hiX = S - a + 1 - i - 1 + 1,
          hiZ = z1 + 2 - i;
        if (lo > hiX || lo > hiZ) break;
        const y = bodyTop + 1 + Math.floor(i * 0.9);
        b.box(lo, y, lo, hiX - 1, y, hiZ, i % 2 ? `${roof}D` : roof);
        if (i % 3 === 0) for (let x = lo; x < hiX; x += 3) b.set(x, y, hiZ, `${roof}L`);
      }
      const cx = Math.floor(S / 2) - 1,
        cz = Math.floor((a + z1 + 2) / 2) - 1;
      let ty = bodyTop + 1;
      while (b.get(cx, ty, cz) || b.get(cx, ty + 1, cz)) ty++;
      b.box(cx, ty - 1, cz, cx + 1, H - 2, cz + 1, 'gold').set(cx, H - 1, cz, 'goldL');
      // tezga napred: pult sa robom, prugasta tenda iznad
      const t0 = a + 4,
        t1 = S - 5 - a;
      planks(b, t0, 0, z1 + 1, t1, 7, z1 + 3, 'board', 'y', 2);
      b.box(t0 - 1, 8, z1 + 1, t1 + 1, 8, z1 + 4, 'beam');
      for (const x of [t0 - 1, t1 + 1]) b.box(x, 0, z1 + 4, x, 16, z1 + 4, 'beamD');
      for (let x = t0 - 2; x <= t1 + 2; x++)
        for (let k = 0; k < 6; k++)
          b.set(x, 18 - Math.floor(k / 2), z1 - 1 + k, Math.floor((x - t0) / 3) % 2 ? 'white' : roof);
      // tabla sa znakom stoji na prednjoj ivici krova (iznad tende): kamera odozgo je vidi celu, a ne zaklanja tezgu
      const sign = m.part('sign', {
        parent: 'tower',
        size: [18, 13, 2],
        pivot: [9, 0, 1],
        at: [cx + 1, bodyTop, z1 + 3],
      });
      sign
        .box(3, 11, 0, 4, 12, 1, 'dark')
        .box(13, 11, 0, 14, 12, 1, 'dark')
        .box(0, 0, 0, 17, 10, 1, 'board')
        .box(0, 0, 0, 17, 0, 1, 'beam')
        .box(0, 10, 0, 17, 10, 1, 'beam');
      sign.box(0, 0, 0, 0, 10, 1, 'beam').box(17, 0, 0, 17, 10, 1, 'beam');
      icon(sign);
      if (extra) extra(b, m, { S, a, z1, t0, t1, bodyTop });
      m.anim('idle', {
        dur: 3,
        keys: {
          sign: cyc({ rx: -3 }, { rx: 2 }),
          ...anims,
        },
      });
    },
  );
}

// znaci (na prednjoj strani table, z = 1; tabla je 18 x 11)
const swords = s => {
  for (let i = 0; i < 8; i++) s.set(4 + i, 2 + i, 1, 'steelL').set(13 - i, 2 + i, 1, 'steel');
  s.box(3, 2, 1, 5, 2, 1, 'gold').box(12, 2, 1, 14, 2, 1, 'gold').set(4, 1, 1, 'beamD').set(13, 1, 1, 'beamD');
};
const shield = s => {
  s.box(5, 3, 1, 12, 9, 1, 'steel').box(6, 2, 1, 11, 2, 1, 'steel').box(7, 1, 1, 10, 1, 1, 'steel');
  s.box(6, 3, 1, 11, 8, 1, 'shield')
    .box(7, 2, 1, 10, 2, 1, 'shield')
    .box(8, 3, 1, 9, 8, 1, 'gold')
    .box(6, 6, 1, 11, 6, 1, 'gold');
};
const book = s => {
  s.box(3, 2, 1, 14, 8, 1, 'cover')
    .box(4, 3, 1, 8, 8, 1, 'white')
    .box(9, 3, 1, 13, 8, 1, 'white')
    .box(8, 2, 1, 9, 8, 1, 'coverD');
  for (const y of [4, 6]) s.box(5, y, 1, 7, y, 1, 'coverD').box(10, y, 1, 12, y, 1, 'coverD');
};
const potion = s => {
  s.box(7, 1, 1, 10, 6, 1, 'brew')
    .box(6, 2, 1, 11, 5, 1, 'brew')
    .box(8, 7, 1, 9, 8, 1, 'steelL')
    .box(8, 9, 1, 9, 9, 1, 'beam');
  s.box(7, 5, 1, 10, 6, 1, 'steelL').set(8, 3, 1, 'brewL').set(9, 2, 1, 'brewL');
};
const gem = s => {
  s.box(6, 7, 1, 11, 8, 1, 'gemL')
    .box(5, 6, 1, 12, 6, 1, 'gem')
    .box(6, 4, 1, 11, 5, 1, 'gem')
    .box(7, 3, 1, 10, 3, 1, 'gemD')
    .box(8, 2, 1, 9, 2, 1, 'gemD');
  s.set(7, 7, 1, 'white');
};

export const kulaOruzje = shopTower(
  'kula-oruzje',
  'Kula oružara',
  { ...fam('roof', '#7a2e2a', 0.72, 1.22), shield: '#34507a' },
  {},
  swords,
  (b, m, { t0, z1 }) => {
    // stalak sa oruzjem levo od tezge i nakovanj desno
    b.box(0, 0, z1 - 3, 1, 12, z1 - 3, 'beam').box(0, 11, z1 - 3, 5, 11, z1 - 3, 'beamD');
    for (const [x, h, c] of [
      [2, 10, 'steelL'],
      [3, 9, 'steel'],
      [4, 10, 'steelL'],
    ])
      b.box(x, 2, z1 - 2, x, h, z1 - 2, c).set(x, 2, z1 - 2, 'gold');
    b.box(4, 8, z1 - 2, 5, 9, z1 - 2, 'steel');
    b.box(t0 + 2, 8, z1 + 2, t0 + 4, 9, z1 + 2, 'steel')
      .box(t0 + 8, 8, z1 + 2, t0 + 12, 8, z1 + 2, 'steelL')
      .set(t0 + 7, 8, z1 + 2, 'gold');
  },
);

export const kulaOklop = shopTower(
  'kula-oklop',
  'Kula oklopara',
  { ...fam('roof', '#34507a', 0.72, 1.25), shield: '#7a2e2a' },
  {},
  shield,
  (b, m, { z1, t1 }) => {
    // lutka sa oklopom i kacigom desno od tezge
    const x = t1 + 3,
      z = z1 + 1;
    b.box(x + 1, 0, z, x + 1, 6, z, 'beam')
      .box(x - 1, 7, z - 1, x + 3, 11, z + 1, 'steel')
      .box(x - 1, 9, z + 1, x + 3, 9, z + 1, 'gold');
    b.box(x - 2, 10, z - 1, x - 2, 11, z + 1, 'steelD').box(x + 4, 10, z - 1, x + 4, 11, z + 1, 'steelD');
    b.box(x, 12, z - 1, x + 2, 14, z + 1, 'steelL')
      .set(x + 1, 15, z, 'shield')
      .box(x, 13, z + 1, x + 2, 13, z + 1, 'dark');
    for (const sx of [0, 4]) b.box(1 + sx, 4, z1, 3 + sx, 8, z1, 'shield').set(2 + sx, 6, z1, 'gold');
  },
);

export const kulaKnjige = shopTower(
  'kula-knjige',
  'Kula knjižara',
  { ...fam('roof', '#5a3a7a', 0.72, 1.25), ...fam('cover', '#4e346a', 0.72, 1.25), page: '#cfc6b4', magic: '#d8b0ff' },
  { glow: ['magic'] },
  book,
  (b, m, { S, z1, t0, t1 }) => {
    // gomile knjiga na tezgi i knjiga koja lebdi iznad, sa svetlucanjem
    for (let x = t0 + 1; x < t1; x += 4)
      b.box(x, 8, z1 + 1, x + 2, 9 + ((x / 4) % 2), z1 + 2, (x / 4) % 2 ? 'cover' : 'board');
    const f = m.part('float', { parent: 'tower', size: [10, 6, 6], pivot: [5, 0, 3], at: [S / 2, 22, z1 + 8] });
    f.box(0, 1, 0, 9, 1, 5, 'cover')
      .box(1, 2, 0, 4, 2, 5, 'page')
      .box(5, 2, 0, 8, 2, 5, 'page')
      .box(4, 2, 0, 5, 3, 5, 'coverD');
    f.set(2, 4, 2, 'magic').set(7, 5, 3, 'magic').set(5, 5, 1, 'magic');
  },
  { float: cyc({ y: 0, ry: -10 }, { y: 2, ry: 10 }) },
);

export const kulaNapici = shopTower(
  'kula-napici',
  'Kula travarke',
  {
    ...fam('roof', '#3a6a46', 0.72, 1.22),
    ...fam('brew', '#5ae05a', 0.75, 1.2),
    ...fam('iron', '#34363e', 0.72, 1.3),
    red: '#a83a4a',
    blu: '#4a8ac8',
  },
  { glow: ['brew', 'brewL', 'brewD'] },
  potion,
  (b, m, { z1, t0, t1, S }) => {
    // boce na tezgi, kazan desno sa zelenim napitkom, mehurici kao poseban deo
    for (let x = t0 + 1, i = 0; x < t1; x += 3, i++)
      b.box(x, 8, z1 + 2, x + 1, 10, z1 + 2, ['red', 'blu', 'brew'][i % 3]).set(x, 11, z1 + 2, 'beam');
    const x = S - 6,
      z = z1 + 2;
    for (let y = 0; y < 5; y++)
      for (let dz = -3; dz <= 3; dz++)
        for (let dx = -3; dx <= 3; dx++) {
          const d = Math.hypot(dx, dz);
          if (d <= 3.2 - (y === 0 ? 1 : 0) && (d > 2.2 || y === 0)) b.set(x + dx, y + 1, z + dz, 'iron');
        }
    b.box(x - 2, 4, z - 2, x + 2, 4, z + 2, 'brew').box(x - 1, 0, z - 1, x + 1, 0, z + 1, 'light');
    const bub = m.part('bubbles', {
      parent: 'tower',
      size: [5, 6, 5],
      pivot: [2.5, 0, 2.5],
      at: [x + 0.5, 6, z + 0.5],
    });
    bub.set(1, 0, 1, 'brewL').set(3, 2, 2, 'brewL').set(2, 4, 3, 'brew').set(1, 5, 1, 'brewL');
  },
  {
    bubbles: [
      [0, { y: 0, sx: 0.6, sy: 0.6, sz: 0.6 }],
      [0.99, { y: 4, sx: 1.2, sy: 1.2, sz: 1.2 }],
    ],
  },
);

export const kulaRetko = shopTower(
  'kula-retko',
  'Kula retkosti',
  { ...fam('roof', '#2a6a64', 0.72, 1.25), ...fam('gem', '#5af0ff', 0.7, 1.2), ...fam('shine', '#ffe27a', 0.8, 1.15) },
  { S: 40, glow: ['gem', 'gemL', 'gemD', 'shine'] },
  gem,
  (b, m, { S, a, z1 }) => {
    // zlatne ivice, stubovi sa sjajnim kuglama i veliki dragulj koji lebdi i okrece se iznad krova
    for (const x of [a, S - 1 - a])
      for (const z of [a, z1]) b.box(x, 0, z, x + 1, 20, z + 1, 'gold').box(x, 21, z, x + 1, 22, z + 1, 'shine');
    b.box(a, 3, a, S - 1 - a, 3, a, 'gold').box(a, 3, z1, S - 1 - a, 3, z1, 'gold');
    for (let x = a + 6; x < S - a - 6; x += 6) b.set(x, 2, z1 + 1, 'gem');
    const g = m.part('gem', {
      parent: 'tower',
      size: [9, 12, 9],
      pivot: [4.5, 0, 4.5],
      at: [S / 2, 30, (a + z1 + 2) / 2],
    });
    for (let y = 0; y < 12; y++) {
      const r = y < 7 ? y * 0.62 + 0.4 : (11 - y) * 0.95 + 0.4;
      for (let z = 0; z < 9; z++)
        for (let x = 0; x < 9; x++) {
          const d = Math.max(Math.abs(x + 0.5 - 4.5), Math.abs(z + 0.5 - 4.5));
          if (d <= r) g.set(x, 11 - y, z, d > r - 1 ? ((x + y) % 3 ? 'gem' : 'gemD') : 'gemL');
        }
    }
    g.set(3, 9, 6, 'shine');
  },
  {
    gem: [
      [0, { ry: 0, y: 0 }],
      [0.5, { ry: 180, y: 1.5 }],
      [1, { ry: 360, y: 0 }],
    ],
  },
);
