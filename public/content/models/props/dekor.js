// Sitni ukrasi tla (voxel 1/16, 16 voxela po polju): grm, paprat, pecurke, panj, trupac, kamenje, trska, lokvanj,
// cvece, kosti, ograda, stog sena i skrinja. Nisko, jer se kroz vecinu hoda; delovi koji se njisu su posebni.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, leafBlob, trunk, line, swayKeys, noise, mottle } from './kit.js';

const V = 1 / 16;
const meta = name => ({ name, group: 'props' });

// Jednodelni ili dvodelni ukras: koren 'base' (sirina w x d voxela) i opcioni deo koji se njise.
function deco(id, name, palette, size, fn, anim) {
  return model(id, { voxel: V, meta: meta(name), palette, glow: palette.__glow ?? [] }, m => {
    const b = m.part('base', { size, pivot: [size[0] / 2, 0, size[2] / 2], at: [0, 0, 0] });
    fn(b, m);
    m.anim('idle', anim ? anim(m) : { dur: 3, keys: {} });
  });
}

const BARK = fam('bark', '#4e3a2c', 0.7, 1.25);
const STONE = fam('stone', '#6e6c6a', 0.72, 1.2);
const MOSS = fam('moss', '#4a6a3a', 0.72, 1.25);

export const grm = deco(
  'grm',
  'Grm',
  { ...fam('bush', '#3a5e34', 0.7, 1.28), berry: '#a8324a', ...BARK },
  [16, 4, 16],
  (b, m) => {
    b.box(7, 0, 7, 8, 2, 8, 'barkD');
    const top = m.part('top', { parent: 'base', size: [16, 10, 16], pivot: [8, 0, 8], at: [8, 1, 8] });
    leafBlob(top, 8, 4, 8, 6.4, 4.2, 6, 'bush', 21);
    leafBlob(top, 10.5, 6, 7, 3.2, 2.6, 3.2, 'bush', 22);
    for (const [x, y, z] of [
      [3, 4, 9],
      [12, 3, 11],
      [8, 7, 13],
      [5, 6, 4],
    ])
      top.set(x, y, z, 'berry');
  },
  () => ({ dur: 3.2, keys: { top: swayKeys(3, 2) } }),
);

export const paprat = deco(
  'paprat',
  'Paprat',
  { ...fam('fern', '#34583a', 0.7, 1.3) },
  [16, 2, 16],
  (b, m) => {
    b.box(7, 0, 7, 8, 1, 8, 'fernD');
    const f = m.part('fronds', { parent: 'base', size: [16, 8, 16], pivot: [8, 0, 8], at: [8, 1, 8] });
    // listovi: luk od sredine napolje, listici sa strane
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      // list je neprekinut: po pola voxela duz luka, a listici sa obe strane stabljike
      let py = 0;
      for (let s = 0; s <= 14; s++) {
        const r = s / 2,
          y = Math.round(Math.sin((s / 14) * Math.PI * 0.85) * 5 - s * 0.12),
          x = Math.floor(8 + Math.cos(a) * r),
          z = Math.floor(8 + Math.sin(a) * r);
        for (let yy = Math.min(py, y); yy <= Math.max(py, y); yy++) f.set(x, yy, z, s > 10 ? 'fernL' : 'fern');
        py = y;
        if (s % 3 === 0 && s > 2) {
          const ox = Math.round(-Math.sin(a)),
            oz = Math.round(Math.cos(a));
          f.set(x + ox, y, z + oz, 'fernL').set(x - ox, y, z - oz, 'fernD');
        }
      }
    }
  },
  () => ({ dur: 3.6, keys: { fronds: swayKeys(3, 2) } }),
);

export const pecurke = deco(
  'pecurke',
  'Pečurke',
  {
    ...fam('cap', '#a8342e', 0.72, 1.2),
    stem: '#cfc6b4',
    dot: '#ffffff',
    ...MOSS,
    ...fam('brown', '#7a5a3e', 0.75, 1.2),
  },
  [16, 7, 16],
  b => {
    const shroom = (x, z, h, r, c) => {
      b.box(x, 0, z, x + 1, h - 1, z + 1, 'stem');
      b.ellipsoid(x + 1, h + 0.5, z + 1, r, 1.6, r, c);
      b.box(x - Math.floor(r) + 1, h - 1, z - Math.floor(r) + 1, x + Math.floor(r), h - 1, z + Math.floor(r), `${c}D`);
      b.set(x + 1, h + 1, z, 'dot')
        .set(x - 1, h, z + 1, 'dot')
        .set(x + 2, h, z + 2, 'dot');
    };
    b.box(3, 0, 4, 12, 0, 12, 'moss').box(5, 0, 2, 9, 0, 3, 'mossD');
    shroom(6, 7, 4, 3.4, 'cap');
    shroom(10, 4, 2, 2.2, 'cap');
    shroom(3, 10, 2, 1.8, 'brown');
    shroom(11, 11, 1, 1.5, 'cap');
  },
);

