// Ledena kula: kameno postolje pod snegom, kristalni stub sa fasetama i bocnim siljcima leda, kruna od
// ledenica i veliki kristal koji lebdi i vrti se, okruzen ledenim krhotinama. Napad: kristal skoci i zasija.
import { model } from '../../../engine/voxel/builder.js';
import { fam, mottle } from '../monsters/kit.js';

// Boja fasete po uglu oko ose (sest strana, tri tona), da stub izgleda kao brusen kristal.
const facet = (x, z, cx, cz) =>
  ['iceL', 'ice', 'iceD'][Math.floor(((Math.atan2(z - cz, x - cx) + Math.PI) / (Math.PI / 3)) % 3)];

export default model(
  'icetower',
  {
    voxel: 0.06,
    meta: { name: 'Ledena kula', group: 'props' },
    palette: {
      ...fam('stone', '#7a8496', 0.72, 1.22),
      ...fam('ice', '#8fd8f5', 0.74, 1.25),
      ...fam('deep', '#4aa8e0', 0.72, 1.2),
      snow: '#f4fbff',
      frost: '#c8ecff',
      glow: '#f0fdff',
    },
  },
  m => {
    const t = m.part('tower', { size: [30, 56, 30], pivot: [15, 0, 15], at: [0, 0, 0] });
    // postolje: osmougao od kamena, snezna kapa, ledenice niz ivicu
    for (let y = 0; y < 8; y++) t.cylinder('y', 15, 15, y < 2 ? 13.6 : 12.6, y, y, 'stone');
    mottle(t, 'stone', 'stoneD', 'stoneL', 0.22);
    t.cylinder('y', 15, 15, 12.8, 8, 8, 'snow');
    for (let a = 0; a < 20; a++) {
      const ang = (a / 20) * Math.PI * 2,
        x = Math.floor(15 + Math.cos(ang) * 12.6),
        z = Math.floor(15 + Math.sin(ang) * 12.6),
        len = 1 + (a % 3);
      t.box(x, 8 - len, z, x, 7, z, 'frost');
    }
    // stub: fasetiran kristal koji se blago suzava
    for (let y = 9; y < 46; y++) {
      const r = 6.6 - (y - 9) * 0.035;
      for (let z = 0; z < 30; z++)
        for (let x = 0; x < 30; x++)
          if (Math.hypot(x + 0.5 - 15, z + 0.5 - 15) <= r) t.set(x, y, z, facet(x + 0.5, z + 0.5, 15, 15));
    }
    // tamne zile po ivicama faseta (uspravno, kao u pravom kristalu)
    for (let a = 0; a < 6; a++) {
      const ang = (a / 6) * Math.PI * 2 - Math.PI,
        x = Math.floor(15 + Math.cos(ang) * 6),
        z = Math.floor(15 + Math.sin(ang) * 6);
      t.paint(x, 9 + a * 3, z, x, 44 - a * 2, z, 'deep');
    }
    // bocni siljci leda (koso navise, na razlicitim visinama)
    for (const [dx, dz, y0, len] of [
      [1, 0, 14, 9],
      [-1, 0, 22, 8],
      [0, 1, 30, 7],
      [0, -1, 18, 8],
      [0.7, 0.7, 36, 6],
      [-0.7, -0.7, 40, 6],
    ])
      for (let k = 0; k < len + 3; k++) {
        const r = 2.8 - k * (2.4 / (len + 3)),
          cx = 15 + dx * (6 + k),
          cz = 15 + dz * (6 + k),
          cy = y0 + k * 0.9;
        t.sphere(cx, cy, cz, Math.max(0.7, r), k > len ? 'iceL' : k % 2 ? 'ice' : 'iceD');
        if (k < len) t.set(Math.floor(cx), Math.floor(cy + r), Math.floor(cz), 'snow');
      }
    // kruna: sest ledenica u krug oko vrha
    t.cylinder('y', 15, 15, 7.6, 46, 47, 'deep').cylinder('y', 15, 15, 7.6, 47, 47, 'frost');
    for (let a = 0; a < 6; a++) {
      const ang = (a / 6) * Math.PI * 2,
        x = Math.floor(15 + Math.cos(ang) * 6),
        z = Math.floor(15 + Math.sin(ang) * 6),
        h = 5 + (a % 2) * 3;
      t.box(x, 48, z, x + 1, 47 + h - 2, z + 1, 'ice').box(x, 47 + h - 1, z, x, 47 + h, z, 'iceL');
    }
    // ---- lebdeci kristal (dijamant) sa svetlim jezgrom
    const c = m.part('crystal', { parent: 'tower', size: [11, 19, 11], pivot: [5.5, 0, 5.5], at: [15, 53, 15] });
    for (let y = 0; y < 19; y++) {
      const r = y < 7 ? 1 + y * 0.65 : 5.2 - (y - 7) * 0.42;
      for (let z = 0; z < 11; z++)
        for (let x = 0; x < 11; x++)
          if (Math.hypot(x + 0.5 - 5.5, z + 0.5 - 5.5) <= r) c.set(x, y, z, facet(x + 0.5, z + 0.5, 5.5, 5.5));
    }
    c.paint(4, 5, 4, 6, 9, 6, 'glow').paint(0, 6, 0, 10, 7, 10, 'deepL', 'iceD');
    // ---- prsten ledenih krhotina oko kristala (sestostruka simetrija: petlja ry 0-60 bez skoka)
    const s = m.part('shards', { parent: 'tower', size: [26, 6, 26], pivot: [13, 3, 13], at: [15, 57, 15] });
    for (let a = 0; a < 6; a++) {
      const ang = (a / 6) * Math.PI * 2,
        x = Math.floor(13 + Math.cos(ang) * 10.5),
        z = Math.floor(13 + Math.sin(ang) * 10.5),
        y = a % 2 ? 1 : 3;
      s.box(x, y, z, x, y + 2, z, 'iceL').set(x, y + 1, z, 'glow');
    }

    m.anim('idle', {
      dur: 3,
      keys: {
        crystal: [
          [0, { y: 0, ry: 0 }],
          [0.5, { y: 1.5, ry: 30 }],
          [0.995, { y: 0, ry: 60 }],
        ],
        shards: [
          [0, { ry: 0, y: 0 }],
          [0.5, { ry: -30, y: -1 }],
          [0.995, { ry: -60, y: 0 }],
        ],
      },
    });
    m.anim('attack', {
      dur: 0.7,
      loop: false,
      hit: 0.4,
      keys: {
        crystal: [
          [0, { y: 0, ry: 0 }],
          [0.35, { y: 4, ry: 60 }],
          [0.5, { y: 2, ry: 90 }],
          [1, { y: 0, ry: 120 }],
        ],
        shards: [
          [0, { ry: 0, y: 0 }],
          [0.4, { ry: -120, y: 2 }],
          [1, { ry: -180, y: 0 }],
        ],
      },
    });
  },
);
