// Jarilo, mladi bog proleca i plodnosti: kovrdzava kestenjasta kosa sa vencem od makova, razlicka i kamilice,
// bela lanena kosulja sa zelenim vezom i prslukom, buktinja u desnoj ruci i snop zrelog zita u levoj.
import { model } from '../../../engine/voxel/builder.js';
import { fam, tbox, bell, surface, flower, legs, torso, arms, head, face, idle, walk, cast } from './bogovi-kit.js';

export default model(
  'jarilo',
  {
    voxel: 0.054,
    meta: { name: 'Jarilo', group: 'heroes' },
    palette: {
      ...fam('skin', '#f2bd96'),
      blush: '#f08a7c',
      eye: '#24361c',
      white: '#ffffff',
      brow: '#7a4620',
      lip: '#b84a3a',
      freckle: '#d89068',
      ...fam('hair', '#a86a2e', 0.7),
      ...fam('top', '#f7f2e4', 0.84, 1.06),
      sleeve: '#f7f2e4',
      sleeveD: '#d2c8b0',
      sleeveL: '#ffffff',
      ...fam('green', '#4fb04a', 0.7),
      ...fam('vest', '#3a8a46', 0.7),
      ...fam('trim', '#4fb04a', 0.7),
      ...fam('pants', '#e6dcc4', 0.8),
      ...fam('boot', '#8a5a34'),
      poppy: '#ea3a2e',
      corn: '#4a7ce8',
      ...fam('sun', '#ffd84a', 0.78),
      ...fam('wheat', '#f0c450', 0.76),
      ...fam('wood', '#7a5230'),
      cloth: '#c8b48a',
      ...fam('fire', '#ff8a2a', 0.78),
      fireL: '#ffe46a',
      fireW: '#fff8d0',
      ribbon: '#e0403a',
    },
  },
  m => {
    // ---- telo: kosulja do pola butina sa zelenim porubom, zeleni prsluk
    legs(m, { hipsW: 12, legW: 4, spread: 2.5, cuff: 'green' });
    const t = torso(m, { w: 13, h: 10, d: 7, hipsW: 12 });
    tbox(t, 1, 1, 5, 3, 9, 6, 'vest').box(9, 1, 5, 11, 9, 6, 'vest').box(1, 1, 0, 11, 9, 1, 'vest');
    t.paint(1, 1, 0, 11, 9, 1, 'vestD').box(5, 8, 6, 7, 9, 6, 'topL');
    for (let y = 3; y <= 7; y += 2) t.set(6, y, 6, 'green'); // vez niz kosulju
    t.set(2, 7, 7 - 1, 'sun').set(10, 7, 6, 'sun');
    t.box(1, 0, 0, 11, 0, 6, 'green').paint(1, 0, 6, 11, 0, 6, 'greenL').set(6, 0, 6, 'ribbon');
    const shirt = m.part('shirt', { parent: 'hips', size: [15, 4, 11], pivot: [7.5, 3.5, 5.5], at: [6, 2.5, 3.5] });
    bell(shirt, 7.5, 5.5, 0, 3, 6.8, 4.6, 6.3, 4, 'top');
    shirt.paint(0, 0, 0, 14, 0, 10, 'green');
    surface(shirt, (x, y, z) => (y === 1 && (x + z) % 3 === 0 ? 'greenL' : null));
    arms(m, t, { w: 4, sleeve: 'sleeve', cuff: 'green', out: 1.1 });

    // ---- glava: kovrdze, pegice, sirok osmeh i venac od poljskog cveca
    const h = head(m, t);
    face(h, { mood: 'kind' });
    h.set(3, 3, 10, 'freckle').set(9, 3, 10, 'freckle').set(4, 2, 10, 'freckle').set(8, 2, 10, 'freckle');
    h.box(1, 8, 1, 11, 10, 9, 'hair').box(2, 11, 2, 10, 11, 9, 'hair').box(1, 3, 0, 11, 10, 2, 'hair');
    h.box(1, 5, 1, 1, 9, 7, 'hair').box(11, 5, 1, 11, 9, 7, 'hair').box(2, 9, 10, 10, 9, 10, 'hair');
    // kovrdze: okrugli cuperci po temenu i potiljku (svetli vrh, tamnije dno)
    for (let x = 2; x <= 10; x += 3)
      for (let z = 2; z <= 9; z += 3) h.sphere(x + 0.5, 11.6, z + 0.5, 1.25, (x + z) % 2 ? 'hairL' : 'hair');
    for (let x = 1; x <= 11; x += 3)
      for (let y = 4; y <= 9; y += 3) h.sphere(x + 0.5, y + 0.5, 0.6, 1.2, (x + y) % 2 ? 'hair' : 'hairD');
    for (const x of [2, 5, 8, 11]) h.set(x, 8, 11 - 1, 'hairL').set(x - 1, 7, 10, x % 2 ? 'hair' : null);
    h.set(1, 7, 10, null).set(10, 7, 10, null);
    const wreath = m.part('wreath', { parent: 'head', size: [15, 4, 15], pivot: [7.5, 0, 7.5], at: [6.5, 9, 6] });
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      wreath.set(
        Math.floor(7.5 + 6.6 * Math.sin(a)),
        0,
        Math.floor(7.5 + 6.6 * Math.cos(a)),
        i % 3 ? 'green' : 'greenD',
      );
    }
    const kinds = [
      ['poppy', 'eye'],
      ['corn', 'white'],
      ['white', 'sun'],
      ['sun', 'poppy'],
    ];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2,
        [petal, heart] = kinds[i % 4];
      const x = Math.floor(7.5 + 6.8 * Math.sin(a)),
        z = Math.floor(7.5 + 6.8 * Math.cos(a));
      wreath.box(x, 1, z, x, 1, z, petal).set(x, 2, z, heart);
      wreath.set(x + (Math.sin(a) > 0 ? -1 : 1), 1, z, petal).set(x, 1, z + (Math.cos(a) > 0 ? -1 : 1), petal);
    }
    flower(wreath, 7, 1, 14, 'poppy', 'eye'); // veliki mak napred

    // ---- buktinja (desna): drvena drska, platnom obmotan vrh, plamen je poseban deo (treperi)
    const torch = m.part('torch', { parent: 'armR', size: [5, 11, 5], pivot: [2.5, 3, 2.5], at: [2, 1, 2.5] });
    torch.cylinder('y', 2.5, 2.5, 0.9, 0, 8, 'wood').box(2, 0, 2, 2, 8, 2, 'woodL');
    torch.cylinder('y', 2.5, 2.5, 1.6, 7, 9, 'cloth').box(1, 8, 1, 3, 8, 3, 'woodD');
    torch.cylinder('y', 2.5, 2.5, 1.6, 10, 10, 'fireD');
    // plamen u obliku kapi: siroko dno, uzan vrh; boje po visini (crveno dno, narandzasto telo, zut vrh)
    const fl = m.part('flame', { parent: 'torch', size: [7, 10, 7], pivot: [3.5, 0, 3.5], at: [2.5, 10.5, 2.5] });
    fl.ellipsoid(3.5, 2.4, 3.5, 2.6, 2.4, 2.6, 'fire').ellipsoid(3.5, 4.8, 3.5, 1.8, 2.6, 1.8, 'fire');
    fl.box(3, 7, 3, 3, 9, 3, 'fireL').box(4, 6, 3, 4, 7, 3, 'fireL').box(2, 6, 4, 2, 6, 4, 'fireL');
    surface(fl, (x, y, z) =>
      y <= 0 ? 'fireD' : y >= 6 ? 'fireL' : z >= 5 && x >= 3 && x <= 4 && y >= 2 && y <= 4 ? 'fireW' : null,
    );
    // snop zita (leva): klasje gore, vezano crvenom trakom u saci
    const sheaf = m.part('sheaf', { parent: 'armL', size: [7, 17, 7], pivot: [3.5, 5, 3.5], at: [2, 1, 2.5] });
    for (const [x, z, top] of [
      [3, 3, 15],
      [2, 3, 13],
      [4, 3, 14],
      [3, 2, 13],
      [3, 4, 14],
      [2, 2, 12],
      [4, 4, 12],
      [1, 3, 11],
      [5, 3, 12],
    ]) {
      const lean = x < 3 ? -1 : x > 3 ? 1 : 0;
      sheaf.box(x, 0, z, x, top - 4, z, 'wheatD');
      sheaf.box(x + lean, top - 3, z, x + lean, top, z, 'wheat').set(x + lean, top, z, 'wheatL');
    }
    sheaf.box(2, 4, 2, 4, 6, 4, 'wheatD').box(2, 5, 2, 4, 5, 4, 'ribbon');

    // ---- animacije: plamen stalno treperi, venac poskakuje
    const flicker = {
      flame: [
        [0, { rz: -6, y: 0 }],
        [0.25, { rz: 5, y: 0.5 }],
        [0.5, { rz: -3, y: 0.2 }],
        [0.75, { rz: 7, y: 0.6 }],
      ],
    };
    const rest = { torch: [[0, { rx: 20, rz: -18 }]], sheaf: [[0, { rx: 10 }]] };
    idle(
      m,
      {
        ...rest,
        ...flicker,
        wreath: [
          [0, { y: 0 }],
          [0.5, { y: 0.3 }],
        ],
      },
      { armR: -20, armL: -10, dur: 1.4, armRz: 16 },
    );
    walk(
      m,
      {
        ...rest,
        ...flicker,
        shirt: [
          [0, { rx: 3 }],
          [0.25, { rx: 0 }],
          [0.5, { rx: 3 }],
          [0.75, { rx: 0 }],
        ],
        wreath: [
          [0, { y: 0 }],
          [0.25, { y: 0.5 }],
          [0.5, { y: 0 }],
          [0.75, { y: 0.5 }],
        ],
      },
      { armR: -20, armSwing: 22, swing: 32, dur: 0.58, bob: 1.3, armRz: 16 },
    );
    // napad: siroki dijagonalni zamah buktinjom odozgo (plamen se razvuce)
    m.anim('attack', {
      dur: 0.6,
      loop: false,
      hit: 0.5,
      keys: {
        armR: [
          [0, { rx: -20, rz: 16 }],
          [0.3, { rx: -170, rz: 25 }],
          [0.5, { rx: -40, rz: -20 }],
          [0.72, { rx: -30, rz: -20 }],
          [1, { rx: -20, rz: 16 }],
        ],
        torch: [
          [0, { rx: 20, rz: -18 }],
          [0.3, { rx: 0 }],
          [0.5, { rx: 60 }],
          [1, { rx: 20, rz: -18 }],
        ],
        flame: [
          [0, { rz: -6 }],
          [0.3, { rx: 20, rz: 0 }],
          [0.5, { rx: -30, rz: 10 }],
          [1, { rz: -6 }],
        ],
        torso: [
          [0, { rx: 0, ry: 0 }],
          [0.3, { rx: -10, ry: 22 }],
          [0.5, { rx: 14, ry: -16 }],
          [1, { rx: 0, ry: 0 }],
        ],
        armL: [
          [0, { rx: -10, rz: -5 }],
          [0.3, { rx: -30, rz: -30 }],
          [0.5, { rx: 10, rz: -20 }],
          [1, { rx: -10, rz: -5 }],
        ],
        legL: [
          [0, { rx: 0 }],
          [0.5, { rx: -24 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0, { rx: 0 }],
          [0.5, { rx: 16 }],
          [1, { rx: 0 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.3, { y: 1 }],
          [0.5, { y: 0 }],
        ],
        sheaf: [[0, { rx: 10 }]],
      },
    });
    // magija: buktinja i snop uvis, plamen bukne
    cast(
      m,
      {
        torch: [
          [0, { rx: 20, rz: -18 }],
          [0.45, { rx: 160 }],
          [1, { rx: 20, rz: -18 }],
        ],
        sheaf: [
          [0, { rx: 10 }],
          [0.45, { rx: 150 }],
          [1, { rx: 10 }],
        ],
        flame: [
          [0, { y: 0, rz: -6 }],
          [0.45, { y: 1.5, rz: 8 }],
          [0.62, { y: 0.8, rz: -8 }],
          [1, { y: 0, rz: -6 }],
        ],
        wreath: [
          [0, { y: 0 }],
          [0.45, { y: 1 }],
          [0.62, { y: 0 }],
        ],
      },
      { armR: -20, armL: -10, armRz: 16 },
    );
  },
);