export const panj = deco(
  'panj',
  'Panj',
  { ...BARK, ...fam('ring', '#a88a60', 0.8, 1.15), ...MOSS, fungus: '#a8946a' },
  [16, 8, 16],
  b => {
    trunk(b, 8, 8, 4.6, 0, 5, 'bark', 7);
    line(b, [8, 1, 8], [14, 0, 10], 1.6, 0.8, 'barkD');
    line(b, [8, 1, 8], [3, 0, 12], 1.4, 0.8, 'barkD');
    line(b, [8, 1, 8], [6, 0, 2], 1.4, 0.8, 'bark');
    // godovi na preseku
    for (let z = 3; z <= 13; z++)
      for (let x = 3; x <= 13; x++) {
        const d = Math.hypot(x + 0.5 - 8, z + 0.5 - 8);
        if (d <= 4.6) b.set(x, 5, z, d > 3.9 ? 'barkD' : Math.floor(d) % 2 ? 'ringD' : 'ring');
      }
    b.set(8, 5, 8, 'ringD').box(4, 6, 9, 6, 6, 11, 'moss').set(12, 3, 7, 'fungus').set(12, 4, 6, 'fungus');
  },
);

export const trupac = model(
  'trupac',
  {
    voxel: V,
    meta: meta('Trupac'),
    palette: { ...BARK, ...fam('ring', '#a88a60', 0.8, 1.15), ...MOSS, fungus: '#a8946a' },
  },
  m => {
    const b = m.part('base', { size: [32, 8, 12], pivot: [16, 0, 6], at: [0, 0, 0] });
    b.cylinder('x', 3.6, 6, 3.6, 2, 29, 'bark');
    mottle(b, 'bark', 'barkD', 'barkL', 0.18);
    for (const x of [2, 29])
      for (let z = 2; z <= 10; z++)
        for (let y = 0; y <= 7; y++) {
          const d = Math.hypot(y + 0.5 - 3.6, z + 0.5 - 6);
          if (d <= 3.6) b.set(x, y, z, d > 2.9 ? 'barkD' : Math.floor(d) % 2 ? 'ringD' : 'ring');
        }
    b.box(8, 6, 4, 18, 7, 7, 'moss').box(10, 7, 5, 14, 7, 6, 'mossL').box(20, 6, 5, 23, 6, 7, 'mossD');
    b.set(25, 4, 9, 'fungus').set(26, 4, 9, 'fungus').set(25, 5, 10, 'fungus');
    line(b, [12, 4, 6], [10, 9, 2], 0.6, 0.5, 'barkD');
    m.anim('idle', { dur: 3, keys: {} });
  },
);

const boulder = (id, name, mossy) =>
  deco(id, name, { ...STONE, ...MOSS, rune: '#4e4c48' }, [16, 11, 16], b => {
    b.ellipsoid(8, 3.2, 8, 6.4, 5, 5.6, 'stone');
    b.ellipsoid(10.5, 2.2, 10, 3.4, 3, 3.4, 'stone');
    b.ellipsoid(4, 1.6, 11, 2.4, 2, 2.4, 'stoneD');
    mottle(b, 'stone', 'stoneD', 'stoneL', 0.2);
    // gornja strana svetlija (sunce), donji pojas tamniji
    for (let z = 0; z < 16; z++)
      for (let x = 0; x < 16; x++)
        for (let y = 10; y >= 0; y--)
          if (b.get(x, y, z)) {
            if (y > 4)
              b.set(x, y, z, mossy && noise(x, y, z) < 0.55 ? (noise(z, x, 1) < 0.3 ? 'mossL' : 'moss') : 'stoneL');
            break;
          }
    if (mossy) {
      b.box(2, 0, 3, 14, 0, 13, 'mossD');
      b.paint(5, 2, 13, 11, 4, 14, 'rune', 'stone');
      b.box(7, 3, 14, 7, 5, 14, 'stoneD').box(9, 2, 14, 9, 5, 14, 'stoneD');
    }
  });
