// Vesna, boginja proleca: medene pletenice, venac od poljskog cveca, zelena haljina posuta cvetovima, bela
// kosulja sa vezom i stap od drena sa procvetalom granom. 'vesna-t' (Majka proleca, nivo 10) je rascvetana:
// veca, sa visokom krunom od cveca, svetlucavom haljinom, plastom od lisca i oreolom od cveca.
import { model } from '../../../engine/voxel/builder.js';
import { fam, bell, surface, flower, legs, torso, arms, head, face, idle, walk, cast } from './bogovi-kit.js';

const hash = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) >>> 0;

function build(bloom) {
  return model(
    bloom ? 'vesna-t' : 'vesna',
    {
      voxel: bloom ? 0.058 : 0.054,
      meta: { name: bloom ? 'Vesna, Majka proleća' : 'Vesna', group: 'heroes' },
      palette: {
        ...fam('skin', bloom ? '#fbd5b6' : '#f7c9a4'),
        blush: '#f59494',
        eye: bloom ? '#23864a' : '#2a1d3a',
        white: '#ffffff',
        brow: '#a0602c',
        lip: '#d9566a',
        ...fam('hair', bloom ? '#f4c45c' : '#e5a443', 0.7),
        ...fam('dress', bloom ? '#5fd474' : '#4fb85e', 0.68),
        ...fam('blouse', '#fbf5e6', 0.82, 1.1),
        ...fam('bloom', '#ff86bb', 0.75),
        ...fam('sun', '#ffd84a', 0.78),
        ...fam('sky', '#78c4ff', 0.75),
        ...fam('pants', '#f3ead8', 0.85),
        ...fam('boot', '#c85f3a'),
        ...fam('leaf', '#3d9c46', 0.68),
        ...fam('wood', '#8a5a34'),
        ...fam('glow', '#fff6b8', 0.85, 1.1),
      },
    },
    m => {
      // ---- telo: vitke noge u belim carapama, crvene opanke
      legs(m, { hipsW: 12, legW: 4, spread: 2.4, cuff: 'bloom' });
      const t = torso(m, { w: 12, h: 10, d: 7, c: 'dress', hipsW: 12 });
      // bela kosulja u izrezu sa crvenim vezom, ruzicasti pojas
      t.box(4, 5, 6, 7, 9, 6, 'blouse').box(3, 9, 5, 8, 9, 6, 'blouse');
      t.set(5, 8, 6, 'bloomD')
        .set(6, 8, 6, 'bloomD')
        .set(4, 7, 6, 'bloom')
        .set(7, 7, 6, 'bloom')
        .set(5, 6, 6, 'bloomD')
        .set(6, 6, 6, 'bloomD'); // vez: romb
      t.box(1, 0, 0, 10, 1, 6, 'bloom').paint(1, 1, 0, 10, 1, 6, 'bloomL');
      flower(t, 3, 3, 7, 'bloomL', 'sun').set(8, 4, 6, 'sun');
      // suknja u obliku zvona: tamnija pri dnu, porub sa cvetovima
      const sk = m.part('skirt', { parent: 'hips', size: [18, 8, 13], pivot: [9, 7.5, 6.5], at: [6, 2.5, 3.5] });
      bell(sk, 9, 6.5, 0, 7, 7.8, 5.6, 6, 3.8, 'dress');
      sk.paint(0, 0, 0, 17, 1, 12, 'dressD').paint(0, 6, 0, 17, 7, 12, 'dressL');
      surface(sk, (x, y, z) => {
        if (y === 1) return (x + z) % 3 ? 'blouse' : 'bloom';
        if (y === 4 && (x + z) % 4 === 0) return 'bloomL';
        if (y === 4 && (x + z) % 4 === 2) return bloom ? 'glow' : 'sun';
        return null;
      });
      arms(m, t, { w: 4, sleeve: 'blouse', cuff: 'bloom', out: 1 });

      // ---- glava: medena kosa sa razdeljkom, siske sa strane
      const h = head(m, t);
      face(h, { mood: 'kind', lashes: true, bigNose: false });
      h.box(1, 8, 1, 11, 10, 9, 'hair').box(2, 11, 2, 10, 11, 9, 'hair').box(1, 1, 0, 11, 10, 2, 'hair');
      h.box(1, 3, 1, 1, 9, 8, 'hair').box(11, 3, 1, 11, 9, 8, 'hair');
      h.box(2, 9, 10, 5, 9, 10, 'hair').box(7, 9, 10, 10, 9, 10, 'hair').set(2, 8, 10, 'hair').set(10, 8, 10, 'hair');
      h.paint(2, 11, 2, 10, 11, 9, 'hairL').paint(6, 10, 2, 6, 11, 10, 'hairD').paint(1, 1, 0, 11, 2, 2, 'hairD');
      for (let x = 2; x <= 10; x += 3) h.paint(x, 3, 0, x, 10, 0, 'hairL');
      // pletenice napred preko ramena, sa trakom i cvetom na kraju
      for (const s of [-1, 1]) {
        const b = m.part(s < 0 ? 'braidL' : 'braidR', {
          parent: 'head',
          size: [3, 10, 3],
          pivot: [1.5, 9.5, 1.5],
          at: [6.5 + s * 5.6, 3.5, 8.5],
        });
        for (let y = 2; y <= 9; y++) {
          const o = y % 2;
          b.box(o, y, 0, o + 1, y, 2, y % 3 === 0 ? 'hairL' : 'hair').set(o ? 0 : 2, y, 1, 'hairD');
        }
        b.box(0, 2, 0, 2, 2, 2, 'bloom').box(1, 0, 1, 1, 1, 1, 'hair');
        flower(b, 1, 0, 2, 'blouse', 'sun');
      }
      // venac od cveca (poseban deo, poskakuje)
      const cr = m.part('crown', { parent: 'head', size: [15, 6, 15], pivot: [7.5, 0, 7.5], at: [6.5, 9.5, 6] });
      const n = bloom ? 14 : 11,
        cols = ['bloom', 'sun', 'blouse', 'sky'];
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        cr.set(Math.floor(7.5 + 6.6 * Math.sin(a)), 0, Math.floor(7.5 + 6.6 * Math.cos(a)), i % 2 ? 'leaf' : 'leafL');
      }
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2,
          x = 7.5 + 6.4 * Math.sin(a),
          z = 7.5 + 6.4 * Math.cos(a),
          front = Math.cos(a) > 0.3,
          tall = bloom && front ? 2 : 0;
        const c = cols[i % 4];
        cr.sphere(x, 1.5 + tall, z, bloom ? 1.6 : 1.3, c);
        cr.set(Math.floor(x), 2 + tall, Math.floor(z), c === 'sun' ? 'bloomL' : 'sun');
        if (tall) cr.box(Math.floor(x), 0, Math.floor(z), Math.floor(x), tall, Math.floor(z), 'leaf');
      }

      // ---- stap od drena: uspravan u desnoj ruci, gore procvetala grana
      const top = bloom ? 31 : 29;
      const st = m.part('staff', { parent: 'armR', size: [11, top + 4, 11], pivot: [5.5, 10.5, 5.5], at: [2, 1, 2.5] });
      st.cylinder('y', 5.5, 5.5, 0.9, 1, top - 4, 'wood').box(5, 1, 5, 5, top - 4, 5, 'woodL');
      for (const y of [6, 13, 19]) st.set(6, y, 5, 'woodD').set(5, y + 1, 6, 'woodD'); // cvorovi
      st.box(5, 10, 5, 6, 11, 6, 'bloom'); // traka na drsci
      st.box(5, 0, 5, 5, 0, 5, 'woodD');
      // grane: levo, desno, gore
      const twig = (x0, y0, x1, y1) => {
        for (let k = 0; k <= 4; k++)
          st.set(Math.round(x0 + ((x1 - x0) * k) / 4), Math.round(y0 + ((y1 - y0) * k) / 4), 5, 'wood');
      };
      twig(5, top - 4, 2, top);
      twig(6, top - 4, 9, top - 1);
      twig(5, top - 4, 5, top + 1);
      for (const [x, y, z, c] of [
        [2, top, 5, 'bloom'],
        [9, top - 1, 5, 'blouse'],
        [5, top + 2, 5, 'bloom'],
        [7, top - 3, 7, 'bloomL'],
        [3, top - 3, 3, 'blouse'],
      ]) {
        st.sphere(x + 0.5, y + 0.5, z + 0.5, bloom ? 1.9 : 1.5, c);
        st.set(x, y, z + 1, 'sun').set(x, y + 1, z, 'sun');
      }
      for (const [x, y, z] of [
        [3, top - 2, 6],
        [8, top - 2, 4],
        [6, top, 7],
        [4, top + 1, 4],
        [7, top + 1, 6],
      ])
        st.set(x, y, z, 'leafL').set(x, y - 1, z, 'leaf');

      // ---- preobrazaj: plast od lisca i latice koje kruze
      if (bloom) {
        const tr = m.part('train', { parent: 'torso', size: [14, 18, 2], pivot: [7, 17, 1], at: [6, 9.5, -0.5] });
        for (let y = 0; y < 18; y++) {
          const hw = 4 + Math.floor(y / 6);
          tr.box(
            7 - hw - (y < 4 ? 1 : 0),
            17 - y,
            0,
            6 + hw + (y < 4 ? 1 : 0),
            17 - y,
            1,
            y % 4 === 0 ? 'leafL' : 'leaf',
          );
        }
        surface(tr, (x, y, z) => (z === 0 && hash(x, y, 1) % 6 === 0 ? (hash(x, y, 2) % 2 ? 'bloom' : 'glow') : null));
        tr.paint(0, 0, 0, 13, 1, 1, 'leafD');
        // oreol od cveca iza glave: svetli venac koji se polako njise
        const halo = m.part('halo', {
          parent: 'head',
          size: [21, 21, 1],
          pivot: [10.5, 10.5, 0.5],
          at: [6.5, 6, -0.5],
        });
        for (let i = 0; i < 48; i++) {
          const a = (i / 48) * Math.PI * 2;
          halo.set(Math.floor(10.5 + 9.6 * Math.sin(a)), Math.floor(10.5 + 9.6 * Math.cos(a)), 0, 'glow');
        }
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const x = Math.floor(10.5 + 9.2 * Math.sin(a)),
            y = Math.floor(10.5 + 9.2 * Math.cos(a));
          flower(halo, x, y, 0, i % 2 ? 'bloom' : 'blouse', 'sun');
        }
      }

      // ---- animacije: stap ostaje uspravan (zglob kompenzuje ruku), pletenice se njisu
      const braids = (a, b) => ({
        braidL: [
          [0, { rx: a, rz: -2 }],
          [0.5, { rx: b, rz: 3 }],
        ],
        braidR: [
          [0, { rx: a, rz: 2 }],
          [0.5, { rx: b, rz: -3 }],
        ],
      });
      const spin = bloom
        ? {
            halo: [
              [0, { rz: 0 }],
              [0.5, { rz: 18 }],
            ],
            train: [
              [0, { rx: 6 }],
              [0.5, { rx: 10 }],
            ],
          }
        : {};
      const still = { staff: [[0, { rx: 14 }]] };
      idle(
        m,
        {
          ...braids(0, 6),
          ...still,
          ...spin,
          crown: [
            [0, { y: 0 }],
            [0.5, { y: 0.4 }],
          ],
          skirt: [
            [0, { rz: 0 }],
            [0.5, { rz: 2 }],
          ],
        },
        { armR: -14 },
      );
      walk(
        m,
        {
          ...braids(6, 14),
          staff: [
            [0, { rx: 14 - 9 }],
            [0.5, { rx: 14 + 9 }],
          ],
          ...spin,
          skirt: [
            [0, { rx: 4, rz: 3 }],
            [0.25, { rx: 0, rz: 0 }],
            [0.5, { rx: 4, rz: -3 }],
            [0.75, { rx: 0, rz: 0 }],
          ],
          ...(bloom && {
            train: [
              [0, { rx: 18 }],
              [0.25, { rx: 26 }],
              [0.5, { rx: 18 }],
              [0.75, { rx: 26 }],
            ],
          }),
        },
        { armR: -14, armSwing: 15 },
      );
      // napad: zamah stapom odozgo, grana pada ispred nje
      m.anim('attack', {
        dur: 0.66,
        loop: false,
        hit: 0.55,
        keys: {
          armR: [
            [0, { rx: -14, rz: 5 }],
            [0.35, { rx: -150, rz: 14 }],
            [0.55, { rx: -70, rz: 0 }],
            [0.75, { rx: -60, rz: 0 }],
            [1, { rx: -14, rz: 5 }],
          ],
          staff: [
            [0, { rx: 14 }],
            [0.35, { rx: 120 }],
            [0.55, { rx: 150 }],
            [0.75, { rx: 140 }],
            [1, { rx: 14 }],
          ],
          torso: [
            [0, { rx: 0, ry: 0 }],
            [0.35, { rx: -10, ry: 14 }],
            [0.55, { rx: 16, ry: -8 }],
            [1, { rx: 0, ry: 0 }],
          ],
          armL: [
            [0, { rx: 0, rz: -5 }],
            [0.35, { rx: -30, rz: -40 }],
            [0.55, { rx: 20, rz: -20 }],
            [1, { rx: 0, rz: -5 }],
          ],
          legL: [
            [0, { rx: 0 }],
            [0.55, { rx: -22 }],
            [1, { rx: 0 }],
          ],
          legR: [
            [0, { rx: 0 }],
            [0.55, { rx: 14 }],
            [1, { rx: 0 }],
          ],
          braidL: [
            [0, { rx: 0 }],
            [0.35, { rx: 12 }],
            [0.55, { rx: -16 }],
            [1, { rx: 0 }],
          ],
          braidR: [
            [0, { rx: 0 }],
            [0.35, { rx: 12 }],
            [0.55, { rx: -16 }],
            [1, { rx: 0 }],
          ],
          skirt: [
            [0, { rx: 0 }],
            [0.55, { rx: -6 }],
            [1, { rx: 0 }],
          ],
          ...spin,
        },
      });
      // magija: stap visoko uvis, leva ruka siri cvece, venac poskoci
      cast(
        m,
        {
          armR: [
            [0, { rx: -14, rz: 5 }],
            [0.2, { rx: 10, rz: 10 }],
            [0.45, { rx: -165, rz: 10 }],
            [0.62, { rx: -155, rz: 12 }],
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
            [0.2, { rx: 10, rz: -10 }],
            [0.45, { rx: -70, rz: -70 }],
            [0.62, { rx: -60, rz: -60 }],
            [1, { rx: 0, rz: -5 }],
          ],
          crown: [
            [0, { y: 0 }],
            [0.45, { y: 1.2 }],
            [0.62, { y: 0 }],
          ],
          braidL: [
            [0, { rx: 0 }],
            [0.45, { rx: 22, rz: -10 }],
            [1, { rx: 0 }],
          ],
          braidR: [
            [0, { rx: 0 }],
            [0.45, { rx: 22, rz: 10 }],
            [1, { rx: 0 }],
          ],
          skirt: [
            [0, { rx: 0 }],
            [0.45, { rx: 4 }],
            [0.62, { rx: -4 }],
            [1, { rx: 0 }],
          ],
          ...spin,
        },
        { armR: -14 },
      );
    },
  );
}

export default build(false);
export const vesnaT = build(true);
