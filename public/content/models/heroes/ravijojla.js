// Vila Ravijojla (iz epske pesme o Marku): duga svetla kosa do pojasa, zlatna dijadema sa zvezdom, bela haljina
// sa nebeskoplavim pojasom i porubom, nezna providna krila i srebrni luk u levoj ruci.
import { model } from '../../../engine/voxel/builder.js';
import { fam, bell, surface, legs, torso, arms, head, face, idle, walk, cast } from './bogovi-kit.js';

export default model(
  'ravijojla',
  {
    voxel: 0.054,
    meta: { name: 'Vila Ravijojla', group: 'heroes' },
    palette: {
      ...fam('skin', '#fbd8bf'),
      blush: '#f6a0a6',
      eye: '#2a5a9a',
      white: '#ffffff',
      brow: '#c8aa6a',
      lip: '#e06a7a',
      ...fam('hair', '#f2d98c', 0.76, 1.12),
      ...fam('top', '#f6f6fb', 0.82, 1.04),
      sleeve: '#f6f6fb',
      sleeveD: '#c8cce0',
      sleeveL: '#ffffff',
      ...fam('sky', '#7ccaf0', 0.72),
      ...fam('silver', '#c4d4e6', 0.7, 1.12),
      ...fam('gold', '#ffd25a', 0.74),
      ...fam('trim', '#7ccaf0', 0.72),
      ...fam('wing', '#bfeeff', 0.8, 1.08),
      vein: '#ffffff',
      ...fam('pants', '#f0f0f8', 0.85),
      ...fam('boot', '#d9e6f2', 0.75),
    },
  },
  m => {
    // ---- telo: duga bela haljina do clanaka sa plavim porubom
    legs(m, { hipsW: 12, legW: 4, spread: 2.3, cuff: 'sky' });
    const t = torso(m, { w: 12, h: 10, d: 7 });
    t.box(1, 0, 0, 10, 1, 6, 'sky')
      .paint(1, 1, 0, 10, 1, 6, 'skyL')
      .box(5, 0, 7 - 1, 6, 1, 6, 'gold');
    t.box(4, 7, 6, 7, 9, 6, 'topL').set(5, 8, 6, 'sky').set(6, 8, 6, 'sky').set(5, 7, 6, 'gold').set(6, 7, 6, 'gold');
    const dress = m.part('dress', { parent: 'hips', size: [17, 10, 13], pivot: [8.5, 9.5, 6.5], at: [6, 2.5, 3.5] });
    bell(dress, 8.5, 6.5, 0, 9, 7.6, 5.6, 5.8, 3.8, 'top');
    dress.paint(0, 0, 0, 16, 0, 12, 'skyD').paint(0, 1, 0, 16, 1, 12, 'sky').paint(0, 2, 0, 16, 2, 12, 'topD');
    // nebeskoplave trake niz haljinu (spreda i sa strana) i srebrni cik-cak iznad poruba
    surface(dress, (x, y, z) => {
      if (y > 2 && (x === 8 || (z === 6 && (x <= 2 || x >= 14)))) return y % 2 ? 'sky' : 'skyL';
      if (y === 3 && (x + z) % 2 === 0) return 'silver';
      return null;
    });
    // V-vez na grudima
    t.set(3, 9, 6, 'sky').set(4, 8, 6, 'sky').set(8, 9, 6, 'sky').set(7, 8, 6, 'sky');
    arms(m, t, { w: 4, sleeve: 'sleeve', cuff: 'sky', out: 1 });

    // ---- glava: svetla kosa, dijadema sa zvezdom
    const h = head(m, t);
    face(h, { mood: 'kind', lashes: true, bigNose: false });
    h.box(1, 8, 1, 11, 10, 9, 'hair').box(2, 11, 2, 10, 11, 9, 'hair').box(0, 1, 0, 12, 10, 2, 'hair');
    h.box(0, 0, 1, 1, 9, 8, 'hair').box(11, 0, 1, 12, 9, 8, 'hair');
    h.box(2, 9, 10, 5, 9, 10, 'hair')
      .box(7, 9, 10, 10, 9, 10, 'hair')
      .box(1, 6, 9, 2, 9, 10, 'hair')
      .box(10, 6, 9, 11, 9, 10, 'hair');
    h.paint(2, 11, 2, 10, 11, 9, 'hairL').paint(6, 10, 2, 6, 11, 10, 'hairD');
    // zaobljeno teme (bez ostrih uglova kose) i talasasti pramenovi spreda niz ramena
    for (const [x, z] of [
      [1, 1],
      [11, 1],
      [1, 9],
      [11, 9],
      [0, 0],
      [12, 0],
    ])
      h.set(x, 10, z, null).set(x, 11, z, null);
    h.box(2, 11, 2, 2, 11, 9, null).box(10, 11, 2, 10, 11, 9, null).paint(3, 11, 2, 9, 11, 9, 'hairL');
    for (let x = 0; x <= 12; x += 2) h.paint(x, 2, 0, x, 9, 0, 'hairL');
    for (const s of [-1, 1]) {
      const lock = m.part(s < 0 ? 'lockL' : 'lockR', {
        parent: 'head',
        size: [3, 12, 3],
        pivot: [1.5, 11.5, 1.5],
        at: [6.5 + s * 5.8, 6.5, 8.5],
      });
      for (let y = 0; y < 12; y++) {
        const o = Math.round(Math.sin(y * 0.9) * 0.6 + 0.6);
        lock.box(o, y, 0, o + 1, y, 2, y % 4 === 1 ? 'hairL' : 'hair');
      }
      lock.paint(0, 0, 0, 2, 1, 2, 'hairD');
    }
    h.box(2, 9, 11, 10, 9, 11, 'gold').box(5, 9, 12, 7, 9, 12, 'gold').set(6, 10, 12, 'goldL').set(6, 8, 12, 'goldL');
    h.set(6, 9, 13, 'white'); // zvezda na dijademi
    // duga kosa niz leda (poseban deo, leprsa)
    const hair = m.part('hair', { parent: 'head', size: [13, 20, 4], pivot: [6.5, 19, 2.5], at: [6.5, 10, 1.5] });
    for (let y = 0; y < 20; y++) {
      const hw = y > 14 ? 6.5 : 5 + (y % 3 === 0 ? 0.5 : 0),
        x0 = Math.round(6.5 - hw),
        x1 = Math.round(6.5 + hw) - 1;
      hair.box(x0, y, 0, x1, y, y > 12 ? 2 : 1, 'hair');
    }
    for (let x = 1; x < 12; x += 3) hair.paint(x, 0, 0, x, 19, 3, 'hairL').set(x + 1, 0, 0, null);
    hair.paint(0, 0, 0, 12, 1, 3, 'hairD').box(5, 1, 0, 7, 1, 0, null);
    hair.box(4, 14, 0, 8, 14, 0, 'sky'); // traka u kosi
    // krila: tanka, dva reznja, bele zilice
    for (const s of [-1, 1]) {
      const w = m.part(s < 0 ? 'wingL' : 'wingR', {
        parent: 'torso',
        size: [16, 20, 1],
        pivot: [s < 0 ? 15.5 : 0.5, 7, 0.5],
        at: [6 + s * 1.5, 3, -0.8],
      });
      const X = x => (s < 0 ? 15 - x : x);
      for (let y = 0; y < 20; y++)
        for (let x = 0; x < 16; x++) {
          const up = ((x - 8) / 7.5) ** 2 + ((y - 13.5) / 6.2) ** 2,
            lo = ((x - 5) / 5) ** 2 + ((y - 4.5) / 4.4) ** 2;
          if (up <= 1 || lo <= 1) w.set(X(x), y, 0, up > 0.72 && lo > 0.6 ? 'wingD' : 'wing');
        }
      for (let k = 0; k < 14; k++) w.set(X(k), 7 + Math.round(k * 0.5), 0, 'vein');
      for (let k = 0; k < 9; k++) w.set(X(k), 7 - Math.round(k * 0.45), 0, 'vein');
      for (let k = 2; k < 9; k++) w.set(X(k), 7 + Math.round(k * 1.1), 0, 'vein');
      w.set(X(14), 15, 0, 'white').set(X(10), 18, 0, 'white').set(X(8), 2, 0, 'white');
    }

    // ---- srebrni luk u levoj ruci: uspravan, luk se izvija napred, tetiva pozadi
    const bow = m.part('bow', { parent: 'armL', size: [2, 19, 5], pivot: [1, 9.5, 1], at: [2, 1, 2.5] });
    for (let y = 0; y < 19; y++) {
      const z = Math.round(3.2 * Math.sin((y / 18) * Math.PI));
      bow.box(0, y, z, 1, y, z, y < 2 || y > 16 ? 'goldL' : Math.abs(y - 9) < 2 ? 'sky' : 'gold');
      if (y > 0 && y < 18) bow.set(0, y, z + 1 > 4 ? 4 : z + 1, Math.abs(y - 9) < 2 ? 'skyD' : 'goldD');
    }
    bow.box(1, 1, 0, 1, 17, 0, 'white'); // tetiva

    // ---- animacije
    const flap = (a, b) => ({
      wingL: [
        [0, { ry: a }],
        [0.5, { ry: b }],
      ],
      wingR: [
        [0, { ry: -a }],
        [0.5, { ry: -b }],
      ],
    });
    const locks = (a, b) => ({
      lockL: [
        [0, { rx: a, rz: -2 }],
        [0.5, { rx: b, rz: 3 }],
      ],
      lockR: [
        [0, { rx: a, rz: 2 }],
        [0.5, { rx: b, rz: -3 }],
      ],
    });
    idle(
      m,
      {
        ...flap(-10, 14),
        ...locks(0, 5),
        hair: [
          [0, { rx: 4 }],
          [0.5, { rx: 8 }],
        ],
        dress: [
          [0, { rz: 0 }],
          [0.5, { rz: 1.5 }],
        ],
      },
      { armR: -6 },
    );
    walk(
      m,
      {
        ...locks(6, 14),
        wingL: [
          [0, { ry: -12 }],
          [0.25, { ry: 18 }],
          [0.5, { ry: -12 }],
          [0.75, { ry: 18 }],
        ],
        wingR: [
          [0, { ry: 12 }],
          [0.25, { ry: -18 }],
          [0.5, { ry: 12 }],
          [0.75, { ry: -18 }],
        ],
        hair: [
          [0, { rx: 14 }],
          [0.25, { rx: 20 }],
          [0.5, { rx: 14 }],
          [0.75, { rx: 20 }],
        ],
        dress: [
          [0, { rx: 3, rz: 2 }],
          [0.25, { rx: 0 }],
          [0.5, { rx: 3, rz: -2 }],
          [0.75, { rx: 0 }],
        ],
      },
      { armR: -6, swing: 24, armSwing: 18 },
    );
    // napad: okret u stav strelca, leva ruka pruza luk, desna zateze tetivu i pusta strelu
    m.anim('attack', {
      dur: 0.78,
      loop: false,
      hit: 0.6,
      keys: {
        torso: [
          [0, { ry: 0, rx: 0 }],
          [0.3, { ry: 28, rx: -4 }],
          [0.6, { ry: 30, rx: -4 }],
          [0.75, { ry: 24, rx: 2 }],
          [1, { ry: 0, rx: 0 }],
        ],
        head: [
          [0, { ry: 0 }],
          [0.3, { ry: -24 }],
          [0.6, { ry: -26 }],
          [1, { ry: 0 }],
        ],
        armL: [
          [0, { rx: 0, rz: -5 }],
          [0.3, { rx: -86, rz: -6, ry: -20 }],
          [0.6, { rx: -88, rz: -6, ry: -20 }],
          [0.75, { rx: -80, rz: -6, ry: -16 }],
          [1, { rx: 0, rz: -5 }],
        ],
        bow: [
          [0, { rx: 0 }],
          [0.3, { rx: 86 }],
          [0.6, { rx: 88 }],
          [0.75, { rx: 80 }],
          [1, { rx: 0 }],
        ],
        armR: [
          [0, { rx: -6, rz: 5 }],
          [0.3, { rx: -92, rz: -30 }],
          [0.58, { rx: -84, rz: 6 }],
          [0.66, { rx: -70, rz: 34 }],
          [1, { rx: -6, rz: 5 }],
        ],
        wingL: [
          [0, { ry: -10 }],
          [0.3, { ry: 20 }],
          [0.6, { ry: -20 }],
          [1, { ry: -10 }],
        ],
        wingR: [
          [0, { ry: 10 }],
          [0.3, { ry: -20 }],
          [0.6, { ry: 20 }],
          [1, { ry: 10 }],
        ],
        hair: [
          [0, { rx: 4 }],
          [0.6, { rx: 14 }],
          [1, { rx: 4 }],
        ],
      },
    });
    // magija: vila se vine (skok sa rasirenim krilima), ruke ka nebu, kosa leprsa
    cast(
      m,
      {
        lockL: [
          [0, { rx: 0 }],
          [0.45, { rx: 20, rz: -12 }],
          [1, { rx: 0 }],
        ],
        lockR: [
          [0, { rx: 0 }],
          [0.45, { rx: 20, rz: 12 }],
          [1, { rx: 0 }],
        ],
        wingL: [
          [0, { ry: -10 }],
          [0.2, { ry: 10 }],
          [0.45, { ry: -40 }],
          [0.62, { ry: 20 }],
          [1, { ry: -10 }],
        ],
        wingR: [
          [0, { ry: 10 }],
          [0.2, { ry: -10 }],
          [0.45, { ry: 40 }],
          [0.62, { ry: -20 }],
          [1, { ry: 10 }],
        ],
        hair: [
          [0, { rx: 4 }],
          [0.2, { rx: 0 }],
          [0.45, { rx: 30 }],
          [0.62, { rx: 12 }],
          [1, { rx: 4 }],
        ],
        bow: [
          [0, { rx: 0 }],
          [0.45, { rx: 20 }],
          [1, { rx: 0 }],
        ],
      },
      { armR: -6 },
    );
  },
);
