// Rusevine (voxel 1/12): srusen zid, stub sa kapitelom, srusen stub, kameni luk, kip junaka (orijentir trga) i
// masivni stub arene sa barjakom. Bledi kamen sa fugama, mahovina i puzavice odozgo.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, stoneBox, noise, mottle } from './kit.js';

const V = 1 / 12;
const meta = name => ({ name, group: 'props' });
const RUIN = {
  ...fam('ruin', '#5a5650', 0.76, 1.12),
  ...fam('moss', '#4a6a3a', 0.72, 1.25),
  ...fam('vine', '#3a5a34', 0.72, 1.3),
  bloom: '#b86a8a',
};

// Mahovina na gornjim voxelima i puzavice koje se spustaju niz lice +z.
function overgrow(p, amount = 0.45, vines = 3, seed = 0) {
  const [w, h, d] = p.size;
  for (let z = 0; z < d; z++)
    for (let x = 0; x < w; x++)
      for (let y = h - 1; y >= 0; y--)
        if (p.get(x, y, z)) {
          if (noise(x + seed, z, 9) < amount) p.set(x, y, z, noise(x, z, seed) < 0.3 ? 'mossL' : 'moss');
          break;
        }
  for (let i = 0; i < vines; i++) {
    const x = Math.floor(noise(i, seed, 2) * (w - 2)) + 1;
    let zf = -1,
      yt = -1;
    for (let z = d - 1; z >= 0 && zf < 0; z--)
      for (let y = h - 1; y >= 0; y--)
        if (p.get(x, y, z)) {
          zf = z;
          yt = y;
          break;
        }
    if (zf < 0) continue;
    const len = 3 + Math.floor(noise(i, 3, seed) * Math.max(2, yt * 0.6));
    for (let y = yt; y > yt - len && y >= 0; y--) if (p.get(x, y, zf)) p.set(x, y, zf, y % 3 ? 'vine' : 'vineL');
    if (len > 4) p.set(x, yt - 2, zf, 'bloom');
  }
}

export const zidRusevina = model('zid-rusevina', { voxel: V, meta: meta('Srušen zid'), palette: RUIN }, m => {
  const b = m.part('wall', { size: [36, 16, 12], pivot: [18, 0, 6], at: [0, 0, 0] });
  // gornja ivica je izlomljena: visina po kolonama blokova
  for (let x = 1; x < 35; x += 4) {
    const top = Math.round(6 + noise(x, 1, 7) * 9 - (x > 14 && x < 21 ? 6 : 0));
    stoneBox(b, x, 0, 3, Math.min(34, x + 3), top, 8, 'ruin', 4, 3);
  }
  // otpali blokovi na tlu
  b.box(2, 0, 9, 5, 2, 11, 'ruinD').box(27, 0, 0, 30, 1, 2, 'ruin').box(18, 0, 9, 20, 1, 10, 'ruinL');
  overgrow(b, 0.5, 4, 1);
  m.anim('idle', { dur: 3, keys: {} });
});

function column(b, cx, cz, r, y0, y1, k) {
  for (let y = y0; y <= y1; y++)
    for (let z = Math.floor(cz - r - 1); z <= cz + r + 1; z++)
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        const a = Math.atan2(z + 0.5 - cz, x + 0.5 - cx),
          flute = Math.cos(a * 8) > 0.6 ? 0.6 : 0,
          d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
        if (d <= r - flute) b.set(x, y, z, flute ? `${k}D` : (y - y0) % 7 === 6 ? `${k}D` : k);
      }
}

export const stub = model('stub', { voxel: V, meta: meta('Stub'), palette: RUIN }, m => {
  const b = m.part('col', { size: [14, 30, 14], pivot: [7, 0, 7], at: [0, 0, 0] });
  stoneBox(b, 1, 0, 1, 12, 2, 12, 'ruin', 4, 3);
  column(b, 7, 7, 4.2, 3, 25, 'ruin');
  b.box(1, 26, 1, 12, 27, 12, 'ruinL').box(2, 28, 2, 11, 28, 11, 'ruin').box(0, 29, 0, 13, 29, 13, 'ruinL');
  overgrow(b, 0.35, 2, 2);
  m.anim('idle', { dur: 3, keys: {} });
});

