// Vukodlak: pogrbljeni vuk-covek u pocepanim plavim pantalonama. Sivo-smedje krzno sa svetlim grudima,
// dugacka njuska, siljate usi, kandze, cupav rep koji se klati. Napad: obe sape odozgo i ugriz.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, addAnims, mottle } from './kit.js';

const ANIMS = {
  idle: {
    dur: 1.4,
    keys: {
      hips: cyc({ y: 0 }, { y: -0.5 }),
      torso: cyc({ rx: 26 }, { rx: 31 }),
      head: cyc({ rx: -22, ry: -7 }, { rx: -16, ry: 7 }),
      jaw: cyc({ rx: 3 }, { rx: 9 }),
      armL: cyc({ rx: -28, rz: -6 }, { rx: -36, rz: -9 }),
      armR: cyc({ rx: -36, rz: 9 }, { rx: -28, rz: 6 }),
      tail: cyc({ rx: -25, ry: -18 }, { rx: -30, ry: 18 }),
    },
  },
  walk: {
    dur: 0.56,
    keys: {
      hips: cyc({ y: 0 }, { y: 1.5 }, { y: 0 }, { y: 1.5 }),
      legL: cyc({ rx: 32 }, { rx: -32 }),
      legR: cyc({ rx: -32 }, { rx: 32 }),
      torso: cyc({ rx: 34, ry: 7 }, { rx: 34, ry: -7 }),
      head: cyc({ rx: -26 }, { rx: -22 }, { rx: -26 }, { rx: -22 }),
      jaw: cyc({ rx: 12 }, { rx: 4 }),
      armL: cyc({ rx: -70, rz: -6 }, { rx: 0, rz: -6 }),
      armR: cyc({ rx: 0, rz: 6 }, { rx: -70, rz: 6 }),
      tail: cyc({ rx: -15, ry: 14 }, { rx: -15, ry: -14 }),
    },
  },
  attack: {
    dur: 0.65,
    loop: false,
    hit: 0.5,
    keys: {
      hips: [
        [0, { y: 0 }],
        [0.3, { y: 1.5 }],
        [0.5, { y: -1, z: 2 }],
        [1, { y: 0 }],
      ],
      torso: [
        [0, { rx: 28 }],
        [0.3, { rx: 6 }],
        [0.5, { rx: 46 }],
        [1, { rx: 28 }],
      ],
      head: [
        [0, { rx: -20 }],
        [0.3, { rx: -35 }],
        [0.5, { rx: -10 }],
        [1, { rx: -20 }],
      ],
      jaw: [
        [0, { rx: 4 }],
        [0.3, { rx: 40 }],
        [0.55, { rx: 0 }],
        [1, { rx: 4 }],
      ],
      armL: [
        [0, { rx: -30 }],
        [0.3, { rx: -170, rz: -20 }],
        [0.5, { rx: -25, rz: 15 }],
        [1, { rx: -30 }],
      ],
      armR: [
        [0, { rx: -30 }],
        [0.3, { rx: -170, rz: 20 }],
        [0.5, { rx: -25, rz: -15 }],
        [1, { rx: -30 }],
      ],
      tail: [
        [0, { rx: -25 }],
        [0.3, { rx: -50 }],
        [1, { rx: -25 }],
      ],
    },
  },
};

