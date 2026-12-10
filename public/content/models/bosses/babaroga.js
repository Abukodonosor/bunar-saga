// Baba Roga: pogrbljena vestica iz Mracne gore (boss 3. poglavlja). Crvena marama na tufne, divlja seda kosa,
// dugacak kukast nos sa bradavicom (posebno se mrda), siljata brada, gvozdeni zubi koji klepecu, zute oci,
// grba pod salom sa resama, sirok suknjeni zvono sa keceljom i zakrpama, siljate cipele, ogromne kostunjave
// sake sa noktima i veliki tucak (od avana) kao stap i toljaga. ~54 voxela.
import { model } from '../../../engine/voxel/builder.js';
import { tones, noise } from './kit.js';

export default model(
  'babaroga',
  {
    voxel: 0.065,
    meta: { name: 'Baba Roga', group: 'bosses' },
    palette: {
      ...tones({
        skin: '#a9c47e',
        nose: '#93b462',
        scarf: '#d8343c',
        hair: '#e6e4ee',
        skirt: '#6a3f8e',
        apron: '#e8dcb4',
        shawl: '#2f8a7a',
        blouse: '#cdb89a',
        shoe: '#3a2a3e',
        wood: '#8a6038',
        straw: '#e3b94c',
        iron: '#8e9aac',
        nail: '#3a3a2a',
        gold: '#f2c14e',
      }),
      eye: '#fff25a',
      pupil: '#2a1020',
      dot: '#fff6e0',
      mouth: '#3a1424',
      wart: '#7a8a4a',
      wartD: '#55602f',
      patch: '#4aa0d8',
      flower: '#ff8a3a',
    },
  },
  m => {
    // ---- kukovi (koren) i suknja-zvono (njise se pri hodu)
    const hips = m.part('hips', { size: [18, 6, 16], pivot: [9, 0, 8], at: [0, 17, 0] });
    hips
      .cylinder('y', 9, 8, 6.8, 0, 4, 'skirt')
      .cylinder('y', 9, 8, 7.2, 3, 4, 'scarf')
      .cylinder('y', 9, 8, 7.2, 4, 4, 'scarfD');
    hips.box(12, 2, 14, 14, 4, 15, 'scarf').box(13, 0, 15, 14, 2, 15, 'scarfD'); // cvor pojasa
    const skirt = m.part('skirt', { parent: 'hips', size: [27, 19, 25], pivot: [13.5, 18, 12.5], at: [9, 1, 8] });
    for (let y = 0; y <= 18; y++) {
      const r = 13 - y * 0.3,
        rz = r * 0.88;
      for (let x = 0; x < 27; x++)
        for (let z = 0; z < 25; z++) {
          const u = (x + 0.5 - 13.5) / r,
            v = (z + 0.5 - 12.5) / rz;
          if (u * u + v * v <= 1) skirt.set(x, y, z, 'skirt');
        }
    }
    // nabori (svetlo/tamno), porub, sara od zlatnih cik-cak, kecelja i zakrpe
    for (let x = 0; x < 27; x += 3) skirt.paint(x, 2, 0, x, 18, 24, 'skirtD');
    skirt.paint(0, 0, 0, 26, 1, 24, 'skirtK');
    for (let x = 0; x < 27; x++) skirt.paint(x, 3 + (x % 4 < 2 ? 0 : 1), 0, x, 3 + (x % 4 < 2 ? 0 : 1), 24, 'gold');
    for (let x = 0; x < 27; x++) if (noise(x, 0, 6) < 0.3) skirt.box(x, 0, 0, x, 0, 24, null);
    skirt.paint(8, 5, 17, 18, 17, 24, 'apron').paint(8, 5, 17, 18, 5, 24, 'apronD');
    skirt.paint(8, 17, 17, 18, 17, 24, 'apronL').paint(12, 8, 17, 14, 10, 24, 'flower');
    skirt.paint(13, 9, 17, 13, 9, 24, 'gold');
    skirt.paint(0, 8, 8, 3, 11, 15, 'patch').paint(21, 11, 4, 26, 14, 8, 'shawl');

    // ---- stopala: siljate cipele sa podvrnutim vrhom vire ispod suknje
    for (const side of [-1, 1]) {
      const foot = m.part(side < 0 ? 'legL' : 'legR', {
        parent: 'hips',
        size: [6, 5, 18],
        pivot: [3, 3, 6],
        at: [9 + side * 4, -14, 8],
      });
      foot.box(0, 0, 2, 5, 3, 12, 'shoe').box(1, 0, 13, 4, 2, 14, 'shoe').box(2, 1, 15, 3, 2, 15, 'shoe');
      foot.box(2, 3, 16, 3, 4, 16, 'shoeL').box(0, 0, 2, 5, 0, 14, 'shoeK').box(1, 3, 9, 4, 3, 11, 'gold');
    }

    // ---- trup: pogrbljen napred, velika grba na ledjima pod salom
    const torso = m.part('torso', { parent: 'hips', size: [22, 19, 20], pivot: [11, 0, 8], at: [9, 5, 8] });
    torso.ellipsoid(11, 6.5, 9, 8, 7.5, 6.5, 'blouse');
    torso.ellipsoid(11, 12, 6, 9.5, 6.5, 6.5, 'shawl'); // grba
    torso.ellipsoid(11, 12, 12, 7.5, 5, 5, 'blouse');
    torso.paint(0, 9, 0, 21, 18, 9, 'shawl').paint(0, 15, 0, 21, 18, 19, 'shawl', 'blouse');
    torso.paint(0, 15, 14, 21, 15, 19, 'shawlD', 'shawl');
    for (let x = 1; x < 21; x += 4)
      for (const y of [11, 15])
        torso.paint(x, y, 0, x, y, 3, 'flower', 'shawl').paint(x + 1, y, 0, x + 1, y, 3, 'gold', 'shawl');
    torso.paint(0, 17, 0, 21, 18, 19, 'shawlL', 'shawl');
    torso.box(10, 0, 15, 12, 9, 16, 'blouseD').paint(4, 0, 0, 17, 1, 19, 'skirtD');
    // ogrlica od suvih bobica
    for (let x = 6; x <= 16; x += 2) torso.set(x, 13, 17, 'scarf');

    // vrh sala na ledjima sa resama (njise se)
    const shawl = m.part('shawl', { parent: 'torso', size: [18, 14, 3], pivot: [9, 13, 1.5], at: [11, 12, 0] });
    for (let y = 0; y <= 13; y++) {
      const half = Math.round(1 + y * 0.6);
      shawl.box(9 - half, y, 0, 8 + half, y, 1, y < 3 ? 'shawlD' : 'shawl');
    }
    for (let x = 1; x < 17; x += 2) shawl.set(x, 13, 1, 'gold');
    for (let y = 0; y < 12; y += 2) shawl.box(8, y, 0, 9, y, 0, 'gold');
    shawl.box(7, 0, 0, 10, 0, 0, 'gold');

    // metla na ledjima (vezana preko grbe), slama strci iznad desnog ramena
    const broom = m.part('broom', { parent: 'torso', size: [28, 36, 4], pivot: [14, 0, 2], at: [11, -3, -1] });
    for (let t = 0; t <= 1; t += 0.02) {
      const x = Math.round(3 + t * 16),
        y = Math.round(t * 25);
      broom.box(x, y, 1, x + 1, y + 1, 2, 'wood').set(x, y + 1, 2, 'woodL');
    }
    for (let k = 0; k <= 10; k++) {
      const cx = 19.5 + k * 0.55,
        cy = 25.5 + k * 0.92,
        w = 1.2 + k * 0.42;
      for (let s = -w; s <= w; s += 0.5) {
        const x = Math.round(cx + s * 0.86),
          y = Math.round(cy - s * 0.5);
        broom.box(x, y, 0, x, y, 3, Math.round(s * 2) % 3 === 0 ? 'strawD' : k > 8 ? 'strawL' : 'straw');
      }
    }
    broom.box(18, 24, 0, 21, 26, 3, 'scarf').box(19, 25, 0, 20, 25, 3, 'gold');

    // ---- glava: isturena napred, marama na tufne, divlja seda kosa
    const head = m.part('head', { parent: 'torso', size: [20, 18, 19], pivot: [10, 3, 6], at: [11, 15, 14] });
    head.ellipsoid(10, 10, 8.5, 8, 8, 7.5, 'scarf');
    head.ellipsoid(10, 8, 11, 6.5, 6.5, 5.5, 'skin');
    head.paint(2, 13, 0, 17, 14, 18, 'scarfL', 'scarf').paint(2, 2, 0, 17, 4, 18, 'scarfD', 'scarf');
    for (let y = 3; y < 18; y += 3)
      for (let x = (y / 3) % 2 ? 2 : 4; x < 18; x += 4) head.paint(x, y, 0, x, y, 18, 'dot', 'scarf');
    head.paint(2, 13, 14, 17, 13, 17, 'scarfD', 'skin'); // rub marame preko cela
    // kosa viri ispod marame
    for (const [x0, x1] of [
      [0, 3],
      [16, 19],
    ])
      for (let y = 2; y <= 11; y++)
        for (let x = x0; x <= x1; x++) if (noise(x, y, 8) < 0.55) head.box(x, y, 6, x, y, 12, 'hair');
    head.box(0, 4, 8, 1, 5, 9, 'hairD').box(18, 6, 8, 19, 7, 9, 'hairD').box(1, 1, 9, 2, 2, 10, 'hair');
    head.box(17, 1, 9, 18, 2, 10, 'hair');
    // oci: zute, svetle, ljutite obrve od sede kose
    head.box(5, 8, 15, 7, 9, 15, 'eye').box(12, 8, 15, 14, 9, 15, 'eye');
    head.set(6, 8, 16, 'pupil').set(13, 8, 16, 'pupil');
    head
      .box(4, 10, 15, 7, 10, 16, 'hair')
      .box(12, 10, 15, 15, 10, 16, 'hair')
      .set(4, 11, 15, 'hair')
      .set(15, 11, 15, 'hair');
    head.box(4, 7, 15, 7, 7, 15, 'skinD').box(12, 7, 15, 15, 7, 15, 'skinD');
    head.box(3, 5, 14, 4, 6, 15, 'scarf').box(15, 5, 14, 16, 6, 15, 'scarf'); // rumeni obrazi (od marame)
    head.paint(3, 5, 14, 4, 6, 15, 'skinL').paint(15, 5, 14, 16, 6, 15, 'skinL');
    head.set(14, 11, 15, 'wart');
    // gornji gvozdeni zubi i tamna usta
    head.box(6, 3, 10, 13, 3, 15, 'mouth');
    for (let x = 6; x <= 13; x++) head.set(x, 3, 16, x % 2 ? 'iron' : 'ironL');
    head.box(6, 2, 16, 6, 2, 16, 'iron').box(13, 2, 16, 13, 2, 16, 'iron');

    // nos: dugacak, kukast, sa bradavicom; mrda se posebno
    const nose = m.part('nose', { parent: 'head', size: [5, 11, 13], pivot: [2.5, 9, 1], at: [10, 8, 15] });
    // koren nosa, pa dugacka kosina napred-dole i kuka na kraju
    nose.box(1, 8, 0, 3, 10, 3, 'nose').box(1, 6, 3, 3, 9, 6, 'nose').box(1, 4, 6, 3, 7, 9, 'nose');
    nose.box(1, 2, 9, 3, 5, 11, 'nose').box(2, 0, 10, 2, 2, 12, 'noseD').box(1, 1, 11, 3, 2, 11, 'noseD');
    nose.paint(2, 0, 0, 2, 10, 12, 'noseL', 'nose').paint(1, 4, 0, 3, 4, 12, 'noseD', 'nose');
    nose.set(4, 7, 5, 'wart').set(4, 8, 5, 'wartD').set(0, 4, 8, 'wart');

    // vilica: siljata brada koja se savija napred-gore, donji gvozdeni zubi
    const jaw = m.part('jaw', { parent: 'head', size: [14, 9, 18], pivot: [7, 7, 3], at: [10, 3.5, 4] });
    jaw.box(3, 3, 5, 10, 6, 12, 'skin').box(4, 1, 9, 9, 3, 13, 'skin').box(5, 0, 12, 8, 2, 15, 'skin');
    jaw.box(6, 1, 15, 7, 4, 16, 'skin').box(6, 4, 16, 7, 5, 16, 'skinD').set(5, 2, 13, 'wart');
    jaw.box(3, 3, 5, 10, 3, 12, 'skinD');
    for (let x = 4; x <= 9; x++) jaw.set(x, 7, 12, x % 2 ? 'ironL' : 'iron');
    jaw.box(4, 6, 6, 9, 6, 11, 'mouth');

    // ---- ruke: tanke, sa rukavima bluze; ogromne kostunjave sake sa noktima
    for (const side of [-1, 1]) {
      const R = side > 0;
      const arm = m.part(R ? 'armR' : 'armL', {
        parent: 'torso',
        size: [7, 13, 7],
        pivot: [3.5, 12, 3.5],
        at: [11 + side * 10, 14, 11],
      });
      arm.ellipsoid(3.5, 6.5, 3.5, 3.2, 7, 3.2, 'blouse').paint(0, 0, 0, 6, 2, 6, 'blouseD', 'blouse');
      arm.ellipsoid(3.5, 11, 3.5, 3.5, 2.5, 3.5, 'shawl');
      const fore = m.part(R ? 'foreR' : 'foreL', {
        parent: R ? 'armR' : 'armL',
        size: [7, 13, 7],
        pivot: [3.5, 12, 3.5],
        at: [3.5, 0.5, 3.5],
      });
      fore.box(2, 1, 2, 4, 12, 4, 'skin').box(1, 8, 1, 5, 12, 5, 'blouse').box(1, 8, 1, 5, 8, 5, 'blouseD');
      fore.box(1, 0, 1, 5, 1, 5, 'skinD'); // kost zgloba
      const hand = m.part(R ? 'handR' : 'handL', {
        parent: R ? 'foreR' : 'foreL',
        size: [13, 14, 12],
        pivot: [6.5, 13, 4],
        at: [3.5, 1, 3.5],
      });
      hand.box(3, 8, 1, 9, 13, 6, 'skin').box(3, 13, 1, 9, 13, 6, 'skinD');
      hand.box(4, 9, 7, 8, 12, 7, 'skinD'); // kosti saka
      // cetiri duga prsta sa zglobovima i crnim noktima, savijena napred
      for (const [i, x] of [3, 5, 7, 9].entries()) {
        const len = i === 1 || i === 2 ? 7 : 6;
        hand.box(x, 8 - len, 2 + (i % 2), x, 7, 3 + (i % 2), 'skin').set(x, 5, 3 + (i % 2), 'skinD');
        hand.set(x, 8 - len, 4 + (i % 2), 'nail').set(x, 7 - len, 5 + (i % 2), 'nailK');
      }
      // palac
      const tx = R ? 1 : 11;
      hand.box(tx, 7, 3, tx + 1, 10, 4, 'skin').box(tx, 6, 5, tx + 1, 6, 6, 'nail');
    }

    // ---- tucak (od avana): drzi ga za tanak kraj, debela glava sa gvozdenim okovima je gore (toljaga)
    const pestle = m.part('pestle', { parent: 'handR', size: [7, 38, 7], pivot: [3.5, 5, 3.5], at: [6, 9, 6] });
    pestle.cylinder('y', 3.5, 3.5, 1.3, 0, 30, 'wood').cylinder('y', 3.5, 3.5, 3.2, 30, 37, 'wood');
    pestle.cylinder('y', 3.5, 3.5, 2.4, 28, 29, 'wood').cylinder('y', 3.5, 3.5, 3.4, 31, 31, 'iron');
    pestle.cylinder('y', 3.5, 3.5, 3.4, 36, 36, 'iron').cylinder('y', 3.5, 3.5, 1.8, 0, 1, 'woodD');
    pestle.box(3, 30, 0, 3, 37, 0, 'woodD').box(0, 32, 3, 0, 35, 3, 'woodL').box(3, 2, 3, 3, 27, 3, 'woodD');
    pestle.cylinder('y', 3.5, 3.5, 3, 37, 37, 'woodL').cylinder('y', 3.5, 3.5, 1.8, 9, 9, 'scarf');
    pestle.set(5, 10, 3, 'gold').set(5, 11, 3, 'gold');

    // ---- animacije
    const sway = (a, b) => [
      [0, a],
      [0.5, b],
    ];
    m.anim('idle', {
      dur: 1.8,
      keys: {
        hips: sway({ y: 0 }, { y: -0.6 }),
        torso: sway({ rx: 4 }, { rx: 8 }),
        head: sway({ rx: -6, ry: -10 }, { rx: -2, ry: 10 }),
        nose: [
          [0, { rx: 0 }],
          [0.2, { rx: -8 }],
          [0.3, { rx: 4 }],
          [0.4, { rx: 0 }],
        ],
        jaw: [
          [0, { rx: 0 }],
          [0.6, { rx: 0 }],
          [0.68, { rx: 12 }],
          [0.76, { rx: 0 }],
          [0.84, { rx: 12 }],
          [0.92, { rx: 0 }],
        ],
        shawl: sway({ rx: 6 }, { rx: 12 }),
        broom: sway({ rz: 0 }, { rz: 2 }),
        armL: sway({ rx: -30, rz: -10 }, { rx: -36, rz: -14 }),
        foreL: sway({ rx: -50 }, { rx: -60 }),
        handL: sway({ rx: 20 }, { rx: 40 }),
        armR: sway({ rx: -14, rz: 14 }, { rx: -18, rz: 16 }),
        foreR: sway({ rx: -40 }, { rx: -44 }),
        handR: sway({ rx: 54 }, { rx: 58 }),
        pestle: sway({ rx: 0, rz: -22 }, { rx: -2, rz: -20 }),
      },
    });
    m.anim('walk', {
      dur: 0.8,
      keys: {
        hips: [
          [0, { y: 0, rz: 4 }],
          [0.25, { y: 1.4, rz: 0 }],
          [0.5, { y: 0, rz: -4 }],
          [0.75, { y: 1.4, rz: 0 }],
        ],
        skirt: sway({ rz: -4, rx: 2 }, { rz: 4, rx: 2 }),
        legL: sway({ rx: 26 }, { rx: -26 }),
        legR: sway({ rx: -26 }, { rx: 26 }),
        torso: sway({ rx: 10, ry: 8 }, { rx: 10, ry: -8 }),
        head: [
          [0, { rx: -6, ry: -6 }],
          [0.25, { rx: 2 }],
          [0.5, { rx: -6, ry: 6 }],
          [0.75, { rx: 2 }],
        ],
        nose: sway({ rx: -4 }, { rx: 4 }),
        jaw: sway({ rx: 0 }, { rx: 8 }),
        shawl: sway({ rx: 14, rz: -6 }, { rx: 14, rz: 6 }),
        broom: sway({ rz: -3 }, { rz: 3 }),
        armL: sway({ rx: -40, rz: -12 }, { rx: 0, rz: -12 }),
        foreL: sway({ rx: -50 }, { rx: -30 }),
        handL: sway({ rx: 30 }, { rx: 10 }),
        armR: sway({ rx: -30, rz: 14 }, { rx: 0, rz: 14 }),
        foreR: sway({ rx: -30 }, { rx: -40 }),
        handR: sway({ rx: 50 }, { rx: 50 }),
        pestle: sway({ rx: -6, rz: -20 }, { rx: -20, rz: -20 }),
      },
    });
    // napad: tucak iznad glave pa odozgo na zemlju
    m.anim('attack', {
      dur: 0.85,
      loop: false,
      hit: 0.55,
      keys: {
        torso: [
          [0, { rx: 4 }],
          [0.35, { rx: -14, ry: 14 }],
          [0.55, { rx: 22, ry: -6 }],
          [1, { rx: 4 }],
        ],
        armR: [
          [0, { rx: -14, rz: 14 }],
          [0.35, { rx: -155, rz: 45 }],
          [0.55, { rx: -60, rz: 0 }],
          [0.8, { rx: -55, rz: 4 }],
          [1, { rx: -14, rz: 14 }],
        ],
        foreR: [
          [0, { rx: -40 }],
          [0.35, { rx: -20 }],
          [0.55, { rx: -10 }],
          [1, { rx: -40 }],
        ],
        handR: [
          [0, { rx: 50 }],
          [0.35, { rx: 0 }],
          [0.55, { rx: 70 }],
          [1, { rx: 50 }],
        ],
        armL: [
          [0, { rx: -30, rz: -10 }],
          [0.35, { rx: -50, rz: -28 }],
          [0.55, { rx: 10, rz: -20 }],
          [1, { rx: -30, rz: -10 }],
        ],
        head: [
          [0, { rx: -4 }],
          [0.35, { rx: -16 }],
          [0.55, { rx: 6 }],
          [1, { rx: -4 }],
        ],
        jaw: [
          [0, { rx: 0 }],
          [0.35, { rx: 6 }],
          [0.55, { rx: 24 }],
          [0.8, { rx: 18 }],
          [1, { rx: 0 }],
        ],
        nose: [
          [0, { rx: 0 }],
          [0.55, { rx: 14 }],
          [0.7, { rx: -8 }],
          [1, { rx: 0 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.35, { y: 2 }],
          [0.55, { y: -1.5 }],
          [1, { y: 0 }],
        ],
        shawl: [
          [0, { rx: 6 }],
          [0.55, { rx: 30 }],
          [1, { rx: 6 }],
        ],
      },
    });
    // posebna moc: kletva - obe sake napred, prsti mrdaju, glava napred, kikot (vilica klepece)
    m.anim('cast', {
      dur: 1.4,
      loop: false,
      hit: 0.55,
      keys: {
        armL: [
          [0, { rx: -30, rz: -10 }],
          [0.3, { rx: -120, rz: -55 }],
          [0.85, { rx: -120, rz: -55 }],
          [1, { rx: -30, rz: -10 }],
        ],
        armR: [
          [0, { rx: -14, rz: 14 }],
          [0.3, { rx: -120, rz: 55 }],
          [0.85, { rx: -120, rz: 55 }],
          [1, { rx: -14, rz: 14 }],
        ],
        foreL: [
          [0, { rx: -50 }],
          [0.3, { rx: -10 }],
          [1, { rx: -50 }],
        ],
        foreR: [
          [0, { rx: -40 }],
          [0.3, { rx: -10 }],
          [1, { rx: -40 }],
        ],
        handL: [
          [0, { rx: 20 }],
          [0.3, { rx: -40 }],
          [0.4, { rx: -20, rz: -10 }],
          [0.5, { rx: -45, rz: 10 }],
          [0.6, { rx: -20, rz: -10 }],
          [0.7, { rx: -45, rz: 10 }],
          [1, { rx: 20 }],
        ],
        handR: [
          [0, { rx: 50 }],
          [0.3, { rx: -40 }],
          [0.4, { rx: -45, rz: 10 }],
          [0.5, { rx: -20, rz: -10 }],
          [0.6, { rx: -45, rz: 10 }],
          [0.7, { rx: -20, rz: -10 }],
          [1, { rx: 50 }],
        ],
        torso: [
          [0, { rx: 4 }],
          [0.3, { rx: 14 }],
          [0.85, { rx: 14 }],
          [1, { rx: 4 }],
        ],
        head: [
          [0, { rx: -4 }],
          [0.3, { rx: -18 }],
          [0.85, { rx: -18 }],
          [1, { rx: -4 }],
        ],
        jaw: [
          [0, { rx: 0 }],
          [0.35, { rx: 22 }],
          [0.45, { rx: 4 }],
          [0.55, { rx: 22 }],
          [0.65, { rx: 4 }],
          [0.75, { rx: 22 }],
          [1, { rx: 0 }],
        ],
        nose: [
          [0, { rx: 0 }],
          [0.4, { rx: -10 }],
          [0.6, { rx: 8 }],
          [1, { rx: 0 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.3, { y: 1 }],
          [1, { y: 0 }],
        ],
        shawl: [
          [0, { rx: 6 }],
          [0.4, { rx: 24 }],
          [1, { rx: 6 }],
        ],
      },
    });
  },
);
