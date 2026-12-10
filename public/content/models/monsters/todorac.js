// Todorac: obesenjacki demon sa konjskim nogama i kopitima (dolazi oko Todorovdana). Crvenkasto lice sa
// kezom i bradicom, uvijeni rogovi, zeleni plast sa kapuljacom i zlatnom kopcom, tanak rep sa cuperkom.
// Hoda poskakujuci kao konjic; napada udarcem rogovima.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, addAnims, mottle } from './kit.js';

const ANIMS = {
  idle: {
    dur: 1.3,
    keys: {
      hips: cyc({ y: 0 }, { y: -0.6 }),
      torso: cyc({ ry: -8, rx: 4 }, { ry: 8, rx: 6 }),
      head: cyc({ rz: -8, rx: -4 }, { rz: 8, rx: -2 }),
      armL: cyc({ rx: -10, rz: -28 }, { rx: -14, rz: -32 }),
      armR: cyc({ rx: -70, rz: 18, ry: -10 }, { rx: -85, rz: 12, ry: 10 }),
      tail: cyc({ rx: -40, ry: -25 }, { rx: -45, ry: 25 }),
      cloak: cyc({ rx: -6 }, { rx: -10 }),
    },
  },
  walk: {
    dur: 0.5,
    keys: {
      hips: cyc({ y: 0 }, { y: 1.8 }, { y: 0 }, { y: 1.8 }),
      legL: cyc({ rx: 36 }, { rx: -30 }),
      legR: cyc({ rx: -30 }, { rx: 36 }),
      torso: cyc({ rx: 8, ry: 8 }, { rx: 8, ry: -8 }),
      head: cyc({ rx: -6, rz: 5 }, { rx: -2, rz: -5 }),
      armL: cyc({ rx: -40, rz: -10 }, { rx: 25, rz: -10 }),
      armR: cyc({ rx: 25, rz: 10 }, { rx: -40, rz: 10 }),
      tail: cyc({ rx: -55, ry: 18 }, { rx: -55, ry: -18 }),
      cloak: cyc({ rx: -24 }, { rx: -34 }, { rx: -24 }, { rx: -34 }),
    },
  },
  attack: {
    dur: 0.65,
    loop: false,
    hit: 0.5,
    keys: {
      hips: [
        [0, { y: 0, z: 0 }],
        [0.3, { y: 1, z: -1.5 }],
        [0.5, { y: 0, z: 3 }],
        [1, { y: 0, z: 0 }],
      ],
      torso: [
        [0, { rx: 4 }],
        [0.3, { rx: -16 }],
        [0.5, { rx: 34 }],
        [1, { rx: 4 }],
      ],
      head: [
        [0, { rx: 0 }],
        [0.3, { rx: -20 }],
        [0.5, { rx: 30 }],
        [1, { rx: 0 }],
      ],
      armL: [
        [0, { rx: -10, rz: -28 }],
        [0.3, { rx: 30, rz: -50 }],
        [0.5, { rx: 50, rz: -20 }],
        [1, { rx: -10, rz: -28 }],
      ],
      armR: [
        [0, { rx: -10, rz: 28 }],
        [0.3, { rx: 30, rz: 50 }],
        [0.5, { rx: 50, rz: 20 }],
        [1, { rx: -10, rz: 28 }],
      ],
      legL: [
        [0.3, { rx: 20 }],
        [0.5, { rx: -30 }],
        [1, { rx: 0 }],
      ],
      legR: [
        [0.3, { rx: -10 }],
        [0.5, { rx: 30 }],
        [1, { rx: 0 }],
      ],
      tail: [
        [0, { rx: -40 }],
        [0.5, { rx: -80 }],
        [1, { rx: -40 }],
      ],
      cloak: [
        [0, { rx: -6 }],
        [0.5, { rx: -40 }],
        [1, { rx: -6 }],
      ],
    },
  },
};

