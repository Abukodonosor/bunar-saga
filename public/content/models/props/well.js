// Bunar dobrih zelja: srce zamka. Siroki okrugli kameni bunar BEZ krova (4x4 polja, voxel 1/12): nizak obod
// (~0.55) sa svetlim vencem, stepenik okolo, mahovina i cvece, dva vitka stuba sa malom rucicom i kofa na obodu.
// Unutra je tamno dno; vodu koja se talasa (i muti kad je bunar ostecen) crta teren na y = 0.45, poluprecnik 1.45.
// Nista nije vise od ~1.4, pa bunar nikad ne zaklanja junake ni cudovista pod kamerom od ~55°.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, mottle, noise } from '../monsters/kit.js';

const C = 24; // sredina (48 voxela = 4 polja)
export default model(
  'well',
  {
    voxel: 1 / 12,
    meta: { name: 'Bunar dobrih želja', group: 'props' },
    palette: {
      ...fam('stone', '#7c8490', 0.74, 1.14),
      ...fam('wood', '#4e3a2c', 0.72, 1.28),
      ...fam('moss', '#4a6a3a', 0.74, 1.25),
      ...fam('gold', '#b8963e', 0.78, 1.18),
      deep: '#0e161e',
      glow: '#eafcff',
      rope: '#9a8a68',
      iron: '#4e545c',
      water: '#3fb8ff',
      rose: '#b85a6a',
      sun: '#c8a840',
      white: '#d8d4cc',
      violet: '#8a6ac8',
    },
    glow: ['glow', 'water'],
  },
  m => {
    const w = m.part('well', { size: [48, 17, 48], pivot: [C, 0, C], at: [0, 0, 0] });
    for (let z = 0; z < 48; z++)
      for (let x = 0; x < 48; x++) {
        const d = Math.hypot(x + 0.5 - C, z + 0.5 - C),
          ang = Math.atan2(z + 0.5 - C, x + 0.5 - C);
        // stepenik okolo (sirok kameni prsten pri tlu)
        if (d <= 23.6 && d > 21.5) w.set(x, 0, z, noise(Math.floor(ang * 6), 0, 2) < 0.5 ? 'stone' : 'stoneD');
        // zid bunara: blokovi u redovima, fuge tamnije
        if (d <= 21.8 && d > 18)
          for (let y = 0; y <= 5; y++) {
            const row = Math.floor(y / 2),
              blk = Math.floor((ang / Math.PI) * 10 + (row % 2) * 0.5),
              mortar = y % 2 === 1 && (ang * 10) / Math.PI - Math.floor((ang * 10) / Math.PI) < 0.12;
            w.set(x, y, z, mortar || y === 0 ? 'stoneD' : noise(blk, row, 1) < 0.45 ? 'stone' : 'stoneL');
          }
        // svetao venac na vrhu, malo izbacen preko zida
        if (d <= 22.4 && d > 17.4)
          w.set(x, 6, z, d > 21.6 || d < 18 ? 'stoneL' : Math.floor(ang * 8) % 2 ? 'stoneL' : 'stone');
        // tamno dno unutra (voda je iznad, crta je teren)
        if (d <= 18) w.box(x, 0, z, x, 2, z, d > 16.5 ? 'stoneD' : 'deep');
      }
    mottle(w, 'stone', 'stoneD', null, 0.08);
    // zlatne kopce na vencu (cetiri strane sveta)
    for (const a of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2])
      w.box(
        Math.floor(C + Math.cos(a) * 19.8) - 1,
        6,
        Math.floor(C + Math.sin(a) * 19.8) - 1,
        Math.floor(C + Math.cos(a) * 19.8),
        6,
        Math.floor(C + Math.sin(a) * 19.8),
        'gold',
      );
    // mahovina niz zid i cvece oko podnozja
    for (let a = 0; a < 40; a++) {
      const ang = (a / 40) * Math.PI * 2 + noise(a, 0, 0) * 0.1,
        x = Math.floor(C + Math.cos(ang) * 22.6),
        z = Math.floor(C + Math.sin(ang) * 22.6);
      if (a % 3 === 0) w.set(x, 1, z, a % 2 ? 'moss' : 'mossL');
      if (a % 4 === 1) w.set(x, 1, z, 'mossD').set(x, 2, z, ['rose', 'sun', 'white', 'violet'][(a >> 2) % 4]);
      if (a % 5 === 2)
        w.set(Math.floor(C + Math.cos(ang) * 21.4), 2 + (a % 3), Math.floor(C + Math.sin(ang) * 21.4), 'mossD');
    }
    // dva vitka stuba sa malom rucicom (bez grede preko vode) i kofa na obodu
    for (const x of [3, 44]) {
      w.box(x - 1, 7, C - 1, x, 15, C, 'wood')
        .box(x - 1, 7, C - 1, x - 1, 15, C - 1, 'woodD')
        .box(x - 1, 16, C - 1, x, 16, C, 'gold');
    }
    w.box(45, 13, C, 46, 13, C, 'iron')
      .box(46, 11, C, 46, 13, C, 'iron')
      .set(46, 11, C + 1, 'woodL');
    w.box(1, 13, C, 2, 13, C, 'iron').box(2, 12, C - 1, 2, 13, C + 1, 'rope');
    w.box(C + 14, 7, C + 13, C + 17, 9, C + 16, 'wood')
      .box(C + 14, 8, C + 13, C + 17, 8, C + 16, 'iron')
      .box(C + 15, 9, C + 14, C + 16, 9, C + 15, 'water');
    w.box(C + 15, 10, C + 13, C + 16, 10, C + 13, 'rope').box(C + 15, 10, C + 16, C + 16, 10, C + 16, 'rope');
    // iskrice zelja koje se dizu iz vode
    const sp = m.part('sparkles', { parent: 'well', size: [24, 10, 24], pivot: [12, 0, 12], at: [C, 3, C] });
    for (const [x, y, z] of [
      [6, 2, 8],
      [15, 4, 13],
      [9, 6, 5],
      [4, 8, 15],
      [18, 9, 7],
      [11, 5, 18],
      [16, 3, 4],
      [7, 7, 11],
    ])
      sp.set(x, y, z, y % 2 ? 'glow' : 'sun');
    m.anim('idle', { dur: 3, keys: { sparkles: cyc({ y: 0, ry: 0 }, { y: 3, ry: 40 }) } });
  },
);