export const kamen = boulder('kamen', 'Kamen', false);
export const kamenMahovina = boulder('kamen-mahovina', 'Kamen obrastao mahovinom', true);

export const trska = deco(
  'trska',
  'Trska',
  { ...fam('reed', '#5e6e3a', 0.72, 1.25), ...fam('cat', '#5a3a26', 0.75, 1.25) },
  [16, 2, 16],
  (b, m) => {
    b.box(6, 0, 6, 9, 1, 9, 'reedD');
    const r = m.part('reeds', { parent: 'base', size: [16, 15, 16], pivot: [8, 0, 8], at: [8, 0, 8] });
    for (let i = 0; i < 11; i++) {
      const x = 3 + Math.floor(noise(i, 1, 3) * 10),
        z = 3 + Math.floor(noise(i, 2, 3) * 10),
        h = 8 + Math.floor(noise(i, 3, 3) * 6),
        lean = noise(i, 4, 3) < 0.5 ? 1 : -1;
      for (let y = 0; y < h; y++) r.set(x + (y > h * 0.6 ? lean : 0), y, z, y % 4 === 0 ? 'reedL' : 'reed');
      if (i % 2 === 0)
        r.box(x + lean, h - 3, z, x + lean, h - 1, z, i % 4 ? 'cat' : 'catD').set(x + lean, h, z, 'reed');
      else r.set(x + lean * 2, h - 2, z, 'reedL');
    }
  },
  () => ({ dur: 2.8, keys: { reeds: swayKeys(4, 3) } }),
);

export const lokvanj = deco(
  'lokvanj',
  'Lokvanj',
  { ...fam('pad', '#3a6a3a', 0.72, 1.25), ...fam('petal', '#c86a8a', 0.78, 1.18), yolk: '#d8b850' },
  [16, 1, 16],
  (b, m) => {
    const pads = m.part('pads', { parent: 'base', size: [16, 3, 16], pivot: [8, 0, 8], at: [8, 0, 8] });
    for (const [cx, cz, r] of [
      [6, 6, 3.6],
      [11.5, 9, 2.8],
      [5, 12, 2.2],
    ])
      for (let z = 0; z < 16; z++)
        for (let x = 0; x < 16; x++) {
          const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz),
            a = Math.atan2(z + 0.5 - cz, x + 0.5 - cx);
          if (d <= r && !(a > 0.2 && a < 0.7))
            pads.set(x, 0, z, d > r - 0.8 ? 'padD' : noise(x, 0, z) < 0.2 ? 'padL' : 'pad');
        }
    pads.box(5, 1, 5, 7, 1, 7, 'petal').set(6, 2, 6, 'yolk').set(5, 2, 6, 'petalL').set(7, 2, 6, 'petalL');
    pads.set(6, 2, 5, 'petalL').set(6, 2, 7, 'petalD');
  },
  () => ({ dur: 3.6, keys: { pads: cyc({ y: 0, ry: -3 }, { y: 0.4, ry: 3 }) } }),
);

export const cvece = deco(
  'cvece',
  'Cveće',
  {
    ...fam('stem', '#40683a', 0.72, 1.25),
    red: '#c8485a',
    yel: '#d8b850',
    blu: '#6a88c8',
    wht: '#d8d0c4',
    pur: '#9a6ac8',
  },
  [16, 5, 16],
  b => {
    const cols = ['red', 'yel', 'blu', 'wht', 'pur'];
    for (let i = 0; i < 9; i++) {
      const x = 2 + Math.floor(noise(i, 5, 1) * 12),
        z = 2 + Math.floor(noise(i, 6, 1) * 12),
        h = 2 + (i % 3),
        c = cols[i % cols.length];
      b.box(x, 0, z, x, h - 1, z, 'stem').set(x - 1, 0, z, 'stemL');
      b.set(x, h, z, c)
        .set(x + 1, h, z, c)
        .set(x - 1, h, z, c)
        .set(x, h, z + 1, c)
        .set(x, h, z - 1, c);
      b.set(x, h, z, 'yel');
      if (c === 'yel') b.set(x, h, z, 'wht');
    }
  },
);

