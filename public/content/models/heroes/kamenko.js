// Kamenko: kameni momak iz narodne price. Zdepast, sav od sivog kamena sa pukotinama i mahovinom na ramenima i
// temenu, oci i spirala na grudima svetle tirkizno, ogromne kamene pesnice (to mu je oruzje), a na glavi mu raste
// mala biljka da bude vedar, ne strasan.
import { model } from '../../../engine/voxel/builder.js';
import { tones, rbox, toneShade, face, rig, merge, idleKeys, walkKeys } from './predanja-kit.js';

// Mahovina u mrljama: gornji (izlozeni) voxeli iznad visine `minY` po pravilnom "slucajnom" rasporedu.
function mossy(p, minY, density) {
  const [w, h, d] = p.size;
  for (let z = 0; z < d; z++)
    for (let y = minY; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!p.get(x, y, z) || p.get(x, y + 1, z)) continue;
        // mrlje 2x2 (po paru x/z), da mahovina izgleda kao jastucici, a ne kao sum
        const n = ((x >> 1) * 7 + (z >> 1) * 13 + (((x >> 1) * (z >> 1)) % 5)) % 10;
        if (n >= density) continue;
        p.set(x, y, z, (x + z) % 3 === 0 ? 'mossL' : 'moss');
        if (p.get(x, y - 1, z) && (x + z) % 2) p.set(x, y - 1, z, 'mossD');
      }
}

// Pukotine: kratke tamne crtice po pravilnom rasporedu (mesher dodaje i blagu varijaciju tona po voxelu).
function cracks(p, list) {
  for (const [x, y, z, dx, dy, n] of list)
    for (let i = 0; i < n; i++) p.paint(x + dx * i, y + dy * i, z, x + dx * i, y + dy * i, z, 'crack');
}

