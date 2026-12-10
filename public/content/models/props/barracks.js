// Kasarna zla: mracna utvrda od kamena i drveta. Palisada sa siljatim balvanima, dve kamene kule sa
// siljatim krovovima i strelnicama koje zare, gvozdena kapija sa znakom Bas Celika (crveno oko u zlatu),
// tvrdjava pozadi i barjaci koji se vijore. Samo `idle` (barjaci i zastavica).
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, mottle } from '../monsters/kit.js';

export default model(
  'barracks',
  {
    voxel: 0.08,
    meta: { name: 'Kasarna zla', group: 'props' },
    palette: {
      ...fam('stone', '#6e6a78', 0.72, 1.22),
      ...fam('wood', '#5a3a26', 0.72, 1.3),
      ...fam('roof', '#4a2a3a', 0.72, 1.3),
      ...fam('iron', '#5a5f6a', 0.72, 1.35),
      ...fam('banner', '#a01e32', 0.72, 1.25),
      ...fam('gold', '#f2c14e', 0.76, 1.2),
      bone: '#e6dcc6',
      glow: '#ffb040',
      eye: '#ff3a30',
      dark: '#1a1418',
    },
  },
  m => {
    const f = m.part('fort', { size: [72, 52, 48], pivot: [36, 0, 24], at: [0, 0, 0] });
    // Palisada: kameni temelj, pa balvani (dva voxela) sa siljatim vrhom od kosti.
    const palisade = (x0, x1, z0, z1, alongX) => {
      f.box(x0, 0, z0, x1, 4, z1, 'stone');
      const n = alongX ? x1 - x0 + 1 : z1 - z0 + 1;
      for (let i = 0; i < n; i += 2) {
        const top = 14,
          c = (i / 2) % 2 ? 'woodD' : 'wood';
        if (alongX) {
          f.box(x0 + i, 5, z0, Math.min(x1, x0 + i + 1), top, z1, c);
          f.set(x0 + i, top + 1, z0, 'wood').set(x0 + i, top + 2, z0, 'bone');
        } else {
          f.box(x0, 5, z0 + i, x1, top, Math.min(z1, z0 + i + 1), c);
          f.set(x0, top + 1, z0 + i, 'wood').set(x0, top + 2, z0 + i, 'bone');
        }
      }
      if (alongX) f.paint(x0, 11, z1, x1, 11, z1, 'iron');
    };
    palisade(12, 59, 40, 41, true);
    palisade(4, 5, 20, 33, false);
    palisade(66, 67, 20, 33, false);
    // Kapija: kameni okvir, tamna vrata sa gvozdenim okovima, znak Bas Celika iznad
    f.box(28, 0, 40, 29, 16, 43, 'stone').box(42, 0, 40, 43, 16, 43, 'stone').box(28, 15, 40, 43, 17, 43, 'stone');
    f.box(30, 0, 42, 41, 14, 42, 'wood').box(30, 0, 42, 30, 14, 42, 'woodD').box(35, 0, 42, 36, 14, 42, 'dark');
    for (const y of [3, 10]) f.box(30, y, 43, 41, y, 43, 'iron');
    for (const [x, y] of [
      [32, 6],
      [39, 6],
      [32, 13],
      [39, 13],
    ])
      f.set(x, y, 43, 'ironL');
    f.box(32, 18, 42, 39, 23, 42, 'gold').box(33, 19, 43, 38, 22, 43, 'eye').box(35, 20, 43, 36, 21, 43, 'dark');
    f.box(31, 20, 42, 31, 21, 42, 'gold')
      .box(40, 20, 42, 40, 21, 42, 'gold')
      .set(35, 24, 42, 'bone')
      .set(36, 24, 42, 'bone');
    // Kule: kamen sa strelnicama koje zare, drvena galerija, siljat krov sa siljcima
    for (const x0 of [0, 60]) {
      const x1 = x0 + 11,
        z0 = 34,
        z1 = 45;
      f.box(x0 + 1, 0, z0, x1 - 1, 24, z1, 'stone').paint(x0, 0, z0, x1, 2, z1, 'stoneD');
      for (const y of [8, 16]) {
        f.box(x0 + 5, y, z1, x0 + 6, y + 3, z1, 'dark').box(x0 + 5, y + 1, z1, x0 + 6, y + 2, z1, 'glow');
        f.box(x0 + (x0 ? 1 : 10), y, z0 + 5, x0 + (x0 ? 1 : 10), y + 3, z0 + 6, 'glow');
      }
      f.box(x0, 25, z0 - 1, x1, 28, z1 + 1, 'wood').box(x0, 25, z0 - 1, x1, 25, z1 + 1, 'woodD');
      for (let x = x0; x <= x1; x += 3) f.box(x, 26, z1 + 1, x, 28, z1 + 1, 'woodL');
      for (let k = 0; k < 7; k++)
        f.box(
          x0 + Math.round(k * 0.8),
          29 + k,
          z0 - 1 + k,
          x1 - Math.round(k * 0.7),
          29 + k,
          z1 + 1 - k,
          k % 2 ? 'roofD' : 'roof',
        );
      f.box(x0 + 5, 36, z0 + 5, x0 + 6, 40, z0 + 6, 'bone').set(x0 + 5, 41, z0 + 6, 'bone');
      for (const [x, z] of [
        [x0, z0 - 1],
        [x1, z0 - 1],
        [x0, z1 + 1],
        [x1, z1 + 1],
      ])
        f.set(x, 29, z, 'bone');
    }
    // Tvrdjava: kamen dole, drvena gradja gore, prozori koji zare, strm krov sa siljcima na slemenu
    const kx0 = 22,
      kx1 = 49,
      kz0 = 7,
      kz1 = 19;
    f.box(kx0, 0, kz0, kx1, 9, kz1, 'stone').box(kx0, 10, kz0, kx1, 20, kz1, 'wood');
    for (let x = kx0; x <= kx1; x += 3) f.box(x, 10, kz1, x, 20, kz1, 'woodD');
    f.box(kx0, 10, kz1, kx1, 10, kz1, 'woodD').box(kx0, 20, kz1, kx1, 20, kz1, 'woodD');
    for (const x of [25, 33, 41]) f.box(x, 13, kz1, x + 2, 16, kz1, 'glow').box(x, 13, kz1, x + 2, 13, kz1, 'dark');
    f.box(34, 0, kz1, 37, 6, kz1, 'dark');
    for (let k = 0; k < 7; k++) {
      f.box(kx0 - 1, 21 + k, kz0 - 1 + k, kx1 + 1, 21 + k, kz0 + k, k % 2 ? 'roof' : 'roofD');
      f.box(kx0 - 1, 21 + k, kz1 - k, kx1 + 1, 21 + k, kz1 + 1 - k, k % 2 ? 'roof' : 'roofD');
      f.box(kx0, 21 + k, kz0 + 1 + k, kx0, 21 + k, kz1 - 1 - k, 'wood').box(
        kx1,
        21 + k,
        kz0 + 1 + k,
        kx1,
        21 + k,
        kz1 - 1 - k,
        'wood',
      );
    }
    f.box(kx0 - 1, 28, 13, kx1 + 1, 28, 13, 'roofD');
    for (let x = kx0; x <= kx1; x += 4) f.set(x, 29, 13, 'bone').set(x, 30, 13, 'bone');
    mottle(f, 'stone', 'stoneD', 'stoneL', 0.18);
    mottle(f, 'roof', 'roofD', null, 0.15);
    // ---- barjaci na kulama i zastavica na tvrdjavi
    for (const [name, x] of [
      ['bannerL', 5.5],
      ['bannerR', 65.5],
    ]) {
      const b = m.part(name, { parent: 'fort', size: [6, 15, 1], pivot: [3, 14.5, 0.5], at: [x + 0.5, 24, 46.5] });
      b.box(0, 2, 0, 5, 14, 0, 'banner').box(0, 14, 0, 5, 14, 0, 'gold').box(0, 2, 0, 0, 13, 0, 'bannerD');
      b.box(1, 0, 0, 1, 1, 0, 'banner').box(4, 0, 0, 4, 1, 0, 'banner').set(2, 1, 0, 'banner').set(3, 1, 0, 'banner');
      b.box(2, 8, 0, 3, 10, 0, 'gold').set(2, 9, 0, 'eye').set(3, 9, 0, 'eye');
    }
    f.box(35, 29, 13, 35, 37, 13, 'wood');
    const flag = m.part('flag', { parent: 'fort', size: [8, 5, 1], pivot: [0, 4.5, 0.5], at: [36, 37, 13.5] });
    flag.box(0, 0, 0, 7, 4, 0, 'banner').box(0, 4, 0, 7, 4, 0, 'bannerL').set(7, 0, 0, null).set(7, 4, 0, null);
    flag.box(3, 1, 0, 4, 3, 0, 'gold');

    m.anim('idle', {
      dur: 2.4,
      keys: {
        bannerL: cyc({ rx: -4, rz: -3 }, { rx: -10, rz: 3 }),
        bannerR: cyc({ rx: -10, rz: 3 }, { rx: -4, rz: -3 }),
        flag: cyc({ ry: -20 }, { ry: 15 }, { ry: -10 }, { ry: 20 }),
      },
    });
  },
);