export const stubSrusen = model('stub-srusen', { voxel: V, meta: meta('Srušen stub'), palette: RUIN }, m => {
  const b = m.part('col', { size: [24, 14, 14], pivot: [7, 0, 7], at: [0, 0, 0] });
  stoneBox(b, 1, 0, 1, 12, 2, 12, 'ruin', 4, 3);
  column(b, 7, 7, 4.2, 3, 10, 'ruin');
  for (let x = 2; x < 12; x++) for (let z = 2; z < 12; z++) if (noise(x, z, 4) < 0.4) b.set(x, 11, z, 'ruinD');
  // pali bubanj stuba lezi pored
  b.cylinder('x', 3.5, 11, 3.4, 13, 22, 'ruin');
  for (let y = 0; y < 7; y++) for (let z = 7; z < 15; z++) if (b.get(22, y, z)) b.set(22, y, z, 'ruinD');
  overgrow(b, 0.5, 2, 3);
  m.anim('idle', { dur: 3, keys: {} });
});

export const luk = model('luk', { voxel: V, meta: meta('Kameni luk'), palette: RUIN }, m => {
  const b = m.part('arch', { size: [60, 37, 14], pivot: [30, 0, 7], at: [0, 0, 0] });
  for (const x0 of [2, 47]) {
    stoneBox(b, x0 - 1, 0, 1, x0 + 11, 2, 12, 'ruin', 4, 3);
    stoneBox(b, x0, 3, 2, x0 + 10, 22, 11, 'ruin', 5, 3);
  }
  // luk: polukrug od klinastih blokova; desna strana odlomljena
  for (let x = 2; x < 58; x++)
    for (let y = 20; y < 37; y++) {
      const d = Math.hypot(x + 0.5 - 30, (y - 20) * 1.55);
      if (d < 18 || d > 28) continue;
      if (x > 38 && y > 25 + noise(x, y, 5) * 3) continue;
      const seg = Math.floor(Math.atan2(y - 20, x - 30) * 5);
      for (let z = 2; z < 12; z++) b.set(x, y, z, seg % 2 ? 'ruin' : 'ruinL');
      if (Math.abs(d - 18.5) < 0.7) for (let z = 2; z < 12; z++) b.set(x, y, z, 'ruinD');
    }
  b.box(29, 33, 1, 31, 36, 12, 'ruinL');
  // pali komadi i puzavice
  b.box(42, 0, 2, 46, 3, 6, 'ruin').box(50, 0, 0, 53, 2, 1, 'ruinD');
  overgrow(b, 0.5, 7, 4);
  m.anim('idle', { dur: 3, keys: {} });
});