export const kosti = deco(
  'kosti',
  'Kosti',
  { ...fam('bone', '#cfc4ae', 0.78, 1.08), eye: '#1a1418' },
  [16, 6, 16],
  b => {
    // lobanja
    b.ellipsoid(8, 2.6, 8, 2.8, 2.6, 2.6, 'bone').box(6, 0, 9, 10, 1, 10, 'boneD');
    b.box(6, 2, 10, 7, 3, 10, 'eye').box(9, 2, 10, 10, 3, 10, 'eye').set(8, 1, 10, 'eye');
    // kosti unakrst
    line(b, [2, 0.5, 3], [13, 0.5, 13], 0.6, 0.6, 'bone');
    line(b, [13, 0.5, 2], [3, 0.5, 13], 0.6, 0.6, 'boneD');
    for (const [x, z] of [
      [2, 3],
      [13, 13],
      [13, 2],
      [3, 13],
    ])
      b.box(x - 1, 0, z - 1, x, 1, z, 'boneL');
  },
);

// Ograda: dva stuba i dve letve duz x (kraj na kraj sa susednim segmentom).
export const ograda = deco('ograda', 'Ograda', { ...fam('wood', '#6a4a30', 0.72, 1.25) }, [16, 10, 4], b => {
  for (const x of [0, 15]) b.box(x, 0, 1, x, 9, 2, 'woodD').set(x, 9, 1, 'woodL');
  b.box(0, 3, 1, 15, 4, 2, 'wood').box(0, 7, 1, 15, 7, 2, 'woodL');
  for (let x = 2; x < 15; x += 4) b.set(x, 3, 2, 'woodD').set(x + 1, 7, 2, 'wood');
});

export const stog = deco(
  'stog',
  'Stog sena',
  { ...fam('hay', '#a8925a', 0.76, 1.18), ...fam('pole', '#4e3a2c', 0.72, 1.2) },
  [16, 14, 16],
  b => {
    for (let y = 0; y < 12; y++) {
      const r = y < 6 ? 6.6 : 6.6 * (1 - (y - 6) / 7);
      for (let z = 0; z < 16; z++)
        for (let x = 0; x < 16; x++) {
          const d = Math.hypot(x + 0.5 - 8, z + 0.5 - 8);
          if (d > r + 0.2) continue;
          const n = noise(x, y, z);
          b.set(x, y, z, y === 0 ? 'hayD' : n < 0.18 ? 'hayD' : n > 0.8 || y > 9 ? 'hayL' : 'hay');
        }
    }
    b.box(8, 9, 8, 8, 13, 8, 'pole').set(8, 13, 8, 'poleL');
    for (let x = 1; x < 15; x++) b.set(x, 5, Math.round(8 + Math.sqrt(Math.max(0, 44 - (x - 8) ** 2))), 'poleD');
  },
);

export const skrinja = model(
  'skrinja',
  {
    voxel: V,
    meta: meta('Škrinja'),
    palette: {
      ...fam('wood', '#6a4026', 0.72, 1.25),
      ...fam('gold', '#b8963e', 0.76, 1.2),
      coin: '#ffe27a',
      gem: '#5ae0ff',
    },
    glow: ['coin', 'gem'],
  },
  m => {
    const b = m.part('base', { size: [16, 6, 12], pivot: [8, 0, 6], at: [0, 0, 0] });
    b.box(1, 0, 1, 14, 5, 10, 'wood').box(2, 5, 2, 13, 5, 9, 'coin').set(6, 5, 5, 'gem');
    for (const x of [1, 7, 8, 14]) b.box(x, 0, 1, x, 5, 10, 'gold');
    b.box(1, 0, 10, 14, 0, 10, 'goldD').box(7, 2, 11, 8, 3, 11, 'goldL');
    const lid = m.part('lid', { parent: 'base', size: [16, 5, 12], pivot: [8, 0, 1], at: [8, 6, 1] });
    lid.box(1, 0, 1, 14, 2, 10, 'woodL').box(2, 3, 2, 13, 3, 9, 'wood');
    for (const x of [1, 7, 8, 14]) lid.box(x, 0, 1, x, 3, 10, 'gold');
    lid.box(7, 0, 10, 8, 1, 10, 'goldL');
    m.anim('idle', {
      dur: 3,
      keys: {
        lid: [
          [0, { rx: 0 }],
          [0.4, { rx: -14 }],
          [0.7, { rx: -10 }],
        ],
      },
    });
  },
);
