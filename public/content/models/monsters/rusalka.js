// Rusalka: bleda vodena vila duge zelene kose sa lokvanjem, u haljini od vodenog bilja koja se zavrsava
// iscepanim travama. Lebdi malo iznad tla (bez nogu); napada pesmom i talasom vode iz ruku.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, addAnims, noise } from './kit.js';

const ANIMS = {
  idle: {
    dur: 2,
    keys: {
      dress: cyc({ y: 0, rz: -2 }, { y: 1.2, rz: 2 }),
      torso: cyc({ rz: 2 }, { rz: -2 }),
      head: cyc({ rz: -5, rx: 4 }, { rz: 5, rx: 2 }),
      hair: cyc({ rx: 6, rz: 2 }, { rx: 12, rz: -2 }),
      armL: cyc({ rx: -8, rz: -16 }, { rx: -12, rz: -24 }),
      armR: cyc({ rx: -40, rz: 22 }, { rx: -52, rz: 14 }),
    },
  },
  // klizi napred, kosa i ruke vijore unazad
  walk: {
    dur: 1,
    keys: {
      dress: cyc({ y: 0.6, rx: 8 }, { y: 1.6, rx: 10 }),
      torso: cyc({ ry: 6 }, { ry: -6 }),
      head: cyc({ rx: -4 }, { rx: -2 }),
      hair: cyc({ rx: 26 }, { rx: 34 }),
      armL: cyc({ rx: 24, rz: -18 }, { rx: 32, rz: -24 }),
      armR: cyc({ rx: 32, rz: 24 }, { rx: 24, rz: 18 }),
    },
  },
  attack: {
    dur: 0.8,
    loop: false,
    hit: 0.55,
    keys: {
      dress: [
        [0, { y: 0 }],
        [0.35, { y: 2.5 }],
        [0.55, { y: 0.5, z: 1 }],
        [1, { y: 0 }],
      ],
      torso: [
        [0, { rx: 0 }],
        [0.35, { rx: -14 }],
        [0.55, { rx: 16 }],
        [1, { rx: 0 }],
      ],
      head: [
        [0, { rx: 2 }],
        [0.35, { rx: -22 }],
        [0.55, { rx: 6 }],
        [1, { rx: 2 }],
      ],
      hair: [
        [0, { rx: 8 }],
        [0.35, { rx: 4 }],
        [0.55, { rx: 38 }],
        [1, { rx: 8 }],
      ],
      armL: [
        [0, { rx: -10, rz: -18 }],
        [0.35, { rx: -165, rz: -20 }],
        [0.55, { rx: -75, rz: 8 }],
        [1, { rx: -10, rz: -18 }],
      ],
      armR: [
        [0, { rx: -10, rz: 18 }],
        [0.35, { rx: -165, rz: 20 }],
        [0.55, { rx: -75, rz: -8 }],
        [1, { rx: -10, rz: 18 }],
      ],
    },
  },
};

