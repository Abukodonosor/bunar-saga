// Psoglav: covek sa psecom glavom i jednim okom na celu (kao u predanjima), gvozdenim zubima i ostacima
// oklopa (napramenik, plocica na grudima, stitnici). Nosi toljagu sa gvozdenim ekserima i udara odozgo.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, addAnims, mottle } from './kit.js';

const ANIMS = {
  idle: {
    dur: 1.5,
    keys: {
      hips: cyc({ y: 0 }, { y: -0.5 }),
      torso: cyc({ rx: 8 }, { rx: 12 }),
      head: cyc({ rx: -6, ry: -10 }, { rx: -2, ry: 10 }),
      jaw: cyc({ rx: 2 }, { rx: 10 }),
      armL: cyc({ rx: -8, rz: -8 }, { rx: -14, rz: -11 }),
      armR: cyc({ rx: -24, rz: 8 }, { rx: -30, rz: 10 }),
      club: cyc({ rx: -70 }, { rx: -64 }),
    },
  },
  walk: {
    dur: 0.62,
    keys: {
      hips: cyc({ y: 0 }, { y: 1.2 }, { y: 0 }, { y: 1.2 }),
      legL: cyc({ rx: 30 }, { rx: -30 }),
      legR: cyc({ rx: -30 }, { rx: 30 }),
      torso: cyc({ rx: 12, ry: 7 }, { rx: 12, ry: -7 }),
      head: cyc({ rx: -6 }, { rx: -10 }, { rx: -6 }, { rx: -10 }),
      jaw: cyc({ rx: 4 }, { rx: 12 }),
      armL: cyc({ rx: -34, rz: -8 }, { rx: 26, rz: -8 }),
      armR: cyc({ rx: -10, rz: 8 }, { rx: -40, rz: 8 }),
      club: cyc({ rx: -66 }, { rx: -58 }),
    },
  },
  attack: {
    dur: 0.7,
    loop: false,
    hit: 0.6,
    keys: {
      hips: [
        [0, { y: 0 }],
        [0.4, { y: 0.8 }],
        [0.6, { y: -1.2 }],
        [1, { y: 0 }],
      ],
      torso: [
        [0, { rx: 10, ry: 0 }],
        [0.4, { rx: -14, ry: 20 }],
        [0.6, { rx: 30, ry: -10 }],
        [1, { rx: 10, ry: 0 }],
      ],
      head: [
        [0, { rx: -4 }],
        [0.4, { rx: -18 }],
        [0.6, { rx: 4 }],
        [1, { rx: -4 }],
      ],
      jaw: [
        [0, { rx: 4 }],
        [0.4, { rx: 30 }],
        [0.7, { rx: 20 }],
        [1, { rx: 4 }],
      ],
      armR: [
        [0, { rx: -26 }],
        [0.4, { rx: -185, rz: 8 }],
        [0.6, { rx: -30, rz: -8 }],
        [1, { rx: -26 }],
      ],
      club: [
        [0, { rx: -68 }],
        [0.4, { rx: -20 }],
        [0.6, { rx: 15 }],
        [1, { rx: -68 }],
      ],
      armL: [
        [0, { rx: -10 }],
        [0.4, { rx: -50, rz: -30 }],
        [0.6, { rx: 20, rz: -12 }],
        [1, { rx: -10 }],
      ],
      legL: [
        [0.4, { rx: -10 }],
        [0.6, { rx: -26 }],
        [1, { rx: 0 }],
      ],
      legR: [
        [0.4, { rx: 10 }],
        [0.6, { rx: 22 }],
        [1, { rx: 0 }],
      ],
    },
  },
};

