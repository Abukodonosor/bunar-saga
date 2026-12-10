// Veles, bog podzemlja i stada: volujski rogovi kroz krznenu kapuljacu, svetlucave zelene oci, duga sivosmedja
// brada, krzneni plast preko tamnozelene odore i cvornovat stap oko kog se obavila zmija sa zelenim kamenom.
import { model } from '../../../engine/voxel/builder.js';
import { fam, tbox, bell, surface, legs, torso, arms, head, face, idle, walk, cast } from './bogovi-kit.js';

export default model(
  'veles',
  {
    voxel: 0.055,
    meta: { name: 'Veles', group: 'heroes' },
    palette: {
      ...fam('skin', '#dba987'),
      blush: '#cf8270',
      eye: '#2fd866',
      white: '#d8ffe2',
      brow: '#3a2a1e',
      lip: '#7a3a2a',
      ...fam('beard', '#7a6a58', 0.7, 1.2),
      ...fam('fur', '#4f3524', 0.7, 1.35),
      ...fam('top', '#2f6e48', 0.7),
      sleeve: '#2f6e48',
      sleeveD: '#214d32',
      sleeveL: '#418e5f',
      ...fam('moss', '#7ab04a', 0.72),
      ...fam('gold', '#d9b24a', 0.72),
      ...fam('trim', '#d9b24a', 0.72),
      ...fam('horn', '#efe2c4', 0.78, 1.06),
      tip: '#5a4636',
      ...fam('wood', '#5e3c24'),
      ...fam('snake', '#4fae48', 0.68),
      belly: '#ecd96e',
      ...fam('glow', '#7dffa6', 0.75, 1.15),
      tongue: '#e0404a',
      ...fam('pants', '#3a2e2a'),
      ...fam('boot', '#2e2622', 0.7, 1.5),
    },
  },
  m => {
    // ---- telo: siroka ramena, odora do clanaka, zlatni pojas sa zmijskim sarama
    legs(m, { hipsW: 13, legW: 5, spread: 2.8 });
    const t = torso(m, { w: 15, h: 11, d: 9, hipsW: 13 });
    t.box(1, 0, 0, 13, 1, 8, 'gold').paint(1, 1, 0, 13, 1, 8, 'goldL').box(6, 0, 9, 8, 1, 9, 'glow');
    for (let x = 3; x <= 11; x += 2) t.set(x, 4 + (x % 4 === 1 ? 1 : 0), 8, 'moss'); // vez: talas zmije
    t.box(6, 2, 8, 8, 8, 8, 'topD').box(7, 2, 8, 7, 8, 8, 'moss');
    const robe = m.part('robe', { parent: 'hips', size: [17, 9, 13], pivot: [8.5, 8.5, 6.5], at: [6.5, 2.5, 3.5] });
    bell(robe, 8.5, 6.5, 0, 8, 8, 5.8, 7, 4.6, 'top');
    robe.paint(0, 0, 0, 16, 1, 12, 'topD').paint(0, 1, 0, 16, 1, 12, 'gold');
    surface(robe, (x, y, z) => (y === 3 && (x + z) % 3 === 0 ? 'moss' : y === 4 && (x + z) % 3 === 1 ? 'moss' : null));
    // krzneni okovratnik preko ramena (deo trupa), dugi plast pozadi (poseban deo)
    tbox(t, 0, 8, 0, 14, 10, 8, 'fur');
    t.box(2, 10, 1, 12, 11 - 1, 7, 'furL');
    for (let x = 0; x <= 14; x += 2) t.set(x, 8, 8, 'furL').set(x + 1, 8, 0, 'furD');
    t.box(4, 9, 8, 10, 10, 8, 'furD'); // izrez ispod brade
    const cape = m.part('cape', { parent: 'torso', size: [15, 17, 2], pivot: [7.5, 16, 1], at: [7.5, 10.5, -0.6] });
    tbox(cape, 0, 0, 0, 14, 16, 1, 'fur');
    for (let y = 1; y < 17; y += 3) for (let x = (y % 2) + 1; x < 14; x += 3) cape.set(x, y, 0, 'furL');
    for (let x = 1; x < 15; x += 3) cape.set(x, 0, 0, null).set(x, 0, 1, null); // rojtav rub krzna
    arms(m, t, { w: 5, sleeve: 'sleeve', cuff: 'gold', out: 1.6 });

    // ---- glava: krznena kapuljaca, rogovi, svetlucave oci, duga brada
    const h = head(m, t);
    face(h, { mood: 'calm', mouth: false });
    h.box(0, 6, 0, 12, 11, 8, 'fur').box(1, 12, 1, 11, 12, 7, 'fur').box(0, 0, 0, 12, 6, 3, 'fur');
    h.box(0, 1, 4, 1, 9, 8, 'fur').box(11, 1, 4, 12, 9, 8, 'fur');
    h.box(1, 9, 9, 11, 11, 10, 'fur').box(0, 8, 9, 0, 11, 9, 'fur').box(12, 8, 9, 12, 11, 9, 'fur');
    surface(h, (x, y, z) => ((z <= 8 || y >= 9) && y > 5 && (x * 3 + y * 5 + z * 7) % 6 === 0 ? 'furL' : null));
    h.paint(0, 12, 0, 12, 12, 10, 'furL').paint(1, 9, 10, 11, 9, 10, 'furD');
    for (let x = 1; x <= 11; x++) h.set(x, 9, 11, x % 2 ? 'furL' : 'fur'); // rub kapuljace nad celom
    const horns = m.part('horns', { parent: 'head', size: [31, 10, 7], pivot: [15.5, 0, 3.5], at: [6.5, 6.5, 6] });
    for (const s of [-1, 1])
      for (let k = 0; k <= 16; k++) {
        const u = k / 16,
          x = 15.5 + s * (6 + 8 * u),
          y = 1.5 + 6.5 * u * u * u,
          z = 3.5 + 1.5 * Math.sin(u * Math.PI),
          r = 1.9 - 1.3 * u;
        horns.sphere(x, y, z, r, u > 0.82 ? 'tip' : k % 6 < 2 ? 'hornD' : u > 0.5 ? 'hornL' : 'horn');
      }
    const beard = m.part('beard', { parent: 'head', size: [11, 12, 4], pivot: [5.5, 11, 1], at: [6.5, 3, 9.5] });
    for (let y = 0; y < 12; y++) {
      const hw = Math.max(1, Math.min(5, Math.round(1 + y * 0.6)));
      beard.box(5 - hw, y, 0, 5 + hw, y, y < 3 ? 2 : 3, 'beard');
    }
    for (let x = 1; x <= 9; x += 2) beard.paint(x, 0, 3, x, 10, 3, 'beardL');
    beard.box(2, 9, 3, 8, 10, 3, 'beardD').box(4, 9, 3, 6, 9, 3, 'lip').paint(0, 0, 0, 10, 1, 3, 'beardD');

    // ---- stap sa zmijom: cvornovat, zmija se uvija navise, zeleni kamen u racvi
    const st = m.part('staff', { parent: 'armR', size: [11, 34, 12], pivot: [5.5, 10.5, 5.5], at: [2.5, 1, 2.5] });
    st.cylinder('y', 5.5, 5.5, 1, 0, 27, 'wood').box(5, 0, 5, 5, 27, 5, 'woodL');
    for (const y of [5, 20]) st.sphere(5.5, y + 0.5, 5.5, 1.6, 'woodD');
    st.box(3, 27, 5, 4, 31, 5, 'wood').box(7, 27, 5, 8, 31, 5, 'wood').box(4, 26, 5, 7, 27, 5, 'wood'); // racva
    st.sphere(5.5, 30, 5.5, 2, 'glow');
    st.set(5, 30, 7, 'glowL').set(6, 31, 7, 'white');
    // zmija: debelo telo u spirali, zuti trbuh spolja, glava gore napred sa jezikom
    for (let y = 2; y <= 22; y += 0.5) {
      const a = y * 0.62,
        x = 5.5 + 2.1 * Math.sin(a),
        z = 5.5 + 2.1 * Math.cos(a);
      st.sphere(x, y, z, 1.05, Math.floor(y) % 4 === 0 ? 'snakeD' : 'snake');
    }
    surface(st, (x, y, z) =>
      y > 1 && y < 23 && Math.hypot(x + 0.5 - 5.5, z + 0.5 - 5.5) > 2.6 && y % 2 ? 'belly' : null,
    );
    st.ellipsoid(5.5, 23.5, 7, 1.5, 1.5, 1.5, 'snake').ellipsoid(5.5, 24, 9, 1.8, 1.4, 2, 'snake');
    st.box(4, 24, 10, 7, 24, 10, 'snakeL').set(4, 25, 10, 'eye').set(7, 25, 10, 'eye');
    st.set(5, 23, 11, 'tongue').set(6, 23, 11, 'tongue').set(5, 22, 11, 'tongue');

    // ---- animacije
    const up = { staff: [[0, { rx: 14 }]] };
    const capeLoop = (a, b) => ({
      cape: [
        [0, { rx: a }],
        [0.5, { rx: b }],
      ],
    });
    idle(
      m,
      {
        ...up,
        ...capeLoop(3, 7),
        beard: [
          [0, { rx: 0 }],
          [0.5, { rx: 4 }],
        ],
      },
      { armR: -14, dur: 2.2 },
    );
    walk(
      m,
      {
        staff: [
          [0, { rx: 6 }],
          [0.5, { rx: 22 }],
        ],
        cape: [
          [0, { rx: 12 }],
          [0.25, { rx: 20 }],
          [0.5, { rx: 12 }],
          [0.75, { rx: 20 }],
        ],
        robe: [
          [0, { rx: 3, rz: 2 }],
          [0.25, { rx: 0 }],
          [0.5, { rx: 3, rz: -2 }],
          [0.75, { rx: 0 }],
        ],
        beard: [
          [0, { rx: 4 }],
          [0.25, { rx: 8 }],
          [0.5, { rx: 4 }],
          [0.75, { rx: 8 }],
        ],
      },
      { armR: -14, armSwing: 14, swing: 24, dur: 0.7 },
    );
    // napad: stap obema rukama visoko, pa udarac o tlo ispred sebe (zmija sikce)
    m.anim('attack', {
      dur: 0.72,
      loop: false,
      hit: 0.58,
      keys: {
        armR: [
          [0, { rx: -14, rz: 5 }],
          [0.38, { rx: -160, rz: -6 }],
          [0.58, { rx: -62, rz: -14 }],
          [0.78, { rx: -58, rz: -14 }],
          [1, { rx: -14, rz: 5 }],
        ],
        staff: [
          [0, { rx: 14 }],
          [0.38, { rx: 150 }],
          [0.58, { rx: 150 }],
          [0.78, { rx: 145 }],
          [1, { rx: 14 }],
        ],
        armL: [
          [0, { rx: 0, rz: -5 }],
          [0.38, { rx: -160, rz: 14 }],
          [0.58, { rx: -62, rz: 18 }],
          [0.78, { rx: -58, rz: 18 }],
          [1, { rx: 0, rz: -5 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.38, { rx: -12 }],
          [0.58, { rx: 22 }],
          [0.78, { rx: 18 }],
          [1, { rx: 0 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.38, { y: 1 }],
          [0.58, { y: 0 }],
        ],
        legL: [
          [0, { rx: 0 }],
          [0.58, { rx: -20 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0, { rx: 0 }],
          [0.58, { rx: 14 }],
          [1, { rx: 0 }],
        ],
        cape: [
          [0, { rx: 3 }],
          [0.38, { rx: 6 }],
          [0.58, { rx: 28 }],
          [1, { rx: 3 }],
        ],
        beard: [
          [0, { rx: 0 }],
          [0.38, { rx: -8 }],
          [0.58, { rx: 14 }],
          [1, { rx: 0 }],
        ],
      },
    });
    // magija: stap uvis, leva saka priziva maglu iz zemlje (dlan dole), plast se nadima
    cast(
      m,
      {
        armR: [
          [0, { rx: -14, rz: 5 }],
          [0.2, { rx: 10, rz: 10 }],
          [0.45, { rx: -165, rz: 8 }],
          [0.62, { rx: -158, rz: 10 }],
          [1, { rx: -14, rz: 5 }],
        ],
        staff: [
          [0, { rx: 14 }],
          [0.2, { rx: -6 }],
          [0.45, { rx: 165 }],
          [0.62, { rx: 158 }],
          [1, { rx: 14 }],
        ],
        armL: [
          [0, { rx: 0, rz: -5 }],
          [0.2, { rx: -20, rz: -10 }],
          [0.45, { rx: -80, rz: -50 }],
          [0.62, { rx: -70, rz: -45 }],
          [1, { rx: 0, rz: -5 }],
        ],
        cape: [
          [0, { rx: 3 }],
          [0.2, { rx: 6 }],
          [0.45, { rx: 40 }],
          [0.62, { rx: 25 }],
          [1, { rx: 3 }],
        ],
        horns: [
          [0, { y: 0 }],
          [0.45, { y: 0.4 }],
          [1, { y: 0 }],
        ],
      },
      { armR: -14 },
    );
  },
);
