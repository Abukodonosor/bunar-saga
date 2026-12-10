// Dazbog, bog sunca: zlatna kosa i kratka brada, kruna od suncevih zraka, dugacka narandzastocrvena odora sa
// zlatnim porubima i suncem na grudima, i zezlo sa suncevim diskom koje zaslepljuje neprijatelje.
import { model } from '../../../engine/voxel/builder.js';
import { fam, tbox, bell, surface, legs, torso, arms, head, face, idle, walk, cast } from './bogovi-kit.js';

// Suncev disk u ravni x-y (lice ka +z): krug, svetlije srediste, zraci naizmenicno dugi i kratki.
function sunDisk(p, cx, cy, z, r, rays) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d <= r) p.box(x, y, z - 1, x, y, z, d > r - 1.2 ? 'gold' : d < r * 0.45 ? 'sunL' : 'sun');
    }
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2,
      len = i % 2 ? 2 : 3.6;
    for (let k = 0.6; k <= len; k += 0.6)
      p.set(
        Math.floor(cx + (r + k) * Math.sin(a)),
        Math.floor(cy + (r + k) * Math.cos(a)),
        z - 1,
        k > len - 1 ? 'goldL' : 'gold',
      );
  }
  return p;
}

export default model(
  'dazbog',
  {
    voxel: 0.055,
    meta: { name: 'Dažbog', group: 'heroes' },
    palette: {
      ...fam('skin', '#f0b98c'),
      blush: '#ec8a6e',
      eye: '#3a1d10',
      white: '#ffffff',
      brow: '#b87818',
      lip: '#b04a34',
      ...fam('hair', '#f2b632', 0.7),
      ...fam('top', '#e0562a', 0.7),
      sleeve: '#e0562a',
      sleeveD: '#a83e1e',
      sleeveL: '#f3784a',
      ...fam('ochre', '#f39a34', 0.72),
      ...fam('gold', '#ffc83a', 0.72, 1.18),
      ...fam('sun', '#ffd85a', 0.8, 1.15),
      sunL: '#fff6c0',
      ...fam('trim', '#ffc83a', 0.72, 1.18),
      ...fam('pants', '#8a3a20'),
      ...fam('boot', '#a8642a'),
      ...fam('wood', '#9a5a26'),
    },
  },
  m => {
    // ---- telo: duga odora (poseban deo, njise se u hodu), zlatna kragna, sunce na grudima
    legs(m, { hipsW: 12, legW: 5, spread: 2.6 });
    const t = torso(m, { w: 14, h: 11, d: 8 });
    t.box(6, 0, 7, 7, 10, 7, 'ochre').box(5, 0, 7, 5, 10, 7, 'gold').box(8, 0, 7, 8, 10, 7, 'gold'); // razrez sa porubom
    t.box(1, 0, 0, 12, 1, 7, 'gold').paint(1, 1, 0, 12, 1, 7, 'goldL').box(6, 0, 7, 7, 1, 7, 'goldD');
    // sunce na grudima
    t.box(5, 5, 7, 8, 8, 7, 'sun')
      .box(6, 4, 7, 7, 9, 7, 'sun')
      .box(4, 6, 7, 9, 7, 7, 'sun')
      .box(6, 6, 7, 7, 7, 7, 'sunL');
    t.set(3, 9, 7, 'gold').set(10, 9, 7, 'gold').set(3, 4, 7, 'gold').set(10, 4, 7, 'gold');
    // kragna: zlatni okrugli okovratnik preko ramena
    tbox(t, 1, 9, 0, 12, 10, 7, 'gold');
    t.paint(3, 10, 2, 10, 10, 5, 'goldL').box(0, 9, 1, 0, 10, 6, 'goldD').box(13, 9, 1, 13, 10, 6, 'goldD');
    const robe = m.part('robe', { parent: 'hips', size: [17, 9, 12], pivot: [8.5, 8.5, 6], at: [6, 2.5, 3.5] });
    bell(robe, 8.5, 6, 0, 8, 7.8, 5.4, 6.6, 4.2, 'top');
    robe.paint(0, 0, 0, 16, 0, 11, 'gold').paint(0, 1, 0, 16, 1, 11, 'topD');
    robe.paint(8, 0, 9, 8, 8, 11, 'gold').paint(7, 0, 10, 9, 8, 11, 'ochre').paint(7, 0, 11, 7, 8, 11, 'gold');
    robe.paint(9, 0, 11, 9, 8, 11, 'gold');
    surface(robe, (x, y, z) => (y === 3 && (x + z) % 3 === 0 && z < 10 ? 'ochreL' : null));
    arms(m, t, { w: 5, sleeve: 'sleeve', cuff: 'gold', out: 1.4 });

    // ---- glava: zlatna kosa do ramena, kratka brada, kruna od zraka
    const h = head(m, t);
    face(h, { mood: 'kind', mouth: false });
    h.box(1, 8, 1, 11, 10, 9, 'hair').box(2, 11, 2, 10, 11, 9, 'hair').box(0, 0, 0, 12, 10, 2, 'hair');
    h.box(0, 1, 1, 1, 9, 7, 'hair').box(11, 1, 1, 12, 9, 7, 'hair');
    h.box(2, 9, 10, 10, 9, 10, 'hair').set(3, 8, 10, 'hairL').set(9, 8, 10, 'hairL');
    h.paint(2, 11, 2, 10, 11, 9, 'hairL').paint(0, 0, 0, 12, 1, 2, 'hairD');
    for (let x = 1; x <= 11; x += 2) h.paint(x, 2, 0, x, 9, 0, 'hairL');
    // brada i brkovi na licu (kratki, uokviruju osmeh)
    h.box(1, 0, 9, 11, 2, 10, 'hair').box(2, 0, 10, 10, 0, 11, 'hair').box(4, 2, 11, 8, 2, 11, 'hairL');
    h.box(1, 3, 9, 1, 4, 10, 'hair').box(11, 3, 9, 11, 4, 10, 'hair');
    h.box(5, 1, 11, 7, 1, 11, 'lip').box(4, 1, 10, 8, 1, 10, 'hairD');
    h.paint(1, 0, 9, 11, 0, 11, 'hairD');
    const crown = m.part('crown', { parent: 'head', size: [17, 8, 17], pivot: [8.5, 0, 8.5], at: [6.5, 9, 6] });
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      crown.box(
        Math.floor(8.5 + 6.6 * Math.sin(a)),
        0,
        Math.floor(8.5 + 6.6 * Math.cos(a)),
        Math.floor(8.5 + 6.6 * Math.sin(a)),
        1,
        Math.floor(8.5 + 6.6 * Math.cos(a)),
        i % 4 ? 'gold' : 'goldD',
      );
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2,
        len = i % 2 ? 3 : 5;
      for (let k = 0; k < len; k++) {
        const r = 6.6 + k * 0.35;
        crown.set(
          Math.floor(8.5 + r * Math.sin(a)),
          2 + k,
          Math.floor(8.5 + r * Math.cos(a)),
          k === len - 1 ? 'sunL' : k > len - 3 ? 'sun' : 'gold',
        );
      }
    }
    crown.box(8, 1, 15, 8, 2, 15, 'sunL'); // dragulj napred

    // ---- zezlo sa suncevim diskom
    const sc = m.part('scepter', { parent: 'armR', size: [17, 34, 3], pivot: [8.5, 10.5, 1.5], at: [2.5, 1, 2.5] });
    sc.cylinder('y', 8.5, 1.5, 0.9, 2, 24, 'wood').box(8, 2, 1, 8, 24, 1, 'woodL');
    for (const y of [2, 9, 12, 22]) sc.cylinder('y', 8.5, 1.5, 1.5, y, y, 'gold');
    sc.set(8, 1, 1, 'goldD');
    sunDisk(sc, 8.5, 27.5, 2, 4.2, 12);
    sc.box(7, 27, 2, 9, 28, 2, 'goldD').set(7, 28, 2, 'eye').set(9, 28, 2, 'eye').set(8, 26, 2, 'lip'); // lice sunca

    // ---- animacije: zezlo stoji uspravno (zglob kompenzuje ruku)
    const up = { scepter: [[0, { rx: 14 }]] };
    const robeSway = [
      [0, { rx: 3, rz: 2 }],
      [0.25, { rx: 0, rz: 0 }],
      [0.5, { rx: 3, rz: -2 }],
      [0.75, { rx: 0, rz: 0 }],
    ];
    idle(
      m,
      {
        ...up,
        crown: [
          [0, { ry: 0 }],
          [0.5, { ry: 8 }],
        ],
      },
      { armR: -14 },
    );
    walk(
      m,
      {
        scepter: [
          [0, { rx: 6 }],
          [0.5, { rx: 22 }],
        ],
        robe: robeSway,
      },
      { armR: -14, armSwing: 14, swing: 26 },
    );
    // napad: korak napred i suncev disk gurnut ka neprijatelju (zaslepljujuci blesak)
    m.anim('attack', {
      dur: 0.62,
      loop: false,
      hit: 0.5,
      keys: {
        armR: [
          [0, { rx: -14, rz: 5 }],
          [0.3, { rx: -40, rz: 18 }],
          [0.5, { rx: -100, rz: -4 }],
          [0.72, { rx: -95, rz: -4 }],
          [1, { rx: -14, rz: 5 }],
        ],
        scepter: [
          [0, { rx: 14 }],
          [0.3, { rx: 30 }],
          [0.5, { rx: 130 }],
          [0.72, { rx: 125 }],
          [1, { rx: 14 }],
        ],
        armL: [
          [0, { rx: 0, rz: -5 }],
          [0.3, { rx: -20, rz: -30 }],
          [0.5, { rx: 25, rz: -25 }],
          [1, { rx: 0, rz: -5 }],
        ],
        torso: [
          [0, { rx: 0, ry: 0 }],
          [0.3, { rx: -6, ry: 18 }],
          [0.5, { rx: 14, ry: -8 }],
          [1, { rx: 0, ry: 0 }],
        ],
        hips: [
          [0, { z: 0, y: 0 }],
          [0.3, { z: -0.6, y: 0.4 }],
          [0.5, { z: 1.4, y: 0 }],
          [1, { z: 0, y: 0 }],
        ],
        legL: [
          [0, { rx: 0 }],
          [0.5, { rx: -26 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0, { rx: 0 }],
          [0.5, { rx: 16 }],
          [1, { rx: 0 }],
        ],
        robe: [
          [0, { rx: 0 }],
          [0.5, { rx: -8 }],
          [1, { rx: 0 }],
        ],
      },
    });
    // magija: zezlo i leva saka ka nebu, kruna se okrene i podigne kao izlazece sunce
    cast(
      m,
      {
        armR: [
          [0, { rx: -14, rz: 5 }],
          [0.2, { rx: 10, rz: 10 }],
          [0.45, { rx: -168, rz: 8 }],
          [0.62, { rx: -160, rz: 10 }],
          [1, { rx: -14, rz: 5 }],
        ],
        scepter: [
          [0, { rx: 14 }],
          [0.2, { rx: -6 }],
          [0.45, { rx: 168 }],
          [0.62, { rx: 160 }],
          [1, { rx: 14 }],
        ],
        crown: [
          [0, { ry: 0, y: 0 }],
          [0.45, { ry: 30, y: 1.2 }],
          [0.62, { ry: 45, y: 0.6 }],
          [1, { ry: 0, y: 0 }],
        ],
        robe: [
          [0, { rx: 0 }],
          [0.2, { rx: -4 }],
          [0.45, { rx: 6 }],
          [1, { rx: 0 }],
        ],
      },
      { armR: -14 },
    );
  },
);
