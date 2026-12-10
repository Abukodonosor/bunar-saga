// Drekavac: mrsav sivo-zeleni gul koji vristi. Ogromna glava sa vilicom koja se razjapi, zute oci, dugacke
// ruke do kolena sa kandzama, pogrbljen. Vrisak je napad: vilica se otvori, ruke zamahnu.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, addAnims } from './kit.js';

const ANIMS = {
  idle: {
    dur: 1.3,
    keys: {
      hips: cyc({ y: 0 }, { y: -0.5 }),
      torso: cyc({ rx: 16 }, { rx: 20 }),
      head: cyc({ rx: -12, ry: -8 }, { rx: -8, ry: 8 }),
      jaw: cyc({ rx: 4 }, { rx: 14 }),
      armL: cyc({ rx: -14, rz: -4 }, { rx: -22, rz: -8 }),
      armR: cyc({ rx: -22, rz: 8 }, { rx: -14, rz: 4 }),
    },
  },
  walk: {
    dur: 0.48,
    keys: {
      hips: cyc({ y: 0 }, { y: 1.2 }, { y: 0 }, { y: 1.2 }),
      legL: cyc({ rx: 34 }, { rx: -34 }),
      legR: cyc({ rx: -34 }, { rx: 34 }),
      torso: cyc({ rx: 24, ry: 8 }, { rx: 24, ry: -8 }),
      head: cyc({ rx: -16, rz: 5 }, { rx: -16, rz: -5 }),
      jaw: cyc({ rx: 6 }, { rx: 18 }, { rx: 6 }, { rx: 18 }),
      armL: cyc({ rx: -55, rz: -6 }, { rx: 15, rz: -6 }),
      armR: cyc({ rx: 15, rz: 6 }, { rx: -55, rz: 6 }),
    },
  },
  attack: {
    dur: 0.7,
    loop: false,
    hit: 0.55,
    keys: {
      hips: [
        [0, { y: 0 }],
        [0.35, { y: 1 }],
        [0.55, { y: -1 }],
        [1, { y: 0 }],
      ],
      torso: [
        [0, { rx: 18 }],
        [0.35, { rx: -6 }],
        [0.55, { rx: 36 }],
        [1, { rx: 18 }],
      ],
      head: [
        [0, { rx: -10 }],
        [0.35, { rx: -30 }],
        [0.55, { rx: -4 }],
        [1, { rx: -10 }],
      ],
      jaw: [
        [0, { rx: 6 }],
        [0.3, { rx: 45 }],
        [0.7, { rx: 40 }],
        [1, { rx: 6 }],
      ],
      armL: [
        [0, { rx: -18 }],
        [0.35, { rx: -160, rz: -25 }],
        [0.55, { rx: -40, rz: 10 }],
        [1, { rx: -18 }],
      ],
      armR: [
        [0, { rx: -18 }],
        [0.35, { rx: -160, rz: 25 }],
        [0.55, { rx: -40, rz: -10 }],
        [1, { rx: -18 }],
      ],
      legL: [
        [0.35, { rx: 10 }],
        [0.55, { rx: -25 }],
        [1, { rx: 0 }],
      ],
      legR: [
        [0.35, { rx: -10 }],
        [0.55, { rx: 20 }],
        [1, { rx: 0 }],
      ],
    },
  },
};

