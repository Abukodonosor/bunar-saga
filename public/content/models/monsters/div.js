// Oklopni div: super-cudoviste, div ~40 voxela u gvozdenim plocama sa zakivcima, kofa-sleme sa prorezom kroz
// koji svetle oci, ispod kljove, ogromni napramenici i veliki cekic na ramenu. Hoda tesko; udara odozgo.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, addAnims, mottle } from './kit.js';

const ANIMS = {
  idle: {
    dur: 1.8,
    keys: {
      hips: cyc({ y: 0 }, { y: -0.6 }),
      torso: cyc({ rx: 4 }, { rx: 7 }),
      head: cyc({ rx: 0, ry: -8 }, { rx: 3, ry: 8 }),
      armL: cyc({ rx: -6, rz: -10 }, { rx: -12, rz: -13 }),
      armR: cyc({ rx: -48, rz: 10 }, { rx: -54, rz: 12 }),
      hammer: cyc({ rx: -80 }, { rx: -76 }),
    },
  },
  walk: {
    dur: 0.9,
    keys: {
      hips: cyc({ y: 0 }, { y: 1.6 }, { y: 0 }, { y: 1.6 }),
      legL: cyc({ rx: 22 }, { rx: -22 }),
      legR: cyc({ rx: -22 }, { rx: 22 }),
      torso: cyc({ rx: 8, ry: 6, rz: -2 }, { rx: 8, ry: -6, rz: 2 }),
      head: cyc({ rx: -2 }, { rx: 2 }, { rx: -2 }, { rx: 2 }),
      armL: cyc({ rx: -24, rz: -10 }, { rx: 18, rz: -10 }),
      armR: cyc({ rx: -46, rz: 10 }, { rx: -54, rz: 10 }),
      hammer: cyc({ rx: -80 }, { rx: -74 }),
    },
  },
  attack: {
    dur: 1,
    loop: false,
    hit: 0.6,
    keys: {
      hips: [
        [0, { y: 0 }],
        [0.4, { y: 1.2 }],
        [0.6, { y: -2 }],
        [1, { y: 0 }],
      ],
      torso: [
        [0, { rx: 5, ry: 0 }],
        [0.4, { rx: -16, ry: 18 }],
        [0.6, { rx: 30, ry: -6 }],
        [1, { rx: 5, ry: 0 }],
      ],
      head: [
        [0, { rx: 0 }],
        [0.4, { rx: -14 }],
        [0.6, { rx: 8 }],
        [1, { rx: 0 }],
      ],
      armR: [
        [0, { rx: -50 }],
        [0.4, { rx: -175, rz: 6 }],
        [0.6, { rx: -50, rz: -6 }],
        [1, { rx: -50 }],
      ],
      hammer: [
        [0, { rx: -78 }],
        [0.4, { rx: -40 }],
        [0.6, { rx: 30 }],
        [1, { rx: -78 }],
      ],
      armL: [
        [0, { rx: -8 }],
        [0.4, { rx: -40, rz: -35 }],
        [0.6, { rx: 25, rz: -12 }],
        [1, { rx: -8 }],
      ],
      legL: [
        [0.4, { rx: -8 }],
        [0.6, { rx: -22 }],
        [1, { rx: 0 }],
      ],
      legR: [
        [0.4, { rx: 8 }],
        [0.6, { rx: 18 }],
        [1, { rx: 0 }],
      ],
    },
  },
};

// Zakivci u redu (svetle tacke na ploci).
const rivets = (p, pts) => pts.forEach(([x, y, z]) => p.set(x, y, z, 'rivet'));

