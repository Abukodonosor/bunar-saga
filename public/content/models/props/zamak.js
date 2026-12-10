// Zamak oko bunara (nasa strana: topao svetao kamen, plavo-zlatni barjaci): kapija sa dva krila, odbrambene kule
// nivoa 1-3 na zidinama i kula na uglu zamka. Sve je NISKO, da zidine ne zaklanjaju junake pod kamerom od ~55°.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, stoneBox, planks, line, noise } from './kit.js';

const meta = name => ({ name, group: 'props' });
const OURS = {
  ...fam('stone', '#7c8490', 0.78, 1.1),
  ...fam('wood', '#4e3a2c', 0.72, 1.25),
  ...fam('iron', '#3e434c', 0.72, 1.35),
  ...fam('blue', '#34507a', 0.74, 1.25),
  ...fam('gold', '#b8963e', 0.78, 1.18),
  moss: '#4a6a3a',
  glow: '#bff4ff',
  glowB: '#6ad8ff',
};

// ---- kapija: 6x2 polja (72 x 24 voxela 1/12), lice +z gleda napolje ka stazi. Krila 'doorL'/'doorR' su sarkama
// vezana za spoljne ivice; 'debris' (iverje) se vidi samo u animaciji 'broken'.
export const kapija = model('kapija', { voxel: 1 / 12, meta: meta('Kapija zamka'), palette: OURS }, m => {
  const f = m.part('frame', { size: [72, 20, 24], pivot: [36, 0, 12], at: [0, 0, 0] });
  for (const x0 of [0, 64]) {
    stoneBox(f, x0, 0, 3, x0 + 7, 15, 20, 'stone', 4, 3);
    f.box(x0, 16, 3, x0 + 7, 16, 20, 'gold').box(x0 + 1, 17, 4, x0 + 6, 17, 19, 'goldL');
    for (let z = 4; z < 20; z += 4)
      f.box(x0, 18, z, x0 + 1, 18, z + 1, 'gold').box(x0 + 6, 18, z, x0 + 7, 18, z + 1, 'gold');
    // plavi stit sa zlatnim krstom na spoljnoj strani stuba
    f.box(x0 + 1, 6, 21, x0 + 6, 12, 21, 'blue').box(x0 + 2, 5, 21, x0 + 5, 5, 21, 'blue');
    f.box(x0 + 3, 7, 21, x0 + 4, 11, 21, 'gold').box(x0 + 2, 9, 21, x0 + 5, 9, 21, 'gold');
  }
  // prag i sarke
  f.box(8, 0, 9, 63, 0, 14, 'stoneD');
  for (const x of [8, 63]) for (const y of [2, 11]) f.box(x, y, 10, x, y + 1, 13, 'iron');
  const leaf = (name, right, at, pivotX) => {
    const d = m.part(name, { parent: 'frame', size: [28, 15, 3], pivot: [pivotX, 0, 1.5], at });
    planks(d, 0, 0, 0, 27, 14, 2, 'wood', 'y', 3);
    for (const y of [2, 7, 12]) d.box(0, y, 0, 27, y, 2, 'iron');
    for (let x = 2; x < 27; x += 4) for (const y of [2, 7, 12]) d.set(x, y, 2, 'goldL').set(x, y, 0, 'goldL');
    // polovina grba uz sredinu kapije
    const cx = right ? 0 : 24;
    d.box(cx, 4, 2, cx + 3, 10, 2, 'blue').box(right ? cx : cx + 2, 6, 2, right ? cx + 1 : cx + 3, 8, 2, 'gold');
    return d;
  };
  leaf('doorL', false, [8, 0, 12], 0);
  leaf('doorR', true, [64, 0, 12], 28);
  const deb = m.part('debris', { parent: 'frame', size: [52, 2, 18], pivot: [26, 0, 9], at: [36, 0, 12] });
  for (let i = 0; i < 20; i++) {
    const x = Math.floor(noise(i, 1, 1) * 48) + 2,
      z = Math.floor(noise(i, 2, 1) * 14) + 2;
    deb.box(x, 0, z, x + 2 + (i % 3), 0, z + (i % 2), i % 3 ? 'wood' : 'woodD');
    if (i % 4 === 0) deb.set(x, 1, z, 'iron');
  }
  const hidden = { debris: [[0, { sx: 0.01, sy: 0.01, sz: 0.01 }]] };
  m.anim('idle', { dur: 2, keys: { ...hidden } });
  m.anim('open', {
    dur: 1.2,
    loop: false,
    keys: {
      ...hidden,
      doorL: [
        [0, { ry: 0 }],
        [1, { ry: 85 }],
      ],
      doorR: [
        [0, { ry: 0 }],
        [1, { ry: -85 }],
      ],
    },
  });
  m.anim('hit', {
    dur: 0.35,
    loop: false,
    keys: {
      ...hidden,
      doorL: [
        [0, { rx: 0 }],
        [0.3, { rx: -4, x: -0.5 }],
        [1, { rx: 0 }],
      ],
      doorR: [
        [0, { rx: 0 }],
        [0.3, { rx: -4, x: 0.5 }],
        [1, { rx: 0 }],
      ],
    },
  });
  m.anim('broken', {
    dur: 0.9,
    loop: false,
    keys: {
      debris: [
        [0, { sx: 0.01, sy: 0.01, sz: 0.01 }],
        [0.3, { sx: 1, sy: 1, sz: 1 }],
      ],
      doorL: [
        [0, { rx: 0 }],
        [0.7, { rx: -84, ry: 12, sy: 0.7 }],
        [1, { rx: -82, ry: 12, sy: 0.7 }],
      ],
      doorR: [
        [0, { rx: 0 }],
        [0.8, { rx: -80, ry: -18, sy: 0.55, x: 2 }],
        [1, { rx: -78, ry: -18, sy: 0.55, x: 2 }],
      ],
    },
  });
});