export default model(
  'rusalka',
  {
    voxel: 0.05,
    meta: { name: 'Rusalka', group: 'monsters' },
    palette: {
      ...fam('skin', '#e6eff1', 0.8, 1.12),
      ...fam('hair', '#3fa070', 0.7, 1.3),
      ...fam('dress', '#2f8082', 0.72, 1.3),
      ...fam('weed', '#5aa648', 0.72, 1.3),
      ...fam('lily', '#f6b6d0', 0.82, 1.15),
      ...fam('drop', '#8fdcff', 0.8, 1.25),
      lilyC: '#ffe36a',
      eye: '#2ad0e0',
      pupil: '#123040',
      white: '#ffffff',
      lips: '#a0609a',
    },
  },
  m => {
    // ---- haljina: zvono od vodenog bilja, dole iscepane trave (lebdi voxel iznad tla)
    const dress = m.part('dress', { size: [14, 14, 13], pivot: [7, 0, 6.5], at: [0, 1, 0] });
    for (let y = 0; y < 14; y++) dress.cylinder('y', 7, 6.5, 6.6 - y * 0.24, y, y, y < 3 ? 'weed' : 'dress');
    for (let z = 0; z < 13; z++)
      for (let x = 0; x < 14; x++) {
        const n = noise(x, 0, z);
        if (n < 0.4) dress.set(x, 0, z, null);
        if (n < 0.15) dress.set(x, 1, z, null);
      }
    // trake trave uz haljinu i kapi vode
    for (let a = 0; a < 10; a++) {
      const ang = (a / 10) * Math.PI * 2;
      for (let y = 2; y < 11 - (a % 3) * 2; y++) {
        const r = 6.6 - y * 0.24 - 0.3,
          x = Math.round(7 + Math.cos(ang + y * 0.08) * r - 0.5),
          z = Math.round(6.5 + Math.sin(ang + y * 0.08) * r - 0.5);
        dress.paint(x, y, z, x, y, z, a % 2 ? 'weedD' : 'weedL');
      }
    }
    dress.paint(0, 12, 0, 13, 13, 12, 'weedL', 'dress');
    for (const [x, y, z] of [
      [2, 5, 9],
      [11, 7, 8],
      [5, 3, 12],
      [9, 9, 11],
    ])
      dress.paint(x, y, z, x, y, z, 'drop');
    dress.paint(0, 3, 0, 13, 5, 12, 'dressD', 'dress');
    // ---- trup: steznik, gola ramena, niska bisera
    const torso = m.part('torso', { parent: 'dress', size: [10, 8, 7], pivot: [5, 0, 3.5], at: [7, 13.5, 6.5] });
    torso.box(2, 0, 1, 7, 4, 5, 'dress').box(1, 4, 1, 8, 5, 5, 'dress').box(2, 5, 6, 7, 5, 6, 'weedL');
    torso.box(1, 6, 2, 8, 7, 4, 'skin').box(3, 5, 5, 6, 5, 5, 'skin').box(2, 6, 5, 7, 6, 5, 'skin');
    torso.box(3, 6, 5, 6, 6, 5, 'dropL').set(4, 5, 6, 'drop').set(5, 5, 6, 'drop');
    torso.box(2, 0, 1, 7, 0, 5, 'weed');
    torso
      .box(1, 1, 5, 1, 7, 6, 'hair')
      .box(8, 1, 5, 8, 7, 6, 'hair')
      .box(1, 1, 6, 1, 7, 6, 'hairL')
      .box(8, 1, 6, 8, 7, 6, 'hairL'); // pramenovi preko ramena
    torso.paint(2, 1, 1, 2, 5, 5, 'dressD').paint(7, 1, 1, 7, 5, 5, 'dressD');
    // ---- glava: bledo lice, velike tirkizne oci, siske, lokvanj u kosi
    const head = m.part('head', { parent: 'torso', size: [12, 12, 10], pivot: [6, 0, 5], at: [5, 7.5, 3.5] });
    head.box(1, 3, 1, 10, 10, 8, 'hair').box(1, 0, 1, 10, 9, 3, 'hair');
    head
      .box(1, 10, 1, 1, 10, 8, null)
      .box(10, 10, 1, 10, 10, 8, null)
      .box(1, 10, 1, 10, 10, 1, null)
      .box(1, 10, 8, 10, 10, 8, null);
    head.paint(5, 10, 2, 5, 10, 7, 'hairD').paint(3, 10, 2, 3, 10, 7, 'hairL').paint(8, 10, 2, 8, 10, 7, 'hairL');
    head.box(1, 0, 4, 1, 8, 7, 'hair').box(10, 0, 4, 10, 8, 7, 'hair');
    head.box(2, 0, 3, 9, 7, 9, 'skin').box(3, 0, 9, 8, 0, 9, 'skinD');
    head.box(2, 8, 9, 9, 8, 9, 'hair').box(2, 7, 9, 3, 7, 9, 'hair').box(6, 7, 9, 7, 7, 9, 'hair').set(9, 7, 9, 'hair');
    head
      .box(3, 3, 9, 4, 5, 9, 'eye')
      .box(7, 3, 9, 8, 5, 9, 'eye')
      .box(4, 3, 9, 4, 4, 9, 'pupil')
      .box(7, 3, 9, 7, 4, 9, 'pupil');
    head.set(3, 5, 9, 'white').set(8, 5, 9, 'white');
    head.box(5, 1, 9, 6, 1, 9, 'lips').set(2, 2, 9, 'lily').set(9, 2, 9, 'lily');
    // lokvanj na temenu: latice, zuta sredina, list
    head.box(2, 11, 4, 4, 11, 6, 'lily').set(3, 11, 5, 'lilyC').set(2, 11, 4, 'lilyL').set(4, 11, 6, 'lilyL');
    head.box(1, 10, 3, 4, 10, 7, 'weed').set(0, 9, 5, 'weedL');
    // ---- duga kosa iza glave (poseban deo, vijori)
    const hair = m.part('hair', { parent: 'head', size: [12, 18, 4], pivot: [6, 17, 3], at: [6, 9, 1.5] });
    for (let y = 0; y < 18; y++) {
      const half = 5 - Math.round(Math.max(0, 6 - y) * 0.4);
      hair.box(6 - half, y, 0, 5 + half, y, 2, 'hair');
    }
    for (let x = 0; x < 12; x++) {
      const end = Math.floor(noise(x, 3, 1) * 4);
      hair.box(x, 0, 0, x, end, 2, null);
      if (x % 3 === 0) hair.paint(x, 0, 0, x, 17, 2, 'hairL');
      if (x % 3 === 2) hair.paint(x, 0, 0, x, 17, 0, 'hairD');
    }
    hair.paint(2, 9, 2, 3, 10, 2, 'weed').paint(8, 5, 2, 8, 6, 2, 'weed').paint(5, 12, 0, 5, 12, 0, 'drop');
    // ---- tanke bele ruke sa narukvicom od trave
    for (const side of [-1, 1]) {
      const arm = m.part(side < 0 ? 'armL' : 'armR', {
        parent: 'torso',
        size: [2, 12, 2],
        pivot: [1, 11, 1],
        at: [5 + side * 4.6, 7, 3.5],
      });
      arm.box(0, 1, 0, 1, 11, 1, 'skin').box(side < 0 ? 0 : 1, 1, 0, side < 0 ? 0 : 1, 11, 1, 'skinD');
      arm.box(0, 4, 0, 1, 4, 1, 'weed').box(0, 0, 0, 1, 1, 1, 'skin');
    }
    addAnims(m, ANIMS);

    // ---- horda: kosa je deo glave
    m.lod('horde', { voxel: 0.1 }, l => {
      const d = l.part('dress', { size: [7, 7, 7], pivot: [3.5, 0, 3.5], at: [0, 0.5, 0] });
      for (let y = 0; y < 7; y++) d.cylinder('y', 3.5, 3.5, 3.1 - y * 0.27, y, y, y < 2 ? 'weed' : 'dress');
      const t = l.part('torso', { parent: 'dress', size: [5, 4, 4], pivot: [2.5, 0, 2], at: [3.5, 7, 3.5] });
      t.box(1, 0, 1, 3, 2, 2, 'dress').box(0, 3, 1, 4, 3, 2, 'skin').set(2, 2, 3, 'drop');
      const h = l.part('head', { parent: 'torso', size: [6, 9, 5], pivot: [3, 4, 2.5], at: [2.5, 4, 2] });
      h.box(0, 4, 0, 4, 8, 3, 'hair').box(1, 4, 4, 3, 7, 4, 'skin').box(1, 8, 4, 3, 8, 4, 'hair');
      h.paint(1, 5, 4, 1, 6, 4, 'eye').paint(3, 5, 4, 3, 6, 4, 'eye').set(1, 8, 2, 'lily');
      h.box(1, 0, 0, 3, 3, 0, 'hair').paint(2, 0, 0, 2, 3, 0, 'hairL');
      for (const side of [-1, 1])
        l.part(side < 0 ? 'armL' : 'armR', {
          parent: 'torso',
          size: [1, 6, 1],
          pivot: [0.5, 5.5, 0.5],
          at: [2.5 + side * 2.5, 3.5, 2],
        })
          .box(0, 0, 0, 0, 5, 0, 'skin')
          .set(0, 2, 0, 'weed');
      addAnims(l, ANIMS, 0.5);
    });
  },
);
