// Teslin kalem (prizvana kula Nikole Tesle): kameno postolje, bakarni namotaj, bakarni prsten i svetla kugla
// oko koje sevaju munje. Mirovanje: tiho zuji i vrti varnice; napad: kugla skoci i munje se razlete.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, addAnims, mottle } from './kit.js';

const ANIMS = {
  idle: {
    dur: 1.2,
    keys: {
      orb: cyc({ y: 0 }, { y: 0.5 }),
      ring: cyc({ y: 0 }, { y: 0.2 }),
      // varnice imaju simetriju na 90 stepeni, pa skok sa 90 nazad na 0 na kraju petlje ne vidi se
      arcs: [
        [0, { ry: 0 }],
        [0.995, { ry: 90 }],
      ],
    },
  },
  attack: {
    dur: 0.6,
    loop: false,
    hit: 0.4,
    keys: {
      orb: [
        [0, { y: 0 }],
        [0.3, { y: 1.8 }],
        [0.45, { y: -0.4 }],
        [1, { y: 0 }],
      ],
      ring: [
        [0, { y: 0 }],
        [0.3, { y: 0.8 }],
        [1, { y: 0 }],
      ],
      arcs: [
        [0, { ry: 0, y: 0 }],
        [0.4, { ry: 135, y: 1 }],
        [1, { ry: 180, y: 0 }],
      ],
    },
  },
};

export default model(
  'coil',
  {
    voxel: 0.05,
    meta: { name: 'Teslin kalem', group: 'monsters', summon: true },
    palette: {
      ...fam('stone', '#8c8f99', 0.72, 1.25),
      ...fam('wood', '#7a5230', 0.72, 1.25),
      ...fam('copper', '#d9813e', 0.7, 1.28),
      ...fam('orb', '#9ef0ff', 0.6, 1.25),
      ...fam('bolt', '#fff27a', 0.85, 1.3),
      porcelain: '#f2f0ea',
    },
  },
  m => {
    // ---- postolje: osmougaoni kamen, drvena ploca, bakarne trake i porcelanski izolatori
    const base = m.part('base', { size: [16, 7, 16], pivot: [8, 0, 8], at: [0, 0, 0] });
    base.cylinder('y', 8, 8, 7.8, 0, 2, 'stone').cylinder('y', 8, 8, 7.8, 2, 2, 'stoneL');
    mottle(base, 'stone', 'stoneD', 'stoneL', 0.2);
    base
      .cylinder('y', 8, 8, 6, 3, 4, 'wood')
      .cylinder('y', 8, 8, 6, 4, 4, 'woodL')
      .cylinder('y', 8, 8, 6.2, 3, 3, 'copperD');
    for (const [x, z] of [
      [3, 3],
      [12, 3],
      [3, 12],
      [12, 12],
    ])
      base.box(x, 3, z, x, 5, z, 'porcelain').set(x, 6, z, 'copper');
    // ---- namotaj: bakarna zica u prstenovima oko drvenog jezgra
    const coil = m.part('coil', { parent: 'base', size: [8, 16, 8], pivot: [4, 0, 4], at: [8, 5, 8] });
    for (let y = 0; y < 15; y++) coil.cylinder('y', 4, 4, 3.2, y, y, y % 2 ? 'copper' : 'copperD');
    coil.cylinder('y', 4, 4, 3.2, 0, 0, 'wood').cylinder('y', 4, 4, 2, 15, 15, 'woodD');
    coil.paint(0, 0, 0, 1, 15, 7, 'copperD', 'copper').paint(6, 1, 6, 7, 14, 7, 'copperL', 'copper');
    // ---- bakarni prsten (torus) na vrhu
    const ring = m.part('ring', { parent: 'coil', size: [16, 3, 16], pivot: [8, 0, 8], at: [4, 14, 4] });
    for (let z = 0; z < 16; z++)
      for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x + 0.5 - 8, z + 0.5 - 8);
        if (d > 4.8 && d < 7.6) ring.box(x, d > 5.6 && d < 6.8 ? 0 : 1, z, x, d > 5.6 && d < 6.8 ? 2 : 1, z, 'copper');
      }
    ring.paint(0, 2, 0, 15, 2, 15, 'copperL').paint(0, 0, 0, 15, 0, 15, 'copperD');
    // ---- svetla kugla
    const orb = m.part('orb', { parent: 'coil', size: [9, 9, 9], pivot: [4.5, 0, 4.5], at: [4, 16, 4] });
    orb.sphere(4.5, 4.5, 4.5, 4.3, 'orb').paint(0, 0, 0, 8, 2, 8, 'orbD').paint(2, 6, 2, 5, 8, 6, 'orbL');
    orb.set(3, 7, 7, 'porcelain').set(2, 6, 7, 'porcelain');
    // ---- munje oko kugle (cetiri cik-cak zraka)
    const arcs = m.part('arcs', { parent: 'orb', size: [21, 11, 21], pivot: [10.5, 5.5, 10.5], at: [4.5, 4.5, 4.5] });
    for (const [dx, dz] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ])
      for (let k = 4; k <= 10; k++) {
        const side = [0, 1, 0, -1][k % 4],
          x = Math.floor(10.5 + dx * k + dz * side),
          z = Math.floor(10.5 + dz * k - dx * side),
          y = 5 + [0, 1, 2, 1][k % 4] - 1;
        arcs.set(x, y, z, k > 8 ? 'boltL' : 'bolt');
      }
    addAnims(m, ANIMS);
  },
);
