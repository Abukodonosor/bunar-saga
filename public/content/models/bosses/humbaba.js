// Humbaba: cuvar Kedrove sume (boss 2. poglavlja). Pogrbljena zver od kore i drveta: lice je izrezbareno
// spiralama (uvijene sare od drveta umesto creva iz predanja), oci kao cilibar, lavlja griva od kedrovih iglica,
// zakrivljeni rogovi, dugacke ruke sa lavljim sapama i kandzama, dva kedra koja mu rastu iz ramena i rep sa
// cuperkom lisca. Vilica, sape, griva, kedrovi i rep se animiraju posebno. ~66 voxela.
import { model } from '../../../engine/voxel/builder.js';
import { tones, noise } from './kit.js';

// Spirala (sara) urezana u postojece voxele dela, u ravni xy na prednjoj strani (z od z0 do z1); `turns` krugova.
function swirl(part, cx, cy, r, z0, z1, color, dir = 1, turns = 1.6) {
  const end = turns * 2 * Math.PI;
  for (let t = 0.6; t < end; t += 0.1) {
    const k = (t / end) * r;
    const x = Math.round(cx + dir * Math.cos(t) * k),
      y = Math.round(cy + Math.sin(t) * k);
    part.paint(x, y, z0, x, y, z1, color);
  }
}