export default model(
  'psoglav',
  {
    voxel: 0.05,
    meta: { name: 'Psoglav', group: 'monsters' },
    palette: {
      ...fam('fur', '#9c6a3c', 0.7, 1.28),
      ...fam('muzzle', '#e2c39c', 0.82, 1.15),
      ...fam('iron', '#8f98a4', 0.7, 1.35),
      ...fam('leather', '#5e3d26', 0.72, 1.3),
      ...fam('wood', '#7a5230', 0.72, 1.25),
      rust: '#b0602e',
      eye: '#ff8a1e',
      eyeL: '#fff3c4',
      pupil: '#1a0c08',
      mouth: '#3a1410',
      nose: '#221a1a',
      nail: '#efe8d8',
    },
  },
  m => {
    // ---- kukovi: kozna suknjica sa kaisem i gvozdenom kopcom
    const hips = m.part('hips', { size: [12, 4, 8], pivot: [6, 0, 4], at: [0, 10, 0] });
    hips.box(0, 0, 0, 11, 3, 7, 'leather').box(0, 3, 0, 11, 3, 7, 'leatherD').box(5, 2, 7, 6, 3, 7, 'iron');
    for (const x of [1, 4, 7, 10]) hips.box(x, 0, 0, x, 0, 7, 'leatherL');
    // ---- noge: krzno, gvozdeni stitnici za cevanicu i koleno, pseca stopala sa kandzama
    for (const side of [-1, 1]) {
      const leg = m.part(side < 0 ? 'legL' : 'legR', {
        parent: 'hips',
        size: [5, 10, 7],
        pivot: [2.5, 10, 3],
        at: [6 + side * 3, 0, 4],
      });
      leg.box(0, 5, 1, 4, 9, 5, 'fur').box(0, 2, 1, 4, 5, 4, 'fur');
      leg.box(0, 2, 5, 4, 5, 5, 'iron').box(0, 5, 5, 4, 5, 5, 'ironL').set(2, 3, 5, 'ironL');
      leg.box(1, 5, 6, 3, 6, 6, 'iron').set(side < 0 ? 0 : 4, 4, 5, 'rust');
      leg.box(0, 0, 0, 4, 1, 6, 'fur').box(0, 0, 0, 4, 0, 6, 'furD');
      for (const x of [0, 2, 4]) leg.set(x, 0, 6, 'nail');
      mottle(leg, 'fur', 'furD', null, 0.2);
    }
    // ---- trup: krzno, svetao stomak, gvozdena ploca na grudima, kozni remen i napramenik
    const torso = m.part('torso', { parent: 'hips', size: [15, 11, 10], pivot: [7.5, 0, 5], at: [6, 3.5, 4] });
    torso.box(2, 0, 2, 12, 9, 7, 'fur').box(0, 6, 2, 14, 9, 7, 'fur').box(1, 9, 3, 13, 9, 6, 'furL');
    torso.box(4, 0, 8, 10, 5, 8, 'muzzle').box(5, 1, 8, 9, 4, 8, 'muzzleL');
    torso.box(2, 5, 8, 7, 8, 8, 'iron').box(2, 8, 8, 7, 8, 8, 'ironL').set(3, 6, 8, 'ironL').set(6, 6, 8, 'ironL');
    torso.set(7, 5, 8, 'rust').set(2, 5, 8, 'ironD');
    for (let i = 0; i < 9; i++) torso.set(12 - i, 9 - i, 8, 'leather').set(12 - i, 9 - i, 9, 'leatherD');
    torso.box(0, 8, 1, 4, 10, 8, 'iron').box(0, 10, 2, 4, 10, 7, 'ironL').box(0, 8, 1, 0, 9, 8, 'ironD');
    torso.set(1, 10, 2, 'rust').set(3, 9, 8, 'rust');
    mottle(torso, 'fur', 'furD', 'furL', 0.18);
    // ---- glava: pseca, jedno veliko oko na celu, opustene usi, gvozdeni zubi
    const head = m.part('head', { parent: 'torso', size: [12, 11, 14], pivot: [6, 1, 4], at: [7.5, 9.5, 5] });
    head.box(2, 1, 0, 9, 8, 7, 'fur').box(3, 9, 1, 8, 9, 6, 'fur').box(1, 2, 1, 10, 7, 6, 'fur');
    head.box(3, 1, 8, 8, 4, 11, 'muzzle').box(4, 4, 7, 7, 5, 10, 'fur').box(3, 1, 7, 8, 4, 7, 'muzzle');
    head.box(4, 4, 11, 7, 5, 12, 'nose').box(5, 5, 12, 6, 5, 12, 'muzzleL');
    for (const x of [3, 5, 6, 8]) head.set(x, 1, 11, 'iron');
    head.set(3, 1, 10, 'ironL').set(8, 1, 10, 'ironL');
    // jedno oko: beonjaca, narandzasta duzica, zenica, odsjaj; preko njega debela obrva
    head.box(3, 5, 8, 8, 8, 8, 'eyeL').box(4, 5, 8, 7, 8, 8, 'eyeL');
    head.set(3, 5, 8, null).set(8, 5, 8, null).set(3, 8, 8, null).set(8, 8, 8, null);
    head.box(4, 6, 8, 7, 7, 8, 'eye').box(5, 6, 8, 6, 7, 8, 'pupil').set(4, 7, 8, 'eyeL');
    head.box(2, 9, 7, 9, 9, 8, 'furD').box(3, 8, 8, 3, 8, 8, 'furD').box(8, 8, 8, 8, 8, 8, 'furD');
    // opustene usi
    for (const x of [0, 10]) head.box(x, 2, 2, x + 1, 8, 5, 'furD').box(x, 1, 3, x + 1, 1, 4, 'furD');
    mottle(head, 'fur', 'furD', null, 0.15);
    const jaw = m.part('jaw', { parent: 'head', size: [6, 2, 8], pivot: [3, 2, 0], at: [6, 1.5, 4] });
    jaw.box(0, 0, 0, 5, 1, 6, 'muzzleD').box(1, 1, 1, 4, 1, 5, 'mouth');
    for (const x of [0, 2, 3, 5]) jaw.set(x, 1, 6, 'iron');
    // ---- ruke: krzno, gvozdene narukvice, sape
    for (const side of [-1, 1]) {
      const arm = m.part(side < 0 ? 'armL' : 'armR', {
        parent: 'torso',
        size: [5, 13, 5],
        pivot: [2.5, 12, 2.5],
        at: [7.5 + side * 8, 9, 5],
      });
      arm.box(0, 6, 0, 4, 12, 4, 'fur').box(1, 12, 1, 3, 12, 3, 'furL');
      arm.box(0, 3, 0, 4, 6, 4, 'iron').box(0, 6, 0, 4, 6, 4, 'ironL').set(2, 4, 4, 'rust');
      arm.box(0, 0, 0, 4, 2, 4, 'fur').box(0, 0, 3, 4, 0, 4, 'nail');
      mottle(arm, 'fur', 'furD', null, 0.2);
    }
    // ---- toljaga u desnoj ruci: drska napred, glava se siri, gvozdeni ekseri
    const club = m.part('club', { parent: 'armR', size: [9, 9, 22], pivot: [4.5, 4.5, 2], at: [2.5, 1.5, 2.5] });
    club.cylinder('z', 4.5, 4.5, 1, 0, 10, 'wood').box(4, 3, 0, 4, 3, 10, 'woodD');
    club.cylinder('z', 4.5, 4.5, 1.4, 2, 4, 'leather');
    for (let z = 10; z < 22; z++)
      club.cylinder(
        'z',
        4.5,
        4.5,
        Math.min(1.4 + (z - 10) * 0.14, 2.9 - Math.max(0, z - 19) * 0.7),
        z,
        z,
        z % 3 ? 'wood' : 'woodL',
      );
    for (const [x, y, z] of [
      [1, 4, 17],
      [7, 4, 17],
      [4, 1, 16],
      [4, 7, 18],
      [2, 2, 13],
      [6, 6, 15],
      [2, 6, 19],
      [6, 2, 19],
      [4, 4, 21],
    ])
      club.set(x, y, z, 'ironL');
    addAnims(m, ANIMS);

    // ---- horda: toljaga je deo desne ruke
    m.lod('horde', { voxel: 0.1 }, l => {
      l.part('hips', { size: [1, 1, 1], pivot: [0.5, 0, 0.5], at: [0, 5, 0] });
      for (const side of [-1, 1])
        l.part(side < 0 ? 'legL' : 'legR', {
          parent: 'hips',
          size: [2, 5, 3],
          pivot: [1, 5, 1],
          at: [0.5 + side * 1.5, 0, 0.5],
        })
          .box(0, 1, 0, 1, 4, 1, 'fur')
          .paint(0, 1, 1, 1, 2, 1, 'iron')
          .box(0, 0, 0, 1, 0, 2, 'furD');
      const t = l.part('torso', { parent: 'hips', size: [8, 6, 5], pivot: [4, 0, 2.5], at: [0.5, 0, 0.5] });
      t.box(1, 0, 1, 6, 5, 3, 'fur').paint(1, 0, 1, 6, 1, 3, 'leather').paint(1, 5, 1, 6, 5, 3, 'furL');
      t.paint(2, 3, 3, 3, 4, 3, 'iron').paint(1, 4, 1, 1, 5, 3, 'iron').paint(4, 2, 3, 5, 3, 3, 'muzzle');
      const h = l.part('head', { parent: 'torso', size: [6, 5, 7], pivot: [3, 0, 2], at: [4, 5, 2.5] });
      h.box(1, 0, 0, 4, 3, 3, 'fur').box(2, 0, 4, 3, 1, 5, 'muzzle').set(2, 1, 5, 'nose').set(3, 1, 5, 'nose');
      h.paint(2, 2, 3, 3, 3, 3, 'eyeL').set(2, 3, 3, 'eye').set(3, 2, 3, 'pupil').paint(1, 0, 3, 4, 0, 3, 'iron');
      h.box(0, 1, 1, 0, 2, 2, 'furD').box(5, 1, 1, 5, 2, 2, 'furD');
      l.part('armL', { parent: 'torso', size: [1, 6, 2], pivot: [0.5, 5.5, 1], at: [0.3, 4.5, 2.5] })
        .box(0, 1, 0, 0, 5, 1, 'fur')
        .paint(0, 1, 0, 0, 2, 1, 'iron');
      // toljaga stoji uspravno u saci (kao u mirovanju punog modela)
      l.part('armR', { parent: 'torso', size: [2, 10, 4], pivot: [0.5, 5.5, 1], at: [7.7, 4.5, 2.5] })
        .box(0, 1, 0, 0, 5, 1, 'fur')
        .paint(0, 1, 0, 0, 2, 1, 'iron')
        .box(0, 0, 2, 0, 6, 2, 'wood')
        .box(0, 7, 2, 1, 9, 3, 'wood')
        .set(1, 8, 3, 'ironL');
      addAnims(l, ANIMS, 0.5);
    });
  },
);
