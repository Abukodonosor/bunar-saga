// Fenjer na stubu: osvetljava trg oko bunara (mapa ga postavlja kao ukras). Plamen sam svetli (glow).
import { model } from '../../../engine/voxel/builder.js';

export default model(
  'fenjer',
  {
    voxel: 0.06,
    meta: { name: 'Fenjer', group: 'props' },
    palette: {
      wood: '#6b4a2b',
      woodD: '#4a3220',
      iron: '#3a3f4a',
      ironL: '#6c747e',
      glass: '#ffe9a8',
      flame: '#ffb347',
      stone: '#9a958a',
      stoneD: '#7a756c',
    },
    glow: ['flame', 'glass'],
  },
  m => {
    const base = m.part('base', { size: [7, 3, 7], pivot: [3.5, 0, 3.5] });
    base.box(0, 0, 0, 6, 2, 6, 'stone').box(1, 2, 1, 5, 2, 5, 'stoneD');
    const post = m.part('post', { parent: 'base', size: [3, 24, 3], pivot: [1.5, 0, 1.5], at: [3.5, 3, 3.5] });
    post.box(0, 0, 0, 2, 23, 2, 'wood').box(0, 0, 0, 0, 23, 0, 'woodD').box(2, 0, 2, 2, 23, 2, 'woodD');
    post.box(0, 21, 0, 2, 21, 2, 'iron');
    // kuka i fenjer koji se lagano njise (poseban deo)
    const arm = m.part('arm', { parent: 'post', size: [8, 2, 2], pivot: [0, 1, 1], at: [1.5, 22, 1.5] });
    arm.box(0, 0, 0, 7, 1, 1, 'iron');
    const lamp = m.part('lamp', { parent: 'arm', size: [5, 7, 5], pivot: [2.5, 7, 2.5], at: [6.5, 0, 1] });
    lamp.box(0, 0, 0, 4, 0, 4, 'iron').box(0, 6, 0, 4, 6, 4, 'iron').box(1, 1, 1, 3, 5, 3, 'glass');
    for (const [x, z] of [
      [0, 0],
      [4, 0],
      [0, 4],
      [4, 4],
    ])
      lamp.box(x, 1, z, x, 5, z, 'ironL');
    lamp.box(2, 2, 2, 2, 3, 2, 'flame');
    m.anim('idle', {
      dur: 2.6,
      keys: {
        lamp: [
          [0, { rz: -4 }],
          [0.5, { rz: 4 }],
        ],
      },
    });
  },
);
