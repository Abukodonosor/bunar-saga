// Ala: olujni demon, pola zmija pola ptica, sav od tamnih olujnih oblaka. Zakrivljen kljun, zute oci,
// krila od oblaka sa munjama, dug zmijski rep koji se zavrsava ledenom gradom. LETI (ne dodiruje tlo).
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, addAnims, mottle } from './kit.js';

export const ALA_ANIMS = {
  idle: {
    dur: 0.9,
    keys: {
      body: cyc({ y: 0, rx: -4 }, { y: 1.6, rx: 4 }),
      head: cyc({ rx: 6, ry: -6 }, { rx: -4, ry: 6 }),
      wingL: cyc({ rz: -38 }, { rz: 26 }),
      wingR: cyc({ rz: 38 }, { rz: -26 }),
      tail1: cyc({ rx: -8, ry: -16 }, { rx: 4, ry: 16 }),
      tail2: cyc({ ry: 22 }, { ry: -22 }),
    },
  },
  // let napred: brzi zamasi, kljun nadole, rep vijuga
  walk: {
    dur: 0.55,
    keys: {
      body: cyc({ y: 0, rx: 10 }, { y: 1.2, rx: 14 }),
      head: cyc({ rx: -10 }, { rx: -6 }),
      wingL: cyc({ rz: -48 }, { rz: 36 }),
      wingR: cyc({ rz: 48 }, { rz: -36 }),
      tail1: cyc({ rx: -12, ry: -22 }, { rx: -12, ry: 22 }),
      tail2: cyc({ ry: 30 }, { ry: -30 }),
    },
  },
  // obrusavanje sa vriskom: podigne krila, pa zamahne i udari kljunom
  attack: {
    dur: 0.75,
    loop: false,
    hit: 0.5,
    keys: {
      body: [
        [0, { rx: 0, y: 0, z: 0 }],
        [0.3, { rx: -22, y: 3, z: -2 }],
        [0.5, { rx: 30, y: -3, z: 4 }],
        [1, { rx: 0, y: 0, z: 0 }],
      ],
      head: [
        [0, { rx: 0 }],
        [0.3, { rx: -28 }],
        [0.5, { rx: 18 }],
        [1, { rx: 0 }],
      ],
      wingL: [
        [0, { rz: 0 }],
        [0.3, { rz: -75 }],
        [0.5, { rz: 45 }],
        [1, { rz: 0 }],
      ],
      wingR: [
        [0, { rz: 0 }],
        [0.3, { rz: 75 }],
        [0.5, { rz: -45 }],
        [1, { rz: 0 }],
      ],
      tail1: [
        [0, { rx: 0 }],
        [0.3, { rx: -30 }],
        [0.5, { rx: 25 }],
        [1, { rx: 0 }],
      ],
      tail2: [
        [0, { rx: 0 }],
        [0.3, { rx: -30 }],
        [0.55, { rx: 35 }],
        [1, { rx: 0 }],
      ],
    },
  },
};

// Krilo od oblaka (za levu stranu; desno je ogledalo): rub napred ravan, pozadi dugo perje u prstima,
// uz telo oblacne grbe, preko krila cik-cak munja.
function wing(p, left, w, d) {
  const X = x => (left ? x : w - 1 - x);
  for (let i = 0; i < w; i++) {
    const t = i / (w - 1), // 0 = vrh, 1 = uz telo
      front = d - 2 - Math.round((1 - t) * 2),
      finger = i % 3 === 0,
      back = Math.max(0, Math.round((1 - t) * d * 0.5) - (finger ? 2 : 0));
    p.box(X(i), 1, back, X(i), t > 0.45 ? 2 : 1, front, 'cloud');
    p.box(X(i), 1, back, X(i), 1, back + 2, finger ? 'cloudD' : 'cloud');
    p.box(X(i), 1, front, X(i), t > 0.45 ? 2 : 1, front, 'cloudL');
  }
  p.paint(0, 1, 0, w - 1, 1, d - 1, 'belly', 'cloud');
  for (const [x, z, r] of [
    [w - 3, d * 0.55, 2],
    [w - 6, d * 0.6, 1.6],
  ])
    p.sphere(X(x), 2.5, z, r, 'cloudL');
  for (let i = 2; i < w - 3; i++) p.set(X(i), 2 + (i > w * 0.45 ? 1 : 0), 5 + [0, 1, 2, 1][i % 4], 'bolt');
}

