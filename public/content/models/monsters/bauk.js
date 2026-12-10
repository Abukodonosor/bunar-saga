// Bauk: cupava tamna gruda sa ogromnim zutim ocima, sirokim zubatim kezom i dugim rukama koje grabe.
// Hoda gegajuci se na kratkim nogama; napada tako sto podigne ruke i zgrabi napred.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, addAnims, mottle } from './kit.js';

const ANIMS = {
  idle: {
    dur: 1.1,
    keys: {
      body: cyc({ y: 0, rz: -2 }, { y: -0.6, rz: 2 }),
      armL: cyc({ rx: -25, rz: -14 }, { rx: -38, rz: -20 }),
      armR: cyc({ rx: -38, rz: 20 }, { rx: -25, rz: 14 }),
    },
  },
  walk: {
    dur: 0.6,
    keys: {
      body: cyc({ y: 0, rz: -7 }, { y: 1.6, rz: 0 }, { y: 0, rz: 7 }, { y: 1.6, rz: 0 }),
      footL: cyc({ y: 0, rx: 0 }, { y: 0, rx: 10 }, { y: 1.6, rx: -25 }, { y: 0.6, rx: 0 }),
      footR: cyc({ y: 1.6, rx: -25 }, { y: 0.6, rx: 0 }, { y: 0, rx: 0 }, { y: 0, rx: 10 }),
      armL: cyc({ rx: -55, rz: -20 }, { rx: -20, rz: -12 }),
      armR: cyc({ rx: -20, rz: 12 }, { rx: -55, rz: 20 }),
    },
  },
  attack: {
    dur: 0.7,
    loop: false,
    hit: 0.55,
    keys: {
      body: [
        [0, { rx: 0, y: 0 }],
        [0.35, { rx: -12, y: 1.5 }],
        [0.55, { rx: 18, y: -0.5, z: 2 }],
        [1, { rx: 0, y: 0 }],
      ],
      armL: [
        [0, { rx: -30, rz: -15 }],
        [0.35, { rx: -165, rz: -35 }],
        [0.55, { rx: -70, rz: 12 }],
        [1, { rx: -30, rz: -15 }],
      ],
      armR: [
        [0, { rx: -30, rz: 15 }],
        [0.35, { rx: -165, rz: 35 }],
        [0.55, { rx: -70, rz: -12 }],
        [1, { rx: -30, rz: 15 }],
      ],
    },
  },
};

