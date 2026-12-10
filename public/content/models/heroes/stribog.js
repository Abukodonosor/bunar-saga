// Stribog, bog vetrova: starac sa belom kosom i bradom koje vetar zanosi u stranu, napucenim obrazima i
// gustim obrvama, tirkizni plast sa belim vrtlozima i talasastim rubom, i veliki rog od kog duvaju vetrovi.
import { model } from '../../../engine/voxel/builder.js';
import { fam, tbox, bell, surface, legs, torso, arms, head, face, idle, walk, cast } from './bogovi-kit.js';

// Bela spirala (vrtlog vetra) u ravni x-y na dubini z, centar (cx, cy), poluprecnik r.
function swirl(p, cx, cy, z, r, c) {
  for (let a = 0; a < Math.PI * 3.2; a += 0.18) {
    const rr = (a / (Math.PI * 3.2)) * r;
    p.set(Math.floor(cx + rr * Math.cos(a)), Math.floor(cy + rr * Math.sin(a)), z, c);
  }
  return p;
}

export default model(
  'stribog',
  {
    voxel: 0.055,
    meta: { name: 'Stribog', group: 'heroes' },
    palette: {
      ...fam('skin', '#efbe9a'),
      blush: '#f2867c',
      eye: '#1f2a44',
      white: '#ffffff',
      brow: '#dfe8f2',
      lip: '#a04a40',
      ...fam('hair', '#eef4fa', 0.76, 1.05),
      ...fam('cloak', '#2fa2c4', 0.68),
      swirl: '#e8faff',
      ...fam('top', '#8cb6dc', 0.72),
      sleeve: '#8cb6dc',
      sleeveD: '#6488aa',
      sleeveL: '#b0d2f0',
      ...fam('silver', '#c8d4e2', 0.7, 1.1),
      ...fam('trim', '#c8d4e2', 0.7, 1.1),
      ...fam('pants', '#4a6488'),
      ...fam('boot', '#4a4a6a'),
      ...fam('horn', '#ecd8ac', 0.74, 1.08),
      hornTip: '#6a4a36',
    },
  },
  m => {
    // ---- telo: plava odora do kolena sa vrtlogom na grudima, srebrni pojas
    legs(m, { hipsW: 12, legW: 5, spread: 2.6 });
    const t = torso(m, { w: 14, h: 11, d: 8 });
    t.box(1, 0, 0, 12, 1, 7, 'silver').paint(1, 1, 0, 12, 1, 7, 'silverL').box(6, 0, 7, 7, 1, 7, 'cloak');
    swirl(t, 7, 6, 7, 3.2, 'swirl');
    const robe = m.part('robe', { parent: 'hips', size: [16, 6, 12], pivot: [8, 5.5, 6], at: [6, 2.5, 3.5] });
    bell(robe, 8, 6, 0, 5, 7.4, 5.2, 6.6, 4.2, 'top');
    robe.paint(0, 0, 0, 15, 0, 11, 'cloak').paint(0, 1, 0, 15, 1, 11, 'topD');
    surface(robe, (x, y, z) => (y === 2 && (x + 2 * z) % 4 === 0 ? 'swirl' : null));
    arms(m, t, { w: 5, sleeve: 'sleeve', cuff: 'silver', out: 1.4 });
    // plast: dug, sa vrtlozima i talasastim rubom (vetar ga stalno nadima)
    const cl = m.part('cloak', { parent: 'torso', size: [16, 20, 2], pivot: [8, 19, 1], at: [7, 10.5, -0.6] });
    tbox(cl, 0, 0, 0, 15, 19, 1, 'cloak');
    for (let x = 0; x < 16; x++) {
      const cut = Math.round(1.5 + 1.5 * Math.sin(x * 0.9));
      cl.box(x, 0, 0, x, cut - 1, 1, null)
        .set(x, cut, 0, 'cloakL')
        .set(x, cut, 1, 'cloakL');
    }
    swirl(cl, 4.5, 13, 0, 3.4, 'swirl');
    swirl(cl, 11, 8, 0, 3, 'swirl');
    swirl(cl, 5, 5, 0, 2.2, 'swirl');
    cl.box(0, 19, 0, 15, 19, 1, 'silver');

    // ---- glava: bela kosa zabacena unazad, guste obrve, napuceni obrazi
    const h = head(m, t);
    face(h, { mood: 'kind', mouth: false });
    h.box(2, 7, 10, 5, 7, 11, 'brow').box(7, 7, 10, 10, 7, 11, 'brow').set(1, 6, 10, 'brow').set(11, 6, 10, 'brow');
    h.box(1, 2, 10, 2, 3, 10, 'blush').box(10, 2, 10, 11, 3, 10, 'blush'); // napuceni obrazi
    h.box(1, 8, 1, 11, 10, 9, 'hair').box(2, 11, 1, 10, 11, 8, 'hair').box(1, 2, 0, 11, 10, 2, 'hair');
    h.box(1, 4, 1, 1, 9, 8, 'hair').box(11, 4, 1, 11, 9, 8, 'hair').box(2, 9, 10, 10, 9, 10, 'hair');
    h.paint(2, 11, 1, 10, 11, 8, 'hairL');
    for (let x = 2; x <= 10; x += 2) h.box(x, 12, 0, x, 12, 3 + (x % 4), 'hairL'); // pramenovi zaceseljani vetrom
    for (let x = 2; x <= 10; x += 2) h.paint(x, 8, 0, x, 11, 10, 'hairD', 'hair');
    // kosa koja leprsa unazad (poseban deo)
    const mane = m.part('mane', { parent: 'head', size: [11, 9, 7], pivot: [5.5, 8, 6.5], at: [6.5, 10, 1] });
    for (let z = 0; z < 7; z++) {
      const top = 8 - Math.round(z * 0.6),
        bot = 2 + Math.round(z * 0.9);
      for (let x = 0; x < 11; x++)
        if ((x + z) % 3 !== 0 || z < 3)
          mane.box(x, Math.min(bot, top), 6 - z, x, top, 6 - z, (x + z) % 2 ? 'hair' : 'hairL');
    }
    mane.paint(0, 0, 0, 10, 3, 6, 'hairD');
    // brada: duga, vrh zanet u stranu
    const beard = m.part('beard', { parent: 'head', size: [14, 14, 4], pivot: [5.5, 13, 1], at: [6.5, 3.5, 9.5] });
    beard.box(0, 11, 0, 10, 13, 2, 'hair').box(2, 12, 3, 8, 13, 3, 'hairL'); // brkovi
    beard.box(4, 11, 3, 6, 11, 3, 'lip');
    for (let y = 0; y < 11; y++) {
      const hw = Math.max(1, Math.round(y * 0.45)),
        cx = 5 + Math.round(((10 - y) / 10) ** 2 * 6); // vrh odnet vetrom udesno
      beard.box(cx - hw, y, 0, cx + hw, y, 3, y % 3 === 0 ? 'hairL' : 'hair');
    }
    beard.paint(0, 0, 0, 13, 1, 3, 'hairD');
    for (let x = 1; x < 13; x += 3) beard.paint(x, 2, 3, x, 10, 3, 'hairD', 'hair');

    // ---- rog vetrova: piskom kod sake, sirok srebrni levak napred-gore
    const horn = m.part('horn', { parent: 'armR', size: [9, 12, 20], pivot: [4.5, 3, 3], at: [2.5, 1, 2.5] });
    for (let k = 0; k <= 22; k++) {
      const u = k / 22,
        y = 3 + 5 * u * u,
        z = 1 + 15 * u,
        r = 0.6 + 2 * u * u;
      horn.sphere(4.5, y + 0.5, z + 0.5, r, u < 0.12 ? 'hornTip' : k % 7 === 3 ? 'silver' : u > 0.6 ? 'hornL' : 'horn');
    }
    horn.cylinder('z', 4.5, 8.5, 3.3, 17, 18, 'silver').cylinder('z', 4.5, 8.5, 2.3, 18, 18, 'silverD');
    horn.cylinder('z', 4.5, 8.5, 1.5, 18, 18, 'hornTip').cylinder('z', 4.5, 8.5, 3.3, 19, 19, 'silverL');
    horn.cylinder('z', 4.5, 8.5, 2.4, 19, 19, null);

    // ---- animacije: vetar stalno nosi plast, kosu i bradu
    const wind = (a, b, extra = 0) => ({
      cloak: [
        [0, { rx: a, rz: -3 }],
        [0.5, { rx: b, rz: 3 }],
      ],
      mane: [
        [0, { rx: 4 + extra }],
        [0.5, { rx: 10 + extra }],
      ],
      beard: [
        [0, { rz: 4, rx: 2 }],
        [0.5, { rz: 9, rx: 6 }],
      ],
    });
    const rest = { horn: [[0, { rx: 30, ry: 40 }]] };
    idle(m, { ...wind(10, 18), ...rest }, { armR: -20, dur: 1.5 });
    walk(
      m,
      {
        ...rest,
        cloak: [
          [0, { rx: 24, rz: -4 }],
          [0.25, { rx: 34, rz: 0 }],
          [0.5, { rx: 24, rz: 4 }],
          [0.75, { rx: 34, rz: 0 }],
        ],
        mane: [
          [0, { rx: 12 }],
          [0.25, { rx: 18 }],
          [0.5, { rx: 12 }],
          [0.75, { rx: 18 }],
        ],
        beard: [
          [0, { rz: 8, rx: 8 }],
          [0.5, { rz: 12, rx: 12 }],
        ],
        robe: [
          [0, { rx: 3 }],
          [0.25, { rx: 0 }],
          [0.5, { rx: 3 }],
          [0.75, { rx: 0 }],
        ],
      },
      { armR: -20, armSwing: 18 },
    );
    // napad: rog na usta, udah (zabacivanje), pa snazan duvaj napred ka neprijatelju
    m.anim('attack', {
      dur: 0.72,
      loop: false,
      hit: 0.56,
      keys: {
        armR: [
          [0, { rx: -20, rz: 5 }],
          [0.3, { rx: -118, rz: -24 }],
          [0.56, { rx: -112, rz: -22 }],
          [0.8, { rx: -110, rz: -22 }],
          [1, { rx: -20, rz: 5 }],
        ],
        horn: [
          [0, { rx: 30, ry: 40 }],
          [0.3, { rx: 108 }],
          [0.56, { rx: 104 }],
          [0.8, { rx: 102 }],
          [1, { rx: 30, ry: 40 }],
        ],
        armL: [
          [0, { rx: 0, rz: -5 }],
          [0.3, { rx: -40, rz: -40 }],
          [0.56, { rx: 20, rz: -50 }],
          [1, { rx: 0, rz: -5 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.3, { rx: -16 }],
          [0.56, { rx: 14 }],
          [0.8, { rx: 12 }],
          [1, { rx: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.3, { rx: -14 }],
          [0.56, { rx: 6 }],
          [1, { rx: 0 }],
        ],
        legL: [
          [0, { rx: 0 }],
          [0.56, { rx: -18 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0, { rx: 0 }],
          [0.56, { rx: 14 }],
          [1, { rx: 0 }],
        ],
        cloak: [
          [0, { rx: 10, rz: -3 }],
          [0.3, { rx: 6 }],
          [0.56, { rx: 50 }],
          [1, { rx: 10, rz: -3 }],
        ],
        beard: [
          [0, { rz: 4, rx: 2 }],
          [0.56, { rz: -6, rx: -12 }],
          [1, { rz: 4, rx: 2 }],
        ],
        mane: [
          [0, { rx: 4 }],
          [0.56, { rx: 24 }],
          [1, { rx: 4 }],
        ],
      },
    });
    // magija: vrtlog — ruke kruze iznad glave, plast se obavija oko njega
    cast(
      m,
      {
        ...rest,
        horn: [
          [0, { rx: 30, ry: 40 }],
          [0.45, { rx: 120 }],
          [1, { rx: 30, ry: 40 }],
        ],
        cloak: [
          [0, { rx: 10, rz: -3 }],
          [0.2, { rx: 20, rz: -20 }],
          [0.45, { rx: 55, rz: 25 }],
          [0.62, { rx: 35, rz: -10 }],
          [1, { rx: 10, rz: -3 }],
        ],
        beard: [
          [0, { rz: 4, rx: 2 }],
          [0.45, { rz: 20, rx: -10 }],
          [1, { rz: 4, rx: 2 }],
        ],
        mane: [
          [0, { rx: 4 }],
          [0.45, { rx: 30 }],
          [1, { rx: 4 }],
        ],
      },
      { armR: -20 },
    );
  },
);
