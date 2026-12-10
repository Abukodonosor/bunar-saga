// Ptica u kojoj je snaga Bas Celika: mala, jarka, "svetli" (skoro bele i zlatne boje), sa plamenom krestom, repom od
// tri dugacka pera (zlatno, ruzicasto, tirkizno) i tri iskre koje kruze oko nje - mora da izgleda dragoceno i
// carobno da bi igraci znali sta da gadjaju. Leti (lebdi iznad tla), mase krilima. ~17 voxela.
import { model } from '../../../engine/voxel/builder.js';
import { tones } from './kit.js';

export default model(
  'ptica',
  {
    voxel: 0.075,
    meta: { name: 'Ptica Baš Čelika', group: 'bosses' },
    palette: {
      ...tones({
        gold: '#ffd23f',
        flame: '#ff8a3a',
        rose: '#ff5a9a',
        aqua: '#3ae0e8',
      }),
      core: '#fff8d8',
      white: '#ffffff',
      eye: '#2a1030',
      beak: '#ff6a2a',
    },
  },
  m => {
    // ---- telo (koren) lebdi iznad tla
    const body = m.part('body', { size: [7, 7, 9], pivot: [3.5, 3.5, 4.5], at: [0, 12, 0] });
    body.ellipsoid(3.5, 3.5, 4.5, 3, 3, 4.2, 'gold');
    body.ellipsoid(3.5, 3, 6, 2.3, 2.4, 2.6, 'core'); // svetle grudi
    body.paint(0, 5, 0, 6, 6, 8, 'goldL', 'gold').paint(0, 0, 0, 6, 1, 8, 'flame', 'gold');
    body.paint(0, 0, 0, 6, 6, 1, 'flame', 'gold');

    // ---- glava: kresta od plamenih pera, kljun, krupne oci sa odsjajem
    const head = m.part('head', { size: [6, 9, 7], parent: 'body', pivot: [3, 1, 2], at: [3.5, 5, 6.5] });
    head.sphere(3, 3, 3, 2.6, 'gold').sphere(3, 2.6, 3.6, 1.9, 'core');
    head.box(2, 2, 6, 3, 2, 6, 'beak').set(2, 2, 7, 'beak').set(3, 2, 6, 'flameD');
    head.box(1, 3, 5, 1, 4, 5, 'eye').box(4, 3, 5, 4, 4, 5, 'eye').set(1, 4, 5, 'white').set(4, 4, 5, 'white');
    head.box(2, 6, 2, 3, 7, 2, 'flame').set(2, 8, 1, 'rose').set(3, 8, 2, 'goldL');
    head.box(2, 6, 1, 3, 6, 1, 'flameL').set(3, 7, 3, 'rose').set(2, 6, 3, 'goldL');

    // ---- krila: perje od zlatnog ka narandzastom i ruzicastom na vrhu
    for (const side of [-1, 1]) {
      const R = side > 0;
      const wing = m.part(R ? 'wingR' : 'wingL', {
        parent: 'body',
        size: [6, 2, 7],
        pivot: [R ? 0 : 5, 1, 3],
        at: [R ? 6 : 1, 4.5, 4.5],
      });
      for (let i = 0; i <= 5; i++) {
        const x = R ? i : 5 - i,
          z0 = Math.min(3, i >> 1),
          z1 = 6 - (i > 3 ? i - 3 : 0);
        const c = i < 2 ? 'gold' : i < 4 ? 'flame' : 'rose';
        wing.box(x, 1, z0, x, 1, z1, c).set(x, 0, z0 + 1, `${c}D`);
        wing.set(x, 1, z1, `${c}L`);
      }
    }

    // ---- rep: tri duga pera
    const tail = m.part('tail', { parent: 'body', size: [7, 4, 7], pivot: [3.5, 2, 6], at: [3.5, 3, 0.5] });
    tail.box(3, 1, 0, 3, 1, 6, 'gold').set(3, 2, 0, 'goldL');
    tail.box(1, 1, 1, 1, 2, 5, 'rose').box(2, 1, 4, 2, 1, 6, 'rose').set(0, 2, 1, 'roseL');
    tail.box(5, 1, 1, 5, 2, 5, 'aqua').box(4, 1, 4, 4, 1, 6, 'aqua').set(6, 2, 1, 'aquaL');

    // ---- tri iskre koje kruze oko ptice
    for (const [i, c] of ['white', 'goldL', 'aquaL'].entries())
      m.part(`spark${i + 1}`, { parent: 'body', size: [1, 1, 1], pivot: [0.5, 0.5, 0.5], at: [3.5, 3.5, 4.5] }).set(
        0,
        0,
        0,
        c,
      );

    // ---- animacije
    const orbit = (r, phase, y = 0, n = 8) =>
      Array.from({ length: n + 1 }, (_, k) => {
        const a = phase + (k / n) * 2 * Math.PI;
        return [k / n, { x: Math.cos(a) * r, z: Math.sin(a) * r, y: y + Math.sin(a * 2) * 1.5 }];
      });
    const sparks = (r, y = 0) => ({
      spark1: orbit(r, 0, y),
      spark2: orbit(r * 1.15, 2.1, y + 2),
      spark3: orbit(r * 0.9, 4.2, y - 1.5),
    });
    const flap = (up, down) => ({
      wingL: [
        [0, { rz: -up }],
        [0.5, { rz: down }],
      ],
      wingR: [
        [0, { rz: up }],
        [0.5, { rz: -down }],
      ],
    });
    m.anim('idle', {
      dur: 0.5,
      keys: {
        body: [
          [0, { y: -0.6 }],
          [0.5, { y: 0.6 }],
        ],
        head: [
          [0, { rx: 4 }],
          [0.5, { rx: -6 }],
        ],
        tail: [
          [0, { rx: -8 }],
          [0.5, { rx: 8 }],
        ],
        ...flap(55, 35),
        ...sparks(7),
      },
    });
    const flyKeys = {
      body: [
        [0, { y: -0.5, rx: 14 }],
        [0.5, { y: 0.8, rx: 10 }],
      ],
      head: [
        [0, { rx: -10 }],
        [0.5, { rx: -14 }],
      ],
      tail: [
        [0, { rx: 10, ry: -6 }],
        [0.5, { rx: -4, ry: 6 }],
      ],
      ...flap(65, 45),
      ...sparks(6, -1),
    };
    m.anim('walk', { dur: 0.32, keys: flyKeys });
    m.anim('fly', { dur: 0.32, keys: flyKeys });
    // napad: obrusi se i kljucne
    m.anim('attack', {
      dur: 0.6,
      loop: false,
      hit: 0.5,
      keys: {
        body: [
          [0, { rx: 0, y: 0, z: 0 }],
          [0.35, { rx: -20, y: 2, z: -2 }],
          [0.5, { rx: 40, y: -3, z: 5 }],
          [1, { rx: 0, y: 0, z: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.35, { rx: -20 }],
          [0.5, { rx: 30 }],
          [1, { rx: 0 }],
        ],
        wingL: [
          [0, { rz: -30 }],
          [0.35, { rz: -80 }],
          [0.5, { rz: 20 }],
          [0.75, { rz: -50 }],
          [1, { rz: -30 }],
        ],
        wingR: [
          [0, { rz: 30 }],
          [0.35, { rz: 80 }],
          [0.5, { rz: -20 }],
          [0.75, { rz: 50 }],
          [1, { rz: 30 }],
        ],
        tail: [
          [0, { rx: 0 }],
          [0.5, { rx: -30 }],
          [1, { rx: 0 }],
        ],
        ...sparks(5),
      },
    });
    // posebna moc: zablista - rasiri krila i rep, podigne se, iskre polete ukrug siroko
    m.anim('cast', {
      dur: 1.2,
      loop: false,
      hit: 0.5,
      keys: {
        body: [
          [0, { y: 0, rx: 0 }],
          [0.4, { y: 4, rx: -20 }],
          [0.8, { y: 4, rx: -20 }],
          [1, { y: 0, rx: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.4, { rx: -30 }],
          [0.8, { rx: -30 }],
          [1, { rx: 0 }],
        ],
        wingL: [
          [0, { rz: 0 }],
          [0.4, { rz: -70 }],
          [0.5, { rz: -40 }],
          [0.6, { rz: -70 }],
          [0.8, { rz: -70 }],
          [1, { rz: 0 }],
        ],
        wingR: [
          [0, { rz: 0 }],
          [0.4, { rz: 70 }],
          [0.5, { rz: 40 }],
          [0.6, { rz: 70 }],
          [0.8, { rz: 70 }],
          [1, { rz: 0 }],
        ],
        tail: [
          [0, { rx: 0 }],
          [0.4, { rx: 30 }],
          [0.8, { rx: 30 }],
          [1, { rx: 0 }],
        ],
        ...sparks(11, 2),
      },
    });
  },
);