// ---- odbrambene kule (2x2 polja, voxel 1/12 = 24 voxela): 'top' je oruzje koje se okrece i trza pri pucnju.
function defense(level) {
  const H = [0, 15, 18, 20][level];
  return model(
    `kula-odbrana-${level}`,
    {
      voxel: 1 / 12,
      meta: meta(`Odbrambena kula ${['', 'I', 'II', 'III'][level]}`),
      palette: OURS,
      glow: ['glow', 'glowB'],
    },
    m => {
      const b = m.part('base', { size: [24, H + (level === 3 ? 8 : 4), 24], pivot: [12, 0, 12], at: [0, 0, 0] });
      if (level === 1) {
        // drvena platforma na cetiri balvana sa podupiracima i ogradom od kolja
        for (const x of [2, 20])
          for (const z of [2, 20]) b.box(x, 0, z, x + 1, H, z + 1, 'woodD').box(x + 1, 0, z, x + 1, H, z, 'wood');
        line(b, [2.5, 2, 2.5], [21.5, H - 2, 2.5], 0.5, 0.5, 'wood');
        line(b, [21.5, 2, 21.5], [2.5, H - 2, 21.5], 0.5, 0.5, 'wood');
        line(b, [2.5, 2, 21.5], [2.5, H - 2, 2.5], 0.5, 0.5, 'woodD');
        line(b, [21.5, 2, 2.5], [21.5, H - 2, 21.5], 0.5, 0.5, 'woodD');
        planks(b, 0, H, 0, 23, H + 1, 23, 'wood', 'x', 2);
        for (let i = 0; i < 24; i += 3)
          b.box(i, H + 2, 0, i, H + 3, 0, 'woodL')
            .box(i, H + 2, 23, i, H + 3, 23, 'woodL')
            .box(0, H + 2, i, 0, H + 3, i, 'woodL')
            .box(23, H + 2, i, 23, H + 3, i, 'woodL');
        b.box(9, H + 2, 23, 14, H + 3, 23, 'blue');
      } else {
        stoneBox(b, 1, 0, 1, 22, H, 22, 'stone', 4, 3);
        b.box(0, H - 1, 0, 23, H, 23, 'stoneL');
        for (let i = 0; i < 24; i += 4)
          for (const [x, z] of [
            [i, 0],
            [i, 22],
            [0, i],
            [22, i],
          ])
            b.box(x, H + 1, z, x + 1, H + 3, z + 1, 'stone');
        for (const x of [5, 17]) b.box(x, 6, 22, x, 9, 22, 'iron'); // strelnice
        b.box(8, 2, 23, 15, 13, 23, 'blue')
          .box(8, 2, 23, 15, 2, 23, 'gold')
          .box(11, 6, 23, 12, 10, 23, 'gold')
          .box(10, 8, 23, 13, 8, 23, 'gold');
        if (level === 3) {
          for (const y of [4, H - 2]) b.box(1, y, 1, 22, y, 22, 'gold');
          for (const [x, z] of [
            [0, 0],
            [20, 0],
            [0, 20],
            [20, 20],
          ]) {
            b.box(x, H + 1, z, x + 3, H + 3, z + 3, 'stoneL').box(x, H + 4, z, x + 3, H + 4, z + 3, 'blue');
            b.box(x + 1, H + 5, z + 1, x + 2, H + 6, z + 2, 'blueL').set(x + 1, H + 7, z + 1, 'goldL');
          }
          b.box(1, H + 1, 1, 2, H + 3, 2, 'goldL');
        }
        for (let x = 2; x < 22; x++) for (let z = 2; z < 22; z++) if (noise(x, z, level) < 0.06) b.set(x, H, z, 'moss');
      }
      // oruzje: samostrel (1), balista (2), kristal sa malom balistom (3)
      const t = m.part('top', { parent: 'base', size: [20, 12, 20], pivot: [10, 0, 10], at: [12, H + 1, 12] });
      t.box(8, 0, 8, 11, 2, 11, 'woodD');
      if (level < 3) {
        const big = level === 2;
        t.box(9, 3, 3, 10, 4, 17, 'wood').box(9, 5, 15, 10, 5, 18, 'iron'); // ram i strela napred (+z)
        t.box(big ? 2 : 4, 4, 13, big ? 17 : 15, 4, 13, 'woodD')
          .box(big ? 1 : 3, 5, 12, big ? 1 : 3, 5, 12, 'iron')
          .box(big ? 18 : 16, 5, 12, big ? 18 : 16, 5, 12, 'iron');
        t.box(10, 5, 4, 10, 5, 16, 'goldL');
        if (big) t.box(6, 3, 6, 13, 3, 9, 'iron');
      } else {
        t.box(9, 3, 5, 10, 4, 16, 'wood').box(4, 4, 13, 15, 4, 13, 'goldD').box(9, 5, 15, 10, 5, 18, 'gold');
        t.ellipsoid(10, 9, 9, 2.4, 3, 2.4, 'glowB').box(9, 8, 8, 10, 10, 9, 'glow');
      }
      m.anim('idle', { dur: 4, keys: { top: cyc({ ry: -20 }, { ry: 20 }) } });
      m.anim('attack', {
        dur: 0.6,
        loop: false,
        hit: 0.3,
        keys: {
          top: [
            [0, { z: 0 }],
            [0.3, { z: -1.5, rx: 4 }],
            [1, { z: 0 }],
          ],
        },
      });
    },
  );
}
export const kulaOdbrana1 = defense(1);
export const kulaOdbrana2 = defense(2);
export const kulaOdbrana3 = defense(3);