export default model(
  'vukodlak',
  {
    voxel: 0.05,
    meta: { name: 'Vukodlak', group: 'monsters' },
    palette: {
      ...fam('fur', '#857260', 0.7, 1.3),
      ...fam('belly', '#c8b394', 0.82, 1.18),
      ...fam('pants', '#4b5d93', 0.72, 1.25),
      nose: '#241a1c',
      eye: '#ffd23a',
      pupil: '#1a1010',
      mouth: '#3a1018',
      tongue: '#df5266',
      tooth: '#f6f2e4',
      nail: '#efe9da',
    },
  },
  m => {
    // ---- kukovi u iscepanim pantalonama
    const hips = m.part('hips', { size: [10, 5, 8], pivot: [5, 1, 4], at: [0, 11, 0] });
    hips.box(0, 0, 0, 9, 4, 7, 'pants').box(0, 4, 0, 9, 4, 7, 'pantsD');
    hips.box(0, 3, 0, 9, 3, 7, 'nose').set(4, 3, 7, 'belly').set(5, 3, 7, 'belly'); // kaiS sa kopcom
    // ---- noge: butine u pantalonama, krzneni skocni zglob i velika sapa
    for (const side of [-1, 1]) {
      const leg = m.part(side < 0 ? 'legL' : 'legR', {
        parent: 'hips',
        size: [5, 11, 9],
        pivot: [2.5, 10.5, 4],
        at: [5 + side * 2.6, 0.5, 4],
      });
      leg.box(0, 6, 2, 4, 10, 6, 'pants').box(side < 0 ? 0 : 4, 6, 2, side < 0 ? 0 : 4, 10, 6, 'pantsD');
      for (const [x, z] of [
        [0, 6],
        [2, 6],
        [4, 3],
        [1, 2],
      ])
        leg.set(x, 6, z, null);
      leg.box(1, 2, 2, 3, 6, 4, 'fur').box(1, 2, 2, 3, 2, 4, 'furD');
      leg.box(0, 0, 2, 4, 1, 7, 'fur').box(0, 0, 2, 4, 0, 7, 'furD');
      for (const x of [0, 2, 4]) leg.set(x, 0, 8, 'nail');
      mottle(leg, 'fur', 'furD', 'furL', 0.2);
    }
    // ---- trup: bacvaste grudi, svetao stomak, grba sa grivom
    const torso = m.part('torso', { parent: 'hips', size: [14, 13, 11], pivot: [7, 0, 4], at: [5, 3.5, 4] });
    torso.ellipsoid(7, 5.5, 5.5, 6, 6, 4.8, 'fur');
    torso.ellipsoid(7, 9.5, 4.5, 7, 3.5, 4.8, 'fur');
    torso.box(3, 0, 3, 10, 3, 7, 'fur');
    torso.paint(3, 1, 7, 10, 9, 10, 'belly', 'fur');
    torso.paint(4, 1, 8, 9, 7, 10, 'bellyL', 'belly');
    torso.ellipsoid(7, 11, 2.5, 4.5, 2, 2.5, 'furL'); // griva na grbi
    mottle(torso, 'fur', 'furD', 'furL', 0.2);
    // ---- glava: lobanja, njuska, usi; donja vilica je posebna
    const head = m.part('head', { parent: 'torso', size: [10, 9, 14], pivot: [5, 2, 3], at: [7, 11, 7] });
    head.box(1, 2, 0, 8, 6, 6, 'fur').box(2, 7, 1, 7, 7, 5, 'fur').box(0, 3, 1, 9, 5, 5, 'fur');
    head.box(1, 7, 1, 2, 8, 3, 'furD').box(7, 7, 1, 8, 8, 3, 'furD').set(1, 7, 3, 'tongue').set(8, 7, 3, 'tongue'); // usi
    head.box(3, 2, 7, 6, 4, 12, 'belly').box(3, 4, 7, 6, 4, 11, 'fur').box(4, 4, 6, 5, 5, 9, 'fur'); // njuska
    head.box(3, 3, 13, 6, 4, 13, 'nose').box(4, 4, 12, 5, 4, 12, 'nose');
    head.set(3, 2, 12, 'tooth').set(6, 2, 12, 'tooth').set(3, 2, 11, 'tooth').set(6, 2, 11, 'tooth');
    head.box(4, 2, 8, 5, 2, 12, 'mouth');
    for (const x of [1, 7]) {
      head.box(x, 5, 7, x + 1, 5, 7, 'eye').set(x === 1 ? 2 : 7, 5, 7, 'pupil');
      head.box(x, 6, 7, x + 1, 6, 7, 'furD');
    }
    head.box(1, 2, 6, 8, 6, 6, 'fur').paint(1, 5, 6, 8, 6, 6, 'furD');
    head.box(2, 5, 7, 7, 5, 7, 'fur').box(1, 5, 7, 2, 5, 7, 'eye').box(7, 5, 7, 8, 5, 7, 'eye');
    head.set(2, 5, 7, 'pupil').set(7, 5, 7, 'pupil').box(1, 6, 7, 2, 6, 7, 'furD').box(7, 6, 7, 8, 6, 7, 'furD');
    head.paint(0, 2, 0, 9, 4, 5, 'belly', 'fur');
    mottle(head, 'fur', 'furD', null, 0.15);
    const jaw = m.part('jaw', { parent: 'head', size: [4, 2, 7], pivot: [2, 2, 0], at: [5, 2, 6] });
    jaw.box(0, 0, 0, 3, 1, 5, 'belly').box(0, 1, 0, 3, 1, 5, 'mouth').box(1, 1, 1, 2, 1, 4, 'tongue');
    jaw.set(0, 1, 5, 'tooth').set(3, 1, 5, 'tooth').box(0, 0, 0, 3, 0, 5, 'bellyD');
    // ---- ruke: misicave, krzno, svetle sape sa dugim kandzama
    for (const side of [-1, 1]) {
      const arm = m.part(side < 0 ? 'armL' : 'armR', {
        parent: 'torso',
        size: [5, 14, 5],
        pivot: [2.5, 13, 2.5],
        at: [7 + side * 7.5, 10, 6],
      });
      arm.ellipsoid(2.5, 11, 2.5, 2.5, 3, 2.5, 'fur');
      arm.box(1, 3, 1, 3, 9, 3, 'fur').box(0, 6, 0, 4, 8, 4, 'furL');
      arm.box(0, 1, 0, 4, 3, 4, 'fur').box(0, 1, 3, 4, 2, 4, 'belly');
      for (const x of [0, 2, 4]) arm.box(x, 0, 3, x, 0, 4, 'nail');
      mottle(arm, 'fur', 'furD', null, 0.2);
    }
    // ---- rep
    const tail = m.part('tail', { parent: 'hips', size: [5, 6, 12], pivot: [2.5, 2.5, 11], at: [5, 3, 0.5] });
    tail.ellipsoid(2.5, 3, 5.5, 2.2, 2.6, 5.5, 'fur').box(1, 2, 0, 3, 4, 1, 'furL').box(2, 3, 9, 2, 3, 11, 'fur');
    mottle(tail, 'fur', 'furD', 'furL', 0.25);
    addAnims(m, ANIMS);

    // ---- horda (pola rezolucije; rep je deo trupa)
    m.lod('horde', { voxel: 0.1 }, l => {
      l.part('hips', { size: [1, 1, 1], pivot: [0.5, 0, 0.5], at: [0, 6, 0] });
      for (const side of [-1, 1])
        l.part(side < 0 ? 'legL' : 'legR', {
          parent: 'hips',
          size: [2, 6, 3],
          pivot: [1, 6, 1],
          at: [0.5 + side * 1.4, 0, 0.5],
        })
          .box(0, 1, 0, 1, 5, 1, 'fur')
          .paint(0, 3, 0, 1, 5, 1, 'pants')
          .box(0, 0, 0, 1, 0, 2, 'furD');
      const t = l.part('torso', { parent: 'hips', size: [7, 7, 6], pivot: [3.5, 0, 2.5], at: [0.5, 0, 0.5] });
      t.box(1, 0, 1, 5, 5, 3, 'fur').paint(1, 0, 1, 5, 1, 3, 'pants').paint(2, 2, 3, 4, 4, 3, 'belly');
      t.box(2, 6, 1, 4, 6, 2, 'furL').box(3, 1, 0, 3, 2, 0, 'furL');
      const h = l.part('head', { parent: 'torso', size: [5, 5, 7], pivot: [2.5, 1, 1.5], at: [3.5, 5, 3] });
      h.box(0, 1, 0, 4, 3, 3, 'fur').box(1, 1, 4, 3, 2, 6, 'fur').box(1, 1, 4, 3, 1, 6, 'belly').set(2, 2, 6, 'nose');
      h.box(0, 4, 0, 0, 4, 1, 'furD').box(4, 4, 0, 4, 4, 1, 'furD');
      h.set(0, 3, 3, 'eye').set(4, 3, 3, 'eye').set(1, 1, 6, 'tooth').set(3, 1, 6, 'tooth');
      for (const side of [-1, 1])
        l.part(side < 0 ? 'armL' : 'armR', {
          parent: 'torso',
          size: [1, 7, 2],
          pivot: [0.5, 6.5, 1],
          at: [3.5 + side * 3, 5, 2.5],
        })
          .box(0, 1, 0, 0, 6, 1, 'fur')
          .box(0, 0, 0, 0, 0, 1, 'nail');
      addAnims(l, ANIMS, 0.5);
    });
  },
);
