// Mamac: oblacic dima u obliku malog junaka (glava sa kalpakom, ramena, ruke) koji lebdi nad vrtlogom.
// Neprijatelji ga napadaju umesto pravog junaka; napad mu je "puf" sa rukama gore.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, addAnims, mottle, noise } from './kit.js';

const ANIMS = {
  idle: {
    dur: 1.4,
    keys: {
      wisp: cyc({ ry: -14 }, { ry: 14 }),
      body: cyc({ y: 0, rz: -4 }, { y: 0.8, rz: 4 }),
      head: cyc({ rz: 6 }, { rz: -6 }),
      armL: cyc({ rz: -10 }, { rz: -20 }),
      armR: cyc({ rz: 20 }, { rz: 10 }),
    },
  },
  walk: {
    dur: 0.8,
    keys: {
      wisp: cyc({ ry: -22 }, { ry: 22 }),
      body: cyc({ y: 0.2, rx: 10 }, { y: 1, rx: 12 }),
      head: cyc({ rx: -6 }, { rx: -2 }),
      armL: cyc({ rx: -30 }, { rx: 30 }),
      armR: cyc({ rx: 30 }, { rx: -30 }),
    },
  },
  attack: {
    dur: 0.6,
    loop: false,
    hit: 0.4,
    keys: {
      body: [
        [0, { y: 0 }],
        [0.4, { y: 2 }],
        [1, { y: 0 }],
      ],
      head: [
        [0, { rx: 0 }],
        [0.4, { rx: -16 }],
        [1, { rx: 0 }],
      ],
      armL: [
        [0, { rx: 0 }],
        [0.4, { rx: -150, rz: -30 }],
        [1, { rx: 0 }],
      ],
      armR: [
        [0, { rx: 0 }],
        [0.4, { rx: -150, rz: 30 }],
        [1, { rx: 0 }],
      ],
      wisp: [
        [0, { ry: 0 }],
        [0.4, { ry: 60 }],
        [1, { ry: 0 }],
      ],
    },
  },
};

export default model(
  'decoy',
  {
    voxel: 0.05,
    meta: { name: 'Mamac od dima', group: 'monsters', summon: true },
    palette: {
      ...fam('smoke', '#e9edf7', 0.82, 1.1),
      ...fam('lav', '#bdb4e4', 0.8, 1.15),
      eye: '#5a4a8a',
    },
  },
  m => {
    // ---- vrtlog dima pri tlu
    const wisp = m.part('wisp', { size: [14, 4, 14], pivot: [7, 0, 7], at: [0, 0, 0] });
    wisp.ellipsoid(7, 1, 7, 6.5, 1.4, 6.5, 'lav');
    for (let z = 0; z < 14; z++) for (let x = 0; x < 14; x++) if (noise(x, 1, z) < 0.3) wisp.set(x, 1, z, null);
    for (const [x, z] of [
      [2, 5],
      [10, 3],
      [11, 10],
      [4, 11],
    ])
      wisp.sphere(x, 1.5, z, 1.6, 'lavL');
    // ---- telo: oblacici koji prave ramena i grudi
    const body = m.part('body', { parent: 'wisp', size: [13, 10, 9], pivot: [6.5, 0, 4.5], at: [7, 2, 7] });
    body.ellipsoid(6.5, 4, 4.5, 4.4, 4, 3.8, 'smoke');
    body.sphere(2.2, 6.5, 4.5, 2.2, 'smoke').sphere(10.8, 6.5, 4.5, 2.2, 'smoke').sphere(6.5, 1.8, 4.5, 2.6, 'lavL');
    mottle(body, 'smoke', 'smokeD', 'smokeL', 0.2);
    // ---- glava sa kalpakom (silueta junaka) i licem od tackica
    const head = m.part('head', { parent: 'body', size: [11, 14, 11], pivot: [5.5, 0, 5.5], at: [6.5, 7.5, 4.5] });
    head.sphere(5.5, 4.5, 5.5, 4.3, 'smoke');
    head.ellipsoid(5.5, 8.6, 5.5, 5.2, 1.4, 5.2, 'lav').cylinder('y', 5.5, 5.5, 3.2, 9, 11, 'lavL');
    head.sphere(5.5, 12.2, 5.5, 1.6, 'smokeL').set(8, 11, 8, 'smoke').set(9, 12, 8, 'smokeL');
    head.box(3, 4, 9, 4, 5, 9, 'eye').box(7, 4, 9, 8, 5, 9, 'eye').set(3, 5, 9, 'smokeL').set(7, 5, 9, 'smokeL');
    head.box(5, 2, 9, 6, 2, 9, 'lavD');
    mottle(head, 'smoke', 'smokeD', null, 0.15);
    // ---- ruke od oblacica
    for (const side of [-1, 1]) {
      const arm = m.part(side < 0 ? 'armL' : 'armR', {
        parent: 'body',
        size: [5, 8, 5],
        pivot: [2.5, 7, 2.5],
        at: [6.5 + side * 6, 7.5, 4.5],
      });
      arm.sphere(2.5, 5, 2.5, 2, 'smoke').sphere(2.5, 1.8, 2.5, 1.8, 'smokeL');
    }
    addAnims(m, ANIMS);
  },
);