export default model(
  'kamenko',
  {
    voxel: 0.057,
    meta: { name: 'Kamenko', group: 'heroes' },
    palette: {
      ...tones({ stone: '#9ba3ad', rock: '#868d98', moss: '#6cbf4a', glow: '#5ff2f0', leaf: '#7fd65a' }),
      crack: '#565c66',
      core: '#e8ffff',
      mouth: '#3c3f48',
      flower: '#ffd84a',
    },
  },
  m => {
    const r = rig(m, {
      leg: [6, 8, 7],
      legPivotZ: 3.5,
      legGap: 3.4,
      hips: [15, 4, 10],
      torso: [17, 10, 10],
      head: [13, 10, 12],
      headAt: [0, -2, 0.5],
      arm: [7, 12, 7],
      armOut: 9.9,
      armY: 8,
    });
    // noge: kratki kameni stubovi sa sirokim stopalom
    for (const leg of [r.legL, r.legR]) {
      rbox(leg, 0, 2, 0, 5, 8, 5, 'stone', { flatTop: true });
      rbox(leg, 0, 0, 0, 5, 2, 6, 'rock', { flatBottom: true });
      cracks(leg, [[1, 5, 5, 1, 1, 2]]);
      toneShade(leg, ['stone', 'rock']);
    }
    rbox(r.hips, 0, 0, 0, 14, 3, 9, 'rock', { r: 1 });
    r.hips.box(0, 3, 0, 14, 3, 9, 'moss').paint(1, 3, 1, 13, 3, 8, 'moss');
    for (let x = 0; x <= 14; x += 3) r.hips.box(x, 2, 9, x, 2, 9, 'moss');
    toneShade(r.hips, ['rock', 'moss']);
    // trup: obla gromada, siri u ramenima; mahovina u mrljama gore, svetleca spirala na grudima
    const t = r.torso;
    t.ellipsoid(8.5, 5.5, 5, 8.6, 6.2, 5.2, 'stone');
    rbox(t, 2, 0, 1, 14, 4, 8, 'stone', { r: 2, flatBottom: true });
    mossy(t, 7, 4);
    for (const [x, y] of [
      [7, 7],
      [8, 7],
      [9, 7],
      [10, 6],
      [10, 5],
      [9, 4],
      [8, 4],
      [7, 4],
      [6, 5],
      [6, 6],
      [8, 5],
    ])
      face(t, x, y, x, y, 'glow');
    face(t, 8, 6, 8, 6, 'core');
    cracks(t, [
      [4, 2, 9, 1, 1, 3],
      [12, 3, 9, -1, 1, 2],
    ]);
    toneShade(t, ['stone']);
    // glava: okrugla kamena gromadica, svetlece oci u udubljenjima, tezak celni greben, osmeh kao pukotina
    const h = r.head;
    h.ellipsoid(6.5, 5, 6, 6.6, 5.2, 6.1, 'stone');
    rbox(h, 2, 0, 2, 10, 3, 10, 'stone', { r: 1 });
    face(h, 2, 7, 10, 7, 'rock');
    for (const x of [3, 4, 8, 9]) {
      face(h, x, 5, x, 6, null);
      face(h, x, 5, x, 6, 'glow');
    }
    face(h, 3, 6, 3, 6, 'core');
    face(h, 8, 6, 8, 6, 'core');
    face(h, 4, 2, 8, 2, 'mouth');
    face(h, 3, 3, 3, 3, 'mouth');
    face(h, 9, 3, 9, 3, 'mouth');
    mossy(h, 8, 5);
    toneShade(h, ['stone']);
    // mala biljka na temenu: stabljika, dva lista i zuti cvet
    const sprout = m.part('sprout', { parent: 'head', size: [5, 5, 3], pivot: [2.5, 0, 1.5], at: [7.5, 9.5, 6] });
    sprout.box(2, 0, 1, 2, 3, 1, 'leafD').box(0, 2, 1, 1, 2, 1, 'leaf').box(3, 1, 1, 4, 1, 1, 'leafL');
    sprout.box(1, 4, 0, 3, 4, 2, 'flower').set(2, 4, 1, 'stoneL');
    // ruke: kamene, nadlaktica uza, a pesnica ogromna (7x5x7) sa zglobovima
    for (const [arm, side] of [
      [r.armL, -1],
      [r.armR, 1],
    ]) {
      rbox(arm, 1, 5, 1, 5, 11, 5, 'stone', { r: 1 });
      mossy(arm, 9, 7);
      rbox(arm, 0, 0, 0, 6, 5, 6, 'rock', { r: 2 });
      for (const x of [1, 3, 5]) arm.box(x, 2, 6, x, 4, 6, 'rockL');
      arm.paint(side < 0 ? 5 : 1, 6, 1, side < 0 ? 5 : 1, 9, 5, 'stoneD', 'stone');
      cracks(arm, [[1, 6, 5, 1, 1, 2]]);
      toneShade(arm, ['stone', 'rock']);
    }

    m.anim('idle', {
      dur: 2,
      keys: merge(idleKeys({ bob: 0.6, breathe: 4, arm: 4, out: 4, armR: -6 }), {
        sprout: [
          [0, { rz: -10 }],
          [0.5, { rz: 10 }],
        ],
      }),
    });
    m.anim('walk', {
      dur: 0.72,
      keys: merge(walkKeys({ stride: 24, arm: 22, bob: 1.3, lean: 6, twist: 10, armR: -4, out: 4 }), {
        sprout: [
          [0, { rz: -16 }],
          [0.25, { rz: 0 }],
          [0.5, { rz: 16 }],
          [0.75, { rz: 0 }],
        ],
      }),
    });
    // obe pesnice gore iznad glave, pa zajedno nadole (cekic od kamena)
    m.anim('attack', {
      dur: 0.72,
      loop: false,
      hit: 0.62,
      keys: {
        hips: [
          [0, { y: 0 }],
          [0.4, { y: 1.5 }],
          [0.62, { y: -0.7 }],
          [1, { y: 0 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.4, { rx: -14 }],
          [0.62, { rx: 26 }],
          [1, { rx: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.4, { rx: -8 }],
          [0.62, { rx: -12 }],
          [1, { rx: 0 }],
        ],
        armR: [
          [0, { rx: -6, rz: 4 }],
          [0.4, { rx: -170, rz: -14 }],
          [0.62, { rx: -40, rz: -12 }],
          [1, { rx: -6, rz: 4 }],
        ],
        armL: [
          [0, { rx: 0, rz: -4 }],
          [0.4, { rx: -170, rz: 14 }],
          [0.62, { rx: -40, rz: 12 }],
          [1, { rx: 0, rz: -4 }],
        ],
        legL: [
          [0, { rx: 0 }],
          [0.62, { rx: -16 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0, { rx: 0 }],
          [0.62, { rx: 14 }],
          [1, { rx: 0 }],
        ],
        sprout: [
          [0, { rz: 0 }],
          [0.62, { rz: 24 }],
          [0.8, { rz: -14 }],
          [1, { rz: 0 }],
        ],
      },
    });
    // udari pesnicama jednu o drugu ispred grudi; spirala i oci zasvetle (efekat dodaje igra)
    m.anim('cast', {
      dur: 0.85,
      loop: false,
      hit: 0.5,
      keys: {
        armR: [
          [0, { rx: -6, rz: 4 }],
          [0.3, { rx: -80, rz: 40 }],
          [0.5, { rx: -85, rz: -18 }],
          [1, { rx: -6, rz: 4 }],
        ],
        armL: [
          [0, { rx: 0, rz: -4 }],
          [0.3, { rx: -80, rz: -40 }],
          [0.5, { rx: -85, rz: 18 }],
          [1, { rx: 0, rz: -4 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.3, { rx: -10 }],
          [0.5, { rx: 6 }],
          [1, { rx: 0 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.3, { y: 1 }],
          [0.5, { y: -1 }],
          [1, { y: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.3, { rx: -10 }],
          [1, { rx: 0 }],
        ],
        sprout: [
          [0, { rz: 0 }],
          [0.5, { rz: -20 }],
          [0.7, { rz: 14 }],
          [1, { rz: 0 }],
        ],
      },
    });
  },
);
