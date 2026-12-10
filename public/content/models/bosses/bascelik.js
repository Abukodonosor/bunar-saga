// Bas Celik ("celicna glava"): finalni boss. Oklopljeni div od uglacanog celika: zatvoren sapkasti slem bez lica,
// samo oci sijaju kroz prorez; ogromni naramenici sa siljcima, pancir (verizi) ispod ploca, na grudima zlatna ptica
// (u ptici mu je snaga), tamnocrveni pocepan plast i ogroman mac. Animacija `stagger`: kad ptica pogine, zatetura
// se i padne na koleno, mac zabode u zemlju. ~76 voxela.
import { model } from '../../../engine/voxel/builder.js';
import { tones, ragBottom } from './kit.js';

export default model(
  'bascelik',
  {
    voxel: 0.065,
    meta: { name: 'Baš Čelik', group: 'bosses' },
    palette: {
      ...tones({
        steel: '#66779a',
        chrome: '#c8d4e2',
        dark: '#2c3244',
        mail: '#5a6274',
        gold: '#d9a83c',
        cape: '#9a1f2c',
        leather: '#5a3a2a',
      }),
      void: '#141820',
      glow: '#ff4a2a',
      glowL: '#ffd27a',
      shine: '#f4f8ff',
    },
  },
  m => {
    // pancir: sah od dva tona = izgled karika
    const mail = (p, x0, y0, z0, x1, y1, z1) => {
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) p.paint(x, y, z0, x, y, z1, (x + y) % 2 ? 'mail' : 'mailD', 'mail');
    };

    // ---- kukovi (koren): pancirna suknja, pojas sa zlatnom kopcom, ploce (tasete) napred
    const hips = m.part('hips', { size: [24, 12, 16], pivot: [12, 5, 8], at: [0, 30, 0] });
    hips.box(2, 0, 3, 21, 9, 12, 'mail');
    mail(hips, 0, 0, 0, 23, 9, 15);
    hips.box(1, 8, 1, 22, 10, 14, 'leather').box(1, 9, 1, 22, 9, 14, 'leatherL');
    hips.box(9, 7, 15, 14, 11, 15, 'gold').box(10, 8, 15, 13, 10, 15, 'goldD');
    for (const x0 of [2, 13]) {
      hips.box(x0, 1, 13, x0 + 8, 7, 13, 'steel').box(x0, 1, 13, x0 + 8, 1, 13, 'steelD');
      hips.box(x0, 4, 13, x0 + 8, 4, 13, 'steelD').box(x0, 7, 13, x0 + 8, 7, 13, 'steelL');
    }

    // ---- noge: butina (pancir + ploca), cevanica sa stitnikom kolena i celicna cipela
    for (const side of [-1, 1]) {
      const R = side > 0;
      const leg = m.part(R ? 'legR' : 'legL', {
        parent: 'hips',
        size: [10, 15, 11],
        pivot: [5, 14, 5.5],
        at: [12 + side * 5.5, 5, 8],
      });
      leg.box(2, 0, 2, 7, 14, 9, 'mail');
      mail(leg, 0, 0, 0, 9, 14, 10);
      leg
        .box(1, 1, 9, 8, 11, 10, 'steel')
        .box(1, 11, 9, 8, 11, 10, 'steelL')
        .box(R ? 8 : 1, 1, 9, R ? 8 : 1, 10, 10, 'steelD');
      const shin = m.part(R ? 'shinR' : 'shinL', {
        parent: R ? 'legR' : 'legL',
        size: [11, 17, 15],
        pivot: [5.5, 16, 5.5],
        at: [5, 0, 5.5],
      });
      shin.box(1, 3, 1, 9, 15, 10, 'steel');
      shin.box(1, 3, 1, 9, 3, 11, 'steelD').paint(R ? 9 : 1, 3, 0, R ? 9 : 1, 15, 11, 'steelD');
      shin.box(5, 4, 10, 5, 12, 10, 'steelL'); // greben stitnika
      // stitnik kolena sa siljkom
      shin.box(2, 12, 11, 8, 16, 12, 'steel').box(3, 13, 13, 7, 15, 13, 'steelL').box(4, 14, 14, 6, 14, 14, 'gold');
      // celicna cipela (sabaton) od lamela
      shin.box(1, 0, 0, 9, 3, 12, 'steel').box(2, 0, 13, 8, 2, 14, 'steel').box(3, 0, 14, 7, 1, 14, 'steelL');
      for (const z of [5, 8, 11]) shin.box(1, 3, z, 9, 3, z, 'steelL');
      shin.box(1, 0, 0, 9, 0, 14, 'dark');
    }

    // ---- trup: grudni oklop u obliku slova V, lamele na stomaku, zlatna ptica na grudima, okovratnik
    const torso = m.part('torso', { parent: 'hips', size: [32, 24, 19], pivot: [16, 0, 9], at: [12, 11, 8] });
    for (let y = 0; y <= 21; y++) {
      const hw = Math.min(14, 8 + y * 0.4),
        rz = Math.min(8.2, 6.4 + y * 0.14);
      for (let x = 0; x < 32; x++)
        for (let z = 0; z < 19; z++) {
          const u = (x + 0.5 - 16) / hw,
            v = (z + 0.5 - 9.5) / rz;
          if (u * u * u * u + v * v * v * v <= 1) torso.set(x, y, z, 'steel');
        }
    }
    torso.paint(15, 0, 10, 16, 21, 18, 'steelL'); // greben
    torso.paint(0, 0, 0, 31, 21, 3, 'steelD', 'steel');
    for (const y of [2, 5, 8]) torso.paint(0, y, 0, 31, y, 18, 'steelD', 'steel');
    torso.paint(0, 0, 0, 31, 0, 18, 'dark');
    torso.paint(4, 19, 0, 27, 21, 18, 'steelL', 'steel');
    // zlatna ptica rasirenih krila na grudima
    for (const [x, y] of [
      [15, 13],
      [16, 13],
      [15, 14],
      [16, 14],
      [15, 15],
      [16, 15],
      [16, 16],
      [17, 17],
      [14, 12],
      [17, 12],
      [15, 11],
      [16, 11],
    ])
      torso.paint(x, y, 16, x, y, 18, 'gold');
    for (let i = 1; i <= 5; i++) {
      torso.paint(15 - i, 14 + (i >> 1), 15, 15 - i, 15 + (i >> 1), 18, 'gold');
      torso.paint(16 + i, 14 + (i >> 1), 15, 16 + i, 15 + (i >> 1), 18, 'gold');
    }
    torso
      .paint(16, 16, 16, 16, 16, 18, 'glow')
      .paint(13, 16, 15, 13, 17, 18, 'goldL')
      .paint(18, 16, 15, 18, 17, 18, 'goldL');
    // okovratnik (gorget)
    torso.cylinder('y', 16, 9.5, 6.5, 20, 23, 'dark').cylinder('y', 16, 9.5, 6.5, 23, 23, 'darkL');

    // ---- plast: tamnocrven, pocepan, visi sa ramena (vijori)
    const cape = m.part('cape', { parent: 'torso', size: [24, 27, 2], pivot: [12, 26, 1], at: [16, 22, 0] });
    for (let y = 0; y <= 26; y++) {
      const half = 8 + Math.round((1 - y / 26) * 3);
      cape.box(12 - half, y, 0, 11 + half, y, 1, 'cape');
    }
    for (let x = 1; x < 24; x += 4) cape.box(x, 0, 0, x, 24, 0, 'capeD');
    cape.box(0, 24, 0, 23, 26, 1, 'capeK');
    ragBottom(cape, 6, 3);

    // ---- slem: zatvoren, bez lica; prorez u obliku slova T, oci sijaju; zakovice; greben (krest) je poseban deo
    const head = m.part('head', { parent: 'torso', size: [16, 16, 16], pivot: [8, 0, 8], at: [16, 21.5, 10] });
    head.cylinder('y', 8, 8, 7, 0, 11, 'chrome').ellipsoid(8, 11, 8, 7, 4.6, 7, 'chrome');
    head.paint(0, 0, 0, 3, 15, 15, 'chromeD', 'chrome').paint(12, 0, 0, 15, 15, 15, 'chromeL', 'chrome');
    head.paint(0, 0, 0, 15, 0, 15, 'dark');
    head.box(7, 1, 14, 8, 13, 15, 'chromeL'); // nosni greben
    head.box(2, 8, 13, 13, 9, 15, 'void').box(7, 2, 14, 8, 8, 15, 'void');
    head.box(3, 8, 14, 5, 9, 15, 'glow').box(10, 8, 14, 12, 9, 15, 'glow');
    head.set(4, 9, 15, 'glowL').set(11, 9, 15, 'glowL');
    head.box(7, 8, 14, 8, 13, 15, 'chromeL');
    for (const [x, y] of [
      [3, 4],
      [12, 4],
      [3, 11],
      [12, 11],
      [5, 2],
      [10, 2],
    ])
      head.set(x, y, 15, 'gold');
    head.box(1, 5, 14, 1, 6, 14, 'chromeD').box(14, 5, 14, 14, 6, 14, 'chromeD');
    head.cylinder('y', 8, 8, 7.6, 10, 10, 'gold');
    head.set(12, 13, 12, 'shine').set(13, 12, 12, 'shine');
    const crest = m.part('crest', { parent: 'head', size: [4, 9, 16], pivot: [2, 0, 8], at: [8, 14.5, 8] });
    for (let z = 1; z <= 14; z++) {
      const h = Math.round(1 + Math.sin((z / 15) * Math.PI) * 3.4 + (z < 6 ? (6 - z) * 0.3 : 0));
      crest.box(1, 0, z, 2, h, z, 'chrome').set(2, h, z, 'chromeL').set(1, h, z, 'gold');
    }
    crest.box(1, 0, 13, 2, 3, 15, 'gold');

    // ---- ruke: ogromni naramenici sa siljkom, pancir, oklopne rukavice
    for (const side of [-1, 1]) {
      const R = side > 0;
      const arm = m.part(R ? 'armR' : 'armL', {
        parent: 'torso',
        size: [16, 20, 16],
        pivot: [8, 15, 8],
        at: [16 + side * 17, 20, 9.5],
      });
      arm.cylinder('y', 8, 8, 3.6, 0, 11, 'mail');
      mail(arm, 0, 0, 0, 15, 11, 15);
      arm.ellipsoid(8, 14, 8, 6.7, 4.4, 6.7, 'steel');
      arm.paint(0, 9, 0, 15, 11, 15, 'steelD', 'steel').paint(0, 17, 0, 15, 18, 15, 'steelL', 'steel');
      arm.cylinder('y', 8 + side * 0.5, 8, 5.8, 8, 9, 'steel').cylinder('y', 8 + side * 0.5, 8, 5.8, 8, 8, 'steelD');
      arm
        .box(7, 18, 7, 8, 19, 8, 'steelL')
        .set(R ? 13 : 2, 15, 8, 'gold')
        .set(8, 15, 15, 'gold');
      // siljak na ramenu
      arm.box(R ? 12 : 3, 18, 7, R ? 12 : 3, 19, 8, 'steel').set(R ? 13 : 2, 19, 8, 'steelL');
      const fore = m.part(R ? 'foreR' : 'foreL', {
        parent: R ? 'armR' : 'armL',
        size: [12, 17, 12],
        pivot: [6, 16, 6],
        at: [8, 0.5, 8],
      });
      fore.cylinder('y', 6, 6, 4, 6, 13, 'steel').cylinder('y', 6, 6, 5, 12, 15, 'steel');
      fore.cylinder('y', 6, 6, 5, 15, 15, 'gold').cylinder('y', 6, 6, 4.2, 6, 6, 'steelD');
      fore.paint(R ? 9 : 0, 6, 0, R ? 11 : 2, 15, 11, 'steelD', 'steel');
      // pesnica
      fore.box(2, 0, 2, 9, 5, 9, 'dark').box(2, 3, 10, 9, 5, 10, 'steel');
      for (const x of [2, 4, 6, 8]) fore.box(x, 1, 10, x + 1, 2, 10, 'steelL');
      fore.box(2, 5, 2, 9, 5, 9, 'darkL');
    }

    // ---- ogroman mac: crvena drska, zlatna jabuka i krstnica, sirok secivo sa zlebom; secivo ka napred (+z)
    const sword = m.part('sword', { parent: 'foreR', size: [11, 9, 58], pivot: [5.5, 4.5, 5], at: [6, 3, 6] });
    sword.cylinder('z', 5.5, 4.5, 1.6, 1, 9, 'leather').box(4, 4, 1, 6, 4, 9, 'leatherL');
    sword.box(4, 3, 0, 6, 5, 1, 'gold').set(5, 4, 0, 'glow');
    sword.box(0, 3, 10, 10, 5, 11, 'gold').box(0, 2, 10, 1, 6, 11, 'gold').box(9, 2, 10, 10, 6, 11, 'gold');
    sword.box(1, 4, 11, 9, 4, 11, 'goldL');
    for (let z = 12; z <= 57; z++) {
      const half = z > 51 ? Math.max(0, Math.round((57 - z) * 0.4)) : 2;
      sword.box(4, 4 - half, z, 6, 4 + half, z, 'chrome');
      sword.box(4, 4 + half, z, 6, 4 + half, z, 'chromeL').box(4, 4 - half, z, 6, 4 - half, z, 'shine');
      if (z < 48) sword.box(4, 4, z, 6, 4, z, 'chromeD');
    }
    sword.box(5, 4, 13, 5, 4, 20, 'glow'); // runa pri dnu seciva

    // ---- animacije
    const sway = (a, b) => [
      [0, a],
      [0.5, b],
    ];
    m.anim('idle', {
      dur: 2.4,
      keys: {
        hips: sway({ y: 0 }, { y: -0.8 }),
        torso: sway({ rx: 0, ry: -3 }, { rx: 3, ry: 3 }),
        head: sway({ ry: 10, rx: 2 }, { ry: -10, rx: 4 }),
        crest: sway({ rz: 0 }, { rz: 1 }),
        cape: sway({ rx: 4 }, { rx: 9 }),
        armL: sway({ rx: -4, rz: -12 }, { rx: 0, rz: -15 }),
        foreL: sway({ rx: -24 }, { rx: -30 }),
        armR: sway({ rx: -4, rz: 12 }, { rx: -8, rz: 14 }),
        foreR: sway({ rx: -30 }, { rx: -34 }),
        sword: sway({ rx: 72, ry: 12 }, { rx: 74, ry: 14 }),
      },
    });
    m.anim('walk', {
      dur: 1.1,
      keys: {
        hips: [
          [0, { y: 0, rz: 3 }],
          [0.25, { y: 1.6, rz: 0 }],
          [0.5, { y: 0, rz: -3 }],
          [0.75, { y: 1.6, rz: 0 }],
        ],
        legL: sway({ rx: 26 }, { rx: -26 }),
        legR: sway({ rx: -26 }, { rx: 26 }),
        shinL: [
          [0, { rx: 6 }],
          [0.25, { rx: 0 }],
          [0.5, { rx: 0 }],
          [0.75, { rx: 34 }],
        ],
        shinR: [
          [0, { rx: 0 }],
          [0.25, { rx: 34 }],
          [0.5, { rx: 6 }],
          [0.75, { rx: 0 }],
        ],
        torso: sway({ ry: 8, rx: 5 }, { ry: -8, rx: 5 }),
        head: sway({ ry: -6 }, { ry: 6 }),
        cape: [
          [0, { rx: 16 }],
          [0.25, { rx: 24 }],
          [0.5, { rx: 16 }],
          [0.75, { rx: 24 }],
        ],
        armL: sway({ rx: -26, rz: -12 }, { rx: 22, rz: -12 }),
        foreL: sway({ rx: -30 }, { rx: -12 }),
        armR: sway({ rx: 10, rz: 12 }, { rx: -16, rz: 12 }),
        foreR: sway({ rx: -30 }, { rx: -36 }),
        sword: sway({ rx: 72, ry: 12 }, { rx: 76, ry: 12 }),
      },
    });
    // napad: mac preko glave, pa dijagonalni udarac nadole
    m.anim('attack', {
      dur: 1,
      loop: false,
      hit: 0.55,
      keys: {
        torso: [
          [0, { rx: 0, ry: 0 }],
          [0.35, { rx: -12, ry: 30 }],
          [0.55, { rx: 20, ry: -22 }],
          [0.8, { rx: 16, ry: -18 }],
          [1, { rx: 0, ry: 0 }],
        ],
        armR: [
          [0, { rx: -4, rz: 12 }],
          [0.35, { rx: -150, rz: 50 }],
          [0.55, { rx: -40, rz: -10 }],
          [0.8, { rx: -30, rz: -8 }],
          [1, { rx: -4, rz: 12 }],
        ],
        foreR: [
          [0, { rx: -30 }],
          [0.35, { rx: -30 }],
          [0.55, { rx: -10 }],
          [1, { rx: -30 }],
        ],
        sword: [
          [0, { rx: 72, ry: 12 }],
          [0.35, { rx: 60, ry: 0 }],
          [0.55, { rx: 50, ry: 0 }],
          [0.8, { rx: 55, ry: 0 }],
          [1, { rx: 72, ry: 12 }],
        ],
        armL: [
          [0, { rx: -4, rz: -12 }],
          [0.35, { rx: -50, rz: -40 }],
          [0.55, { rx: 26, rz: -20 }],
          [1, { rx: -4, rz: -12 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.35, { rx: -8 }],
          [0.55, { rx: 10 }],
          [1, { rx: 0 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.35, { y: 1.5 }],
          [0.55, { y: -2.5 }],
          [1, { y: 0 }],
        ],
        legL: [
          [0.35, { rx: -12 }],
          [0.55, { rx: -30 }],
          [1, { rx: 0 }],
        ],
        shinL: [
          [0.35, { rx: 10 }],
          [0.55, { rx: 26 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0.35, { rx: 10 }],
          [0.55, { rx: 22 }],
          [1, { rx: 0 }],
        ],
        cape: [
          [0, { rx: 6 }],
          [0.55, { rx: 36 }],
          [1, { rx: 6 }],
        ],
      },
    });
    // posebna moc: "celicna volja" - podigne mac uspravno iznad glave obema rukama i zabije ga u zemlju (udarni talas)
    m.anim('cast', {
      dur: 1.5,
      loop: false,
      hit: 0.6,
      keys: {
        armR: [
          [0, { rx: -4, rz: 12 }],
          [0.4, { rx: -170, rz: 6 }],
          [0.6, { rx: -60, rz: 6 }],
          [0.85, { rx: -60, rz: 6 }],
          [1, { rx: -4, rz: 12 }],
        ],
        foreR: [
          [0, { rx: -30 }],
          [0.4, { rx: 0 }],
          [0.6, { rx: -30 }],
          [1, { rx: -30 }],
        ],
        sword: [
          [0, { rx: 72, ry: 12 }],
          [0.4, { rx: -80, ry: 0 }],
          [0.6, { rx: 120, ry: 0 }],
          [0.85, { rx: 120, ry: 0 }],
          [1, { rx: 72, ry: 12 }],
        ],
        armL: [
          [0, { rx: -4, rz: -12 }],
          [0.4, { rx: -170, rz: -6 }],
          [0.6, { rx: -60, rz: -6 }],
          [0.85, { rx: -60, rz: -6 }],
          [1, { rx: -4, rz: -12 }],
        ],
        foreL: [
          [0, { rx: -24 }],
          [0.4, { rx: 0 }],
          [0.6, { rx: -30 }],
          [1, { rx: -24 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.4, { rx: -10 }],
          [0.6, { rx: 18 }],
          [0.85, { rx: 16 }],
          [1, { rx: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.4, { rx: -16 }],
          [0.6, { rx: 8 }],
          [1, { rx: 0 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.4, { y: 2 }],
          [0.6, { y: -4 }],
          [0.85, { y: -4 }],
          [1, { y: 0 }],
        ],
        legL: [
          [0.4, { rx: 0 }],
          [0.6, { rx: -30 }],
          [0.85, { rx: -30 }],
          [1, { rx: 0 }],
        ],
        shinL: [
          [0.4, { rx: 0 }],
          [0.6, { rx: 40 }],
          [0.85, { rx: 40 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0.4, { rx: 0 }],
          [0.6, { rx: 14 }],
          [0.85, { rx: 14 }],
          [1, { rx: 0 }],
        ],
        cape: [
          [0, { rx: 6 }],
          [0.4, { rx: 14 }],
          [0.6, { rx: 44 }],
          [1, { rx: 6 }],
        ],
        crest: [
          [0.55, { rz: 0 }],
          [0.62, { rz: 8 }],
          [0.7, { rz: -6 }],
          [0.8, { rz: 0 }],
        ],
      },
    });
    // tetura kad ptica pogine: trzaj unazad, pa padne na levo koleno; mac zabije vrhom u zemlju, glava klone
    m.anim('stagger', {
      dur: 1.6,
      loop: false,
      keys: {
        torso: [
          [0, { rx: 0, rz: 0 }],
          [0.15, { rx: -18, rz: 6 }],
          [0.35, { rx: -10, rz: -8 }],
          [0.6, { rx: 24, rz: 4 }],
          [1, { rx: 20, rz: 3 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.15, { rx: -24 }],
          [0.6, { rx: 30, rz: 8 }],
          [1, { rx: 28, rz: 10 }],
        ],
        crest: [
          [0, { rz: 0 }],
          [0.15, { rz: -12 }],
          [0.3, { rz: 10 }],
          [0.45, { rz: -6 }],
          [0.6, { rz: 3 }],
          [1, { rz: 0 }],
        ],
        hips: [
          [0, { y: 0, z: 0 }],
          [0.15, { y: 0.5, z: -2 }],
          [0.35, { y: -2, z: -3 }],
          [0.6, { y: -14, z: -2 }],
          [1, { y: -14, z: -2 }],
        ],
        legL: [
          [0, { rx: 0 }],
          [0.35, { rx: 10 }],
          [0.6, { rx: 4 }],
          [1, { rx: 4 }],
        ],
        shinL: [
          [0, { rx: 0 }],
          [0.35, { rx: 20 }],
          [0.6, { rx: 88 }],
          [1, { rx: 88 }],
        ],
        legR: [
          [0, { rx: 0 }],
          [0.35, { rx: -20 }],
          [0.6, { rx: -86 }],
          [1, { rx: -86 }],
        ],
        shinR: [
          [0, { rx: 0 }],
          [0.35, { rx: 20 }],
          [0.6, { rx: 84 }],
          [1, { rx: 84 }],
        ],
        armR: [
          [0, { rx: -4, rz: 12 }],
          [0.15, { rx: 10, rz: 30 }],
          [0.6, { rx: -50, rz: 8 }],
          [1, { rx: -50, rz: 8 }],
        ],
        foreR: [
          [0, { rx: -30 }],
          [0.6, { rx: -20 }],
          [1, { rx: -20 }],
        ],
        sword: [
          [0, { rx: 72, ry: 12 }],
          [0.15, { rx: 40, ry: 20 }],
          [0.6, { rx: 150, ry: 0 }],
          [1, { rx: 150, ry: 0 }],
        ],
        armL: [
          [0, { rx: -4, rz: -12 }],
          [0.15, { rx: 20, rz: -40 }],
          [0.6, { rx: -20, rz: -6 }],
          [1, { rx: -16, rz: -6 }],
        ],
        foreL: [
          [0, { rx: -24 }],
          [0.6, { rx: -60 }],
          [1, { rx: -60 }],
        ],
        cape: [
          [0, { rx: 6 }],
          [0.15, { rx: 40 }],
          [0.6, { rx: -10 }],
          [1, { rx: 2 }],
        ],
      },
    });
  },
);
