// Mokos, majka boginja tkanja i sudbine: crvena marama sa zlatnim tufnama i krajevima koji vise pozadi, niska
// dukata, crni jelek i suknja sa crvenim vezom, sarena pregaca, preslica sa vunom u levoj i vreteno u desnoj ruci.
import { model } from '../../../engine/voxel/builder.js';
import { fam, bell, surface, legs, torso, arms, head, face, idle, walk, cast } from './bogovi-kit.js';

export default model(
  'mokos',
  {
    voxel: 0.055,
    meta: { name: 'Mokoš', group: 'heroes' },
    palette: {
      ...fam('skin', '#f0bf9a'),
      blush: '#ec8580',
      eye: '#2a1a24',
      white: '#ffffff',
      brow: '#3a2418',
      lip: '#c0404c',
      ...fam('hair', '#3e2618'),
      ...fam('scarf', '#d43a32', 0.7),
      ...fam('top', '#2f2734', 0.68, 1.45),
      ...fam('red', '#d43a32', 0.7),
      ...fam('blouse', '#f5f0e2', 0.82, 1.06),
      sleeve: '#f5f0e2',
      sleeveD: '#cfc6b0',
      sleeveL: '#ffffff',
      ...fam('gold', '#f2c44a', 0.72),
      ...fam('trim', '#d43a32', 0.7),
      ...fam('wool', '#f3ebda', 0.82, 1.06),
      ...fam('wood', '#8a5a34'),
      ...fam('pants', '#f5f0e2', 0.82),
      ...fam('boot', '#8a3a26'),
    },
  },
  m => {
    // ---- telo: crni jelek sa crvenim vezom, niska dukata, bela kosulja
    legs(m, { hipsW: 12, legW: 4, spread: 2.4, cuff: 'red' });
    const t = torso(m, { w: 13, h: 10, d: 8, hipsW: 12 });
    t.box(4, 3, 7, 8, 9, 7, 'blouse').box(5, 9, 6, 7, 9, 7, 'blouse');
    for (let y = 1; y <= 8; y += 2)
      t.set(2, y, 7, 'red')
        .set(10, y, 7, 'red')
        .set(3, y + 1, 7, 'redD')
        .set(9, y + 1, 7, 'redD');
    t.box(1, 0, 0, 11, 1, 7, 'red').paint(1, 1, 0, 11, 1, 7, 'redL');
    for (let x = 3; x <= 9; x++) t.set(x, 7 - Math.round(Math.sin(((x - 3) / 6) * Math.PI) * 2), 8 - 1, 'gold'); // dukati
    t.set(6, 5, 7, 'goldL');
    // dugacka suknja sa crvenim prugama i pregacom napred
    const sk = m.part('skirt', { parent: 'hips', size: [17, 9, 13], pivot: [8.5, 8.5, 6.5], at: [6, 2.5, 3.5] });
    bell(sk, 8.5, 6.5, 0, 8, 7.8, 5.6, 6.4, 4.2, 'top');
    surface(sk, (x, y, z) => (y === 1 || y === 5 ? 'red' : y === 3 && (x + z) % 2 === 0 ? 'redL' : null));
    sk.paint(0, 0, 0, 16, 0, 12, 'topD');
    const apron = m.part('apron', { parent: 'hips', size: [9, 9, 1], pivot: [4.5, 8.5, 0.5], at: [6, 2.5, 8.6] });
    apron.box(0, 1, 0, 8, 8, 0, 'red');
    for (let y = 2; y <= 7; y += 3)
      for (let x = 1; x <= 7; x += 3)
        apron
          .set(x, y, 0, 'top')
          .set(x + 1, y + 1, 0, 'gold')
          .set(x - 1, y + 1, 0, 'gold')
          .set(x, y + 2, 0, 'top');
    for (let x = 0; x <= 8; x += 2) apron.set(x, 0, 0, 'top'); // resice
    apron.box(0, 8, 0, 8, 8, 0, 'redD');
    arms(m, t, { w: 4, sleeve: 'sleeve', cuff: 'red', out: 1.2 });
    for (const n of ['armL', 'armR']) m.get(n).box(0, 5, 0, 3, 5, 4, 'red').box(0, 7, 0, 3, 7, 4, 'redD'); // vez na rukavima

    // ---- glava: crvena marama preko kose, krajevi marame vise pozadi
    const h = head(m, t);
    face(h, { mood: 'kind', lashes: true, bigNose: false });
    h.box(2, 8, 10, 10, 8, 10, 'hair').set(2, 7, 10, 'hair').set(10, 7, 10, 'hair');
    h.box(0, 9, 0, 12, 11, 11, 'scarf').box(1, 12, 1, 11, 12, 10, 'scarf').box(0, 2, 0, 12, 8, 2, 'scarf');
    h.box(0, 3, 3, 0, 8, 10, 'scarf').box(12, 3, 3, 12, 8, 10, 'scarf').box(1, 9, 11, 11, 9, 11, 'scarfD');
    surface(h, (x, y, z) => (y >= 9 && (x + y + z) % 4 === 0 ? 'gold' : null));
    h.paint(1, 12, 1, 11, 12, 10, 'scarfL').paint(0, 2, 0, 12, 2, 2, 'scarfD');
    // zaobljeno teme marame (bez ostrih ivica kutije)
    h.box(0, 11, 0, 0, 11, 11, null).box(12, 11, 0, 12, 11, 11, null).box(0, 11, 0, 12, 11, 0, null);
    for (const [x, z] of [
      [1, 1],
      [11, 1],
      [1, 10],
      [11, 10],
    ])
      h.set(x, 12, z, null);
    const knot = m.part('knot', { parent: 'head', size: [7, 9, 3], pivot: [3.5, 8, 2], at: [6.5, 4, 0] });
    knot.box(2, 6, 0, 4, 8, 2, 'scarf').box(0, 0, 1, 2, 6, 1, 'scarf').box(4, 1, 1, 6, 6, 1, 'scarfD');
    knot.set(1, 3, 0, 'gold').set(5, 4, 0, 'gold').set(3, 7, 0, 'gold');

    // ---- preslica (leva): stap sa svezanjem vune i crvenom trakom
    const ds = m.part('distaff', { parent: 'armL', size: [7, 30, 7], pivot: [3.5, 10.5, 3.5], at: [2, 1, 2.5] });
    ds.cylinder('y', 3.5, 3.5, 0.9, 1, 22, 'wood').box(3, 1, 3, 3, 22, 3, 'woodL').set(3, 0, 3, 'woodD');
    ds.ellipsoid(3.5, 25.5, 3.5, 2.8, 4.2, 2.8, 'wool');
    surface(ds, (x, y, z) => (y > 21 && (x + y * 2 + z) % 5 === 0 ? 'woolD' : null));
    ds.box(1, 24, 1, 5, 24, 5, 'red').box(2, 29, 2, 4, 29, 4, 'woolL');
    // vreteno (desna): drvena osovina, okrugli prsljen i namotana crvena preda
    // (saka ga drzi pri dnu: prsljen ispod sake, klupko preda iznad)
    const sp = m.part('spindle', { parent: 'armR', size: [7, 15, 7], pivot: [3.5, 3, 3.5], at: [2, 1, 2.5] });
    sp.cylinder('y', 3.5, 3.5, 0.6, 0, 14, 'wood').set(3, 14, 3, 'woodL');
    sp.cylinder('y', 3.5, 3.5, 2.2, 1, 1, 'woodD').cylinder('y', 3.5, 3.5, 1.8, 0, 0, 'wood');
    sp.ellipsoid(3.5, 8.5, 3.5, 2, 3.6, 2, 'red');
    surface(sp, (x, y) => (y >= 6 && y <= 11 && (x + y) % 3 === 0 ? 'redL' : y === 5 || y === 12 ? 'redD' : null));

    // ---- animacije
    const rest = { distaff: [[0, { rx: 14 }]], spindle: [[0, { rx: 20 }]] };
    const tails = (a, b) => ({
      knot: [
        [0, { rx: a }],
        [0.5, { rx: b }],
      ],
    });
    idle(
      m,
      {
        ...rest,
        ...tails(4, 10),
        spindle: [
          [0, { rx: 20, ry: 0 }],
          [0.5, { rx: 20, ry: 180 }],
          [1, { rx: 20, ry: 360 }],
        ],
        skirt: [
          [0, { rz: 0 }],
          [0.5, { rz: 1.5 }],
        ],
      },
      { armR: -24, armL: -14, dur: 2 },
    );
    walk(
      m,
      {
        ...rest,
        ...tails(14, 24),
        skirt: [
          [0, { rx: 3, rz: 2 }],
          [0.25, { rx: 0 }],
          [0.5, { rx: 3, rz: -2 }],
          [0.75, { rx: 0 }],
        ],
        apron: [
          [0, { rx: -10 }],
          [0.5, { rx: -2 }],
        ],
        armL: [
          [0, { rx: -20, rz: -5 }],
          [0.5, { rx: -8, rz: -5 }],
        ],
      },
      { armR: -24, armSwing: 16, swing: 24 },
    );
    // napad: vreteno se zavrti i baci napred kao zvrk (sudbina se namotava), pa se vrati u ruku
    m.anim('attack', {
      dur: 0.7,
      loop: false,
      hit: 0.52,
      keys: {
        armR: [
          [0, { rx: -24, rz: 5 }],
          [0.3, { rx: -120, rz: 20 }],
          [0.52, { rx: -70, rz: -10 }],
          [0.75, { rx: -60, rz: -10 }],
          [1, { rx: -24, rz: 5 }],
        ],
        spindle: [
          [0, { rx: 20, ry: 0 }],
          [0.3, { rx: 60, ry: 270 }],
          [0.52, { rx: 90, ry: 720 }],
          [0.75, { rx: 80, ry: 900 }],
          [1, { rx: 20, ry: 1080 }],
        ],
        armL: [
          [0, { rx: -14, rz: -5 }],
          [0.3, { rx: -30, rz: -25 }],
          [0.52, { rx: 0, rz: -20 }],
          [1, { rx: -14, rz: -5 }],
        ],
        torso: [
          [0, { rx: 0, ry: 0 }],
          [0.3, { rx: -8, ry: 16 }],
          [0.52, { rx: 12, ry: -10 }],
          [1, { rx: 0, ry: 0 }],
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
        distaff: [[0, { rx: 14 }]],
        knot: [
          [0, { rx: 4 }],
          [0.52, { rx: 22 }],
          [1, { rx: 4 }],
        ],
      },
    });
    // magija: preslica visoko, vreteno se vrti, marama leprsa — niti sudbine se razvijaju
    cast(
      m,
      {
        distaff: [
          [0, { rx: 14 }],
          [0.2, { rx: -6 }],
          [0.45, { rx: 165 }],
          [0.62, { rx: 158 }],
          [1, { rx: 14 }],
        ],
        armL: [
          [0, { rx: -14, rz: -5 }],
          [0.2, { rx: 10, rz: -10 }],
          [0.45, { rx: -165, rz: -8 }],
          [0.62, { rx: -158, rz: -10 }],
          [1, { rx: -14, rz: -5 }],
        ],
        spindle: [
          [0, { rx: 20, ry: 0 }],
          [0.45, { rx: 20, ry: 540 }],
          [1, { rx: 20, ry: 1080 }],
        ],
        armR: [
          [0, { rx: -24, rz: 5 }],
          [0.2, { rx: 10, rz: 10 }],
          [0.45, { rx: -90, rz: 60 }],
          [0.62, { rx: -80, rz: 55 }],
          [1, { rx: -24, rz: 5 }],
        ],
        knot: [
          [0, { rx: 4 }],
          [0.45, { rx: 35 }],
          [1, { rx: 4 }],
        ],
      },
      { armR: -24, armL: -14 },
    );
  },
);
