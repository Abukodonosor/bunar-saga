// Bunar dobrih zelja: srce mape. Okrugli kameni bunar sa cvecem oko podnozja, dva drvena stuba, vratilo sa
// konopcem i kofom, krov od crvenih sindri i voda koja svetli plavo; iz vode se dizu iskrice.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, mottle, noise } from '../monsters/kit.js';

export default model(
  'well',
  {
    voxel: 0.06,
    meta: { name: 'Bunar dobrih želja', group: 'props' },
    palette: {
      ...fam('stone', '#b0a89a', 0.74, 1.18),
      ...fam('wood', '#8a5a34', 0.72, 1.28),
      ...fam('roof', '#c0583a', 0.72, 1.22),
      ...fam('water', '#3fb8ff', 0.7, 1.3),
      ...fam('moss', '#6aa84f', 0.74, 1.25),
      glow: '#eafcff',
      rope: '#d8c08a',
      iron: '#7a828c',
      rose: '#ff6a8a',
      sun: '#ffd23f',
      white: '#ffffff',
      violet: '#9a7aff',
    },
  },
  m => {
    const w = m.part('well', { size: [36, 41, 36], pivot: [18, 0, 18], at: [0, 0, 0] });
    // ---- kameni prsten: blokovi u redovima (svaki drugi red pomeren), svetao venac na vrhu
    for (let y = 0; y < 10; y++)
      for (let z = 0; z < 36; z++)
        for (let x = 0; x < 36; x++) {
          const d = Math.hypot(x + 0.5 - 18, z + 0.5 - 18);
          if (d > (y === 0 ? 11.5 : 10.3) || d < 7) continue;
          const ang = Math.atan2(z + 0.5 - 18, x + 0.5 - 18),
            block = Math.floor((ang / Math.PI) * 8 + (Math.floor(y / 3) % 2) * 0.5),
            mortar = y % 3 === 2;
          w.set(
            x,
            y,
            z,
            y === 0 ? 'stoneD' : mortar ? 'stoneD' : noise(block, Math.floor(y / 3), 1) < 0.5 ? 'stone' : 'stoneL',
          );
        }
    w.cylinder('y', 18, 18, 10.8, 10, 10, 'stoneL').cylinder('y', 18, 18, 7, 10, 10, null);
    w.cylinder('y', 18, 18, 7, 2, 7, 'stoneD');
    mottle(w, 'stoneL', 'stone', null, 0.12);
    // mahovina i cvece oko podnozja
    for (let a = 0; a < 26; a++) {
      const ang = (a / 26) * Math.PI * 2 + noise(a, 0, 0) * 0.2,
        r = 11.8 + noise(a, 1, 0) * 1.5,
        x = Math.floor(18 + Math.cos(ang) * r),
        z = Math.floor(18 + Math.sin(ang) * r);
      w.set(x, 0, z, a % 3 ? 'moss' : 'mossL');
      if (a % 2 === 0) w.set(x, 1, z, 'moss').set(x, 2, z, ['rose', 'sun', 'white', 'violet'][(a / 2) % 4]);
    }
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2 + 0.3;
      w.set(Math.floor(18 + Math.cos(ang) * 10.4), 3 + (a % 3), Math.floor(18 + Math.sin(ang) * 10.4), 'mossD');
    }
    // ---- stubovi sa podupiracima, vratilo, konopac namotan oko vratila, rucica
    for (const x of [6, 28]) {
      w.box(x, 10, 17, x + 1, 31, 18, 'wood').box(x, 10, 17, x, 31, 18, 'woodD');
      for (let k = 0; k < 4; k++) w.set(x + (x < 18 ? 2 + k : -1 - k), 27 - k, 17, 'woodD');
    }
    w.cylinder('x', 22, 17.5, 1, 8, 27, 'wood').cylinder('x', 22, 17.5, 2.2, 15, 21, 'rope');
    w.box(30, 21, 17, 30, 23, 18, 'iron').box(31, 19, 17, 31, 23, 17, 'iron').box(31, 19, 16, 32, 19, 16, 'woodL');
    // ---- krov na dve vode od crvenih sindri, sleme, zabati od dasaka
    for (let i = 0; i < 13; i++) {
      const y = 39 - Math.floor(i * 0.72),
        c = i % 2 ? 'roofD' : 'roof';
      w.box(3, y - 1, 17 - i, 32, y, 17 - i, c).box(3, y - 1, 18 + i, 32, y, 18 + i, c);
      if (i % 2 === 0)
        for (let x = 4; x < 32; x += 4) w.set(x, y - 1, 17 - i, 'roofL').set(x + 2, y - 1, 18 + i, 'roofL');
      if (i < 11) for (const x of [5, 30]) w.box(x, 31, 17 - i, x, y - 2, 18 + i, 'wood');
    }
    w.box(2, 40, 16, 33, 40, 19, 'woodD').box(2, 40, 17, 33, 40, 18, 'wood');
    w.box(5, 31, 7, 5, 31, 28, 'woodD').box(30, 31, 7, 30, 31, 28, 'woodD');
    // srce na zabatu (bunar dobrih zelja)
    w.box(5, 34, 17, 5, 35, 18, 'rose')
      .set(5, 36, 16, 'rose')
      .set(5, 36, 19, 'rose')
      .set(5, 33, 17, 'rose')
      .set(5, 33, 18, null);
    w.box(30, 34, 17, 30, 35, 18, 'rose')
      .set(30, 36, 16, 'rose')
      .set(30, 36, 19, 'rose')
      .set(30, 33, 17, 'rose')
      .set(30, 33, 18, null);
    // ---- voda koja svetli
    const water = m.part('water', { parent: 'well', size: [14, 1, 14], pivot: [7, 0, 7], at: [18, 8, 18] });
    water.cylinder('y', 7, 7, 7, 0, 0, 'water');
    for (let z = 0; z < 14; z++)
      for (let x = 0; x < 14; x++) {
        const n = noise(x, 7, z),
          d = Math.hypot(x + 0.5 - 7, z + 0.5 - 7);
        if (d < 2.6) water.paint(x, 0, z, x, 0, z, n < 0.5 ? 'glow' : 'waterL');
        else if (n < 0.18) water.paint(x, 0, z, x, 0, z, 'waterL');
        else if (n > 0.85) water.paint(x, 0, z, x, 0, z, 'waterD');
      }
    // ---- kofa na konopcu iznad vode
    const bucket = m.part('bucket', { parent: 'well', size: [6, 13, 6], pivot: [3, 12.5, 3], at: [18, 21.5, 18] });
    bucket.box(2, 5, 2, 2, 12, 2, 'rope').box(0, 0, 0, 5, 4, 5, 'wood').box(1, 4, 1, 4, 4, 4, 'water');
    bucket
      .box(0, 1, 0, 5, 1, 5, 'iron')
      .box(0, 3, 0, 5, 3, 5, 'iron')
      .box(1, 4, 1, 4, 4, 4, 'waterL')
      .box(2, 4, 2, 3, 4, 3, 'glow');
    // ---- iskrice zelja koje se dizu iz vode
    const sp = m.part('sparkles', { parent: 'well', size: [16, 16, 16], pivot: [8, 0, 8], at: [18, 9, 18] });
    for (const [x, y, z] of [
      [5, 2, 6],
      [10, 5, 9],
      [7, 9, 4],
      [3, 12, 10],
      [12, 14, 5],
      [8, 7, 12],
      [4, 15, 7],
    ])
      sp.set(x, y, z, y % 2 ? 'glow' : 'sun');

    m.anim('idle', {
      dur: 3,
      keys: {
        water: cyc({ y: 0 }, { y: 0.35 }),
        bucket: cyc({ rz: -4, rx: 2 }, { rz: 4, rx: -2 }),
        sparkles: cyc({ y: 0, ry: 0 }, { y: 3, ry: 40 }),
      },
    });
  },
);