// Paleta i telo ale (puna rezolucija) se dele sa bosom Ala oluje (models/bosses/ala-oluja.js), koji je ista
// ala, samo krupnija (veci voxel) i sa krunom od munja.
export const ALA_PALETTE = {
  ...fam('cloud', '#4f5a7a', 0.68, 1.35),
  ...fam('belly', '#8d97b4', 0.8, 1.2),
  ...fam('bolt', '#ffe14a', 0.8, 1.3),
  ...fam('hail', '#e4f4ff', 0.82, 1.1),
  ...fam('beak', '#f3b23a', 0.75, 1.25),
  eye: '#fff27a',
  pupil: '#16101e',
  mouth: '#3a1020',
};

export function buildAla(m) {
  // ---- telo: izduzen oblak sa grbama, svetao stomak, cik-cak munja po bokovima
  const body = m.part('body', { size: [12, 12, 18], pivot: [6, 5, 9], at: [0, 16, 0] });
  body.ellipsoid(6, 5.5, 9, 5.5, 4.8, 8.5, 'cloud');
  for (const [x, y, z, r] of [
    [6, 9, 5, 2.4],
    [6, 9.5, 10, 2.8],
    [3.8, 8.2, 8, 2],
    [8.2, 8.2, 12, 2],
    [6, 8.5, 14, 2],
  ])
    body.sphere(x, y, z, r, 'cloudL');
  mottle(body, 'cloud', 'cloudD', 'cloudL', 0.2);
  body.paint(0, 0, 0, 11, 3, 17, 'belly');
  for (let z = 3; z <= 14; z++) {
    const y = 5 + [0, 1, 0, -1][z % 4];
    body.paint(0, y, z, 1, y, z, 'bolt').paint(10, y, z, 11, y, z, 'bolt');
  }
  // ---- glava: okrugla, zakrivljen kljun, krupne zute oci, krsta od perja sa vrhovima munje
  const head = m.part('head', { parent: 'body', size: [10, 11, 12], pivot: [5, 3, 1], at: [6, 6, 15] });
  head.ellipsoid(5, 4.5, 4.5, 4.2, 4, 4.2, 'cloud').paint(0, 0, 0, 9, 2, 11, 'belly', 'cloud');
  head.box(4, 2, 8, 5, 4, 10, 'beak').box(4, 1, 10, 5, 3, 11, 'beak').box(4, 4, 8, 5, 4, 9, 'beakL');
  head.box(4, 0, 11, 5, 1, 11, 'beakD').box(4, 2, 8, 5, 2, 9, 'beakD');
  for (const x0 of [1, 6]) {
    head.box(x0, 4, 7, x0 + 2, 6, 7, 'eye').box(x0 + (x0 < 5 ? 2 : 0), 4, 7, x0 + (x0 < 5 ? 2 : 0), 5, 7, 'pupil');
    head.box(x0, 7, 7, x0 + 2, 7, 7, 'cloudD');
  }
  // krsta: tri siljata pera unazad, vrhovi kao munja
  head.box(4, 8, 2, 5, 8, 5, 'cloudD').box(4, 9, 1, 5, 9, 3, 'cloudD').box(4, 10, 0, 5, 10, 1, 'bolt');
  head.box(2, 8, 1, 2, 9, 3, 'cloudD').set(2, 10, 1, 'bolt').box(7, 8, 1, 7, 9, 3, 'cloudD').set(7, 10, 1, 'bolt');
  // ---- krila
  m.part('wingL', { parent: 'body', size: [18, 5, 12], pivot: [17.5, 1.5, 6], at: [1, 7, 9] });
  wing(m.get('wingL'), true, 18, 12);
  m.part('wingR', { parent: 'body', size: [18, 5, 12], pivot: [0.5, 1.5, 6], at: [11, 7, 9] });
  wing(m.get('wingR'), false, 18, 12);
  // ---- zmijski rep u dva dela, na kraju ledena grada sa siljcima
  const t1 = m.part('tail1', { parent: 'body', size: [7, 7, 12], pivot: [3.5, 3.5, 11.5], at: [6, 4.5, 1] });
  for (let z = 0; z < 12; z++) t1.cylinder('z', 3.5, 3.5, 1.6 + z * 0.14, z, z, 'cloud');
  t1.paint(0, 0, 0, 6, 2, 11, 'belly', 'cloud');
  for (let z = 1; z < 12; z += 3) t1.paint(3, 5, z, 3, 6, z + 1, 'bolt');
  mottle(t1, 'cloud', 'cloudD', null, 0.2);
  const t2 = m.part('tail2', { parent: 'tail1', size: [7, 7, 12], pivot: [3.5, 3.5, 11.5], at: [3.5, 3.5, 0.5] });
  for (let z = 4; z < 12; z++) t2.cylinder('z', 3.5, 3.5, 0.9 + (z - 4) * 0.1, z, z, 'cloud');
  t2.sphere(3.5, 3.5, 2.5, 2.4, 'hail').paint(0, 0, 0, 6, 2, 5, 'hailD', 'hail');
  t2.set(3, 0, 2, 'hailL').set(3, 6, 2, 'hailL').set(0, 3, 2, 'hailL').set(6, 3, 2, 'hailL').set(3, 3, 0, 'hailL');
  t2.set(4, 4, 4, 'hailL').set(2, 5, 1, 'bolt');
}

