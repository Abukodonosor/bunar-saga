// Tabor neprijatelja i logori (voxel 1/16): sator, lomaca, zar na tronogu, barjak, palisada i baklja. Tamno drvo,
// ljubicasto-crveno platno i kosti, ali crtano i vedro kao ostatak sveta. Plamen sam svetli i treperi.
import { model } from '../../../engine/voxel/builder.js';
import { fam, noise, line } from './kit.js';

const V = 1 / 16;
const meta = name => ({ name, group: 'props' });
const CAMP = {
  ...fam('dwood', '#2a201c', 0.72, 1.3),
  ...fam('cloth', '#5a1a24', 0.72, 1.28),
  ...fam('iron', '#34363e', 0.72, 1.35),
  ...fam('stone', '#5a5856', 0.72, 1.2),
  ...fam('bone', '#cfc4ae', 0.8, 1.06),
  fire: '#ffb040',
  fireL: '#fff0a0',
  fireD: '#ff6a2a',
  ember: '#ff4a20',
  eye: '#ff3a30',
};
const FIRE = ['fire', 'fireL', 'fireD', 'ember', 'eye'];

// Plamen kao poseban deo: tri sloja (spolja tamniji, u sredini svetao), vrh se uzdize; treperi u mirovanju.
function flame(m, parent, at, r, h) {
  const w = Math.ceil(r * 2) + 2,
    f = m.part('flame', { parent, size: [w, h, w], pivot: [w / 2, 0, w / 2], at });
  for (let y = 0; y < h; y++) {
    const rr = r * (1 - y / h) + 0.4;
    for (let z = 0; z < w; z++)
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x + 0.5 - w / 2, z + 0.5 - w / 2);
        if (d > rr) continue;
        f.set(x, y, z, d < rr * 0.45 ? 'fireL' : d < rr * 0.8 ? 'fire' : 'fireD');
      }
  }
  f.set(Math.floor(w / 2), h - 1, Math.floor(w / 2) - 1, 'fireL');
  return f;
}
const flicker = (dur = 0.6) => ({
  dur,
  keys: {
    flame: [
      [0, { sy: 1, sx: 1, sz: 1 }],
      [0.3, { sy: 1.25, sx: 0.85, sz: 0.9, ry: 15 }],
      [0.6, { sy: 0.85, sx: 1.08, sz: 1.05, ry: -10 }],
    ],
  },
});

export const sator = model('sator', { voxel: V, meta: meta('Šator'), palette: CAMP }, m => {
  const b = m.part('tent', { size: [32, 27, 32], pivot: [16, 0, 16], at: [0, 0, 0] });
  // dve strane krova od ivice do slemena (sleme duz z), pruge platna
  for (let i = 0; i < 14; i++) {
    const y = 24 - Math.round(i * 1.65);
    for (let z = 2; z <= 29; z++) {
      const c = (Math.floor(z / 4) + (i > 11 ? 1 : 0)) % 2 ? 'cloth' : 'clothD';
      b.set(16 - i - 1, y, z, c).set(16 + i, y, z, c);
      if (y > 0) b.set(16 - i - 1, y - 1, z, c).set(16 + i, y - 1, z, c);
    }
  }
  b.box(15, 25, 1, 16, 25, 30, 'dwood');
  // zadnji zid i prednji otvor (vrata podignuta)
  for (let i = 0; i < 14; i++) {
    const y = 24 - Math.round(i * 1.65);
    b.box(16 - i - 1, 0, 2, 16 + i, y, 2, 'clothD');
    if (i > 4) b.box(16 - i - 1, 0, 29, 16 - i - 1, y, 29, 'cloth').box(16 + i, 0, 29, 16 + i, y, 29, 'cloth');
  }
  b.box(11, 0, 28, 20, 14, 28, 'dwoodD').box(9, 12, 30, 12, 15, 30, 'cloth').box(19, 12, 30, 22, 15, 30, 'cloth');
  // motke, kanapi, kocevi i lobanja na vrhu
  for (const z of [0, 31]) b.box(15, 0, z, 16, 26, z, 'dwood');
  line(b, [1, 6, 4], [0, 0, 6], 0.5, 0.5, 'dwoodL');
  line(b, [30, 6, 27], [31, 0, 25], 0.5, 0.5, 'dwoodL');
  b.box(14, 26, 30, 17, 26, 31, 'bone').set(15, 26, 31, 'eye').set(16, 26, 31, 'eye');
  m.anim('idle', { dur: 3, keys: {} });
});

export const lomaca = model('lomaca', { voxel: V, meta: meta('Logorska vatra'), palette: CAMP, glow: FIRE }, m => {
  const b = m.part('ring', { size: [16, 4, 16], pivot: [8, 0, 8], at: [0, 0, 0] });
  for (let a = 0; a < 10; a++) {
    const ang = (a / 10) * Math.PI * 2,
      x = Math.floor(8 + Math.cos(ang) * 6.2),
      z = Math.floor(8 + Math.sin(ang) * 6.2);
    b.box(x, 0, z, x + 1, 1, z, a % 2 ? 'stone' : 'stoneD').set(x, 2, z, 'stoneL');
  }
  line(b, [3, 1, 6], [12, 2.5, 9], 1, 0.9, 'dwood');
  line(b, [5, 1, 12], [11, 2.5, 4], 1, 0.9, 'dwoodL');
  b.box(6, 0, 6, 9, 0, 9, 'ember').set(5, 0, 8, 'fireD').set(10, 0, 7, 'ember');
  flame(m, 'ring', [8, 1, 8], 3.2, 9);
  const em = m.part('embers', { parent: 'ring', size: [6, 6, 6], pivot: [3, 0, 3], at: [8, 6, 8] });
  em.set(1, 0, 2, 'fire').set(4, 2, 3, 'fireL').set(2, 4, 1, 'ember').set(3, 5, 4, 'fire');
  const fl = flicker(0.7);
  fl.keys.embers = [
    [0, { y: 0, ry: 0 }],
    [0.99, { y: 8, ry: 90 }],
  ];
  m.anim('idle', fl);
});