export default model(
  'bauk',
  {
    voxel: 0.05,
    meta: { name: 'Bauk', group: 'monsters' },
    palette: {
      ...fam('fur', '#3e3658', 0.66, 1.35),
      ...fam('hand', '#6e5e94', 0.75, 1.25),
      eye: '#ffe95a',
      eyeD: '#e8a81e',
      eyeL: '#fffbd0',
      pupil: '#1a1020',
      mouth: '#1c0c1a',
      tongue: '#d94f78',
      tooth: '#f6f0dc',
      nail: '#ebe4f4',
    },
  },
  m => {
    // ---- telo: cupava gruda (elipsoid + pramenovi dole i cuperak gore)
    const body = m.part('body', { size: [22, 24, 19], pivot: [11, 0, 9.5], at: [0, 2, 0] });
    body.ellipsoid(11, 11.5, 9.5, 10.5, 10.5, 9, 'fur');
    for (let a = 0; a < 24; a++) {
      const x = Math.round(11 + Math.cos((a / 24) * Math.PI * 2) * 7.5 - 0.5),
        z = Math.round(9.5 + Math.sin((a / 24) * Math.PI * 2) * 6.5 - 0.5);
      body.box(x, a % 2 ? 0 : 1, z, x, 3, z, a % 3 ? 'furD' : 'fur');
    }
    body.box(10, 21, 9, 11, 23, 10, 'fur').set(9, 22, 9, 'furL').set(12, 23, 10, 'furL').set(11, 23, 8, 'furD');
    mottle(body, 'fur', 'furD', 'furL', 0.18);
    // svetliji pramenovi preko temena i ramena (silueta se odvaja od tamne pozadine)
    for (let x = 3; x <= 18; x += 3) body.paint(x, 15, 0, x, 21, 18, 'furL', 'fur');
    // oci: krupne, zute, sa uspravnom zenicom i odsjajem
    for (const x0 of [4, 12]) {
      body.box(x0, 12, 16, x0 + 5, 17, 17, 'eyeD');
      body.box(x0, 12, 18, x0 + 5, 17, 18, 'eye').box(x0 + 1, 11, 17, x0 + 4, 18, 17, 'eyeD');
      body
        .set(x0, 12, 18, null)
        .set(x0 + 5, 12, 18, null)
        .set(x0, 17, 18, null)
        .set(x0 + 5, 17, 18, null);
      body.box(x0 + 2, 13, 18, x0 + 3, 16, 18, 'pupil');
      body.set(x0 + 1, 16, 18, 'eyeL').set(x0 + 4, 13, 18, 'eyeL');
      body.box(x0, 18, 16, x0 + 5, 19, 17, 'furD'); // namrstene obrve
    }
    body.box(4, 19, 16, 5, 19, 17, null).box(16, 19, 16, 17, 19, 17, null);
    // kez: siroka crna usta, zubi u cik-cak
    body.box(5, 6, 16, 16, 9, 18, 'mouth');
    for (let x = 5; x <= 16; x++) {
      if (x % 2) body.set(x, 9, 18, 'tooth');
      else body.set(x, 6, 18, 'tooth');
    }
    body.box(8, 6, 17, 13, 7, 17, 'tongue');
    // ---- kratke noge
    for (const side of [-1, 1]) {
      const foot = m.part(side < 0 ? 'footL' : 'footR', {
        parent: 'body',
        size: [5, 3, 7],
        pivot: [2.5, 3, 3],
        at: [11 + side * 5, 1, 11],
      });
      foot.box(0, 0, 0, 4, 2, 5, 'furD').box(0, 2, 0, 4, 2, 4, 'fur');
      for (const x of [0, 2, 4]) foot.set(x, 0, 6, 'nail');
    }
    // ---- duge ruke sa velikim sakama i kandzama
    for (const side of [-1, 1]) {
      const arm = m.part(side < 0 ? 'armL' : 'armR', {
        parent: 'body',
        size: [6, 14, 7],
        pivot: [3, 13, 3],
        at: [11 + side * 10.5, 12, 10],
      });
      arm.box(2, 5, 2, 3, 13, 3, 'fur').box(1, 11, 1, 4, 13, 4, 'fur').box(2, 13, 2, 3, 13, 3, 'furL');
      arm.paint(side < 0 ? 2 : 3, 5, 2, side < 0 ? 2 : 3, 12, 3, 'furD');
      arm.box(0, 2, 0, 5, 5, 5, 'hand').box(0, 2, 0, 5, 2, 5, 'handD').box(1, 5, 1, 4, 5, 4, 'handL');
      for (const x of [0, 2, 3, 5]) arm.box(x, 0, 4, x, 1, 5, 'hand').set(x, 0, 6, 'nail');
      arm.box(side < 0 ? 5 : 0, 3, 3, side < 0 ? 5 : 0, 3, 6, 'hand').set(side < 0 ? 5 : 0, 3, 6, 'nail'); // palac
    }
    addAnims(m, ANIMS);

    // ---- horda
    m.lod('horde', { voxel: 0.12 }, l => {
      const b = l.part('body', { size: [9, 11, 9], pivot: [4.5, 0, 4], at: [0, 1, 0] });
      b.ellipsoid(4.5, 5, 4, 4.3, 4.8, 3.6, 'fur').set(4, 10, 4, 'fur').set(4, 9, 4, 'furL');
      // ravno lice: oci i usta su obojeni na njemu (bez ispupcenja), da horda ostane jeftina
      b.box(2, 2, 7, 6, 8, 7, 'fur');
      b.paint(1, 5, 6, 3, 7, 7, 'eye')
        .paint(5, 5, 6, 7, 7, 7, 'eye')
        .paint(3, 5, 7, 3, 6, 7, 'pupil')
        .paint(5, 5, 7, 5, 6, 7, 'pupil');
      b.paint(1, 8, 6, 3, 8, 7, 'furD').paint(5, 8, 6, 7, 8, 7, 'furD');
      b.paint(2, 2, 7, 6, 3, 7, 'mouth')
        .paint(2, 3, 7, 2, 3, 7, 'tooth')
        .paint(4, 3, 7, 4, 3, 7, 'tooth')
        .paint(6, 3, 7, 6, 3, 7, 'tooth');
      b.paint(3, 2, 7, 3, 2, 7, 'tooth').paint(5, 2, 7, 5, 2, 7, 'tooth');
      for (const side of [-1, 1]) {
        l.part(side < 0 ? 'footL' : 'footR', {
          parent: 'body',
          size: [2, 1, 3],
          pivot: [1, 1, 1],
          at: [4.5 + side * 2, 0, 5],
        }).box(0, 0, 0, 1, 0, 2, 'furD');
        l.part(side < 0 ? 'armL' : 'armR', {
          parent: 'body',
          size: [2, 6, 3],
          pivot: [1, 5.5, 1],
          at: [4.5 + side * 4.8, 5, 4.5],
        })
          .box(side < 0 ? 1 : 0, 2, 1, side < 0 ? 1 : 0, 5, 1, 'fur')
          .box(0, 0, 1, 1, 1, 2, 'hand')
          .set(side < 0 ? 0 : 1, 0, 2, 'nail');
      }
      addAnims(l, ANIMS, 0.05 / 0.12);
    });
  },
);