export default model(
  'ala',
  {
    voxel: 0.05,
    meta: { name: 'Ala', group: 'monsters', flies: true },
    palette: ALA_PALETTE,
  },
  m => {
    buildAla(m);
    addAnims(m, ALA_ANIMS);

    // ---- horda: jedan deo repa
    m.lod('horde', { voxel: 0.1 }, l => {
      const b = l.part('body', { size: [6, 6, 9], pivot: [3, 2.5, 4.5], at: [0, 8, 0] });
      b.box(1, 1, 1, 4, 4, 7, 'cloud').box(2, 5, 2, 3, 5, 5, 'cloudL').paint(0, 0, 0, 5, 1, 8, 'belly');
      b.paint(1, 3, 2, 1, 3, 6, 'bolt').paint(4, 3, 2, 4, 3, 6, 'bolt');
      const h = l.part('head', { parent: 'body', size: [5, 5, 6], pivot: [2.5, 1.5, 0.5], at: [3, 3, 7.5] });
      h.box(0, 0, 0, 4, 3, 3, 'cloud').box(2, 1, 4, 2, 1, 5, 'beak').set(2, 0, 5, 'beakD');
      h.paint(0, 2, 3, 1, 2, 3, 'eye').paint(3, 2, 3, 4, 2, 3, 'eye').box(2, 4, 0, 2, 4, 1, 'cloudD');
      for (const left of [true, false]) {
        const w = l.part(left ? 'wingL' : 'wingR', {
          parent: 'body',
          size: [8, 2, 6],
          pivot: left ? [7.5, 0.5, 3] : [0.5, 0.5, 3],
          at: left ? [0.5, 3.5, 4.5] : [5.5, 3.5, 4.5],
        });
        for (let i = 0; i < 8; i++) {
          const x = left ? i : 7 - i,
            back = Math.max(1, 3 - Math.round(i / 3));
          w.box(x, 0, back, x, 0, 4, i % 3 ? 'cloud' : 'cloudD');
        }
        w.set(left ? 4 : 3, 1, 3, 'bolt');
      }
      l.part('tail1', { parent: 'body', size: [3, 3, 10], pivot: [1.5, 1.5, 9.5], at: [3, 2, 0.5] })
        .box(1, 1, 3, 1, 1, 9, 'cloud')
        .box(1, 1, 1, 2, 2, 2, 'hail');
      addAnims(l, ALA_ANIMS, 0.5);
    });
  },
);