export default model(
  'div',
  {
    voxel: 0.065,
    meta: { name: 'Oklopni div', group: 'monsters', super: true },
    palette: {
      ...fam('skin', '#c08a62', 0.74, 1.2),
      ...fam('iron', '#7d8794', 0.68, 1.35),
      ...fam('gold', '#f2c14e', 0.76, 1.2),
      ...fam('cloth', '#a8322a', 0.72, 1.25),
      ...fam('leather', '#5a3a24', 0.72, 1.3),
      ...fam('wood', '#6b4a2b', 0.72, 1.25),
      rivet: '#e4eaf0',
      slit: '#1a1218',
      eye: '#ff8a2a',
      eyeL: '#ffe07a',
      tusk: '#f4ecd6',
      mouth: '#3a1410',
    },
  },
  m => {
    // ---- kukovi: kozni pojas sa gvozdenom trakom i zlatnom kopcom, crvene platnene kecelje
    const hips = m.part('hips', { size: [18, 7, 12], pivot: [9, 0, 6], at: [0, 12, 0] });
    hips.box(1, 1, 1, 16, 5, 10, 'leather').box(0, 3, 0, 17, 5, 11, 'iron').box(0, 5, 0, 17, 5, 11, 'ironL');
    hips.box(7, 2, 11, 10, 6, 11, 'gold').box(8, 3, 11, 9, 5, 11, 'goldD');
    hips.box(5, 0, 11, 12, 3, 11, 'cloth').box(5, 0, 11, 12, 0, 11, 'clothD').box(4, 0, 0, 13, 3, 0, 'cloth');
    rivets(hips, [
      [2, 4, 11],
      [5, 4, 11],
      [12, 4, 11],
      [15, 4, 11],
      [0, 4, 3],
      [0, 4, 8],
      [17, 4, 3],
      [17, 4, 8],
    ]);
    // ---- noge: debele butine, gvozdeni stitnici za kolena i cevanice, oklopljena stopala
    for (const side of [-1, 1]) {
      const leg = m.part(side < 0 ? 'legL' : 'legR', {
        parent: 'hips',
        size: [8, 13, 10],
        pivot: [4, 12, 5],
        at: [9 + side * 5, 0, 6],
      });
      leg.box(1, 7, 1, 6, 12, 8, 'skin').box(side < 0 ? 1 : 6, 7, 1, side < 0 ? 1 : 6, 12, 8, 'skinD');
      leg.box(1, 2, 1, 6, 6, 8, 'iron').box(1, 6, 1, 6, 6, 8, 'ironL').box(2, 3, 9, 5, 5, 9, 'iron');
      leg.box(1, 7, 8, 6, 8, 9, 'iron').box(2, 9, 9, 5, 9, 9, 'ironL');
      leg.box(0, 0, 0, 7, 1, 9, 'ironD').box(1, 0, 9, 6, 1, 9, 'iron').box(1, 2, 0, 6, 2, 8, 'leather');
      rivets(leg, [
        [2, 4, 9],
        [5, 4, 9],
        [3, 8, 9],
      ]);
    }
    // ---- trup: ogromne grudi u tri reda ploca sa zakivcima, golo grlo, ogromni napramenici
    const torso = m.part('torso', { parent: 'hips', size: [26, 17, 14], pivot: [13, 0, 7], at: [9, 5, 6] });
    torso.box(4, 0, 2, 21, 13, 11, 'skin').box(2, 7, 2, 23, 13, 11, 'skin');
    mottle(torso, 'skin', 'skinD', null, 0.08);
    for (const [y0, y1] of [
      [0, 3],
      [4, 7],
      [8, 11],
    ]) {
      const inset = y0 === 0 ? 5 : 4;
      torso.box(inset, y0, 12, 25 - inset, y1, 12, 'iron').box(inset, y1, 12, 25 - inset, y1, 12, 'ironL');
      for (let x = inset + 1; x < 25 - inset; x += 4) torso.set(x, y0 + 1, 12, 'rivet');
    }
    torso.box(11, 0, 13, 14, 11, 13, 'gold').box(12, 1, 13, 13, 10, 13, 'goldD'); // zlatna sredisnja traka
    torso.box(9, 12, 3, 16, 13, 10, 'skin');
    for (const s of [0, 1]) {
      const x0 = s ? 18 : 0,
        x1 = s ? 25 : 7;
      torso.box(x0, 10, 2, x1, 14, 11, 'iron').box(x0, 14, 2, x1, 14, 11, 'ironL').box(x0, 10, 2, x1, 10, 11, 'gold');
      torso.box(x0 + 2, 15, 5, x1 - 2, 15, 8, 'ironL');
      torso.set(s ? 22 : 3, 15, 6, 'rivet').set(s ? 21 : 4, 15, 7, 'rivet');
      rivets(torso, [
        [s ? 25 : 0, 12, 4],
        [s ? 25 : 0, 12, 9],
        [s ? 21 : 4, 12, 11],
      ]);
    }
    // ---- glava: kofa-sleme sa prorezom, oci svetle; ispod vilica sa kljovama
    const head = m.part('head', { parent: 'torso', size: [14, 13, 13], pivot: [7, 0, 6.5], at: [13, 12, 6.5] });
    head.box(3, 0, 3, 10, 4, 10, 'skin').box(3, 0, 3, 10, 0, 10, 'skinD').box(4, 2, 11, 9, 2, 11, 'mouth');
    head.box(4, 1, 11, 9, 1, 11, 'skin').box(4, 3, 11, 9, 3, 11, 'skin');
    head.box(4, 1, 11, 4, 5, 11, 'tusk').box(9, 1, 11, 9, 5, 11, 'tusk').set(4, 5, 12, 'tusk').set(9, 5, 12, 'tusk');
    head.box(2, 4, 2, 11, 11, 11, 'iron').box(3, 12, 3, 10, 12, 10, 'ironL').box(2, 4, 2, 11, 4, 11, 'ironD');
    head.box(2, 7, 12, 11, 8, 12, 'slit').box(3, 8, 12, 4, 8, 12, 'eye').box(9, 8, 12, 10, 8, 12, 'eye');
    head.set(3, 7, 12, 'eyeL').set(10, 7, 12, 'eyeL');
    head.box(2, 9, 12, 11, 11, 12, 'iron').box(2, 5, 12, 11, 6, 12, 'iron').box(6, 5, 12, 7, 11, 12, 'gold');
    head.box(2, 11, 12, 11, 11, 12, 'ironL');
    rivets(head, [
      [3, 10, 12],
      [10, 10, 12],
      [3, 5, 12],
      [10, 5, 12],
    ]);
    // kratki rogovi od kosti
    for (const s of [0, 1]) {
      const X = x => (s ? 13 - x : x);
      head.box(X(1), 9, 6, X(1), 10, 7, 'tusk').box(X(0), 10, 6, X(0), 12, 7, 'tusk').set(X(0), 12, 6, 'skinD');
    }
    // ---- ruke: misicave nadlaktice, gvozdene narukvice, pesnice
    for (const side of [-1, 1]) {
      const arm = m.part(side < 0 ? 'armL' : 'armR', {
        parent: 'torso',
        size: [9, 17, 9],
        pivot: [4.5, 15.5, 4.5],
        at: [13 + side * 15.5, 13, 7],
      });
      arm.box(1, 9, 1, 7, 16, 7, 'skin').box(side < 0 ? 1 : 7, 9, 1, side < 0 ? 1 : 7, 16, 7, 'skinD');
      arm.box(0, 3, 0, 8, 8, 8, 'iron').box(0, 8, 0, 8, 8, 8, 'ironL').box(0, 3, 0, 8, 3, 8, 'ironL');
      arm.box(1, 0, 1, 7, 2, 7, 'skin').box(1, 0, 7, 7, 2, 7, 'skinD').box(2, 2, 7, 6, 2, 7, 'skinL');
      rivets(arm, [
        [2, 5, 8],
        [6, 5, 8],
        [4, 6, 8],
      ]);
    }
    // ---- cekic: drska sa koznim drzacem, gvozdena glava sa zlatnim pojasem
    const hammer = m.part('hammer', { parent: 'armR', size: [12, 13, 30], pivot: [6, 6.5, 4], at: [4.5, 1, 4.5] });
    hammer.cylinder('z', 6, 6.5, 1.2, 0, 21, 'wood').box(5, 6, 0, 5, 6, 21, 'woodD');
    hammer.cylinder('z', 6, 6.5, 1.6, 2, 6, 'leather').cylinder('z', 6, 6.5, 1.6, 19, 21, 'gold');
    hammer.box(3, 1, 21, 9, 11, 27, 'iron').box(3, 1, 21, 9, 1, 27, 'ironL').box(3, 11, 21, 9, 11, 27, 'ironL');
    hammer.box(2, 5, 20, 10, 7, 28, 'gold').box(2, 6, 20, 10, 6, 28, 'goldD');
    hammer.paint(3, 2, 21, 3, 10, 27, 'ironD');
    rivets(hammer, [
      [9, 3, 24],
      [9, 9, 24],
      [6, 3, 27],
      [6, 9, 27],
    ]);
    addAnims(m, ANIMS);

    // ---- horda: cekic je deo desne ruke (stoji uspravno, kao na ramenu)
    m.lod('horde', { voxel: 0.13 }, l => {
      l.part('hips', { size: [1, 1, 1], pivot: [0.5, 0, 0.5], at: [0, 6, 0] });
      for (const side of [-1, 1])
        l.part(side < 0 ? 'legL' : 'legR', {
          parent: 'hips',
          size: [3, 6, 4],
          pivot: [1.5, 6, 2],
          at: [0.5 + side * 2.3, 0, 0.5],
        })
          .box(0, 1, 0, 2, 5, 2, 'skin')
          .paint(0, 1, 0, 2, 2, 2, 'iron')
          .box(0, 0, 0, 2, 0, 3, 'ironD');
      const t = l.part('torso', { parent: 'hips', size: [13, 9, 6], pivot: [6.5, 0, 3], at: [0.5, 0, 0.5] });
      t.box(2, 0, 1, 10, 6, 4, 'skin')
        .paint(2, 0, 1, 10, 0, 4, 'leather')
        .paint(3, 1, 4, 9, 5, 4, 'iron')
        .paint(6, 1, 4, 6, 5, 4, 'gold');
      t.box(0, 5, 1, 3, 7, 4, 'iron').box(9, 5, 1, 12, 7, 4, 'iron').paint(0, 5, 1, 12, 5, 4, 'gold');
      const h = l.part('head', { parent: 'torso', size: [6, 6, 6], pivot: [3, 0, 3], at: [6.5, 6, 3] });
      h.box(1, 0, 1, 4, 4, 4, 'iron')
        .paint(1, 0, 1, 4, 1, 4, 'skin')
        .paint(1, 3, 4, 4, 3, 4, 'slit')
        .set(1, 3, 4, 'eye')
        .set(4, 3, 4, 'eye');
      h.set(1, 2, 5, 'tusk').set(4, 2, 5, 'tusk').set(0, 4, 2, 'tusk').set(5, 4, 2, 'tusk');
      l.part('armL', { parent: 'torso', size: [3, 9, 3], pivot: [1.5, 8, 1.5], at: [-1, 7, 3] })
        .box(0, 0, 0, 2, 7, 2, 'skin')
        .paint(0, 2, 0, 2, 4, 2, 'iron');
      // cekic: drska uz ruku navise, glava iznad ramena (kao na ramenu punog modela)
      l.part('armR', { parent: 'torso', size: [3, 15, 6], pivot: [1.5, 8, 1.5], at: [14, 7, 3] })
        .box(0, 0, 0, 2, 7, 2, 'skin')
        .paint(0, 2, 0, 2, 4, 2, 'iron')
        .box(1, 1, 3, 1, 10, 3, 'wood')
        .box(0, 11, 2, 2, 14, 5, 'iron')
        .paint(0, 12, 2, 2, 12, 5, 'gold');
      addAnims(l, ANIMS, 0.5);
    });
  },
);
