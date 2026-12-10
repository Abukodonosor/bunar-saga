// Troglavi zmaj (boss arena i dogadjaja): zeleno-bronzane krljusti, svetao trbuh sa plocama, tri vrata i tri
// glave (svaka se pomera i otvara celjusti za sebe, i svaka ima drugacije rogove), siroka krila sa narandzastom
// opnom, bodlje niz ledja i rep u dva dela sa vrhom kao strela. Siri nego visi (~76 voxela sa krilima).
import { model } from '../../../engine/voxel/builder.js';
import { tones, noise } from './kit.js';

export default model(
  'zmaj',
  {
    voxel: 0.065,
    meta: { name: 'Troglavi zmaj', group: 'bosses' },
    palette: {
      ...tones({
        scale: '#3f9a4a',
        bronze: '#d08a30',
        belly: '#f1d68a',
        wing: '#ec7a3c',
        horn: '#f2e6c4',
      }),
      eye: '#ffe44a',
      slit: '#2a1408',
      mouth: '#6a1a24',
      tongue: '#e8506a',
      tooth: '#fffaf0',
    },
  },
  m => {
    // ---- telo (koren): dugacko jaje, svetao trbuh, sare od krljusti, bodlje niz ledja
    const body = m.part('body', { size: [24, 23, 34], pivot: [12, 0, 17], at: [0, 13, 0] });
    body.ellipsoid(12, 10, 17, 10.5, 9.5, 16.5, 'scale');
    body.ellipsoid(12, 12, 26, 9, 8.5, 7, 'scale'); // grudi
    for (let x = 0; x < 24; x++)
      for (let z = 0; z < 34; z++)
        for (let y = 0; y < 23; y++)
          if ((x + y * 2 + z) % 5 === 0 && noise(x, z, y) < 0.7) body.paint(x, y, z, x, y, z, 'scaleD');
    body.paint(0, 0, 0, 23, 6, 33, 'belly').paint(5, 0, 26, 18, 16, 33, 'belly', 'scale');
    body.paint(5, 0, 26, 18, 16, 33, 'belly', 'scaleD');
    for (let z = 1; z < 34; z += 3) body.paint(0, 0, z, 23, 6, z, 'bellyD', 'belly');
    for (let y = 7; y < 17; y += 3) body.paint(5, y, 26, 18, y, 33, 'bellyD', 'belly');
    body.paint(0, 18, 0, 23, 22, 33, 'scaleL', 'scale');
    for (let z = 3; z <= 27; z += 4) {
      const top = Math.round(10 + 9.5 * Math.sqrt(Math.max(0, 1 - ((z + 0.5 - 17) / 16.5) ** 2)));
      body.box(11, top, z, 12, top + 2, z + 1, 'bronze').box(11, top + 3, z, 12, top + 3, z, 'bronzeL');
    }

    // ---- noge: 4 debele noge sa kandzama (prednje manje)
    for (const [name, x, z, big] of [
      ['legFL', 3, 25, false],
      ['legFR', 21, 25, false],
      ['legBL', 3, 9, true],
      ['legBR', 21, 9, true],
    ]) {
      const leg = m.part(name, { parent: 'body', size: [10, 19, 14], pivot: [5, 18, 6], at: [x, 5, z] });
      const r = big ? 4.6 : 3.8;
      leg.ellipsoid(5, 13, 6, r, 6, r + 0.5, 'scale').ellipsoid(5, 6, 6.5, r - 1.2, 5, r - 1, 'scale');
      leg.paint(0, 0, 0, 9, 18, 3, 'scaleD', 'scale').paint(0, 15, 0, 9, 18, 13, 'scaleL', 'scale');
      leg.box(1, 0, 3, 8, 2, 11, 'scaleD').box(2, 2, 4, 7, 3, 10, 'scale');
      for (const cx of [1, 4, 7]) leg.box(cx, 0, 12, cx + 1, 1, 12, 'horn').set(cx, 0, 13, 'hornD');
    }

    // ---- rep u dva dela, vrh kao strela
    const tail1 = m.part('tail1', { parent: 'body', size: [12, 12, 15], pivot: [6, 6, 14], at: [12, 9, 2] });
    for (let z = 0; z <= 14; z++) tail1.cylinder('z', 6, 6, 3 + z * 0.17, z, z, 'scale');
    tail1.paint(0, 0, 0, 11, 3, 14, 'belly', 'scale');
    for (const z of [2, 7, 12]) tail1.box(5, 9, z, 6, 11, z + 1, 'bronze');
    const tail2 = m.part('tail2', { parent: 'tail1', size: [12, 14, 18], pivot: [6, 4, 17], at: [6, 6, 0.5] });
    for (let z = 5; z <= 17; z++) {
      const y = 4 + Math.round(((17 - z) / 12) ** 2 * 4);
      tail2.cylinder('z', 6, y, 1.4 + (z - 5) * 0.13, z, z, 'scale');
    }
    for (let z = 0; z <= 5; z++) tail2.box(6 - (z >> 1) - 1, 8, z, 6 + (z >> 1), 8, z, z < 2 ? 'bronzeL' : 'bronze');
    tail2.box(5, 7, 0, 6, 9, 5, 'bronze');
    for (const z of [9, 13])
      tail2.box(
        5,
        6 + Math.round(((17 - z) / 12) ** 2 * 4),
        z,
        6,
        7 + Math.round(((17 - z) / 12) ** 2 * 4),
        z,
        'bronze',
      );

    // ---- krila: kost na prednjoj ivici, tri prsta, narandzasta opna sa lucnim donjim rubom
    for (const side of [-1, 1]) {
      const R = side > 0,
        W = 27;
      const wing = m.part(R ? 'wingR' : 'wingL', {
        parent: 'body',
        size: [W + 1, 26, 4],
        pivot: [R ? 0 : W, 3, 2],
        at: [R ? 21 : 3, 17, 22],
      });
      const X = i => (R ? i : W - i); // i = rastojanje od tela
      const lead = i => 3 + Math.round(i * 0.75 - (i > 18 ? (i - 18) * 0.5 : 0));
      for (let i = 0; i <= W; i++) {
        const top = lead(i),
          scallop = Math.abs(Math.sin((i / W) * Math.PI * 3)) * 6,
          bottom = Math.max(0, Math.round(top - (16 - i * 0.35) + scallop));
        if (i < W) wing.box(X(i), bottom, 2, X(i), top, 2, 'wing');
        wing.box(X(i), top - 1, 1, X(i), top, 2, 'bronze').set(X(i), top, 2, 'bronzeL');
      }
      // prsti krila (od lakta ka donjem rubu)
      for (const [i1, dy] of [
        [9, 0],
        [16, 0],
        [23, 0],
      ]) {
        const top = lead(i1);
        for (let k = 0; k <= 9; k++) {
          const xi = Math.min(W, i1 + Math.round(k * 0.35)),
            yy = top - k + dy;
          if (yy >= 0) wing.set(X(xi), yy, 1, 'bronzeD');
        }
      }
      wing.paint(0, 0, 2, W, 25, 2, 'wingL', 'wing');
      for (let i = 0; i < W; i++) wing.paint(X(i), 0, 2, X(i), lead(i) - 3, 2, 'wing', 'wingL');
      wing.paint(0, 0, 2, W, 2, 2, 'wingD', 'wing');
      wing.box(X(0), 0, 1, X(1), 5, 3, 'scale'); // koren krila
      wing.box(X(W), lead(W), 1, X(W), lead(W) + 2, 2, 'horn');
    }

    // ---- tri vrata i glave; levo i desno se razilaze u stranu, srednje je najvise
    const heads = [
      ['L', -1, 15, 7],
      ['C', 0, 19, 12],
      ['R', 1, 15, 17],
    ];
    for (const [k, side, len, x] of heads) {
      const neck = m.part(`neck${k}`, { parent: 'body', size: [16, len + 2, 14], pivot: [8, 0, 4], at: [x, 14, 27] });
      const cxAt = t => 8 + side * t * 5,
        czAt = t => 4 + Math.sin((t * Math.PI) / 2) * 5;
      for (let i = 0; i <= len; i++) {
        const t = i / len,
          r = 3.4 - t * 0.9;
        neck.cylinder('y', cxAt(t), czAt(t), r, i, i, 'scale');
        neck.paint(
          Math.floor(cxAt(t) - r),
          i,
          Math.round(czAt(t) + r - 1.5),
          Math.ceil(cxAt(t) + r),
          i,
          13,
          'belly',
          'scale',
        );
        if (i % 3 === 1) neck.paint(0, i, 0, 15, i, 13, 'bellyD', 'belly');
        if (i % 3 === 0 && i < len - 1) neck.set(Math.round(cxAt(t) - 0.5), i, Math.round(czAt(t) - r - 0.5), 'bronze');
      }
      const head = m.part(`head${k}`, {
        parent: `neck${k}`,
        size: [11, 13, 19],
        pivot: [5.5, 3, 6],
        at: [cxAt(1), len, czAt(1)],
      });
      // lobanja, njuska, obrve, oci, nozdrve, gornji zubi
      head.box(1, 3, 4, 9, 8, 11, 'scale').box(2, 2, 5, 8, 9, 10, 'scale');
      head.box(2, 3, 12, 8, 6, 16, 'scale').box(3, 3, 17, 7, 5, 17, 'scale');
      head.paint(2, 6, 12, 8, 6, 17, 'scaleL').paint(1, 3, 4, 9, 3, 17, 'scaleD', 'scale');
      head.box(1, 8, 8, 3, 9, 11, 'bronze').box(7, 8, 8, 9, 9, 11, 'bronze');
      head.box(0, 6, 9, 0, 7, 10, 'eye').box(10, 6, 9, 10, 7, 10, 'eye');
      head.set(0, 6, 10, 'slit').set(10, 6, 10, 'slit');
      head.box(2, 6, 11, 3, 7, 11, 'eye').box(7, 6, 11, 8, 7, 11, 'eye');
      head.set(3, 6, 11, 'slit').set(7, 6, 11, 'slit');
      head.set(3, 5, 17, 'slit').set(7, 5, 17, 'slit');
      for (let z = 12; z <= 17; z += 2) head.set(2, 2, z, 'tooth').set(8, 2, z, 'tooth');
      head.box(3, 3, 6, 7, 3, 16, 'mouth');
      // rogovi: svaka glava drugacije
      if (side < 0) {
        // levo: rogovi zakrivljeni unazad i u stranu
        for (let s = 0; s <= 5; s++) {
          const y = 8 + (s >> 1),
            z = Math.round(4 - s * 0.7),
            o = s > 3 ? 1 : 0;
          head.box(1 - o, y, z, 1, y, z, 'horn').box(9, y, z, 9 + o, y, z, 'horn');
        }
      } else if (side === 0) {
        // sredina: kruna od tri roga
        for (let s = 0; s <= 4; s++) for (const hx of [2, 5, 8]) head.set(hx, 9 + s, 5 - s, s === 4 ? 'hornL' : 'horn');
        head.box(4, 9, 3, 6, 11, 4, 'horn');
      } else {
        // desno: pravi rogovi i bronzane kvrge
        for (let s = 0; s <= 4; s++) {
          const z = Math.round(4 - s * 0.5);
          head.set(2, 9 + s, z, 'horn').set(8, 9 + s, z, 'horn');
        }
        head.set(2, 9, 6, 'bronze').set(8, 9, 6, 'bronze');
      }
      head.paint(0, 0, 0, 10, 12, 18, 'hornD', 'horn');
      head.paint(0, 10, 0, 10, 12, 18, 'horn', 'hornD');
      // donja vilica
      const jaw = m.part(`jaw${k}`, { parent: `head${k}`, size: [9, 4, 15], pivot: [4.5, 3, 1], at: [5.5, 2.5, 5] });
      jaw.box(1, 0, 1, 7, 2, 12, 'scale').box(2, 0, 1, 6, 0, 13, 'belly').box(3, 2, 2, 5, 2, 10, 'tongue');
      for (let z = 5; z <= 12; z += 2) jaw.set(1, 3, z, 'tooth').set(7, 3, z, 'tooth');
      jaw.set(4, 0, 13, 'bellyD');
    }

    // ---- animacije: vrata se njisu u razlicitim fazama, celjusti klepecu svaka za sebe
    const sway = (a, b) => [
      [0, a],
      [0.5, b],
    ];
    const off = (keys, d) => keys.map(([t, v]) => [(t + d) % 1, v]).sort((a, b) => a[0] - b[0]);
    const neckIdle = (k, side, d) => ({
      [`neck${k}`]: off(sway({ rx: 4, rz: -side * 4 - 3 }, { rx: -6, rz: -side * 4 + 3 }), d),
      [`head${k}`]: off(sway({ rx: 6, ry: side * 10 }, { rx: -4, ry: side * 20 }), d),
      [`jaw${k}`]: off(
        [
          [0, { rx: 0 }],
          [0.15, { rx: 22 }],
          [0.3, { rx: 0 }],
        ],
        d,
      ),
    });
    m.anim('idle', {
      dur: 2.2,
      keys: {
        body: sway({ y: 0, rx: 0 }, { y: 0.8, rx: -1.5 }),
        wingL: sway({ rz: 10, ry: 20 }, { rz: 2, ry: 22 }),
        wingR: sway({ rz: -10, ry: -20 }, { rz: -2, ry: -22 }),
        tail1: sway({ ry: -10 }, { ry: 10 }),
        tail2: sway({ ry: -18, rx: -4 }, { ry: 18, rx: 4 }),
        ...neckIdle('L', -1, 0),
        ...neckIdle('C', 0, 0.33),
        ...neckIdle('R', 1, 0.66),
      },
    });
    const step = (a, b) => [
      [0, { rx: a }],
      [0.5, { rx: b }],
    ];
    m.anim('walk', {
      dur: 1,
      keys: {
        body: [
          [0, { y: 0, rz: 2 }],
          [0.25, { y: 1.2, rz: 0 }],
          [0.5, { y: 0, rz: -2 }],
          [0.75, { y: 1.2, rz: 0 }],
        ],
        legFL: step(-24, 24),
        legBR: step(-24, 24),
        legFR: step(24, -24),
        legBL: step(24, -24),
        wingL: sway({ rz: 14, ry: 26 }, { rz: 8, ry: 26 }),
        wingR: sway({ rz: -14, ry: -26 }, { rz: -8, ry: -26 }),
        tail1: sway({ ry: 14 }, { ry: -14 }),
        tail2: sway({ ry: 20 }, { ry: -20 }),
        neckL: sway({ rx: 6, rz: 2 }, { rx: 0, rz: 6 }),
        neckC: sway({ rx: 0 }, { rx: 6 }),
        neckR: sway({ rx: 6, rz: -2 }, { rx: 0, rz: -6 }),
        headL: sway({ ry: -10 }, { ry: -16 }),
        headC: sway({ rx: 4 }, { rx: -4 }),
        headR: sway({ ry: 10 }, { ry: 16 }),
        jawL: sway({ rx: 4 }, { rx: 12 }),
        jawC: sway({ rx: 12 }, { rx: 4 }),
        jawR: sway({ rx: 4 }, { rx: 12 }),
      },
    });
    // napad: tri ujeda redom (levo, sredina, desno); udarac je srednja glava
    const bite = (k, t0) => ({
      [`neck${k}`]: [
        [0, { rx: 0 }],
        [Math.max(0.01, t0 - 0.2), { rx: -24 }],
        [t0, { rx: 40 }],
        [Math.min(0.99, t0 + 0.2), { rx: 30 }],
        [1, { rx: 0 }],
      ],
      [`head${k}`]: [
        [0, { rx: 0 }],
        [Math.max(0.01, t0 - 0.2), { rx: -20 }],
        [t0, { rx: 20 }],
        [1, { rx: 0 }],
      ],
      [`jaw${k}`]: [
        [0, { rx: 0 }],
        [Math.max(0.01, t0 - 0.2), { rx: 40 }],
        [t0, { rx: 0 }],
        [Math.min(0.99, t0 + 0.12), { rx: 10 }],
        [1, { rx: 0 }],
      ],
    });
    m.anim('attack', {
      dur: 1.1,
      loop: false,
      hit: 0.5,
      keys: {
        body: [
          [0, { rx: 0, y: 0 }],
          [0.3, { rx: -6, y: 1 }],
          [0.5, { rx: 6, y: -1 }],
          [1, { rx: 0, y: 0 }],
        ],
        wingL: [
          [0, { rz: 10, ry: 20 }],
          [0.3, { rz: 30, ry: 10 }],
          [0.5, { rz: -10, ry: 20 }],
          [1, { rz: 10, ry: 20 }],
        ],
        wingR: [
          [0, { rz: -10, ry: -20 }],
          [0.3, { rz: -30, ry: -10 }],
          [0.5, { rz: 10, ry: -20 }],
          [1, { rz: -10, ry: -20 }],
        ],
        tail1: [
          [0, { ry: 0 }],
          [0.5, { ry: 18 }],
          [1, { ry: 0 }],
        ],
        tail2: [
          [0, { ry: 0 }],
          [0.5, { ry: 28 }],
          [1, { ry: 0 }],
        ],
        legFL: [
          [0.3, { rx: -16 }],
          [0.5, { rx: 10 }],
          [1, { rx: 0 }],
        ],
        legFR: [
          [0.3, { rx: -16 }],
          [0.5, { rx: 10 }],
          [1, { rx: 0 }],
        ],
        ...bite('L', 0.35),
        ...bite('C', 0.5),
        ...bite('R', 0.65),
      },
    });
    // posebna moc: vatreni rik - propne se, rasiri krila, sve tri glave gore pa napred sa razjapljenim celjustima
    const roar = (k, side) => ({
      [`neck${k}`]: [
        [0, { rx: 0, rz: 0 }],
        [0.35, { rx: -30, rz: -side * 14 }],
        [0.55, { rx: 26, rz: -side * 8 }],
        [0.85, { rx: 22, rz: -side * 8 }],
        [1, { rx: 0, rz: 0 }],
      ],
      [`head${k}`]: [
        [0, { rx: 0 }],
        [0.35, { rx: -30 }],
        [0.55, { rx: 6, ry: side * 10 }],
        [0.85, { rx: 6, ry: side * 10 }],
        [1, { rx: 0 }],
      ],
      [`jaw${k}`]: [
        [0, { rx: 0 }],
        [0.35, { rx: 30 }],
        [0.55, { rx: 48 }],
        [0.85, { rx: 44 }],
        [1, { rx: 0 }],
      ],
    });
    m.anim('cast', {
      dur: 1.6,
      loop: false,
      hit: 0.55,
      keys: {
        body: [
          [0, { rx: 0, y: 0 }],
          [0.35, { rx: -14, y: 2 }],
          [0.55, { rx: 4, y: 0 }],
          [0.85, { rx: 2, y: 0 }],
          [1, { rx: 0, y: 0 }],
        ],
        legFL: [
          [0, { rx: 0 }],
          [0.35, { rx: -30 }],
          [0.55, { rx: 0 }],
        ],
        legFR: [
          [0, { rx: 0 }],
          [0.35, { rx: -30 }],
          [0.55, { rx: 0 }],
        ],
        legBL: [
          [0, { rx: 0 }],
          [0.35, { rx: 14 }],
          [0.55, { rx: 0 }],
        ],
        legBR: [
          [0, { rx: 0 }],
          [0.35, { rx: 14 }],
          [0.55, { rx: 0 }],
        ],
        wingL: [
          [0, { rz: 10, ry: 20 }],
          [0.35, { rz: -30, ry: 0 }],
          [0.55, { rz: 20, ry: 0 }],
          [0.7, { rz: -20, ry: 0 }],
          [0.85, { rz: 10, ry: 10 }],
          [1, { rz: 10, ry: 20 }],
        ],
        wingR: [
          [0, { rz: -10, ry: -20 }],
          [0.35, { rz: 30, ry: 0 }],
          [0.55, { rz: -20, ry: 0 }],
          [0.7, { rz: 20, ry: 0 }],
          [0.85, { rz: -10, ry: -10 }],
          [1, { rz: -10, ry: -20 }],
        ],
        tail1: [
          [0, { rx: 0 }],
          [0.35, { rx: 14 }],
          [1, { rx: 0 }],
        ],
        tail2: [
          [0, { rx: 0 }],
          [0.35, { rx: -20 }],
          [1, { rx: 0 }],
        ],
        ...roar('L', -1),
        ...roar('C', 0),
        ...roar('R', 1),
      },
    });
  },
);
