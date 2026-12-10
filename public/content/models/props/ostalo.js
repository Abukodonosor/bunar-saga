// Ostali props nivoa: stari hrast (orijentir sume), most preko reke i kamena ploca teleporta.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, leafBlob, trunk, line, noise, stoneBox } from './kit.js';

const meta = name => ({ name, group: 'props' });

// ---- stari hrast: 5x5 polja, voxel 1/8 (40 voxela); debelo supljo stablo, korenje, mahovina, ogromna krosnja.
export const stariHrast = model(
  'stari-hrast',
  {
    voxel: 1 / 8,
    meta: meta('Stari hrast'),
    palette: {
      ...fam('bark', '#46342a', 0.7, 1.25),
      ...fam('oak', '#36583a', 0.7, 1.28),
      ...fam('moss', '#4a6a3a', 0.72, 1.25),
      hollow: '#2a1e16',
      glow: '#ffe27a',
      shroom: '#a8342e',
    },
    glow: ['glow'],
  },
  m => {
    const t = m.part('trunk', { size: [40, 22, 40], pivot: [20, 0, 20], at: [0, 0, 0] });
    trunk(t, 20, 20, 5.2, 0, 21, 'bark', 9);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3,
        len = 9 + noise(i, 1, 1) * 6;
      line(
        t,
        [20 + Math.cos(a) * 3, 4, 20 + Math.sin(a) * 3],
        [20 + Math.cos(a) * len, 0, 20 + Math.sin(a) * len],
        2.4,
        1,
        i % 2 ? 'barkD' : 'bark',
      );
    }
    line(t, [20, 14, 20], [30, 21, 23], 2.2, 1.6, 'bark');
    line(t, [20, 15, 20], [10, 21, 16], 2.2, 1.6, 'barkD');
    line(t, [20, 16, 20], [21, 21, 9], 1.8, 1.4, 'bark');
    // duplja sa svetlom (svici unutra) na +z
    t.box(18, 3, 24, 21, 8, 25, 'hollow').box(19, 4, 24, 20, 5, 24, 'glow');
    for (let y = 0; y < 12; y++)
      for (let a = 0; a < 20; a++)
        if (noise(a, y, 3) < 0.18)
          t.set(Math.floor(20 + Math.cos(a * 0.31) * 5), y, Math.floor(20 + Math.sin(a * 0.31) * 5), 'moss');
    t.set(14, 1, 26, 'shroom').set(26, 1, 13, 'shroom').set(27, 1, 14, 'shroom');
    const c = m.part('crown', { parent: 'trunk', size: [40, 22, 40], pivot: [20, 0, 20], at: [20, 18, 20] });
    leafBlob(c, 20, 9, 20, 17, 8, 17, 'oak', 31);
    leafBlob(c, 13, 14, 23, 9, 6, 9, 'oak', 32);
    leafBlob(c, 27, 14, 16, 9, 6, 9, 'oak', 33);
    leafBlob(c, 20, 17, 20, 8, 4.5, 8, 'oak', 34);
    m.anim('idle', { dur: 5, keys: { crown: cyc({ rz: -1, rx: 0.5 }, { rz: 1, rx: -0.5 }) } });
  },
);

