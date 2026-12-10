// Mrav vojnik Coveka mravojeda: sicusan (~10 voxela), crveno-smedj, sjajne crne oci, kliješta i mali
// gvozdeni slem kroz koji vire pipci. Noge su u dve trojke (L1-D2-L3 i D1-L2-D3) koje se smenjuju u hodu.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, addAnims } from './kit.js';

const ANIMS = {
  idle: {
    dur: 0.9,
    keys: {
      body: cyc({ y: 0 }, { y: -0.3 }),
      head: cyc({ rx: -4, ry: -8 }, { rx: 4, ry: 8 }),
      legsA: cyc({ ry: 0 }, { ry: 4 }),
      legsB: cyc({ ry: 0 }, { ry: -4 }),
    },
  },
  walk: {
    dur: 0.32,
    keys: {
      body: cyc({ y: 0, rz: -3 }, { y: 0.4, rz: 3 }),
      head: cyc({ ry: -5 }, { ry: 5 }),
      legsA: cyc({ y: 0.9, ry: 14 }, { y: 0, ry: -14 }),
      legsB: cyc({ y: 0, ry: -14 }, { y: 0.9, ry: 14 }),
    },
  },
  attack: {
    dur: 0.5,
    loop: false,
    hit: 0.5,
    keys: {
      body: [
        [0, { rx: 0 }],
        [0.3, { rx: -14, z: -0.5 }],
        [0.5, { rx: 10, z: 1.5 }],
        [1, { rx: 0 }],
      ],
      head: [
        [0, { rx: 0 }],
        [0.3, { rx: -20 }],
        [0.5, { rx: 22 }],
        [1, { rx: 0 }],
      ],
    },
  },
};

// Jedna noga: od boka navise-napolje (koleno), pa dole do tla; stopalo malo napred/nazad.
function leg(p, side, za, zf) {
  const pts = [
    [2, 3, za],
    [3, 4, za],
    [4, 4, Math.round((za + zf) / 2)],
    [5, 3, zf],
    [5, 2, zf],
    [6, 1, zf],
    [6, 0, zf],
  ];
  for (const [d, y, z] of pts) p.set(7 + side * d - (side < 0 ? 1 : 0), y, z, d > 4 ? 'antD' : 'ant');
}

export default model(
  'ant',
  {
    voxel: 0.05,
    meta: { name: 'Mrav vojnik', group: 'monsters', summon: true },
    palette: {
      ...fam('ant', '#c0442c', 0.68, 1.3),
      ...fam('iron', '#9aa3ad', 0.72, 1.3),
      eye: '#17121a',
      white: '#ffffff',
      jaw: '#3a1a10',
    },
  },
  m => {
    // ---- telo: grudi i veliki zadak sa prugama
    const body = m.part('body', { size: [8, 8, 16], pivot: [4, 0, 8], at: [0, 2, 0] });
    body.ellipsoid(4, 3.5, 10.5, 2.2, 2.2, 2.6, 'ant');
    body.box(3, 2, 7, 4, 3, 8, 'antD');
    body.ellipsoid(4, 4, 4, 3.4, 3.2, 4, 'ant');
    body.paint(0, 0, 3, 7, 7, 3, 'antD').paint(0, 0, 5, 7, 7, 5, 'antD').paint(2, 6, 1, 5, 7, 6, 'antL', 'ant');
    // ---- glava: sjajne oci, klijesta, slem sa pipcima
    const head = m.part('head', { parent: 'body', size: [8, 9, 8], pivot: [4, 3, 1], at: [4, 3, 12.5] });
    head.ellipsoid(4, 3.5, 3.5, 3.2, 3, 3, 'ant');
    head.box(1, 3, 5, 2, 4, 6, 'eye').box(5, 3, 5, 6, 4, 6, 'eye').set(1, 4, 6, 'white').set(6, 4, 6, 'white');
    head.box(2, 1, 6, 2, 1, 7, 'jaw').box(5, 1, 6, 5, 1, 7, 'jaw').set(3, 1, 7, 'jaw').set(4, 1, 7, 'jaw');
    head.box(1, 5, 1, 6, 6, 5, 'iron').box(1, 5, 1, 6, 5, 5, 'ironD').box(3, 7, 2, 4, 7, 4, 'ironL');
    head.set(2, 7, 4, 'antD').set(2, 8, 5, 'antD').set(5, 7, 4, 'antD').set(5, 8, 5, 'antD');
    // ---- noge u dve trojke
    const legsA = m.part('legsA', { parent: 'body', size: [14, 5, 16], pivot: [7, 4, 10], at: [4, 2, 8] });
    const legsB = m.part('legsB', { parent: 'body', size: [14, 5, 16], pivot: [7, 4, 10], at: [4, 2, 8] });
    leg(legsA, -1, 12, 14);
    leg(legsA, 1, 10, 10);
    leg(legsA, -1, 9, 6);
    leg(legsB, 1, 12, 14);
    leg(legsB, -1, 10, 10);
    leg(legsB, 1, 9, 6);
    addAnims(m, ANIMS);
  },
);
