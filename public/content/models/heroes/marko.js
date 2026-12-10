// Marko Kraljevic: krupan junak sa velikim brkovima, krznenim kalpakom sa crvenim vrhom, crvenim dolamom sa
// zlatnim gajtanima, plavim pojasom i plastom; buzdovan u desnoj ruci. Referentni model za stil (~32 voxela).
import { model } from '../../../engine/voxel/builder.js';

export default model(
  'marko',
  {
    voxel: 0.055,
    meta: { name: 'Marko Kraljević', group: 'heroes' },
    palette: {
      skin: '#e9b48c',
      skinD: '#c98d68',
      blush: '#e8917a',
      brow: '#3b2416',
      stache: '#4a2c18',
      stacheL: '#6b4226',
      eye: '#1b1420',
      white: '#f4f1ea',
      fur: '#5a3a24',
      furL: '#7a5232',
      furD: '#3f2817',
      capR: '#c0392b',
      capRD: '#8e2a20',
      tunic: '#b8322c',
      tunicD: '#8f2620',
      tunicL: '#d4473e',
      gold: '#f2c14e',
      goldD: '#c8952e',
      shirt: '#f1ece0',
      sash: '#2f5fa8',
      sashL: '#4a7cc8',
      pants: '#3a3f5a',
      pantsD: '#2a2e44',
      boot: '#5a3420',
      bootD: '#3c2214',
      cape: '#7a1f2b',
      capeD: '#5a1520',
      wood: '#6b4a2b',
      woodD: '#4a3220',
      iron: '#9aa3ad',
      ironD: '#6c747e',
      ironL: '#d7dde3',
    },
  },
  m => {
    // ---- kukovi (koren) i noge
    const hips = m.part('hips', { size: [12, 3, 7], pivot: [6, 0, 3.5], at: [0, 8.5, 0] });
    hips.box(1, 0, 0, 10, 2, 6, 'pants').box(1, 0, 0, 10, 0, 6, 'pantsD');
    for (const side of [-1, 1]) {
      const leg = m.part(side < 0 ? 'legL' : 'legR', {
        parent: 'hips',
        size: [5, 9, 7],
        pivot: [2.5, 9, 3],
        at: [6 + side * 2.6, 0.5, 3.5],
      });
      leg.box(0, 3, 1, 4, 8, 5, 'pants').box(0, 3, 1, 0, 8, 5, 'pantsD');
      // cizme sa podvrnutim vrhom (opanak-cizma) i zlatnim porubom
      leg.box(0, 0, 0, 4, 3, 6, 'boot').box(0, 0, 0, 4, 0, 6, 'bootD').box(1, 1, 6, 3, 1, 6, 'boot');
      leg.box(0, 3, 1, 4, 3, 5, 'gold');
    }
    // ---- trup: dolama sa gajtanima, kosulja, pojas
    const torso = m.part('torso', { parent: 'hips', size: [14, 11, 8], pivot: [7, 0, 4], at: [6, 2, 3.5] });
    torso.box(1, 0, 0, 12, 10, 7, 'tunic');
    torso.box(0, 7, 1, 13, 10, 6, 'tunic'); // ramena
    torso.box(1, 0, 0, 12, 1, 7, 'sash').box(1, 1, 7, 12, 1, 7, 'sashL'); // pojas
    torso.box(5, 2, 7, 8, 10, 7, 'shirt'); // kosulja na grudima
    for (let y = 3; y <= 9; y += 2) torso.box(3, y, 7, 4, y, 7, 'gold').box(9, y, 7, 10, y, 7, 'gold'); // gajtani
    torso.box(1, 2, 0, 12, 2, 0, 'goldD');
    torso.paint(1, 2, 0, 1, 10, 7, 'tunicD', 'tunic').paint(12, 2, 0, 12, 10, 7, 'tunicD', 'tunic');
    torso.box(3, 10, 0, 10, 10, 6, 'tunicL');
    // ---- plast iza ramena
    const cape = m.part('cape', { parent: 'torso', size: [14, 13, 2], pivot: [7, 12, 1], at: [7, 10, -0.5] });
    cape.box(0, 0, 0, 13, 12, 1, 'cape').box(0, 0, 0, 13, 1, 1, 'capeD').box(0, 0, 0, 0, 12, 1, 'capeD');
    cape.box(13, 0, 0, 13, 12, 1, 'capeD').box(0, 12, 0, 13, 12, 1, 'gold');
    // ---- glava: lice, brkovi, obrve; kalpak je poseban deo (lagano se klati)
    const head = m.part('head', { parent: 'torso', size: [11, 9, 10], pivot: [5.5, 0, 5], at: [7, 11, 4] });
    head.box(1, 0, 1, 9, 8, 9, 'skin').box(0, 1, 2, 10, 7, 8, 'skin');
    head.box(1, 0, 1, 9, 0, 9, 'skinD');
    head.box(2, 4, 9, 3, 5, 9, 'eye').box(7, 4, 9, 8, 5, 9, 'eye');
    head.set(2, 5, 9, 'white').set(7, 5, 9, 'white');
    head.box(1, 6, 9, 4, 6, 9, 'brow').box(6, 6, 9, 9, 6, 9, 'brow');
    head.box(1, 3, 9, 2, 3, 9, 'blush').box(8, 3, 9, 9, 3, 9, 'blush');
    head.box(5, 3, 9, 5, 4, 10 - 1, 'skinD').set(5, 3, 9, 'skinD'); // nos
    // veliki brkovi koji se spustaju niz obraze
    head.box(2, 2, 9, 8, 2, 9, 'stache').box(0, 1, 8, 2, 2, 9, 'stache').box(8, 1, 8, 10, 2, 9, 'stache');
    head.box(0, 0, 8, 0, 1, 9, 'stache').box(10, 0, 8, 10, 1, 9, 'stache').box(3, 2, 9, 7, 2, 9, 'stacheL');
    head.box(4, 1, 9, 6, 1, 9, 'skinD'); // usta ispod brkova
    const cap = m.part('cap', { parent: 'head', size: [12, 7, 11], pivot: [6, 0, 5.5], at: [5.5, 7, 5] });
    cap.box(0, 0, 0, 11, 3, 10, 'fur').box(0, 0, 0, 11, 0, 10, 'furD').box(1, 3, 1, 10, 3, 9, 'furL');
    for (let x = 0; x <= 11; x += 2) cap.set(x, 1, 10, 'furL').set(x + 1, 2, 0, 'furD');
    cap.box(2, 4, 2, 9, 5, 8, 'capR').box(3, 6, 3, 8, 6, 7, 'capR').box(2, 4, 2, 9, 4, 8, 'capRD');
    cap.box(5, 5, 8, 6, 6, 8, 'gold'); // kopca sa perjanicom
    cap.box(5, 6, 9, 6, 6, 10, 'white');
    // ---- ruke
    for (const side of [-1, 1]) {
      const arm = m.part(side < 0 ? 'armL' : 'armR', {
        parent: 'torso',
        size: [4, 10, 5],
        pivot: [2, 9, 2.5],
        at: [7 + side * 8.2, 10, 4],
      });
      arm.box(0, 3, 0, 3, 9, 4, 'tunic').box(0, 3, 0, 3, 3, 4, 'gold'); // rukav sa zlatnim porubom
      arm.box(0, 0, 0, 3, 2, 4, 'skin').box(0, 0, 0, 3, 0, 4, 'skinD'); // saka
      arm.box(side < 0 ? 0 : 3, 4, 0, side < 0 ? 0 : 3, 9, 4, 'tunicD');
    }
    // ---- buzdovan u desnoj ruci (drzi ga napred): drska duz z, zlatni okovi, gvozdena glava sa siljcima
    const mace = m.part('mace', { parent: 'armR', size: [9, 9, 19], pivot: [4.5, 4.5, 3], at: [2, 1, 2.5] });
    mace.cylinder('z', 4.5, 4.5, 1, 0, 11, 'wood').box(4, 4, 0, 4, 4, 11, 'woodD');
    mace.cylinder('z', 4.5, 4.5, 1.6, 1, 2, 'gold').cylinder('z', 4.5, 4.5, 1.6, 10, 11, 'gold');
    mace.sphere(4.5, 4.5, 14.5, 3.6, 'iron');
    mace.ellipsoid(4.5, 3.6, 14.5, 3.3, 2.2, 3.3, 'ironD');
    for (const [x, y, z] of [
      [0, 4, 14],
      [8, 4, 14],
      [4, 0, 14],
      [4, 8, 14],
      [4, 4, 18],
      [1, 1, 12],
      [7, 7, 16],
      [1, 7, 16],
      [7, 1, 12],
    ])
      mace.set(x, y, z, 'ironL');

    // ---- animacije (stepeni i voxeli)
    m.anim('idle', {
      dur: 1.6,
      keys: {
        hips: [
          [0, { y: 0 }],
          [0.5, { y: -0.5 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.5, { rx: 3 }],
        ],
        head: [
          [0, { ry: -4 }],
          [0.5, { ry: 4, rx: -2 }],
        ],
        cap: [
          [0, { rz: 0 }],
          [0.5, { rz: 3 }],
        ],
        armL: [
          [0, { rx: 4, rz: -6 }],
          [0.5, { rx: -4, rz: -9 }],
        ],
        armR: [
          [0, { rx: -10, rz: 6 }],
          [0.5, { rx: -16, rz: 8 }],
        ],
        cape: [
          [0, { rx: -6 }],
          [0.5, { rx: -10 }],
        ],
      },
    });
    m.anim('walk', {
      dur: 0.62,
      keys: {
        hips: [
          [0, { y: 0 }],
          [0.25, { y: 1.2 }],
          [0.5, { y: 0 }],
          [0.75, { y: 1.2 }],
        ],
        legL: [
          [0, { rx: 32 }],
          [0.5, { rx: -32 }],
        ],
        legR: [
          [0, { rx: -32 }],
          [0.5, { rx: 32 }],
        ],
        torso: [
          [0, { ry: 6, rx: 6 }],
          [0.5, { ry: -6, rx: 6 }],
        ],
        armL: [
          [0, { rx: -30, rz: -6 }],
          [0.5, { rx: 30, rz: -6 }],
        ],
        armR: [
          [0, { rx: 10, rz: 6 }],
          [0.5, { rx: -40, rz: 6 }],
        ],
        cape: [
          [0, { rx: -22 }],
          [0.25, { rx: -30 }],
          [0.5, { rx: -22 }],
          [0.75, { rx: -30 }],
        ],
        head: [
          [0, { rx: -4 }],
          [0.25, { rx: -6 }],
        ],
      },
    });
    m.anim('attack', {
      dur: 0.6,
      loop: false,
      hit: 0.62,
      keys: {
        torso: [
          [0, { rx: 0, ry: 0 }],
          [0.4, { rx: -12, ry: 22 }],
          [0.62, { rx: 22, ry: -12 }],
          [1, { rx: 0, ry: 0 }],
        ],
        armR: [
          [0, { rx: -10 }],
          [0.4, { rx: -175, rz: 10 }],
          [0.62, { rx: -20, rz: -10 }],
          [1, { rx: -10 }],
        ],
        armL: [
          [0, { rx: 0 }],
          [0.4, { rx: -40, rz: -30 }],
          [0.62, { rx: 25, rz: -10 }],
          [1, { rx: 0 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.4, { y: 0.8 }],
          [0.62, { y: -1 }],
          [1, { y: 0 }],
        ],
        legL: [
          [0.4, { rx: -10 }],
          [0.62, { rx: -25 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0.4, { rx: 10 }],
          [0.62, { rx: 20 }],
          [1, { rx: 0 }],
        ],
        cape: [
          [0, { rx: -8 }],
          [0.62, { rx: -45 }],
          [1, { rx: -8 }],
        ],
      },
    });
    m.anim('cast', {
      dur: 0.8,
      loop: false,
      hit: 0.55,
      keys: {
        armR: [
          [0, { rx: -10 }],
          [0.45, { rx: -170 }],
          [0.55, { rx: -175, rz: 20 }],
          [1, { rx: -10 }],
        ],
        armL: [
          [0, { rx: 0 }],
          [0.45, { rx: -150, rz: -20 }],
          [1, { rx: 0 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.45, { rx: -10 }],
          [0.6, { rx: 8 }],
          [1, { rx: 0 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.45, { y: 2.5 }],
          [0.6, { y: -0.5 }],
          [1, { y: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.45, { rx: -12 }],
          [1, { rx: 0 }],
        ],
      },
    });
  },
);
