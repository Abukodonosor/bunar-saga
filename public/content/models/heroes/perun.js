// Perun, gromovnik: krupan bog sa racvastom bakarnom bradom i hrastovim vencem, srebrnoplavi oklop sa zlatnom
// munjom, plast boje olujnog neba i gromovna sekira u desnoj ruci. 'perun-t' (preobrazaj na nivou 10) je nabijen
// olujom: veci, sa krunom od munja, svetlecim ocima, varnicama na naramenicama i sekirom cije secivo sija.
import { model } from '../../../engine/voxel/builder.js';
import { fam, tbox, bolt, legs, torso, arms, head, face, idle, walk, cast } from './bogovi-kit.js';

function build(storm) {
  return model(
    storm ? 'perun-t' : 'perun',
    {
      voxel: storm ? 0.058 : 0.055,
      meta: { name: storm ? 'Perun Gromovnik' : 'Perun', group: 'heroes' },
      palette: {
        ...fam('skin', '#ecb38a'),
        blush: '#e8826e',
        eye: storm ? '#2fd0ff' : '#1d1b30',
        white: storm ? '#e8ffff' : '#ffffff',
        brow: '#8a3a18',
        lip: '#8f3a30',
        ...fam('beard', storm ? '#d9782e' : '#c25a24', 0.68),
        ...fam('top', '#2f58b0'),
        ...fam('mail', '#7a92bc', 0.7),
        ...fam('steel', storm ? '#9cc2ea' : '#86a6d2', 0.66, 1.3),
        ...fam('trim', '#f4c23e', 0.72),
        ...fam('pants', '#33406e'),
        ...fam('boot', '#704428'),
        ...fam('belt', '#5a3620'),
        ...fam('leaf', '#4fae48', 0.66),
        acorn: '#b9813e',
        ...fam('cape', storm ? '#2a2f78' : '#2c46a0', 0.66),
        ...fam('wood', '#7a5230'),
        ...fam('spark', storm ? '#7ff0ff' : '#fff27a', 0.75, 1.3),
      },
    },
    m => {
      // ---- telo
      legs(m, { hipsW: 13, legW: 5, spread: 3 });
      const t = torso(m, { w: 15, h: 11, d: 9, hipsW: 13 });
      // grudni oklop sa zlatnom munjom i grebenom, pojas sa kopcom
      tbox(t, 2, 2, 6, 12, 10, 9, 'steel');
      t.box(2, 2, 9, 12, 2, 9, 'steelD').box(3, 10, 9, 11, 10, 9, 'steelL');
      bolt(t, 6, 9, 9, 7, 'trim', 'trimL');
      if (storm) bolt(t, 3, 8, 9, 4, 'spark').set(11, 7, 9, 'spark').set(10, 6, 9, 'spark');
      t.box(1, 0, 0, 13, 1, 8, 'belt').paint(1, 1, 0, 13, 1, 8, 'beltL').box(6, 0, 9, 8, 1, 9, 'trim');
      t.set(7, 0, 9, 'trimD');
      // naramenice: deo trupa (oklop ostaje na ramenu dok ruka zamahuje)
      const pw = storm ? 8 : 7;
      for (const s of [-1, 1]) {
        const pad = m.part(s < 0 ? 'padL' : 'padR', {
          parent: 'torso',
          size: [pw, 4, 8],
          pivot: [pw / 2, 0, 4],
          at: [7.5 + s * 8, 8.5, 4.5],
        });
        tbox(pad, 0, 0, 0, pw - 1, 2, 7, 'steel').box(1, 3, 1, pw - 2, 3, 6, 'steelL');
        pad.box(0, 0, 0, pw - 1, 0, 7, 'trim').box(0, 0, 7, pw - 1, 0, 7, 'trimL');
        if (storm) pad.set(2, 1, 7, 'spark').set(3, 2, 7, 'sparkL').set(4, 1, 7, 'spark');
      }
      arms(m, t, { w: 5, sleeve: 'mail', cuff: 'trim', out: 1.6 });
      // plast (rx pozitivno = leprsa unazad)
      const ch = storm ? 17 : 15;
      const cape = m.part('cape', {
        parent: 'torso',
        size: [15, ch, 2],
        pivot: [7.5, ch - 1, 1],
        at: [7.5, 10.5, -0.6],
      });
      tbox(cape, 0, 0, 0, 14, ch - 1, 1, 'cape').box(0, ch - 1, 0, 14, ch - 1, 1, 'trim');
      cape.box(0, 0, 0, 14, 0, 1, storm ? 'spark' : 'trimD');
      bolt(cape, 6, ch - 4, 0, 9, storm ? 'spark' : 'trim', storm ? 'sparkL' : 'trimL');
      if (storm) for (let x = 1; x < 14; x += 3) cape.set(x, 1 + ((x * 7) % 4), 0, 'sparkD');

      // ---- glava: kosa, hrastov venac, racvasta brada
      const h = head(m, t);
      face(h, { mood: 'stern', mouth: false });
      h.box(1, 8, 1, 11, 10, 9, 'beard').box(2, 11, 2, 10, 11, 9, 'beard');
      h.box(1, 2, 0, 11, 10, 2, 'beard').box(1, 4, 1, 1, 9, 7, 'beard').box(11, 4, 1, 11, 9, 7, 'beard');
      h.paint(2, 11, 2, 10, 11, 9, 'beardL').paint(1, 2, 0, 11, 3, 2, 'beardD');
      for (let x = 3; x <= 9; x += 2) h.paint(x, 11, 2, x, 11, 9, 'beard'); // pramenovi na temenu
      h.box(2, 9, 10, 10, 9, 10, 'beard').set(4, 8, 10, 'beardL').set(8, 8, 10, 'beardL'); // pramenovi na celu
      h.box(1, 2, 8, 1, 5, 9, 'beard').box(11, 2, 8, 11, 5, 9, 'beard'); // zalisci do brade
      // hrastov venac: listovi u dva tona i zirevi
      for (let x = 0; x <= 12; x++)
        for (const z of [0, 11]) h.set(x, 9 + ((x + z) % 2), z, (x + z) % 3 ? 'leaf' : 'leafD');
      for (let z = 0; z <= 11; z++) for (const x of [0, 12]) h.set(x, 9 + ((x + z) % 2), z, z % 3 ? 'leafL' : 'leaf');
      h.set(3, 10, 12, 'acorn')
        .set(9, 10, 12, 'acorn')
        .set(6, 11, 11, 'leafL')
        .set(5, 10, 12, 'leaf')
        .set(7, 10, 12, 'leaf');
      if (storm) {
        // kruna od munja: pet cik-cak zubaca iznad venca
        const crown = m.part('crown', { parent: 'head', size: [13, 6, 13], pivot: [6.5, 0, 6.5], at: [6.5, 11, 6] });
        for (const [x, z, n] of [
          [1, 8, 4],
          [3, 11, 5],
          [6, 12, 6],
          [9, 11, 5],
          [11, 8, 4],
        ]) {
          let cx = x;
          for (let i = 0; i < n; i++) {
            crown.set(cx, i, z, i === n - 1 ? 'sparkL' : 'spark');
            if (i % 2) cx += x < 6 ? -1 : x > 6 ? 1 : 0;
          }
          crown.set(x, 0, z, 'trim');
        }
      }
      // brada visi ispod nosa (y 2-3 glave), racva se u dva pramena
      const beard = m.part('beard', { parent: 'head', size: [11, 7, 4], pivot: [5.5, 6, 1], at: [6.5, 2.5, 9.5] });
      beard.box(0, 4, 0, 10, 6, 2, 'beard').box(1, 2, 0, 9, 3, 3, 'beard');
      beard.box(1, 0, 0, 4, 1, 3, 'beard').box(6, 0, 0, 9, 1, 3, 'beard');
      beard.box(2, 5, 3, 8, 6, 3, 'beardL').box(1, 4, 3, 2, 5, 3, 'beardL').box(8, 4, 3, 9, 5, 3, 'beardL'); // brkovi
      beard.box(4, 4, 3, 6, 4, 3, 'lip').set(5, 4, 2, 'lip');
      beard.box(3, 0, 3, 3, 3, 3, 'beardD').box(7, 0, 3, 7, 3, 3, 'beardD').box(5, 2, 3, 5, 3, 3, 'beardD');
      beard.paint(0, 0, 0, 10, 0, 3, 'beardD');

      // ---- gromovna sekira: drska duz z, polumesec nadole (secivo gleda u smeru udarca), siljak gore
      const axe = m.part('axe', { parent: 'armR', size: [3, 15, 21], pivot: [1.5, 10.5, 3], at: [2.5, 1, 2.5] });
      axe.cylinder('z', 1.5, 10.5, 1, 0, 19, 'wood').box(1, 9, 0, 1, 9, 19, 'woodD').box(1, 11, 0, 1, 11, 19, 'woodL');
      axe.cylinder('z', 1.5, 10.5, 1.5, 0, 0, 'trimD').cylinder('z', 1.5, 10.5, 1.5, 6, 6, 'trim');
      axe.cylinder('z', 1.5, 10.5, 1.5, 12, 18, 'steel').cylinder('z', 1.5, 10.5, 1, 19, 20, 'trim');
      for (let y = 4; y <= 9; y++) {
        const k = 9 - y,
          z0 = 13 - Math.ceil(k / 2),
          z1 = 17 + Math.ceil(k / 2);
        axe.box(y < 6 ? 1 : 0, y, z0, y < 6 ? 1 : 2, y, z1, 'steel');
      }
      axe.box(1, 3, 11, 1, 3, 19, storm ? 'sparkL' : 'steelL').box(1, 4, 10, 1, 4, 20, storm ? 'spark' : 'steelL');
      axe.paint(0, 9, 12, 2, 9, 18, 'steelD');
      for (const x of [0, 2])
        axe.set(x, 8, 15, 'trimL').set(x, 7, 14, 'trim').set(x, 7, 15, 'trim').set(x, 6, 16, 'trim');
      axe.box(1, 12, 14, 1, 13, 16, 'steel').set(1, 14, 15, 'steelL'); // siljak
      if (storm) for (const z of [11, 15, 19]) axe.set(1, 2, z, 'sparkL').set(1, 1, z + (z % 2 ? 1 : -1), 'spark');

      // varnice na naramenicama (samo preobrazaj): male munje koje trepere
      if (storm)
        for (const s of [-1, 1]) {
          const sp = m.part(s < 0 ? 'zapL' : 'zapR', {
            parent: s < 0 ? 'padL' : 'padR',
            size: [3, 6, 3],
            pivot: [1.5, 0, 1.5],
            at: [pw / 2 + s * 3, 3, 4],
          });
          bolt(sp, 0, 5, 1, 6, 'spark', 'sparkL');
        }

      // ---- animacije (sekira stoji uspravno, secivom ka spolja, u svakoj petlji, pa nema skoka pri prelazu)
      const sway = (part, a, b) => ({
        [part]: [
          [0, { rx: a }],
          [0.5, { rx: b }],
        ],
      });
      const axeUp = { axe: [[0, { rx: -78, ry: 90 }]] };
      const crackle = storm
        ? {
            zapL: [
              [0, { rz: -10, y: 0 }],
              [0.25, { rz: 12, y: 0.6 }],
              [0.5, { rz: -6, y: 0 }],
              [0.75, { rz: 14, y: 0.4 }],
            ],
            zapR: [
              [0, { rz: 10, y: 0.4 }],
              [0.25, { rz: -12, y: 0 }],
              [0.5, { rz: 8, y: 0.6 }],
              [0.75, { rz: -14, y: 0 }],
            ],
            crown: [
              [0, { y: 0 }],
              [0.5, { y: 0.6 }],
            ],
          }
        : {};
      idle(m, { ...sway('cape', 6, 11), ...sway('beard', 0, 5), ...axeUp, ...crackle }, { armR: -14 });
      walk(
        m,
        {
          cape: [
            [0, { rx: 20 }],
            [0.25, { rx: 30 }],
            [0.5, { rx: 20 }],
            [0.75, { rx: 30 }],
          ],
          ...sway('beard', 4, 10),
          ...axeUp,
          ...crackle,
        },
        { armR: -14, armSwing: 22 },
      );
      m.anim('attack', {
        dur: 0.7,
        loop: false,
        hit: 0.55,
        keys: {
          torso: [
            [0, { rx: 0, ry: 0 }],
            [0.35, { rx: -14, ry: 20 }],
            [0.55, { rx: 24, ry: -10 }],
            [0.75, { rx: 18, ry: -8 }],
            [1, { rx: 0, ry: 0 }],
          ],
          armR: [
            [0, { rx: -14, rz: 5 }],
            [0.35, { rx: -165, rz: 10 }],
            [0.55, { rx: -30, rz: -6 }],
            [0.75, { rx: -24, rz: -6 }],
            [1, { rx: -14, rz: 5 }],
          ],
          axe: [
            [0, { rx: -78, ry: 90 }],
            [0.35, { rx: -15 }],
            [0.55, { rx: 0 }],
            [0.75, { rx: 0 }],
            [1, { rx: -78, ry: 90 }],
          ],
          armL: [
            [0, { rx: 0, rz: -5 }],
            [0.35, { rx: -50, rz: -35 }],
            [0.55, { rx: 30, rz: -12 }],
            [1, { rx: 0, rz: -5 }],
          ],
          legL: [
            [0, { rx: 0 }],
            [0.35, { rx: -12 }],
            [0.55, { rx: -26 }],
            [1, { rx: 0 }],
          ],
          legR: [
            [0, { rx: 0 }],
            [0.35, { rx: 8 }],
            [0.55, { rx: 18 }],
            [1, { rx: 0 }],
          ],
          hips: [
            [0, { y: 0 }],
            [0.35, { y: 1 }],
            [0.55, { y: 0 }],
          ],
          cape: [
            [0, { rx: 6 }],
            [0.35, { rx: 12 }],
            [0.55, { rx: 40 }],
            [1, { rx: 6 }],
          ],
          beard: [
            [0, { rx: 0 }],
            [0.35, { rx: -10 }],
            [0.55, { rx: 16 }],
            [1, { rx: 0 }],
          ],
          head: [
            [0, { rx: 0 }],
            [0.35, { rx: -10 }],
            [0.55, { rx: 8 }],
            [1, { rx: 0 }],
          ],
          ...crackle,
        },
      });
      // magija: sekira ka nebu, leva saka saziva munju, plast se razvija
      cast(
        m,
        {
          armR: [
            [0, { rx: -14, rz: 5 }],
            [0.2, { rx: 10, rz: 12 }],
            [0.45, { rx: -172, rz: 6 }],
            [0.62, { rx: -165, rz: 10 }],
            [1, { rx: -14, rz: 5 }],
          ],
          axe: [
            [0, { rx: -78, ry: 90 }],
            [0.45, { rx: 80, ry: 90 }],
            [1, { rx: -78, ry: 90 }],
          ],
          cape: [
            [0, { rx: 6 }],
            [0.2, { rx: 10 }],
            [0.45, { rx: 50 }],
            [0.62, { rx: 36 }],
            [1, { rx: 6 }],
          ],
          beard: [
            [0, { rx: 0 }],
            [0.45, { rx: 10 }],
            [1, { rx: 0 }],
          ],
          ...crackle,
        },
        { armR: -14 },
      );
    },
  );
}

export default build(false);
export const perunT = build(true);
