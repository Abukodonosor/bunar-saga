// Ala oluje (boss): ista ala kao u talasima (models/monsters/ala.js), ali dvostruko krupnija (veci voxel), sa
// krunom od munja iznad glave i zarecim olujnim ocima. LETI. `cast` = zamah krilima i vrisak pred oluju.
import { model } from '../../../engine/voxel/builder.js';
import { addAnims } from '../monsters/kit.js';
import { ALA_ANIMS, ALA_PALETTE, buildAla } from '../monsters/ala.js';

const CAST = {
  dur: 0.9,
  loop: false,
  hit: 0.55,
  keys: {
    body: [
      [0, { rx: 0, y: 0 }],
      [0.4, { rx: -26, y: 3 }],
      [0.6, { rx: -18, y: 4 }],
      [1, { rx: 0, y: 0 }],
    ],
    head: [
      [0, { rx: 0 }],
      [0.4, { rx: -34 }],
      [0.6, { rx: -30 }],
      [1, { rx: 0 }],
    ],
    wingL: [
      [0, { rz: 0 }],
      [0.4, { rz: -85 }],
      [0.6, { rz: 50 }],
      [1, { rz: 0 }],
    ],
    wingR: [
      [0, { rz: 0 }],
      [0.4, { rz: 85 }],
      [0.6, { rz: -50 }],
      [1, { rz: 0 }],
    ],
    tail1: [
      [0, { rx: 0 }],
      [0.5, { rx: 30 }],
      [1, { rx: 0 }],
    ],
  },
};

export default model(
  'ala-oluja',
  {
    voxel: 0.1,
    meta: { name: 'Ala oluje', group: 'bosses', flies: true },
    palette: { ...ALA_PALETTE, storm: '#9fe8ff' },
    glow: ['bolt', 'boltL', 'storm'],
  },
  m => {
    buildAla(m);
    // kruna od munja: tri cik-cak zraka iznad krste, oci svetle kao nebo pred grad
    const head = m.get('head');
    for (const [x, h] of [
      [2, 2],
      [5, 3],
      [7, 2],
    ])
      for (let i = 0; i < h; i++) head.set(x + (i % 2), 8 + i, 0 + (i > 1 ? 1 : 0), i === h - 1 ? 'boltL' : 'bolt');
    head.box(1, 4, 7, 3, 6, 7, 'storm').box(6, 4, 7, 8, 6, 7, 'storm');
    addAnims(m, { ...ALA_ANIMS, cast: CAST });
  },
);