// Kip junaka na postolju (orijentir trga): stoji sa macem podignutim ka nebu, ogrtac, mahovina po ramenima.
export const kip = model(
  'kip',
  {
    voxel: V,
    meta: meta('Kip junaka'),
    palette: { ...RUIN, ...fam('bronze', '#6a8478', 0.72, 1.2), gold: '#b8963e', flame: '#ffd27a' },
    glow: ['flame'],
  },
  m => {
    const b = m.part('statue', { size: [36, 46, 36], pivot: [18, 0, 18], at: [0, 0, 0] });
    stoneBox(b, 1, 0, 1, 34, 2, 34, 'ruin', 5, 3);
    stoneBox(b, 4, 3, 4, 31, 5, 31, 'ruin', 5, 3);
    stoneBox(b, 8, 6, 8, 27, 12, 27, 'ruin', 4, 3);
    b.box(8, 12, 8, 27, 12, 27, 'ruin').box(12, 8, 28, 23, 10, 28, 'gold');
    // figura (bronza sa patinom)
    const s = 'bronze';
    b.box(14, 13, 15, 16, 21, 19, s).box(19, 13, 15, 21, 21, 19, s); // noge
    b.box(13, 13, 14, 16, 14, 20, `${s}D`).box(19, 13, 14, 22, 14, 20, `${s}D`); // cizme
    b.box(13, 22, 14, 22, 30, 20, s).box(13, 26, 14, 22, 26, 20, 'gold'); // telo i pojas
    b.box(12, 22, 13, 23, 31, 13, `${s}D`); // ogrtac pozadi
    b.box(11, 27, 15, 12, 31, 19, s).box(23, 27, 15, 24, 31, 19, s); // ramena
    b.box(10, 22, 16, 11, 27, 18, s); // leva ruka niz telo
    b.box(23, 31, 16, 24, 36, 18, s); // desna ruka gore
    b.ellipsoid(17.5, 34, 17, 3.2, 3.2, 3.2, s).box(15, 35, 20, 20, 36, 20, `${s}L`); // glava
    b.box(14, 36, 14, 21, 37, 20, `${s}D`); // kaciga
    // mac nagore
    b.box(23, 37, 17, 24, 38, 17, 'gold').box(22, 36, 17, 25, 36, 17, 'gold');
    b.box(23, 39, 17, 24, 45, 17, `${s}L`).set(23, 45, 17, 'flame').set(24, 45, 17, 'flame');
    mottle(b, s, `${s}D`, `${s}L`, 0.15);
    b.set(12, 31, 15, 'moss').set(13, 31, 16, 'moss').set(23, 31, 18, 'moss');
    overgrow(b, 0.25, 3, 5);
    // cvece oko postolja
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      b.set(Math.floor(18 + Math.cos(ang) * 16), 3, Math.floor(18 + Math.sin(ang) * 16), a % 2 ? 'bloom' : 'mossL');
    }
    m.anim('idle', { dur: 3, keys: {} });
  },
);

// Masivni stub arene bosova: cetvrtast, rezbarene trake, barjak koji se njise.
export const stubArena = model(
  'stub-arena',
  {
    voxel: V,
    meta: meta('Stub arene'),
    palette: {
      ...RUIN,
      ...fam('band', '#5a5650', 0.72, 1.2),
      ...fam('cloth', '#5a1e2a', 0.72, 1.25),
      gold: '#b8963e',
      ember: '#ff8a3a',
    },
    glow: ['ember'],
  },
  m => {
    const b = m.part('pillar', { size: [36, 38, 36], pivot: [18, 0, 18], at: [0, 0, 0] });
    stoneBox(b, 2, 0, 2, 33, 3, 33, 'ruin', 5, 3);
    stoneBox(b, 6, 4, 6, 29, 31, 29, 'ruin', 6, 4);
    for (const y of [10, 20]) b.box(5, y, 5, 30, y + 1, 30, 'band').box(5, y + 1, 5, 30, y + 1, 30, 'bandD');
    for (let x = 8; x < 28; x += 4) b.box(x, 12, 30, x + 1, 18, 30, 'bandD').box(x, 12, 5, x + 1, 18, 5, 'bandD');
    stoneBox(b, 4, 32, 4, 31, 34, 31, 'ruin', 5, 3);
    // zar posuda na vrhu
    b.box(13, 35, 13, 22, 36, 22, 'band').box(15, 37, 15, 20, 37, 20, 'ember');
    for (const [x, z] of [
      [4, 4],
      [31, 4],
      [4, 31],
      [31, 31],
    ])
      b.box(x - 1, 35, z - 1, x, 36, z, 'ruin');
    const cloth = m.part('cloth', { parent: 'pillar', size: [12, 20, 1], pivot: [6, 19, 0], at: [18, 30, 30] });
    cloth
      .box(0, 19, 0, 11, 19, 0, 'gold')
      .box(1, 2, 0, 10, 18, 0, 'cloth')
      .box(1, 2, 0, 1, 18, 0, 'clothD')
      .box(10, 2, 0, 10, 18, 0, 'clothD');
    cloth
      .box(3, 0, 0, 4, 1, 0, 'cloth')
      .box(7, 0, 0, 8, 1, 0, 'cloth')
      .box(5, 9, 0, 6, 12, 0, 'gold')
      .box(4, 10, 0, 7, 11, 0, 'gold');
    overgrow(b, 0.2, 2, 6);
    m.anim('idle', { dur: 2.6, keys: { cloth: cyc({ rx: -4 }, { rx: 4 }) } });
  },
);