// ---- kula na uglu zamka (3x3 polja): zupci, strelnice, zastava koja se vijori
export const kulaZamak = model('kula-zamak', { voxel: 1 / 12, meta: meta('Kula zamka'), palette: OURS }, m => {
  const b = m.part('tower', { size: [36, 32, 36], pivot: [18, 0, 18], at: [0, 0, 0] });
  stoneBox(b, 2, 0, 2, 33, 2, 33, 'stone', 5, 3);
  for (let y = 3; y < 23; y++)
    for (let z = 3; z < 33; z++)
      for (let x = 3; x < 33; x++) {
        const d = Math.hypot(x + 0.5 - 18, z + 0.5 - 18);
        if (d > 14.6) continue;
        const ang = Math.atan2(z - 18, x - 18),
          row = Math.floor(y / 3),
          blk = Math.floor(ang * 5 + (row % 2) * 0.5);
        b.set(x, y, z, y % 3 === 2 ? 'stoneD' : noise(blk, row, 2) < 0.3 ? 'stoneL' : 'stone');
      }
  for (let x = 3; x < 33; x++)
    for (let z = 3; z < 33; z++) if (Math.hypot(x + 0.5 - 18, z + 0.5 - 18) <= 15.4) b.set(x, 23, z, 'stoneL');
  for (let a = 0; a < 16; a++) {
    if (a % 2) continue;
    const ang = (a / 16) * Math.PI * 2;
    const x = Math.floor(18 + Math.cos(ang) * 14),
      z = Math.floor(18 + Math.sin(ang) * 14);
    b.box(x - 1, 24, z - 1, x + 1, 26, z + 1, 'stone').set(x, 26, z, 'stoneL');
  }
  for (const ang of [0.6, 1.6, 2.6])
    b.box(
      Math.floor(18 + Math.cos(ang) * 14.6),
      12,
      Math.floor(18 + Math.sin(ang) * 14.6),
      Math.floor(18 + Math.cos(ang) * 14.6),
      16,
      Math.floor(18 + Math.sin(ang) * 14.6),
      'iron',
    );
  b.box(13, 6, 32, 22, 18, 32, 'blue')
    .box(13, 6, 32, 22, 6, 32, 'gold')
    .box(17, 9, 32, 18, 15, 32, 'gold')
    .box(15, 12, 32, 20, 12, 32, 'gold');
  for (let x = 4; x < 32; x++)
    for (let z = 4; z < 32; z++) if (noise(x, z, 7) < 0.05 && b.get(x, 23, z)) b.set(x, 23, z, 'moss');
  b.box(17, 24, 17, 18, 31, 18, 'wood');
  const flag = m.part('flag', { parent: 'tower', size: [10, 7, 1], pivot: [0, 0, 0], at: [18, 25, 18] });
  flag
    .box(0, 0, 0, 9, 6, 0, 'blue')
    .box(0, 0, 0, 9, 0, 0, 'blueD')
    .box(3, 2, 0, 5, 4, 0, 'gold')
    .box(8, 0, 0, 9, 1, 0, null);
  m.anim('idle', { dur: 1.6, keys: { flag: cyc({ ry: -12 }, { ry: 12 }) } });
});