// ---- most: 8 polja siroko (x) i 10 dugo (z), voxel 1/6. Koren je na DNU stubova (y = 0), gornja strana poda je
// na meta.deck (5/6 sveta) iznad korena: teren ga postavlja na (visina poda - meta.deck).
const DECK = 5; // voxela od dna do gornje strane poda
export const most = model(
  'most',
  {
    voxel: 1 / 6,
    meta: { ...meta('Most'), deck: DECK / 6 },
    palette: {
      ...fam('plank', '#6a5038', 0.74, 1.2),
      ...fam('beam', '#46342a', 0.7, 1.25),
      ...fam('stone', '#6a6a6a', 0.74, 1.18),
      rope: '#9a8a68',
      light: '#ffd98a',
      iron: '#34363e',
      moss: '#4a6a3a',
    },
    glow: ['light'],
  },
  m => {
    const b = m.part('bridge', { size: [48, DECK + 5, 60], pivot: [24, 0, 30], at: [0, 0, 0] });
    // kameni stubovi u vodi i poprecne grede
    for (const z of [9, 30, 50])
      for (const x of [4, 41]) {
        stoneBox(b, x, 0, z - 2, x + 2, DECK - 2, z + 1, 'stone', 3, 2);
        b.set(x, 1, z + 1, 'moss').set(x + 2, 2, z - 2, 'moss');
      }
    for (const z of [9, 30, 50]) b.box(4, DECK - 2, z - 1, 43, DECK - 2, z, 'beamD');
    for (const x of [5, 42]) b.box(x, DECK - 2, 0, x, DECK - 2, 59, 'beam');
    // pod: poprecne daske (duz x), svaka treca tamnija, ivicne grede
    for (let z = 0; z < 60; z++)
      b.box(3, DECK - 1, z, 44, DECK - 1, z, z % 3 === 0 ? 'plankD' : z % 3 === 1 ? 'plank' : 'plankL');
    for (let z = 1; z < 60; z += 5) b.set(3 + ((z * 7) % 40), DECK - 1, z, 'beamD');
    b.box(2, DECK - 1, 0, 2, DECK, 59, 'beamD').box(45, DECK - 1, 0, 45, DECK, 59, 'beamD');
    // ograda: stubovi na svakih 6, rukohvat, konopac; fenjeri na krajevima
    for (const x of [2, 45]) {
      for (let z = 0; z < 60; z += 6) b.box(x, DECK, z, x, DECK + 3, z, 'beam');
      b.box(x, DECK + 3, 0, x, DECK + 3, 59, 'plankL');
      for (let z = 0; z < 60; z++) if (z % 6) b.set(x, DECK + 1, z, 'rope');
      for (const z of [0, 59]) b.set(x, DECK + 4, z, 'light');
    }
    m.anim('idle', { dur: 3, keys: {} });
  },
);

// ---- teleport: 3x3 polja (voxel 1/12), okrugla kamena ploca sa runama koje svetle i cetiri mala usprava kamena.
export const teleportKamen = model(
  'teleport-kamen',
  {
    voxel: 1 / 12,
    meta: meta('Kamen teleporta'),
    palette: { ...fam('stone', '#5e5c66', 0.74, 1.15), ...fam('rune', '#6ad8ff', 0.75, 1.2), moss: '#4a6a3a' },
    glow: ['rune', 'runeL', 'runeD'],
  },
  m => {
    const b = m.part('pad', { size: [36, 9, 36], pivot: [18, 0, 18], at: [0, 0, 0] });
    for (let z = 0; z < 36; z++)
      for (let x = 0; x < 36; x++) {
        const d = Math.hypot(x + 0.5 - 18, z + 0.5 - 18);
        if (d > 16) continue;
        const ring = Math.floor((d / 16) * 4),
          seg = Math.floor(Math.atan2(z - 18, x - 18) * 4 + ring);
        b.box(x, 0, z, x, d > 14.8 ? 0 : 1, z, (seg + ring) % 2 ? 'stone' : 'stoneL');
        if (d > 15) b.set(x, 1, z, null).set(x, 0, z, 'stoneD');
        if (noise(x, z, 4) < 0.03) b.set(x, 1, z, 'moss');
      }
    for (const [x, z] of [
      [4, 4],
      [31, 4],
      [4, 31],
      [31, 31],
    ]) {
      stoneBox(b, x - 1, 0, z - 1, x + 1, 7, z + 1, 'stone', 3, 3);
      b.box(x - 1, 8, z - 1, x + 1, 8, z + 1, 'stoneL')
        .set(x, 4, z + 2, 'rune')
        .set(x, 5, z + 2, 'rune');
    }
    const r = m.part('runes', { parent: 'pad', size: [36, 1, 36], pivot: [18, 0, 18], at: [18, 2, 18] });
    for (let z = 0; z < 36; z++)
      for (let x = 0; x < 36; x++) {
        const d = Math.hypot(x + 0.5 - 18, z + 0.5 - 18),
          a = Math.atan2(z - 18, x - 18);
        if ((d > 11.6 && d < 12.5) || d < 1.7) r.set(x, 0, z, 'rune');
        else if (d > 5 && d < 10 && Math.floor((a / Math.PI) * 8 + 8) % 2 === 0)
          r.set(x, 0, z, d > 9 || d < 6 ? 'runeL' : null);
        else if (Math.abs(d - 7.5) < 0.5 && Math.floor(a * 5) % 2) r.set(x, 0, z, 'runeD');
      }
    m.anim('idle', { dur: 2.2, keys: { runes: cyc({ y: 0, ry: 0 }, { y: 0.6, ry: 8 }) } });
  },
);
