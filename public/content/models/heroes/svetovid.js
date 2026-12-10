// Svetovid, cetvoroliki bog rata i obilja: jedna glava sa cetiri lica (napred, levo, desno, nazad) i brkovima,
// visoka crvena kapa sa krznenim obodom (kao na idolu iz Zbruca), bela tunika sa crvenim vezom, mac u desnoj i
// rog izobilja pun voca i zita u levoj ruci.
import { model } from '../../../engine/voxel/builder.js';
import { fam, tbox, bell, surface, legs, torso, arms, head, face, idle, walk, cast } from './bogovi-kit.js';

// Lice na boku ili potiljku glave (koza 11x10x10 iz kita). `at(u, y, out)` daje voxel za vodoravni pomak u
// (od -3 do 3 oko sredine lica), visinu y i pomak ka spolja (0 = povrsina, 1 = nos).
function sideFace(h, at) {
  const put = (u, y, out, c) => h.set(...at(u, y, out), c);
  for (const s of [-1, 1]) {
    put(s * 2, 4, 0, 'eye');
    put(s * 3, 4, 0, 'eye');
    put(s * 2, 5, 0, 'eye');
    put(s * 3, 5, 0, 'white');
    put(s * 2, 7, 0, 'brow');
    put(s * 3, 7, 0, 'brow');
    put(s * 3, 3, 0, 'blush');
    for (let u = 1; u <= 3; u++) put(s * u, 2, 0, u === 3 ? 'stacheD' : 'stache');
    put(s * 3, 1, 0, 'stacheD');
  }
  put(0, 2, 0, 'stache');
  put(0, 3, 1, 'skinD');
  put(0, 4, 1, 'skinD');
}