export default model(
  'drekavac',
  {
    voxel: 0.05,
    meta: { name: 'Drekavac', group: 'monsters' },
    palette: {
      ...fam('skin', '#a8c49a', 0.72, 1.25),
      ...fam('rag', '#6a5580'),
      mouth: '#2a0f1e',
      tongue: '#e0566a',
      tooth: '#f6f0d8',
      eye: '#fff06a',
      eyeD: '#e0a020',
      pupil: '#1a0a14',
      white: '#ffffff',
      nail: '#efe6c6',
    },
  },
  m => {
    // ---- kukovi sa iscepanom krpom
    const hips = m.part('hips', { size: [8, 4, 6], pivot: [4, 1, 3], at: [0, 9, 0] });
    hips.box(1, 0, 1, 6, 3, 5, 'rag').box(1, 3, 1, 6, 3, 5, 'ragD');
    for (const [x, z] of [
      [1, 5],
      [3, 5],
      [6, 5],
      [2, 1],
      [5, 1],
    ])
      hips.set(x, 0, z, null);
    hips.box(1, 2, 5, 6, 2, 5, 'ragL');
    // ---- mrsave noge sa kolenima i dugim prstima
    for (const side of [-1, 1]) {
      const leg = m.part(side < 0 ? 'legL' : 'legR', {
        parent: 'hips',
        size: [2, 10, 6],
        pivot: [1, 9.5, 2.5],
        at: [4 + side * 2, 1.5, 3],
      });
      leg.box(0, 1, 2, 1, 9, 3, 'skin').box(side < 0 ? 0 : 1, 1, 2, side < 0 ? 0 : 1, 9, 3, 'skinD');
      leg.box(0, 5, 3, 1, 6, 4, 'skinL'); // kvrgava kolena
      leg.box(0, 0, 1, 1, 0, 5, 'skinD').box(0, 1, 2, 1, 1, 4, 'skin');
      leg.set(0, 0, 5, 'nail').set(1, 0, 5, 'nail');
    }
    // ---- trup: tanak struk, rebra, kvrge kicme
    const torso = m.part('torso', { parent: 'hips', size: [10, 9, 7], pivot: [5, 0, 3], at: [4, 3.5, 3] });
    torso.box(3, 0, 2, 6, 3, 4, 'skin');
    torso.ellipsoid(5, 5.5, 3.5, 4, 3.5, 3, 'skin');
    torso.box(0, 6, 2, 9, 8, 4, 'skin').box(1, 8, 2, 8, 8, 4, 'skinL');
    for (const y of [3, 5]) torso.paint(2, y, 5, 7, y, 6, 'skinD');
    torso.paint(0, 0, 0, 9, 8, 1, 'skinD', 'skin');
    for (const y of [2, 4, 6, 8]) torso.box(4, y, 0, 5, y, 0, 'skinL');
    // ---- glava: veliko lobanjasto lice, zute oci, siljate usi; vilica je poseban deo (vristi)
    const head = m.part('head', { parent: 'torso', size: [14, 11, 11], pivot: [7, 1, 4], at: [5, 8, 4] });
    head.ellipsoid(7, 6.5, 5, 5.5, 4.5, 5.2, 'skin');
    head.box(2, 3, 3, 11, 5, 9, 'skin');
    head.paint(0, 0, 0, 13, 4, 10, 'skinD', 'skin');
    head.box(3, 3, 4, 10, 3, 9, 'mouth'); // nepce (vidi se kad se vilica otvori)
    for (const x of [3, 5, 8, 10]) head.set(x, 3, 10, 'tooth');
    head.box(4, 3, 10, 4, 3, 10, 'mouth').box(6, 3, 10, 7, 3, 10, 'mouth').box(9, 3, 10, 9, 3, 10, 'mouth');
    // oci: tamna duplja, zuta zenica koja svetli, odsjaj
    for (const x0 of [2, 8]) {
      head.box(x0, 6, 9, x0 + 3, 8, 10, 'eyeD');
      head.box(x0, 6, 10, x0 + 3, 8, 10, 'eye');
      head.box(x0 + 1, 6, 10, x0 + 2, 7, 10, 'pupil');
      head.set(x0 + (x0 < 7 ? 0 : 3), 8, 10, 'white');
    }
    head.box(2, 9, 9, 5, 9, 9, 'skinD').box(8, 9, 9, 11, 9, 9, 'skinD'); // namrstene obrve
    head.box(6, 5, 10, 7, 5, 10, 'skinD').set(6, 4, 10, 'mouth').set(7, 4, 10, 'mouth'); // nozdrve
    for (const s of [0, 1]) {
      const x = s ? 13 : 0,
        x1 = s ? 12 : 1;
      head.box(x1, 6, 4, x1, 8, 6, 'skin').box(x, 7, 4, x, 10, 5, 'skin').set(x, 10, 4, 'skinL');
      head.set(x1, 7, 5, 'tongue');
    }
    const jaw = m.part('jaw', { parent: 'head', size: [10, 4, 10], pivot: [5, 3, 1], at: [7, 3, 2] });
    jaw.box(0, 0, 0, 9, 2, 8, 'skinD').box(1, 0, 9, 8, 2, 9, 'skinD');
    jaw.box(1, 2, 1, 8, 2, 8, 'mouth').box(3, 2, 3, 6, 2, 7, 'tongue');
    for (const x of [1, 3, 6, 8]) jaw.set(x, 3, 8, 'tooth');
    jaw.box(2, 0, 2, 7, 0, 9, 'skin');
    // ---- dugacke ruke do kolena, sake sa kandzama
    for (const side of [-1, 1]) {
      const arm = m.part(side < 0 ? 'armL' : 'armR', {
        parent: 'torso',
        size: [4, 15, 4],
        pivot: [2, 14, 2],
        at: [5 + side * 5.5, 8, 3.5],
      });
      arm.box(1, 8, 1, 2, 14, 2, 'skin').box(0, 12, 0, 3, 14, 3, 'skin').box(0, 14, 0, 3, 14, 3, 'skinL');
      arm.box(1, 3, 1, 2, 8, 2, 'skinD').box(1, 8, 1, 2, 8, 2, 'skinL');
      arm.box(0, 1, 0, 3, 3, 3, 'skin').box(0, 1, 0, 3, 1, 3, 'skinD');
      for (const x of [0, 2, 3]) arm.box(x, 0, 2, x, 0, 3, 'nail');
    }
    addAnims(m, ANIMS);

    // ---- horda: pola rezolucije, isti oblik i boje; kukovi su prazna tacka okretanja (bez crtanja)
    m.lod('horde', { voxel: 0.1 }, l => {
      l.part('hips', { size: [1, 1, 1], pivot: [0.5, 0, 0.5], at: [0, 5, 0] });
      for (const side of [-1, 1])
        l.part(side < 0 ? 'legL' : 'legR', {
          parent: 'hips',
          size: [1, 5, 3],
          pivot: [0.5, 5, 1],
          at: [0.5 + side, 0, 0.5],
        })
          .box(0, 1, 1, 0, 4, 1, 'skin')
          .box(0, 0, 0, 0, 0, 2, 'skinD');
      const t = l.part('torso', { parent: 'hips', size: [5, 6, 4], pivot: [2.5, 0, 2], at: [0.5, 0, 0.5] });
      t.box(1, 0, 1, 3, 1, 2, 'rag')
        .box(1, 2, 1, 3, 3, 3, 'skin')
        .box(0, 4, 1, 4, 5, 2, 'skin')
        .box(1, 4, 0, 3, 4, 0, 'skinD');
      const h = l.part('head', { parent: 'torso', size: [7, 6, 6], pivot: [3.5, 0, 2], at: [2.5, 5, 2] });
      h.box(1, 1, 0, 5, 5, 4, 'skin').box(2, 5, 1, 4, 5, 3, 'skinL').box(1, 0, 1, 5, 1, 5, 'skinD');
      h.box(1, 0, 5, 5, 1, 5, 'mouth').set(2, 1, 5, 'tooth').set(4, 1, 5, 'tooth').box(1, 0, 5, 5, 0, 5, 'skinD');
      h.box(1, 2, 5, 2, 3, 5, 'eye').box(4, 2, 5, 5, 3, 5, 'eye').set(2, 2, 5, 'pupil').set(4, 2, 5, 'pupil');
      h.box(1, 4, 5, 2, 4, 5, 'skinD').box(4, 4, 5, 5, 4, 5, 'skinD');
      h.box(0, 3, 2, 0, 5, 2, 'skin').box(6, 3, 2, 6, 5, 2, 'skin');
      for (const side of [-1, 1])
        l.part(side < 0 ? 'armL' : 'armR', {
          parent: 'torso',
          size: [2, 8, 2],
          pivot: [1, 7.5, 1],
          at: [2.5 + side * 3, 5, 1.5],
        })
          .box(0, 2, 0, 0, 7, 0, 'skin')
          .box(0, 0, 0, 1, 1, 1, 'skinD')
          .set(1, 0, 1, 'nail');
      addAnims(l, ANIMS, 0.5);
    });
  },
);
