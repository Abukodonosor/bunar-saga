// Morana: boginja zime i smrti (boss arena i dogadjaja). Visoka i bleda, plavo-bela koza, oci koje sijaju kao
// led, kruna od ledenica, duga tamnoplava kosa koja vijori (tamna da bi bledo lice odskocilo), haljina-zvono sa
// pahuljama i ledenim porubom, visoka ledena kragna, siroki rukavi sa ledenicama, ogrtac i velika kosa sa ledenim
// secivom. ~62 voxela.
import { model } from '../../../engine/voxel/builder.js';
import { tones } from './kit.js';

export default model(
  'morana',
  {
    voxel: 0.065,
    meta: { name: 'Morana', group: 'bosses' },
    palette: {
      ...tones({
        skin: '#d8e6f4',
        hair: '#33407e',
        gown: '#3f6fc4',
        frost: '#a9dcf6',
        ice: '#9fe2ff',
        cape: '#2a3170',
        pole: '#4a3a62',
        silver: '#c9d3e6',
      }),
      glow: '#5ff4ff',
      white: '#ffffff',
      lid: '#2a2f6a',
      lips: '#3c4a9a',
    },
  },
  m => {
    // ---- kukovi (koren) i haljina-zvono do zemlje, sa sleppom pozadi
    const hips = m.part('hips', { size: [16, 4, 12], pivot: [8, 0, 6], at: [0, 22, 0] });
    hips.box(3, 0, 2, 12, 3, 9, 'gown');
    const gown = m.part('gown', { parent: 'hips', size: [27, 24, 27], pivot: [13.5, 23, 13.5], at: [8, 1, 6] });
    for (let y = 0; y <= 23; y++) {
      const r = 12.8 - y * 0.32,
        cz = 13.5 - (1 - y / 23) * 1.6,
        rz = r * (y < 8 ? 1.05 : 0.9);
      for (let x = 0; x < 27; x++)
        for (let z = 0; z < 27; z++) {
          const u = (x + 0.5 - 13.5) / r,
            v = (z + 0.5 - cz) / rz;
          if (u * u + v * v <= 1) gown.set(x, y, z, 'gown');
        }
    }
    // nabori, ledeni porub sa zupcima, pahulje i srebrni rub
    for (let x = 1; x < 27; x += 4) gown.paint(x, 2, 0, x, 16, 26, 'gownD', 'gown');
    gown.paint(0, 0, 0, 26, 2, 26, 'frost').paint(0, 3, 0, 26, 3, 26, 'silver');
    for (let x = 0; x < 27; x += 2) gown.paint(x, 2, 0, x, 2, 26, 'ice');
    gown.paint(0, 0, 0, 26, 0, 26, 'frostD');
    for (const [cx, cy] of [
      [13, 11],
      [7, 7],
      [19, 7],
      [10, 17],
      [17, 17],
    ]) {
      gown
        .paint(cx - 2, cy, 20, cx + 2, cy, 26, 'white', 'gownD')
        .paint(cx - 2, cy, 20, cx + 2, cy, 26, 'white', 'gown');
      gown
        .paint(cx, cy - 2, 20, cx, cy + 2, 26, 'white', 'gownD')
        .paint(cx, cy - 2, 20, cx, cy + 2, 26, 'white', 'gown');
      gown
        .paint(cx - 1, cy - 1, 20, cx - 1, cy - 1, 26, 'frost', 'gown')
        .paint(cx + 1, cy + 1, 20, cx + 1, cy + 1, 26, 'frost', 'gown');
      gown
        .paint(cx + 1, cy - 1, 20, cx + 1, cy - 1, 26, 'frost', 'gown')
        .paint(cx - 1, cy + 1, 20, cx - 1, cy + 1, 26, 'frost', 'gown');
    }
    gown.paint(0, 20, 0, 26, 23, 26, 'gownL', 'gown');

    // ---- trup: uzan struk, ramena siroka; srebrno vezivanje, dekolte
    const torso = m.part('torso', { parent: 'hips', size: [19, 15, 12], pivot: [9.5, 0, 6], at: [8, 3, 6] });
    for (let y = 0; y <= 14; y++) {
      const hw = Math.min(8.6, 4.6 + y * 0.32),
        rz = 3.8 + y * 0.12;
      for (let x = 0; x < 19; x++)
        for (let z = 0; z < 12; z++) {
          const u = (x + 0.5 - 9.5) / hw,
            v = (z + 0.5 - 6) / rz;
          if (u * u + v * v <= 1 || (y >= 12 && Math.abs(u) <= 1 && Math.abs(v) <= 0.9)) torso.set(x, y, z, 'gown');
        }
    }
    // zatvoren okovratnik (tamni, sa srebrnim rubom) da bledo lice jasno odskoci od tela
    torso
      .paint(6, 10, 8, 12, 14, 11, 'cape')
      .paint(6, 10, 8, 12, 10, 11, 'silver')
      .paint(8, 13, 8, 10, 14, 11, 'skinD');
    for (let y = 1; y <= 8; y += 2) torso.paint(8, y, 9, 10, y, 11, 'silver');
    torso.paint(0, 0, 0, 18, 0, 11, 'silver').paint(0, 0, 0, 18, 14, 2, 'gownD', 'gown');
    torso.box(9, 8, 12, 9, 9, 12, 'ice').set(9, 8, 12, 'glow'); // privezak od leda

    // ledena kragna: kristali koji se dizu iza glave
    const collar = m.part('collar', { parent: 'torso', size: [22, 14, 6], pivot: [11, 0, 3], at: [9.5, 13, 3] });
    for (const [x, h] of [
      [1, 5],
      [3, 8],
      [5, 11],
      [7, 13],
      [9, 10],
      [11, 13],
      [13, 10],
      [15, 13],
      [17, 11],
      [19, 8],
    ]) {
      collar.box(x, 0, 1, x + 1, h - 2, 3, 'ice').box(x, h - 2, 2, x + 1, h - 1, 2, 'iceL');
      collar.box(x, 0, 1, x, h - 3, 1, 'iceD');
    }
    collar.box(8, 0, 2, 13, 13, 5, null); // mesto za vrat i kosu

    // ---- ogrtac (taman, sa ledenim rubom), vijori
    const cape = m.part('cape', { parent: 'torso', size: [20, 36, 2], pivot: [10, 35, 1], at: [9.5, 13.5, -0.5] });
    for (let y = 0; y <= 35; y++) {
      const half = 7 + Math.round((1 - y / 35) * 3);
      cape.box(10 - half, y, 0, 9 + half, y, 1, 'cape');
    }
    for (let x = 0; x < 20; x += 3) cape.box(x, 0, 0, x, 34, 0, 'capeD');
    for (let x = 0; x < 20; x++) cape.box(x, 0, 0, x, x % 3 === 0 ? 3 : 1, 1, x % 3 === 0 ? 'ice' : 'frost');
    for (let x = 1; x < 20; x += 3) cape.box(x, 0, 0, x, 0, 1, null);
    cape.paint(0, 0, 0, 0, 35, 1, 'capeL').paint(19, 0, 0, 19, 35, 1, 'capeL');

    // ---- glava: bleda, oci sijaju, tamni kapci, plave usne, kosa uokviruje lice
    const head = m.part('head', { parent: 'torso', size: [14, 14, 13], pivot: [7, 0, 6], at: [9.5, 14.5, 6.5] });
    head.ellipsoid(7, 6.5, 6.5, 5.4, 6.5, 5.6, 'skin').box(3, 2, 7, 10, 8, 11, 'skin');
    head.box(4, 1, 8, 9, 1, 10, 'skin').box(5, 0, 8, 8, 0, 10, 'skin'); // siljata brada
    head.box(3, 5, 11, 5, 6, 11, 'lid').box(8, 5, 11, 10, 6, 11, 'lid');
    head.box(4, 5, 12, 5, 5, 12, 'glow').box(8, 5, 12, 9, 5, 12, 'glow').set(4, 6, 12, 'white').set(9, 6, 12, 'white');
    head.box(3, 7, 11, 5, 7, 11, 'hairD').box(8, 7, 11, 10, 7, 11, 'hairD');
    head.box(6, 3, 12, 7, 4, 12, 'skinD').box(5, 2, 11, 8, 2, 11, 'lips');
    head.box(3, 3, 11, 3, 4, 11, 'skinD').box(10, 3, 11, 10, 4, 11, 'skinD');
    // kosa: teme i pramenovi pored lica
    head.ellipsoid(7, 9, 6, 6, 4, 6, 'hair').box(1, 0, 3, 2, 9, 9, 'hair').box(11, 0, 3, 12, 9, 9, 'hair');
    head.box(2, 8, 9, 11, 9, 11, 'hair').box(3, 9, 11, 10, 9, 11, 'hairL');
    head.box(1, 0, 9, 2, 3, 10, 'hairD').box(11, 0, 9, 12, 3, 10, 'hairD');
    head.paint(0, 11, 0, 13, 13, 12, 'hairL', 'hair');

    // duga kosa niz ledja (vijori)
    const hair = m.part('hair', { parent: 'head', size: [14, 28, 5], pivot: [7, 27, 1], at: [7, 11, 1.5] });
    for (let y = 0; y <= 27; y++) {
      const half = 6 - Math.round(((27 - y) / 27) * 2) - (y < 4 ? 4 - y : 0);
      hair.box(7 - half, y, 0, 6 + half, y, 3, 'hair');
    }
    for (let x = 1; x < 14; x += 3) hair.paint(x, 0, 0, x, 25, 0, 'hairD');
    hair.paint(0, 0, 3, 13, 27, 3, 'hairL', 'hair');

    // kruna od ledenica
    const crown = m.part('crown', { parent: 'head', size: [16, 12, 14], pivot: [8, 0, 7], at: [7, 10.5, 6] });
    crown.cylinder('y', 8, 7, 6.2, 0, 1, 'silver').cylinder('y', 8, 7, 5.2, 0, 1, null);
    crown.cylinder('y', 8, 7, 6.2, 0, 0, 'silverD');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 * Math.PI,
        x = Math.round(8 + Math.sin(a) * 5.6 - 0.5),
        z = Math.round(7 + Math.cos(a) * 5.6 - 0.5),
        front = Math.cos(a);
      const h = Math.round(4 + (front + 1) * 3.2);
      crown
        .box(x, 2, z, x, h, z, 'ice')
        .set(x, h + 1, z, 'iceL')
        .set(x, 2, z, 'iceD');
    }
    crown.box(7, 2, 12, 8, 11, 13, 'ice').box(7, 10, 13, 8, 11, 13, 'iceL').box(7, 5, 13, 8, 6, 13, 'glow');

    // ---- ruke: tanke, sa sirokim rukavima koji se zavrsavaju ledenicama
    for (const side of [-1, 1]) {
      const R = side > 0;
      const arm = m.part(R ? 'armR' : 'armL', {
        parent: 'torso',
        size: [6, 13, 6],
        pivot: [3, 12, 3],
        at: [9.5 + side * 9.5, 13, 6],
      });
      arm.box(1, 0, 1, 4, 12, 4, 'gown').box(0, 9, 0, 5, 12, 5, 'frost').box(0, 12, 0, 5, 12, 5, 'silver');
      arm.paint(R ? 4 : 1, 0, 1, R ? 4 : 1, 8, 4, 'gownD');
      const fore = m.part(R ? 'foreR' : 'foreL', {
        parent: R ? 'armR' : 'armL',
        size: [11, 14, 11],
        pivot: [5.5, 13, 5.5],
        at: [3, 0.5, 3],
      });
      for (let y = 3; y <= 13; y++) {
        const r = 1.8 + (13 - y) * 0.36;
        fore.cylinder('y', 5.5, 5.5, r, y, y, y < 5 ? 'frost' : 'gown');
      }
      fore.cylinder('y', 5.5, 5.5, 2.4, 3, 9, null).cylinder('y', 5.5, 5.5, 3, 3, 4, 'cape');
      for (let a = 0; a < 8; a++) {
        const x = Math.round(5.5 + Math.cos((a / 8) * 2 * Math.PI) * 4.6 - 0.5),
          z = Math.round(5.5 + Math.sin((a / 8) * 2 * Math.PI) * 4.6 - 0.5);
        fore.box(x, 1, z, x, 2, z, 'ice').set(x, 0, z, a % 2 ? 'iceL' : null);
      }
      // saka: dugi bledi prsti
      fore.box(4, 0, 4, 6, 4, 6, 'skin').box(4, 0, 6, 6, 1, 7, 'skin').box(4, 0, 4, 6, 0, 6, 'skinD');
    }

    // ---- kosa (kosa sa ledenim secivom): drska od tamnog drveta sa srebrnim okovima, secivo ka spolja
    const scythe = m.part('scythe', { parent: 'foreR', size: [24, 50, 5], pivot: [2.5, 15, 2.5], at: [5.5, 2, 5.5] });
    scythe.cylinder('y', 2.5, 2.5, 1.2, 0, 46, 'pole').box(2, 0, 2, 2, 46, 2, 'poleL');
    for (const y of [12, 26, 40]) scythe.cylinder('y', 2.5, 2.5, 1.6, y, y + 1, 'silver');
    scythe.cylinder('y', 2.5, 2.5, 1.8, 44, 47, 'silver').box(1, 48, 1, 3, 49, 3, 'ice').set(2, 49, 2, 'glow');
    for (let t = 0; t <= 20; t++) {
      const x = 3 + t,
        yTop = Math.round(46 - (t / 20) ** 2 * 11),
        th = Math.max(1, Math.round(5 - t * 0.2));
      scythe.box(x, yTop - th, 1, x, yTop, 3, 'ice').set(x, yTop, 2, 'iceL');
      scythe.box(x, yTop - th, 1, x, yTop - th, 3, 'white'); // ostrica (dole, unutra)
      if (t > 2 && t < 16) scythe.set(x, yTop - 1, 1, 'iceD');
    }
    scythe.box(3, 42, 1, 5, 47, 3, 'silver');

    // ---- animacije
    const sway = (a, b) => [
      [0, a],
      [0.5, b],
    ];
    m.anim('idle', {
      dur: 2.6,
      keys: {
        hips: sway({ y: 0 }, { y: 0.8 }),
        gown: sway({ rz: -1.5 }, { rz: 1.5 }),
        torso: sway({ rx: -2, rz: 1 }, { rx: 0, rz: -1 }),
        head: sway({ rx: 4, rz: 3 }, { rx: 0, rz: -3 }),
        hair: sway({ rx: 8, rz: -3 }, { rx: 14, rz: 3 }),
        cape: sway({ rx: 6 }, { rx: 11 }),
        armL: sway({ rx: -30, rz: -14 }, { rx: -40, rz: -18 }),
        foreL: sway({ rx: -40 }, { rx: -50 }),
        armR: sway({ rx: -8, rz: 12 }, { rx: -10, rz: 14 }),
        foreR: sway({ rx: -36 }, { rx: -38 }),
        scythe: sway({ rx: 36, rz: -12 }, { rx: 38, rz: -14 }),
      },
    });
    m.anim('walk', {
      dur: 1.2,
      keys: {
        hips: [
          [0, { y: 0 }],
          [0.25, { y: 1 }],
          [0.5, { y: 0 }],
          [0.75, { y: 1 }],
        ],
        gown: [
          [0, { rz: -4, rx: -3 }],
          [0.25, { rz: 0, rx: -6 }],
          [0.5, { rz: 4, rx: -3 }],
          [0.75, { rz: 0, rx: -6 }],
        ],
        torso: sway({ ry: 6, rx: 4 }, { ry: -6, rx: 4 }),
        head: sway({ ry: -5 }, { ry: 5 }),
        hair: sway({ rx: 26, rz: -4 }, { rx: 32, rz: 4 }),
        cape: sway({ rx: 24 }, { rx: 32 }),
        armL: sway({ rx: -20, rz: -16 }, { rx: 10, rz: -16 }),
        foreL: sway({ rx: -30 }, { rx: -20 }),
        armR: sway({ rx: 6, rz: 12 }, { rx: -16, rz: 12 }),
        foreR: sway({ rx: -36 }, { rx: -40 }),
        scythe: sway({ rx: 36, rz: -12 }, { rx: 44, rz: -12 }),
      },
    });
    // napad: kosa se podigne i zamahne vodoravno ispred nje
    m.anim('attack', {
      dur: 1,
      loop: false,
      hit: 0.55,
      keys: {
        torso: [
          [0, { ry: 0 }],
          [0.35, { ry: 40, rx: -6 }],
          [0.55, { ry: -40, rx: 8 }],
          [0.8, { ry: -34, rx: 6 }],
          [1, { ry: 0 }],
        ],
        armR: [
          [0, { rx: -8, rz: 12 }],
          [0.35, { rx: -100, rz: 60 }],
          [0.55, { rx: -80, rz: -10 }],
          [0.8, { rx: -70, rz: -10 }],
          [1, { rx: -8, rz: 12 }],
        ],
        foreR: [
          [0, { rx: -36 }],
          [0.35, { rx: -20 }],
          [0.55, { rx: -10 }],
          [1, { rx: -36 }],
        ],
        scythe: [
          [0, { rx: 36, rz: -12 }],
          [0.35, { rx: 80, rz: -10 }],
          [0.55, { rx: 90, rz: 20 }],
          [1, { rx: 36, rz: -12 }],
        ],
        armL: [
          [0, { rx: -30, rz: -14 }],
          [0.35, { rx: -60, rz: -50 }],
          [0.55, { rx: -20, rz: -30 }],
          [1, { rx: -30, rz: -14 }],
        ],
        head: [
          [0, { ry: 0 }],
          [0.35, { ry: -20 }],
          [0.55, { ry: 20 }],
          [1, { ry: 0 }],
        ],
        hair: [
          [0, { rx: 10 }],
          [0.55, { rx: 30, rz: 20 }],
          [1, { rx: 10 }],
        ],
        cape: [
          [0, { rx: 8 }],
          [0.55, { rx: 30, rz: 14 }],
          [1, { rx: 8 }],
        ],
        gown: [
          [0, { rz: 0 }],
          [0.55, { rz: 5 }],
          [1, { rz: 0 }],
        ],
      },
    });
    // posebna moc: mecava - obe ruke gore, kosa uvis, glava zabacena, kruna sija
    m.anim('cast', {
      dur: 1.5,
      loop: false,
      hit: 0.5,
      keys: {
        armL: [
          [0, { rx: -30, rz: -14 }],
          [0.4, { rx: -160, rz: -30 }],
          [0.85, { rx: -160, rz: -30 }],
          [1, { rx: -30, rz: -14 }],
        ],
        foreL: [
          [0, { rx: -40 }],
          [0.4, { rx: -10 }],
          [1, { rx: -40 }],
        ],
        armR: [
          [0, { rx: -8, rz: 12 }],
          [0.4, { rx: -160, rz: 30 }],
          [0.85, { rx: -160, rz: 30 }],
          [1, { rx: -8, rz: 12 }],
        ],
        foreR: [
          [0, { rx: -36 }],
          [0.4, { rx: 0 }],
          [1, { rx: -36 }],
        ],
        scythe: [
          [0, { rx: 36, rz: -12 }],
          [0.4, { rx: 0, rz: 0 }],
          [1, { rx: 36, rz: -12 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.4, { rx: -10 }],
          [0.85, { rx: -10 }],
          [1, { rx: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.4, { rx: -18 }],
          [0.85, { rx: -18 }],
          [1, { rx: 0 }],
        ],
        hair: [
          [0, { rx: 10 }],
          [0.4, { rx: 60 }],
          [0.6, { rx: 50, rz: 10 }],
          [0.85, { rx: 60, rz: -10 }],
          [1, { rx: 10 }],
        ],
        cape: [
          [0, { rx: 8 }],
          [0.4, { rx: 50 }],
          [0.85, { rx: 45 }],
          [1, { rx: 8 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.4, { y: 3 }],
          [0.85, { y: 3 }],
          [1, { y: 0 }],
        ],
        gown: [
          [0, { rz: 0 }],
          [0.5, { rz: 3 }],
          [0.7, { rz: -3 }],
          [1, { rz: 0 }],
        ],
      },
    });
  },
);