export default model(
  'todorac',
  {
    voxel: 0.05,
    meta: { name: 'Todorac', group: 'monsters' },
    palette: {
      ...fam('skin', '#c95b49', 0.74, 1.22),
      ...fam('horn', '#f0e4c4', 0.8, 1.15),
      ...fam('cloak', '#2f6b58', 0.7, 1.35),
      ...fam('gold', '#f2c14e', 0.78, 1.2),
      ...fam('horse', '#7c4a2c', 0.7, 1.3),
      ...fam('hoof', '#2b2328', 0.8, 1.6),
      tuft: '#eadcc0',
      eye: '#ffe14a',
      pupil: '#1a0c0a',
      mouth: '#3a0c14',
      tooth: '#fff8e8',
      goatee: '#3a2018',
    },
  },
  m => {
    // ---- kukovi (konjsko krzno) i rep
    const hips = m.part('hips', { size: [10, 4, 8], pivot: [5, 0, 4], at: [0, 9, 0] });
    hips.box(0, 0, 0, 9, 3, 7, 'horse').box(0, 3, 0, 9, 3, 7, 'cloakD').box(4, 3, 7, 5, 3, 7, 'gold');
    const tail = m.part('tail', { parent: 'hips', size: [4, 11, 4], pivot: [2, 10, 2], at: [5, 2, 0] });
    tail.box(1, 3, 1, 2, 10, 2, 'horse').box(0, 0, 0, 3, 3, 3, 'goatee').set(1, 0, 1, 'horseD');
    // ---- konjske noge: jaka butina, skocni zglob unazad, cuperak iznad crnog kopita
    for (const side of [-1, 1]) {
      const leg = m.part(side < 0 ? 'legL' : 'legR', {
        parent: 'hips',
        size: [5, 9, 8],
        pivot: [2.5, 9, 3.5],
        at: [5 + side * 2.6, 0, 4],
      });
      // butina napred, skocni zglob pozadi, tanka cevanica, beli cuperak i crno kopito
      leg.box(0, 6, 2, 4, 8, 6, 'horse').box(1, 5, 1, 3, 6, 4, 'horse').box(1, 4, 0, 3, 5, 2, 'horse');
      leg.box(1, 2, 1, 3, 3, 2, 'horse').box(0, 2, 0, 4, 2, 3, 'tuft').set(0, 2, 0, null).set(4, 2, 3, null);
      leg.box(1, 0, 1, 3, 1, 4, 'hoof').box(1, 0, 4, 3, 0, 4, 'hoofD').box(1, 1, 1, 3, 1, 1, 'hoofD');
      leg.box(side < 0 ? 0 : 4, 6, 2, side < 0 ? 0 : 4, 8, 6, 'horseD').box(1, 4, 0, 3, 4, 0, 'horseD');
      mottle(leg, 'horse', 'horseD', 'horseL', 0.15);
    }
    // ---- trup: otvoren zeleni ogrtac preko crvenkastih grudi, zlatna kopca
    const torso = m.part('torso', { parent: 'hips', size: [12, 8, 8], pivot: [6, 0, 4], at: [5, 3.5, 4] });
    torso.box(1, 0, 1, 10, 7, 6, 'cloak').box(0, 5, 1, 11, 7, 6, 'cloak').box(1, 7, 1, 10, 7, 6, 'cloakL');
    torso
      .box(4, 0, 7, 7, 6, 7, 'skin')
      .box(5, 1, 7, 6, 4, 7, 'skinD')
      .box(3, 1, 7, 3, 6, 7, 'cloakL')
      .box(8, 1, 7, 8, 6, 7, 'cloakL');
    torso.box(4, 6, 7, 7, 6, 7, 'gold').set(5, 6, 7, 'goldL');
    torso.box(1, 0, 1, 10, 0, 6, 'gold');
    // ---- plast sa kapuljacom na ledjima
    const cloak = m.part('cloak', { parent: 'torso', size: [14, 16, 3], pivot: [7, 15, 2], at: [6, 7.5, 0.5] });
    for (let y = 0; y <= 13; y++) {
      const half = 6 + Math.round((13 - y) * 0.1);
      cloak.box(7 - half, y, 1, 6 + half, y, 1, 'cloak').box(7 - half, y, 2, 6 + half, y, 2, 'cloakD');
    }
    for (let x = 1; x < 14; x += 3) cloak.box(x, 0, 1, x, 1, 2, null);
    cloak.box(3, 12, 0, 10, 15, 1, 'cloakD').box(4, 13, 0, 9, 15, 0, 'cloak').box(4, 15, 0, 9, 15, 1, 'cloakL');
    // ---- glava: lice sa kezom, zute oci, bradica, siljate usi, uvijeni rogovi
    const head = m.part('head', { parent: 'torso', size: [14, 12, 10], pivot: [7, 0, 5], at: [6, 7.5, 4] });
    head.box(3, 1, 1, 10, 8, 8, 'skin').box(4, 0, 2, 9, 0, 7, 'skinD').box(4, 8, 2, 9, 8, 7, 'skinL');
    head.paint(10, 1, 1, 10, 8, 8, 'skinD');
    head.box(4, 5, 9, 5, 5, 9, 'eye').box(8, 5, 9, 9, 5, 9, 'eye').set(5, 5, 9, 'pupil').set(8, 5, 9, 'pupil');
    head.box(4, 6, 9, 5, 6, 9, 'skinD').set(6, 6, 9, 'skinD').set(7, 6, 9, 'skinD').box(8, 6, 9, 9, 6, 9, 'skinD');
    head.set(3, 7, 9, 'skinD').set(10, 7, 9, 'skinD');
    head.box(4, 2, 9, 9, 3, 9, 'mouth').box(4, 3, 9, 9, 3, 9, 'tooth').set(3, 3, 9, 'mouth').set(10, 3, 9, 'mouth');
    head.set(6, 3, 9, 'mouth').set(6, 4, 9, 'skinD').set(7, 4, 9, 'skinD');
    head.box(6, 0, 9, 7, 1, 9, 'goatee').box(6, 0, 8, 7, 0, 8, 'goatee');
    head.box(1, 4, 4, 2, 5, 5, 'skin').set(0, 5, 4, 'skin').box(11, 4, 4, 12, 5, 5, 'skin').set(13, 5, 4, 'skin');
    for (const s of [0, 1]) {
      const X = x => (s ? 13 - x : x);
      head
        .box(X(3), 8, 3, X(4), 9, 5, 'horn')
        .box(X(2), 9, 3, X(2), 10, 4, 'horn')
        .box(X(1), 10, 3, X(1), 11, 4, 'horn');
      head.set(X(0), 11, 3, 'hornD').set(X(1), 11, 4, 'hornL').set(X(3), 9, 5, 'hornD');
    }
    // ---- ruke: rukavi ogrtaca, tanke saka sa dugim prstima
    for (const side of [-1, 1]) {
      const arm = m.part(side < 0 ? 'armL' : 'armR', {
        parent: 'torso',
        size: [4, 12, 4],
        pivot: [2, 11, 2],
        at: [6 + side * 6.8, 7, 4],
      });
      arm
        .box(0, 4, 0, 3, 11, 3, 'cloak')
        .box(0, 4, 0, 3, 4, 3, 'cloakL')
        .box(side < 0 ? 0 : 3, 5, 0, side < 0 ? 0 : 3, 11, 3, 'cloakD');
      arm.box(1, 2, 1, 2, 3, 2, 'skin').box(0, 1, 0, 3, 2, 3, 'skin');
      for (const x of [0, 2, 3]) arm.set(x, 0, 3, 'skinD');
    }
    addAnims(m, ANIMS);

    // ---- horda: plast i rep su deo trupa
    m.lod('horde', { voxel: 0.1 }, l => {
      l.part('hips', { size: [1, 1, 1], pivot: [0.5, 0, 0.5], at: [0, 5, 0] });
      for (const side of [-1, 1])
        l.part(side < 0 ? 'legL' : 'legR', {
          parent: 'hips',
          size: [2, 5, 4],
          pivot: [1, 5, 2],
          at: [0.5 + side * 1.3, 0, 0.5],
        })
          .box(0, 3, 1, 1, 4, 2, 'horse')
          .box(0, 1, 0, 1, 2, 0, 'horse')
          .box(0, 0, 0, 1, 0, 1, 'hoof');
      const t = l.part('torso', { parent: 'hips', size: [7, 6, 5], pivot: [3.5, 1, 2.5], at: [0.5, 0, 0.5] });
      t.box(1, 0, 1, 5, 4, 3, 'cloak')
        .box(0, 3, 1, 6, 4, 3, 'cloak')
        .paint(3, 1, 3, 3, 3, 3, 'skin')
        .set(3, 4, 3, 'gold');
      t.box(1, 0, 0, 5, 4, 0, 'cloakD').box(3, 0, 0, 3, 1, 0, 'goatee');
      const h = l.part('head', { parent: 'torso', size: [7, 6, 5], pivot: [3.5, 0, 2.5], at: [3.5, 4, 2.5] });
      h.box(1, 0, 0, 5, 3, 3, 'skin')
        .paint(2, 2, 3, 2, 2, 3, 'eye')
        .paint(4, 2, 3, 4, 2, 3, 'eye')
        .paint(2, 1, 3, 4, 1, 3, 'tooth');
      h.box(1, 4, 1, 1, 4, 2, 'horn')
        .box(0, 5, 1, 0, 5, 1, 'hornD')
        .box(5, 4, 1, 5, 4, 2, 'horn')
        .box(6, 5, 1, 6, 5, 1, 'hornD');
      h.set(3, 0, 4, 'goatee');
      for (const side of [-1, 1])
        l.part(side < 0 ? 'armL' : 'armR', {
          parent: 'torso',
          size: [1, 6, 2],
          pivot: [0.5, 5.5, 1],
          at: [3.5 + side * 3.5, 4, 2.5],
        })
          .box(0, 1, 0, 0, 5, 1, 'cloak')
          .box(0, 0, 0, 0, 0, 1, 'skin');
      addAnims(l, ANIMS, 0.5);
    });
  },
);