export default model(
  'svetovid',
  {
    voxel: 0.055,
    meta: { name: 'Svetovid', group: 'heroes' },
    palette: {
      ...fam('skin', '#eeb68e'),
      blush: '#e88a72',
      eye: '#1f1a2e',
      white: '#ffffff',
      brow: '#6a3e1c',
      lip: '#9a4436',
      ...fam('stache', '#9a5f2a', 0.7, 1.25),
      ...fam('top', '#f3ebd8', 0.82, 1.06),
      sleeve: '#f3ebd8',
      sleeveD: '#cfc2a6',
      sleeveL: '#fffaf0',
      ...fam('red', '#cc3a2e', 0.7),
      ...fam('gold', '#f4c445', 0.72),
      ...fam('trim', '#cc3a2e', 0.7),
      ...fam('fur', '#7a5032', 0.7),
      ...fam('pants', '#37487e'),
      ...fam('boot', '#6a4026'),
      ...fam('steel', '#b8c6d6', 0.68, 1.2),
      ...fam('horn', '#c98c3c', 0.7),
      ...fam('apple', '#e8443a', 0.72),
      ...fam('grape', '#8e4ec0', 0.72),
      ...fam('wheat', '#f2cc4a', 0.75),
      ...fam('leaf', '#4caa48', 0.7),
    },
  },
  m => {
    // ---- telo: bela tunika do kolena sa crvenim vezom i zlatnim pojasom
    legs(m, { hipsW: 13, legW: 5, spread: 2.8 });
    const t = torso(m, { w: 15, h: 11, d: 8, hipsW: 13 });
    t.box(1, 0, 0, 13, 1, 7, 'gold')
      .paint(1, 1, 0, 13, 1, 7, 'goldL')
      .box(6, 0, 8 - 1, 8, 1, 7, 'red');
    t.box(7, 2, 7, 7, 10, 7, 'red').box(5, 9, 7, 9, 10, 7, 'red').set(6, 8, 7, 'redL').set(8, 8, 7, 'redL');
    for (let y = 3; y <= 7; y += 2) t.set(6, y, 7, 'redD').set(8, y, 7, 'redD');
    const tunic = m.part('tunic', { parent: 'hips', size: [17, 6, 12], pivot: [8.5, 5.5, 6], at: [6.5, 2.5, 3.5] });
    bell(tunic, 8.5, 6, 0, 5, 7.8, 5.4, 7, 4.4, 'top');
    tunic.paint(0, 0, 0, 16, 1, 11, 'red').paint(0, 0, 0, 16, 0, 11, 'redD');
    surface(tunic, (x, y, z) => (y === 2 && (x + z) % 2 === 0 ? 'gold' : null));
    arms(m, t, { w: 5, sleeve: 'sleeve', cuff: 'red', out: 1.5 });
    // kratki crveni plast
    const cape = m.part('cape', { parent: 'torso', size: [15, 14, 2], pivot: [7.5, 13, 1], at: [7.5, 10.5, -0.6] });
    tbox(cape, 0, 0, 0, 14, 13, 1, 'red').box(0, 13, 0, 14, 13, 1, 'gold').box(0, 0, 0, 14, 0, 1, 'gold');

    // ---- glava sa cetiri lica i visoka kapa
    const h = head(m, t);
    face(h, { mood: 'stern', mouth: false });
    h.box(3, 2, 10, 9, 2, 10, 'stache').box(2, 1, 10, 3, 1, 10, 'stacheD').box(9, 1, 10, 10, 1, 10, 'stacheD');
    h.box(4, 2, 11, 8, 2, 11, 'stacheL');
    sideFace(h, (u, y, out) => [1 - out, y, 6 + u]); // levo lice
    sideFace(h, (u, y, out) => [11 + out, y, 6 - u]); // desno lice
    sideFace(h, (u, y, out) => [6 - u, y, 1 - out]); // lice na potiljku
    const cap = m.part('cap', { parent: 'head', size: [13, 8, 13], pivot: [6.5, 0, 6.5], at: [6.5, 8.5, 6] });
    cap.box(0, 0, 0, 12, 1, 12, 'fur').box(1, 0, 0, 11, 1, 12, 'fur').paint(0, 1, 0, 12, 1, 12, 'furL');
    for (const [x, z] of [
      [0, 0],
      [12, 0],
      [0, 12],
      [12, 12],
    ])
      cap.set(x, 0, z, null).set(x, 1, z, null);
    for (let y = 2; y <= 6; y++) {
      const r = 5.6 - (y - 2) * 0.95;
      cap.ellipsoid(6.5, y + 0.5, 6.5, r, 0.5, r, y > 4 ? 'redL' : 'red');
    }
    cap.paint(0, 2, 0, 12, 2, 12, 'redD').box(6, 7, 6, 6, 7, 6, 'gold');
    for (let x = 1; x <= 11; x += 2) cap.set(x, 0, 12, 'furD').set(x, 0, 0, 'furD');

    // ---- mac: drska u saci, zlatni krstobran, siroka ostrica duz z (u mirovanju vrhom napred-gore)
    const sword = m.part('sword', { parent: 'armR', size: [3, 7, 22], pivot: [1.5, 3.5, 2], at: [2.5, 1, 2.5] });
    sword.box(1, 3, 0, 1, 3, 4, 'fur').set(1, 3, 0, 'gold').box(0, 2, 0, 2, 4, 0, 'gold'); // drska i jabuka
    sword.box(0, 0, 5, 2, 6, 5, 'gold').box(1, 0, 5, 1, 6, 5, 'goldL').set(1, 3, 6, 'red'); // krstobran
    for (let z = 6; z <= 21; z++) {
      const w = z > 18 ? 21 - z : 1;
      sword.box(1, 3 - w, z, 1, 3 + w, z, 'steel');
    }
    sword.box(1, 3, 7, 1, 3, 19, 'steelL').box(1, 1, 7, 1, 1, 18, 'steelD');

    // ---- rog izobilja u levoj ruci: S-krivina, zasiljeni kraj se uvija ispod sake, siroko grlo napred-gore
    // puno voca i klasja (saka ga drzi oko sredine, y 6 / z 4 dela)
    const horn = m.part('cornucopia', { parent: 'armL', size: [9, 19, 14], pivot: [4.5, 6, 4], at: [2.5, 1, 2.5] });
    for (let k = 0; k <= 26; k++) {
      const u = k / 26,
        y = 1.5 + 12 * u,
        z = 4 + 6 * u * u - 3 * Math.sin(Math.PI * u),
        r = 0.6 + 2.2 * u * u + 0.4 * u;
      horn.sphere(4.5, y, z, r, k % 6 === 5 ? 'gold' : u > 0.55 ? 'hornL' : u < 0.25 ? 'hornD' : 'horn');
    }
    horn.ellipsoid(4.5, 13.8, 10, 2.6, 0.6, 2.6, 'hornD'); // grlo
    horn.sphere(3.3, 14.8, 9.6, 1.6, 'apple').sphere(6.2, 14.6, 11, 1.4, 'grape').set(6, 15, 11, 'grapeL');
    horn.set(3, 15, 9, 'appleL').set(3, 16, 10, 'leaf').set(2, 16, 9, 'leafL');
    for (const [x, z] of [
      [5, 9],
      [4, 10],
      [6, 9],
    ])
      horn.box(x, 14, z, x, 18, z, 'wheat').set(x, 18, z, 'wheatL');
    horn.sphere(4.5, 14, 12, 1, 'wheat');

    // ---- animacije
    const rest = { sword: [[0, { rx: -22 }]], cornucopia: [[0, { rx: 10 }]] };
    idle(
      m,
      {
        ...rest,
        cape: [
          [0, { rx: 4 }],
          [0.5, { rx: 8 }],
        ],
        head: [
          [0, { ry: -20 }],
          [0.5, { ry: 20 }],
        ],
      },
      { armR: -16, armL: -14, dur: 2.4 },
    );
    walk(
      m,
      {
        ...rest,
        cape: [
          [0, { rx: 14 }],
          [0.25, { rx: 22 }],
          [0.5, { rx: 14 }],
          [0.75, { rx: 22 }],
        ],
        tunic: [
          [0, { rx: 3 }],
          [0.25, { rx: 0 }],
          [0.5, { rx: 3 }],
          [0.75, { rx: 0 }],
        ],
        armL: [
          [0, { rx: -26, rz: -5 }],
          [0.5, { rx: -6, rz: -5 }],
        ],
      },
      { armR: -16 },
    );
    // napad: siroki vodoravni zamah macem s desna na levo
    m.anim('attack', {
      dur: 0.62,
      loop: false,
      hit: 0.52,
      keys: {
        armR: [
          [0, { rx: -16, rz: 5 }],
          [0.32, { rx: -70, ry: 70, rz: 10 }],
          [0.52, { rx: -85, ry: -45, rz: 0 }],
          [0.7, { rx: -75, ry: -55, rz: 0 }],
          [1, { rx: -16, rz: 5 }],
        ],
        sword: [
          [0, { rx: -22 }],
          [0.32, { rx: 70 }],
          [0.52, { rx: 80 }],
          [0.7, { rx: 70 }],
          [1, { rx: -22 }],
        ],
        torso: [
          [0, { ry: 0, rx: 0 }],
          [0.32, { ry: 30, rx: -4 }],
          [0.52, { ry: -30, rx: 8 }],
          [0.7, { ry: -34, rx: 6 }],
          [1, { ry: 0, rx: 0 }],
        ],
        armL: [
          [0, { rx: -14, rz: -5 }],
          [0.32, { rx: -30, rz: -20 }],
          [0.52, { rx: 10, rz: -25 }],
          [1, { rx: -14, rz: -5 }],
        ],
        legL: [
          [0, { rx: 0 }],
          [0.52, { rx: -18 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0, { rx: 0 }],
          [0.52, { rx: 12 }],
          [1, { rx: 0 }],
        ],
        cape: [
          [0, { rx: 4 }],
          [0.52, { rx: 26, rz: 10 }],
          [1, { rx: 4 }],
        ],
        cornucopia: [[0, { rx: 10 }]],
        head: [
          [0, { ry: -20 }],
          [0.32, { ry: 10 }],
          [0.52, { ry: -10 }],
          [1, { ry: -20 }],
        ],
      },
    });
    // magija: rog izobilja i mac ka nebu, glava se okrece pa sva cetiri lica gledaju svud
    cast(
      m,
      {
        ...rest,
        sword: [
          [0, { rx: -22 }],
          [0.45, { rx: 60 }],
          [1, { rx: -22 }],
        ],
        cornucopia: [
          [0, { rx: 10 }],
          [0.45, { rx: 120 }],
          [1, { rx: 10 }],
        ],
        head: [
          [0, { ry: -20, rx: 0 }],
          [0.2, { ry: -40, rx: 6 }],
          [0.45, { ry: 60, rx: -12 }],
          [0.7, { ry: 20, rx: -4 }],
          [1, { ry: -20, rx: 0 }],
        ],
        cape: [
          [0, { rx: 4 }],
          [0.45, { rx: 40 }],
          [1, { rx: 4 }],
        ],
      },
      { armR: -16, armL: -14 },
    );
  },
);