export const zar = model('zar', { voxel: V, meta: meta('Žar na tronogu'), palette: CAMP, glow: FIRE }, m => {
  const b = m.part('stand', { size: [16, 16, 16], pivot: [8, 0, 8], at: [0, 0, 0] });
  for (const a of [0, 2.1, 4.2])
    line(
      b,
      [8 + Math.cos(a) * 6.5, 0, 8 + Math.sin(a) * 6.5],
      [8 + Math.cos(a) * 3, 11, 8 + Math.sin(a) * 3],
      0.6,
      0.6,
      'iron',
    );
  b.box(7, 0, 7, 8, 1, 8, 'ironD');
  // posuda
  for (let y = 11; y < 15; y++) {
    const r = 3.4 + (y - 11) * 0.8;
    for (let z = 0; z < 16; z++)
      for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x + 0.5 - 8, z + 0.5 - 8);
        if (d <= r && (d > r - 1.2 || y === 11)) b.set(x, y, z, y === 14 ? 'ironL' : (x + y) % 3 ? 'iron' : 'ironD');
      }
  }
  b.box(5, 13, 5, 10, 13, 10, 'ember');
  for (const [x, z] of [
    [8, 2],
    [8, 13],
    [2, 8],
    [13, 8],
  ])
    b.set(x, 15, z, 'bone');
  flame(m, 'stand', [8, 13, 8], 3.4, 8);
  m.anim('idle', flicker(0.55));
});

export const barjak = model('barjak', { voxel: V, meta: meta('Barjak tabora'), palette: CAMP }, m => {
  const b = m.part('pole', { size: [16, 42, 16], pivot: [8, 0, 8], at: [0, 0, 0] });
  b.box(5, 0, 5, 10, 1, 10, 'stone').box(6, 2, 6, 9, 2, 9, 'stoneD');
  b.box(7, 2, 7, 8, 40, 8, 'dwood').box(7, 2, 7, 7, 40, 7, 'dwoodD');
  b.box(3, 38, 7, 12, 38, 8, 'dwoodL');
  b.ellipsoid(7.5, 41, 7.5, 1.6, 1.4, 1.6, 'bone');
  const c = m.part('cloth', { parent: 'pole', size: [11, 20, 1], pivot: [5.5, 19, 0], at: [7.5, 38, 9] });
  c.box(0, 2, 0, 10, 19, 0, 'cloth').box(0, 2, 0, 0, 19, 0, 'clothD').box(10, 2, 0, 10, 19, 0, 'clothD');
  c.box(1, 0, 0, 3, 1, 0, 'cloth').box(7, 0, 0, 9, 1, 0, 'cloth').box(4, 0, 0, 6, 0, 0, 'clothD');
  // znak: rogata lobanja
  c.box(3, 11, 0, 7, 14, 0, 'bone').set(4, 12, 0, 'eye').set(6, 12, 0, 'eye').box(4, 10, 0, 6, 10, 0, 'boneD');
  c.set(2, 15, 0, 'bone').set(8, 15, 0, 'bone').set(2, 16, 0, 'boneD').set(8, 16, 0, 'boneD');
  m.anim('idle', {
    dur: 2,
    keys: {
      cloth: [
        [0, { rx: -6, rz: -2 }],
        [0.5, { rx: 6, rz: 2 }],
      ],
    },
  });
});

export const palisada = model('palisada', { voxel: V, meta: meta('Palisada'), palette: CAMP }, m => {
  const b = m.part('wall', { size: [16, 25, 6], pivot: [8, 0, 3], at: [0, 0, 0] });
  for (let x = 0; x < 16; x += 3) {
    const top = 19 + Math.floor(noise(x, 2, 2) * 3),
      c = (x / 3) % 2 ? 'dwood' : 'dwoodL';
    b.box(x, 0, 2, x + 2, top, 4, c).box(x, 0, 4, x, top, 4, 'dwoodD');
    b.box(x + 1, top + 1, 2, x + 1, top + 3, 3, 'dwoodL').set(x + 1, top + 4, 2, 'bone');
  }
  b.box(0, 6, 5, 15, 6, 5, 'iron').box(0, 15, 5, 15, 15, 5, 'iron');
  m.anim('idle', { dur: 3, keys: {} });
});

export const baklja = model('baklja', { voxel: V, meta: meta('Baklja'), palette: CAMP, glow: FIRE }, m => {
  const b = m.part('post', { size: [6, 12, 6], pivot: [3, 0, 3], at: [0, 0, 0] });
  b.box(2, 0, 2, 3, 9, 3, 'dwood').box(2, 0, 2, 2, 9, 2, 'dwoodD');
  b.box(1, 8, 1, 4, 10, 4, 'iron').box(2, 11, 2, 3, 11, 3, 'ember');
  flame(m, 'post', [3, 11, 3], 1.8, 5);
  m.anim('idle', flicker(0.5));
});