export default model(
  'humbaba',
  {
    voxel: 0.065,
    meta: { name: 'Humbaba', group: 'bosses' },
    palette: {
      ...tones({
        bark: '#7a5232',
        wood: '#d9a86a',
        cedar: '#3f8f4e',
        moss: '#8cc24a',
        horn: '#ece0bc',
        claw: '#fbf3dc',
        amber: '#ffb52e',
      }),
      glow: '#fff3a0',
      mouth: '#4a1a1a',
      tongue: '#d8505a',
      tooth: '#fffaf0',
      berry: '#e8483a',
    },
  },
  m => {
    // ---- kukovi (koren): mali, skoro ceo skriven trupom i butinama
    const hips = m.part('hips', { size: [20, 6, 12], pivot: [10, 0, 6], at: [0, 17, 0] });
    hips.box(4, 1, 2, 15, 5, 9, 'barkD');

    // ---- noge: lavlje noge od kore (butina sa sarom), sapa sa kandzama
    for (const side of [-1, 1]) {
      const leg = m.part(side < 0 ? 'legL' : 'legR', {
        parent: 'hips',
        size: [11, 19, 14],
        pivot: [5.5, 18.5, 6],
        at: [10 + side * 6.5, 1.5, 6],
      });
      leg.ellipsoid(5.5, 12.5, 6, 5.2, 6.5, 5.4, 'bark');
      leg.ellipsoid(5.5, 6, 6.5, 3.8, 4.5, 3.8, 'bark');
      leg.paint(0, 0, 0, 1, 18, 13, 'barkD', 'bark').paint(9, 0, 0, 10, 18, 13, 'barkD', 'bark');
      for (let y = 7; y <= 17; y += 5) leg.paint(0, y, 0, 10, y, 13, 'barkK', 'bark');
      swirl(leg, 5.5, 12.5, 3.4, 10, 13, 'wood', side, 1.5);
      // sapa
      leg.ellipsoid(5.5, 2, 7.5, 5.2, 2.6, 5.6, 'barkD').box(1, 0, 3, 9, 0, 12, 'barkK');
      for (const x of [1, 4, 7])
        leg
          .box(x, 1, 12, x + 1, 2, 12, 'claw')
          .box(x, 0, 13, x + 1, 1, 13, 'claw')
          .set(x + 1, 0, 13, 'clawD');
      leg.box(1, 3, 8, 9, 3, 11, 'moss');
    }

    // ---- rep sa cuperkom lisca (njise se)
    const tail = m.part('tail', { parent: 'hips', size: [7, 14, 22], pivot: [3.5, 3, 21], at: [10, 4, 1] });
    for (let z = 4; z <= 21; z++) {
      const y = 3 + Math.round(((21 - z) / 17) ** 2 * 7);
      tail.box(2, y, z, 4, y + 1, z, 'bark').set(3, y + 1, z, 'barkL');
    }
    tail.ellipsoid(3.5, 10, 3, 3.4, 3.6, 3.4, 'cedar').ellipsoid(3.5, 11, 3, 2.6, 2.6, 2.6, 'cedarL');
    tail.set(3, 13, 2, 'moss').set(1, 10, 0, 'cedarD').set(5, 9, 1, 'berry');

    // ---- trup: pogrbljen, sa grbom na ramenima, mahovina na grbi; spirale na grudima
    const torso = m.part('torso', { parent: 'hips', size: [30, 24, 21], pivot: [15, 0, 9], at: [10, 4, 6] });
    torso.ellipsoid(15, 9, 10, 10, 9.5, 7.5, 'bark');
    torso.ellipsoid(15, 17, 9.5, 14.5, 6.5, 8.4, 'bark');
    for (let x = 1; x < 30; x += 3)
      for (let y = 0; y < 24; y++) if (noise(x, y >> 2, 4) < 0.6) torso.paint(x, y, 0, x, y, 20, 'barkD', 'bark');
    torso.paint(9, 1, 15, 21, 13, 20, 'wood', 'bark').paint(9, 1, 15, 21, 2, 20, 'woodD', 'wood');
    swirl(torso, 12, 8, 3.4, 15, 20, 'barkD', -1, 1.5);
    swirl(torso, 18, 8, 3.4, 15, 20, 'barkD', 1, 1.5);
    for (let x = 0; x < 30; x++)
      for (let z = 0; z < 21; z++) if (noise(x, z, 9) < 0.55) torso.paint(x, 20, z, x, 23, z, 'moss');
    torso.paint(0, 22, 0, 29, 23, 20, 'mossL', 'moss');

    // ---- dva kedra iz ramena (spratovi grana, kao pravi kedar), njisu se
    for (const [name, x, s] of [
      ['cedarL', 3, 1],
      ['cedarR', 27, 0.8],
    ]) {
      const c = m.part(name, { parent: 'torso', size: [15, 24, 11], pivot: [7.5, 0, 5.5], at: [x, 19, 6] });
      const tiers = s < 1 ? [5, 10, 14, 17] : [6, 12, 17, 21];
      const top = tiers[3] + 2;
      c.box(7, 0, 5, 7, top - 2, 5, 'barkD');
      tiers.forEach((y, i) => {
        const r = (7 - i * 1.5) * (s < 1 ? 0.85 : 1);
        c.ellipsoid(7.5, y, 5.5, r, 1.3, r * 0.72, 'cedar');
        c.paint(0, y + 1, 0, 14, y + 2, 10, 'cedarL', 'cedar');
        c.paint(0, y - 2, 0, 14, y - 1, 10, 'cedarD', 'cedar');
      });
      c.box(7, top - 1, 5, 7, top, 5, 'cedarL')
        .set(2, tiers[0], 7, 'berry')
        .set(11, tiers[1], 4, 'berry');
    }

    // ---- glava: maska od svetlog drveta, sva u uvijenim sarama (kao Humbabino lice iz predanja), siroko
    // iskezena usta, oci od cilibara, teska obrva od kore
    const head = m.part('head', { parent: 'torso', size: [24, 18, 20], pivot: [12, 2, 6], at: [15, 17, 13.5] });
    head.ellipsoid(12, 9.5, 10, 9.6, 7.5, 6.5, 'bark');
    head.box(2, 2, 11, 21, 15, 16, 'wood').box(2, 15, 11, 3, 15, 16, null).box(20, 15, 11, 21, 15, 16, null);
    head
      .box(2, 2, 11, 2, 3, 16, null)
      .box(21, 2, 11, 21, 3, 16, null)
      .box(2, 14, 11, 2, 14, 16, null)
      .box(21, 14, 11, 21, 14, 16, null);
    head.paint(2, 2, 11, 2, 16, 16, 'woodD').paint(21, 2, 11, 21, 16, 16, 'woodD');
    // sare: dve spirale na obrazima i jedna na celu (urezane tamno)
    swirl(head, 5.5, 6.5, 3.6, 16, 16, 'barkD', -1, 1.6);
    swirl(head, 17.5, 6.5, 3.6, 16, 16, 'barkD', 1, 1.6);
    swirl(head, 11.5, 14, 2.6, 16, 16, 'barkD', 1, 1.2);
    // obrve i oci od cilibara (svetle), zenica uska kao u macke
    head.box(2, 12, 17, 9, 13, 17, 'bark').box(14, 12, 17, 21, 13, 17, 'bark');
    head.box(2, 13, 17, 4, 14, 17, 'bark').box(19, 13, 17, 21, 14, 17, 'bark');
    head.box(4, 9, 17, 8, 11, 17, 'amber').box(15, 9, 17, 19, 11, 17, 'amber');
    head.box(5, 10, 17, 7, 11, 17, 'glow').box(16, 10, 17, 18, 11, 17, 'glow');
    head.box(6, 9, 18, 6, 11, 18, 'barkK').box(17, 9, 18, 17, 11, 18, 'barkK');
    // njuska i lavlji nos
    head.box(9, 5, 17, 14, 11, 18, 'wood').box(10, 6, 19, 13, 9, 19, 'wood').box(10, 11, 17, 13, 12, 17, 'woodL');
    head.box(10, 9, 19, 13, 10, 19, 'barkD').box(11, 8, 19, 12, 8, 19, 'barkD');
    // gornji zubi preko celih usta i ocnjaci; tamno grlo
    head.box(4, 3, 8, 19, 4, 16, 'mouth');
    head.box(4, 4, 17, 19, 4, 17, 'tooth').box(5, 2, 17, 6, 3, 17, 'tooth').box(17, 2, 17, 18, 3, 17, 'tooth');
    for (const x of [8, 11, 12, 15]) head.set(x, 3, 17, 'tooth');
    // usi (listovi)
    head
      .box(0, 12, 6, 1, 16, 9, 'cedar')
      .box(22, 12, 6, 23, 16, 9, 'cedar')
      .set(0, 16, 7, 'cedarL')
      .set(23, 16, 7, 'cedarL');

    // vilica: siroka, sa ocnjacima i bradom od mahovine
    const jaw = m.part('jaw', { parent: 'head', size: [22, 11, 18], pivot: [11, 8, 3], at: [12, 3, 4] });
    jaw.box(2, 3, 6, 19, 7, 13, 'wood').box(3, 2, 7, 18, 2, 13, 'woodD');
    jaw.box(4, 7, 5, 17, 7, 12, 'tongue');
    jaw.box(3, 8, 13, 18, 8, 13, 'tooth').box(4, 8, 13, 5, 10, 13, 'tooth').box(16, 8, 13, 17, 10, 13, 'tooth');
    jaw.box(7, 7, 13, 14, 7, 13, 'mouth');
    swirl(jaw, 10.5, 5, 2, 13, 13, 'woodD', 1, 1);
    jaw.box(3, 0, 8, 18, 2, 14, 'moss');
    for (const x of [4, 7, 10, 13, 16]) jaw.box(x, 0, 14, x, 1, 14, 'mossD').set(x + 1, 0, 13, 'mossL');

    // griva od kedrovih grana oko lica: zraci lisca (svetli i tamni naizmenicno), prazna sredina iza glave
    const mane = m.part('mane', { parent: 'head', size: [36, 34, 5], pivot: [18, 17, 2.5], at: [12, 9, 4] });
    mane.ellipsoid(18, 17, 2, 12, 12, 2, 'cedarD');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 * Math.PI + 0.26;
      for (let r = 9.5; r <= 16.5; r += 0.5) {
        const x = 18 + Math.cos(a) * r,
          y = 17 + Math.sin(a) * r * 0.95,
          k = r > 14 ? 0.6 : 1.1;
        mane.ellipsoid(x, y, 2.5, k, k, 1.6, i % 2 ? 'cedar' : 'cedarL');
      }
    }
    mane.box(11, 10, 0, 24, 24, 4, null);

    // rogovi: od slepoocnica ka spolja, pa gore i blago unutra (kao bik), sa prstenovima
    const horns = m.part('horns', { parent: 'head', size: [40, 16, 10], pivot: [20, 0, 5], at: [12, 13, 8] });
    for (const side of [-1, 1])
      for (let t = 0; t <= 14; t += 0.5) {
        const x = 20 + side * (6 + Math.min(t, 9) * 1.1 - Math.max(0, t - 11) * 0.6),
          y = 1.5 + (t < 5 ? t * 0.3 : 1.5 + (t - 5) * 1.15),
          r = 2.3 - t * 0.1;
        horns.sphere(x, y, 5, r, Math.floor(t) % 3 === 0 ? 'hornD' : 'horn');
      }
    horns.paint(0, 12, 0, 39, 15, 9, 'hornL');

    // ---- ruke: dugacke (sape skoro do zemlje), lavlje sape sa velikim kandzama
    for (const side of [-1, 1]) {
      const R = side > 0;
      const arm = m.part(R ? 'armR' : 'armL', {
        parent: 'torso',
        size: [11, 15, 11],
        pivot: [5.5, 13, 5.5],
        at: [15 + side * 16, 18, 9],
      });
      arm.ellipsoid(5.5, 7.5, 5.5, 4.4, 7.5, 4.4, 'bark').ellipsoid(5.5, 12.5, 5.5, 5.2, 2.4, 5.2, 'moss');
      arm.paint(R ? 9 : 0, 0, 0, R ? 10 : 1, 10, 10, 'barkD', 'bark');
      swirl(arm, 5.5, 6.5, 2.6, 8, 10, 'wood', side, 1.2);
      const fore = m.part(R ? 'foreR' : 'foreL', {
        parent: R ? 'armR' : 'armL',
        size: [11, 15, 11],
        pivot: [5.5, 14, 5.5],
        at: [5.5, 1, 5.5],
      });
      fore.ellipsoid(5.5, 8, 5.5, 4.2, 7.5, 4.2, 'bark').ellipsoid(5.5, 4, 5.5, 5, 4, 5, 'bark');
      fore.paint(R ? 9 : 0, 0, 0, R ? 10 : 1, 14, 10, 'barkD', 'bark');
      fore.paint(0, 10, 0, 10, 10, 10, 'barkK', 'bark').paint(0, 4, 0, 10, 4, 10, 'barkK', 'bark');
      fore.paint(0, 7, 0, 10, 7, 10, 'moss', 'bark');
      const paw = m.part(R ? 'pawR' : 'pawL', {
        parent: R ? 'foreR' : 'foreL',
        size: [13, 8, 15],
        pivot: [6.5, 7, 5.5],
        at: [5.5, 1, 5.5],
      });
      paw.ellipsoid(6.5, 4.5, 6.5, 5.8, 3.6, 5.8, 'barkD').ellipsoid(6.5, 5.5, 7, 4.6, 2.4, 4.6, 'bark');
      // prsti i kandze (zakrivljene nadole)
      for (const x of [1, 4, 7, 10]) {
        paw.box(x, 2, 10, x + 1, 4, 12, 'bark').set(x, 4, 12, 'barkL');
        paw
          .box(x, 1, 13, x + 1, 3, 13, 'claw')
          .box(x, 0, 14, x + 1, 1, 14, 'claw')
          .set(x + 1, 0, 14, 'clawD');
      }
    }

    // ---- animacije
    const sway = (a, b) => [
      [0, a],
      [0.5, b],
    ];
    m.anim('idle', {
      dur: 2.4,
      keys: {
        hips: sway({ y: 0 }, { y: -0.8 }),
        torso: sway({ rx: 10 }, { rx: 13 }),
        head: sway({ rx: -10, ry: -5 }, { rx: -13, ry: 5 }),
        jaw: sway({ rx: 3 }, { rx: 10 }),
        mane: sway({ rz: -3 }, { rz: 3 }),
        cedarL: sway({ rz: -4, rx: -2 }, { rz: 3, rx: 2 }),
        cedarR: sway({ rz: 4 }, { rz: -3 }),
        tail: sway({ ry: -14, rx: 0 }, { ry: 14, rx: 6 }),
        armL: sway({ rx: -8, rz: -8 }, { rx: -4, rz: -11 }),
        armR: sway({ rx: -8, rz: 8 }, { rx: -4, rz: 11 }),
        foreL: sway({ rx: -14 }, { rx: -20 }),
        foreR: sway({ rx: -14 }, { rx: -20 }),
        pawL: sway({ rx: 10 }, { rx: 16 }),
        pawR: sway({ rx: 10 }, { rx: 16 }),
      },
    });
    m.anim('walk', {
      dur: 1.1,
      keys: {
        hips: [
          [0, { y: 0, rz: 4 }],
          [0.25, { y: 1.6, rz: 0 }],
          [0.5, { y: 0, rz: -4 }],
          [0.75, { y: 1.6, rz: 0 }],
        ],
        legL: sway({ rx: 26 }, { rx: -26 }),
        legR: sway({ rx: -26 }, { rx: 26 }),
        torso: sway({ rx: 14, ry: 8, rz: -4 }, { rx: 14, ry: -8, rz: 4 }),
        head: sway({ rx: -14, ry: -8 }, { rx: -14, ry: 8 }),
        jaw: [
          [0, { rx: 4 }],
          [0.25, { rx: 12 }],
          [0.5, { rx: 4 }],
          [0.75, { rx: 12 }],
        ],
        mane: sway({ rz: 4 }, { rz: -4 }),
        cedarL: sway({ rz: -7 }, { rz: 7 }),
        cedarR: sway({ rz: 7 }, { rz: -7 }),
        tail: sway({ ry: 20 }, { ry: -20 }),
        armL: sway({ rx: -30, rz: -8 }, { rx: 24, rz: -8 }),
        armR: sway({ rx: 24, rz: 8 }, { rx: -30, rz: 8 }),
        foreL: sway({ rx: -30 }, { rx: -10 }),
        foreR: sway({ rx: -10 }, { rx: -30 }),
        pawL: sway({ rx: 20 }, { rx: 0 }),
        pawR: sway({ rx: 0 }, { rx: 20 }),
      },
    });
    // napad: zamah desnom sapom odozgo dijagonalno (kandze se rasire pa zgrabe)
    m.anim('attack', {
      dur: 0.95,
      loop: false,
      hit: 0.55,
      keys: {
        torso: [
          [0, { rx: 10, ry: 0 }],
          [0.35, { rx: 0, ry: 30 }],
          [0.55, { rx: 26, ry: -24 }],
          [0.8, { rx: 22, ry: -18 }],
          [1, { rx: 10, ry: 0 }],
        ],
        armR: [
          [0, { rx: -8, rz: 8 }],
          [0.35, { rx: -160, rz: 40 }],
          [0.55, { rx: -40, rz: -20 }],
          [0.8, { rx: -30, rz: -15 }],
          [1, { rx: -8, rz: 8 }],
        ],
        foreR: [
          [0, { rx: -14 }],
          [0.35, { rx: -40 }],
          [0.55, { rx: -10 }],
          [1, { rx: -14 }],
        ],
        pawR: [
          [0, { rx: 10 }],
          [0.35, { rx: -40 }],
          [0.55, { rx: 50 }],
          [1, { rx: 10 }],
        ],
        armL: [
          [0, { rx: -8, rz: -8 }],
          [0.35, { rx: -40, rz: -40 }],
          [0.55, { rx: 20, rz: -20 }],
          [1, { rx: -8, rz: -8 }],
        ],
        head: [
          [0, { rx: -10 }],
          [0.35, { rx: -20 }],
          [0.55, { rx: 0 }],
          [1, { rx: -10 }],
        ],
        jaw: [
          [0, { rx: 3 }],
          [0.35, { rx: 10 }],
          [0.55, { rx: 30 }],
          [0.8, { rx: 26 }],
          [1, { rx: 3 }],
        ],
        mane: [
          [0, { rz: 0 }],
          [0.55, { rz: -8 }],
          [1, { rz: 0 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.35, { y: 1.5 }],
          [0.55, { y: -2 }],
          [1, { y: 0 }],
        ],
        legL: [
          [0.35, { rx: -10 }],
          [0.55, { rx: -26 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0.35, { rx: 10 }],
          [0.55, { rx: 22 }],
          [1, { rx: 0 }],
        ],
        tail: [
          [0, { ry: 0 }],
          [0.55, { ry: 30, rx: 10 }],
          [1, { ry: 0 }],
        ],
      },
    });
    // posebna moc: "rika sume" - uspravi se, rasiri ruke i rikne; kedrovi i griva se zatresu (korenje iz zemlje)
    m.anim('cast', {
      dur: 1.4,
      loop: false,
      hit: 0.55,
      keys: {
        torso: [
          [0, { rx: 10 }],
          [0.4, { rx: -14 }],
          [0.55, { rx: -16 }],
          [0.85, { rx: -12 }],
          [1, { rx: 10 }],
        ],
        head: [
          [0, { rx: -10 }],
          [0.4, { rx: -26 }],
          [0.85, { rx: -24 }],
          [1, { rx: -10 }],
        ],
        jaw: [
          [0, { rx: 3 }],
          [0.4, { rx: 36 }],
          [0.85, { rx: 34 }],
          [1, { rx: 3 }],
        ],
        armL: [
          [0, { rx: -8, rz: -8 }],
          [0.4, { rx: -40, rz: -95 }],
          [0.85, { rx: -40, rz: -95 }],
          [1, { rx: -8, rz: -8 }],
        ],
        armR: [
          [0, { rx: -8, rz: 8 }],
          [0.4, { rx: -40, rz: 95 }],
          [0.85, { rx: -40, rz: 95 }],
          [1, { rx: -8, rz: 8 }],
        ],
        foreL: [
          [0, { rx: -14 }],
          [0.4, { rx: -60 }],
          [1, { rx: -14 }],
        ],
        foreR: [
          [0, { rx: -14 }],
          [0.4, { rx: -60 }],
          [1, { rx: -14 }],
        ],
        pawL: [
          [0, { rx: 10 }],
          [0.4, { rx: -30 }],
          [1, { rx: 10 }],
        ],
        pawR: [
          [0, { rx: 10 }],
          [0.4, { rx: -30 }],
          [1, { rx: 10 }],
        ],
        mane: [
          [0, { rz: 0 }],
          [0.45, { rz: 6 }],
          [0.55, { rz: -6 }],
          [0.65, { rz: 6 }],
          [0.75, { rz: -4 }],
          [1, { rz: 0 }],
        ],
        cedarL: [
          [0, { rz: 0 }],
          [0.45, { rz: -12 }],
          [0.55, { rz: 10 }],
          [0.65, { rz: -8 }],
          [1, { rz: 0 }],
        ],
        cedarR: [
          [0, { rz: 0 }],
          [0.45, { rz: 12 }],
          [0.55, { rz: -10 }],
          [0.65, { rz: 8 }],
          [1, { rz: 0 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.4, { y: 2 }],
          [0.55, { y: -1.5 }],
          [1, { y: 0 }],
        ],
        tail: [
          [0, { rx: 0 }],
          [0.4, { rx: -30 }],
          [1, { rx: 0 }],
        ],
      },
    });
  },
);
