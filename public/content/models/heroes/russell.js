// Walter Russell: otmeni stariji gospodin, umetnik i vizionar svetlosti. Bela kosa zacesljana unazad, svetlo
// odelo boje slonovace sa zlatnim prslukom i masnom, smedje cipele. Na dlanu desne ruke lebdi kugla svetlosti
// oko koje kruze zlatni zraci; u napadu je pusti napred kao talas svetla.
import { model } from '../../../engine/voxel/builder.js';

export default model(
  'russell',
  {
    voxel: 0.055,
    meta: { name: 'Walter Russell', group: 'heroes' },
    palette: {
      skin: '#efc6a6',
      skinD: '#d2a081',
      blush: '#eba08c',
      line: '#c08d70',
      hair: '#f3f1ea',
      hairL: '#ffffff',
      hairD: '#c8cad3',
      eye: '#1b1420',
      iris: '#6e8f6a',
      white: '#f4f1ea',
      suit: '#ece2c8',
      suitD: '#c8b996',
      suitL: '#fbf6e8',
      vest: '#e3a93c',
      vestD: '#b87f22',
      vestL: '#f6cf6a',
      shirt: '#ffffff',
      tie: '#b8462e',
      tieD: '#8a3220',
      pants: '#ddd1b2',
      pantsD: '#b9aa86',
      shoe: '#7a4a2a',
      shoeD: '#55321c',
      shoeL: '#a26a40',
      gold: '#f2c14e',
      goldD: '#c8952e',
      light: '#fff2b8',
      lightL: '#fffef6',
      lightD: '#ffd977',
      ray: '#ffe27a',
    },
  },
  m => {
    // ---- kukovi (koren) i noge
    const hips = m.part('hips', { size: [11, 3, 7], pivot: [5.5, 0, 3.5], at: [0, 9.5, 0] });
    hips.box(1, 0, 0, 9, 2, 6, 'pants').box(1, 0, 0, 9, 0, 6, 'pantsD');
    for (const side of [-1, 1]) {
      const leg = m.part(side < 0 ? 'legL' : 'legR', {
        parent: 'hips',
        size: [4, 10, 7],
        pivot: [2, 10, 2.5],
        at: [5.5 + side * 2.4, 0.5, 3.5],
      });
      leg.box(0, 2, 0, 3, 9, 4, 'pants').box(side < 0 ? 0 : 3, 2, 0, side < 0 ? 0 : 3, 9, 4, 'pantsD');
      leg.box(0, 0, 0, 3, 1, 5, 'shoe').box(0, 0, 0, 3, 0, 6, 'shoeD').box(1, 1, 6, 2, 1, 6, 'shoe');
      leg.box(1, 1, 4, 2, 1, 5, 'shoeL');
    }
    // ---- trup: svetao sako, zlatni prsluk, bela kosulja i crvena masna, zlatni dzepni sat
    const torso = m.part('torso', { parent: 'hips', size: [13, 11, 8], pivot: [6.5, 0, 4], at: [5.5, 2, 3.5] });
    torso.box(1, 0, 0, 11, 10, 7, 'suit');
    torso.box(0, 7, 1, 12, 10, 6, 'suit'); // ramena
    torso.paint(1, 0, 0, 1, 10, 7, 'suitD', 'suit').paint(11, 0, 0, 11, 10, 7, 'suitD', 'suit');
    torso.paint(0, 7, 1, 0, 10, 6, 'suitD').paint(12, 7, 1, 12, 10, 6, 'suitD');
    torso.box(2, 10, 1, 10, 10, 6, 'suitL').box(1, 0, 0, 11, 0, 7, 'suitD');
    torso.box(4, 0, 7, 8, 9, 7, 'vest').box(4, 0, 7, 8, 0, 7, 'vestD'); // prsluk
    torso.box(5, 7, 7, 7, 10, 7, 'shirt');
    torso
      .set(5, 8, 8 - 1, 'tie')
      .set(7, 8, 7, 'tie')
      .set(6, 8, 7, 'tieD'); // masna
    for (let y = 2; y <= 6; y += 2) torso.set(6, y, 7, 'vestL');
    torso.box(4, 4, 7, 5, 4, 7, 'gold').set(8, 4, 7, 'goldD'); // lancic sata
    for (let y = 3; y <= 9; y++) {
      const k = Math.max(0, Math.floor((y - 3) / 3));
      torso.set(3 - k, y, 7, 'suitL').set(9 + k, y, 7, 'suitL'); // reveri
    }
    torso.set(10, 8, 7, 'gold').set(10, 7, 7, 'vestL'); // maramica u dzepu
    // ---- glava: bela kosa zacesljana unazad, puna sa strana; blag osmeh
    const head = m.part('head', { parent: 'torso', size: [11, 11, 11], pivot: [5.5, 0, 5.5], at: [6.5, 11, 4] });
    head.box(1, 0, 1, 9, 8, 9, 'skin').box(0, 1, 2, 10, 7, 8, 'skin');
    head.box(1, 0, 1, 9, 0, 9, 'skinD').box(4, 0, 1, 6, 0, 3, 'shirt');
    head.box(2, 4, 9, 3, 5, 9, 'eye').box(7, 4, 9, 8, 5, 9, 'eye');
    head.set(3, 4, 9, 'iris').set(7, 4, 9, 'iris').set(2, 5, 9, 'white').set(8, 5, 9, 'white');
    head.box(2, 6, 9, 3, 6, 9, 'hairD').box(7, 6, 9, 8, 6, 9, 'hairD'); // sede obrve
    head.set(1, 3, 9, 'blush').set(9, 3, 9, 'blush').set(1, 4, 9, 'line').set(9, 4, 9, 'line'); // bore kraj ociju
    head.box(5, 3, 10, 5, 4, 10, 'skin').set(5, 3, 10, 'skinD'); // nos
    head.box(4, 2, 9, 6, 2, 9, 'skinD').set(3, 2, 9, 'line').set(7, 2, 9, 'line'); // osmeh
    head.box(3, 1, 9, 7, 1, 9, 'skin');
    head.box(0, 3, 4, 0, 5, 5, 'skinD').box(10, 3, 4, 10, 5, 5, 'skinD'); // usi
    // kosa: bujna, bela, zacesljana unazad od visokog cela; pune strane preko usiju i potiljak
    head.box(1, 8, 1, 9, 9, 9, 'hair').box(2, 10, 1, 8, 10, 8, 'hair').box(2, 8, 10, 8, 8, 10, 'hair');
    head.box(3, 9, 10, 7, 9, 10, 'hairL').box(3, 10, 9, 7, 10, 9, 'hairL'); // talas iznad cela
    head.box(0, 2, 0, 10, 9, 3, 'hair').box(1, 1, 0, 9, 1, 1, 'hairD');
    head.box(0, 6, 4, 0, 9, 7, 'hair').box(10, 6, 4, 10, 9, 7, 'hair'); // pune strane
    head.box(0, 6, 4, 0, 6, 7, 'hairD').box(10, 6, 4, 10, 6, 7, 'hairD').box(0, 2, 0, 10, 2, 0, 'hairD');
    head.box(3, 10, 3, 4, 10, 7, 'hairL').box(6, 10, 2, 7, 10, 5, 'hairL').box(1, 9, 2, 1, 9, 6, 'hairL');
    head.box(9, 9, 2, 9, 9, 6, 'hairL').box(0, 8, 1, 0, 9, 3, 'hairL');
    head.box(0, 3, 4, 0, 5, 5, 'skinD').box(10, 3, 4, 10, 5, 5, 'skinD'); // usi ispred kose
    // ---- ruke
    for (const side of [-1, 1]) {
      const arm = m.part(side < 0 ? 'armL' : 'armR', {
        parent: 'torso',
        size: [4, 10, 5],
        pivot: [2, 9, 2.5],
        at: [6.5 + side * 8, 10, 4],
      });
      arm.box(0, 3, 0, 3, 9, 4, 'suit').box(side < 0 ? 0 : 3, 3, 0, side < 0 ? 0 : 3, 9, 4, 'suitD');
      arm.box(0, 9, 0, 3, 9, 4, 'suitL').box(0, 3, 0, 3, 3, 4, 'shirt');
      arm.box(0, 0, 0, 3, 2, 4, 'skin').box(0, 0, 0, 3, 0, 4, 'skinD');
    }
    // ---- kugla svetlosti iznad dlana desne ruke; zraci kruze oko nje
    const orb = m.part('orb', { parent: 'armR', size: [9, 9, 9], pivot: [4.5, 4.5, 4.5], at: [2, 0.5, 9] });
    orb.sphere(4.5, 4.5, 4.5, 4.1, 'light').paint(0, 0, 0, 8, 1, 8, 'lightD');
    orb.sphere(4.3, 5.3, 5.3, 2.8, 'lightL');
    const rays = m.part('rays', { parent: 'orb', size: [15, 15, 15], pivot: [7.5, 7.5, 7.5], at: [4.5, 4.5, 4.5] });
    // sest kratkih zraka (vrhovi osa)
    for (const axis of [0, 1, 2])
      for (const end of [0, 14]) {
        const tip = [7, 7, 7],
          inner = [7, 7, 7];
        tip[axis] = end;
        inner[axis] = end ? end - 1 : 1;
        rays.set(...tip, 'lightL').set(...inner, 'ray');
      }
    for (const [x, y, z] of [
      [2, 12, 3],
      [12, 3, 11],
      [3, 2, 12],
      [12, 12, 2],
    ])
      rays.set(x, y, z, 'gold');

    // ---- animacije
    const spin = Array.from({ length: 5 }, (_, i) => [i / 4, { ry: i * 90, rx: i % 2 ? 12 : 0 }]);
    m.anim('idle', {
      dur: 2,
      keys: {
        hips: [
          [0, { y: 0 }],
          [0.5, { y: -0.4 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.5, { rx: 2 }],
        ],
        head: [
          [0, { ry: -5, rx: 0 }],
          [0.5, { ry: 4, rx: -4 }],
        ],
        armR: [
          [0, { rx: -42, rz: 8 }],
          [0.5, { rx: -48, rz: 10 }],
        ],
        armL: [
          [0, { rx: 4, rz: -5 }],
          [0.5, { rx: -2, rz: -7 }],
        ],
        orb: [
          [0, { y: 0 }],
          [0.5, { y: 1.2 }],
        ],
        rays: spin,
      },
    });
    m.anim('walk', {
      dur: 0.66,
      keys: {
        hips: [
          [0, { y: 0 }],
          [0.25, { y: 1 }],
          [0.5, { y: 0 }],
          [0.75, { y: 1 }],
        ],
        legL: [
          [0, { rx: 28 }],
          [0.5, { rx: -28 }],
        ],
        legR: [
          [0, { rx: -28 }],
          [0.5, { rx: 28 }],
        ],
        torso: [
          [0, { ry: 5, rx: 3 }],
          [0.5, { ry: -5, rx: 3 }],
        ],
        armL: [
          [0, { rx: -26, rz: -5 }],
          [0.5, { rx: 24, rz: -5 }],
        ],
        armR: [
          [0, { rx: -36, rz: 8 }],
          [0.5, { rx: -50, rz: 8 }],
        ],
        orb: [
          [0, { y: 0.5 }],
          [0.25, { y: 1.5 }],
          [0.5, { y: 0.5 }],
          [0.75, { y: 1.5 }],
        ],
        head: [
          [0, { rx: -3 }],
          [0.25, { rx: -5 }],
        ],
        rays: spin,
      },
    });
    // napad: kugla poleti napred kao talas svetla i vrati se na dlan (pogodak u 0.42)
    m.anim('attack', {
      dur: 0.65,
      loop: false,
      hit: 0.42,
      keys: {
        hips: [
          [0, { y: 0 }],
          [0.22, { y: 0.6 }],
          [0.42, { y: -0.6 }],
          [1, { y: 0 }],
        ],
        torso: [
          [0, { rx: 0, ry: 0 }],
          [0.22, { rx: -5, ry: 16 }],
          [0.42, { rx: 8, ry: -10 }],
          [1, { rx: 0, ry: 0 }],
        ],
        armR: [
          [0, { rx: -42, rz: 8 }],
          [0.22, { rx: -25, rz: 20 }],
          [0.42, { rx: -92, rz: 2 }],
          [0.7, { rx: -86, rz: 2 }],
          [1, { rx: -42, rz: 8 }],
        ],
        armL: [
          [0, { rx: 0, rz: -5 }],
          [0.22, { rx: -40, rz: -10 }],
          [0.42, { rx: -80, rz: 12 }],
          [1, { rx: 0, rz: -5 }],
        ],
        orb: [
          [0, { y: 0, z: 0 }],
          [0.22, { y: 0, z: -2 }],
          [0.42, { y: -10, z: -4 }],
          [0.62, { y: -8, z: -4 }],
          [0.9, { y: 0, z: 0 }],
        ],
        rays: [
          [0, { ry: 0, rx: 0 }],
          [0.42, { ry: 540, rx: 40 }],
          [1, { ry: 720, rx: 0 }],
        ],
        legL: [
          [0.22, { rx: -8 }],
          [0.42, { rx: -20 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0.22, { rx: 8 }],
          [0.42, { rx: 16 }],
          [1, { rx: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.42, { rx: 5 }],
          [1, { rx: 0 }],
        ],
      },
    });
    // cast: obe ruke uvis, kugla se podigne i zasija, talas svetla ide na sve strane
    m.anim('cast', {
      dur: 0.9,
      loop: false,
      hit: 0.5,
      keys: {
        hips: [
          [0, { y: 0 }],
          [0.4, { y: 1.8 }],
          [0.55, { y: -0.4 }],
          [1, { y: 0 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.4, { rx: -8 }],
          [1, { rx: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.4, { rx: -16 }],
          [1, { rx: 0 }],
        ],
        armR: [
          [0, { rx: -42, rz: 8 }],
          [0.4, { rx: -155, rz: 16 }],
          [0.7, { rx: -150, rz: 14 }],
          [1, { rx: -42, rz: 8 }],
        ],
        armL: [
          [0, { rx: 0, rz: -5 }],
          [0.4, { rx: -150, rz: -16 }],
          [0.7, { rx: -145, rz: -14 }],
          [1, { rx: 0, rz: -5 }],
        ],
        orb: [
          [0, { y: 0, z: 0 }],
          [0.4, { y: -5, z: -6.5 }],
          [0.55, { y: -7, z: -6.5 }],
          [0.75, { y: -6, z: -6.5 }],
          [1, { y: 0, z: 0 }],
        ],
        rays: [
          [0, { ry: 0, rx: 0 }],
          [0.5, { ry: 720, rx: 90 }],
          [1, { ry: 1080, rx: 0 }],
        ],
      },
    });
  },
);
