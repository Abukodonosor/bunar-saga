// Musa Kesedzija: ogroman hajduk sa drumova (boss 1. poglavlja). Turban sa crvenim fesom, ogromni brkovi i crna
// brada (vilica se otvara kad rice), prsluk sa krznom preko maljavih grudi, crveni pojas pun nozeva i zlatna kopca
// sa tri srca (u predanju ima tri srca), pocepana kabanica i ogromna krivа sablja u desnoj ruci. ~60 voxela.
import { model } from '../../../engine/voxel/builder.js';
import { tones, ragBottom } from './kit.js';

export default model(
  'musa',
  {
    voxel: 0.065,
    meta: { name: 'Musa Kesedžija', group: 'bosses' },
    palette: {
      ...tones({
        skin: '#d08a5c',
        hair: '#2a1c18',
        pants: '#3b4a8c',
        vest: '#3f7a46',
        fur: '#8a5a34',
        sash: '#d23a2e',
        gold: '#f2c14e',
        shirt: '#f1e6cf',
        cloak: '#7a5a3c',
        boot: '#6a3e22',
        steel: '#b9c4cf',
        wood: '#6b4a2b',
        fez: '#c0302a',
        wrap: '#f4ecd8',
        cloth: '#e3cfa0',
      }),
      eye: '#1b1420',
      white: '#ffffff',
      heart: '#ff3a5a',
      mouth: '#5a1a1e',
      tooth: '#fff8e8',
      blush: '#e0705a',
    },
  },
  m => {
    // ---- kukovi (koren): sirok struk sa salvarama
    const hips = m.part('hips', { size: [24, 6, 14], pivot: [12, 0, 7], at: [0, 18, 0] });
    hips.box(2, 0, 2, 21, 5, 11, 'pants').box(2, 0, 2, 21, 0, 11, 'pantsD');

    // ---- noge: siroke salvare, obojci (platnene trake) i opanci sa podvrnutim vrhom
    for (const side of [-1, 1]) {
      const leg = m.part(side < 0 ? 'legL' : 'legR', {
        parent: 'hips',
        size: [11, 19, 13],
        pivot: [5.5, 18.5, 6],
        at: [12 + side * 6, 0.5, 7],
      });
      leg.ellipsoid(5.5, 13, 6, 5.5, 7.5, 5.6, 'pants');
      leg.box(1, 12, 1, 9, 18, 11, 'pants');
      leg.paint(0, 6, 0, 2, 18, 12, 'pantsD').paint(8, 6, 0, 10, 18, 12, 'pantsD');
      leg.paint(3, 13, 11, 7, 18, 12, 'pantsL', 'pants');
      // obojci
      leg.box(2, 4, 2, 8, 8, 9, 'cloth');
      for (let y = 4; y <= 8; y += 2) leg.paint(2, y, 0, 8, y, 12, 'clothD', 'cloth');
      // opanak
      leg.box(1, 0, 1, 9, 3, 11, 'boot').box(1, 0, 1, 9, 0, 11, 'bootK').box(2, 3, 2, 8, 3, 10, 'bootL');
      leg.box(4, 2, 12, 6, 4, 12, 'boot').box(4, 4, 11, 6, 5, 11, 'bootL'); // podvrnut kljun
      leg.box(1, 1, 1, 1, 2, 11, 'bootD').box(9, 1, 1, 9, 2, 11, 'bootD');
    }

    // ---- trup: bacvaste grudi, prsluk sa krznom, maljave grudi, pojas sa nozevima
    const torso = m.part('torso', { parent: 'hips', size: [30, 21, 21], pivot: [15, 0, 9], at: [12, 5, 7] });
    torso.ellipsoid(15, 10, 9.5, 14, 11.5, 8.6, 'vest');
    torso.box(2, 13, 3, 27, 19, 15, 'vest'); // ramena
    torso.box(3, 0, 2, 26, 5, 17, 'vest');
    // grudi: prsluk je otvoren napred
    torso.paint(10, 6, 13, 19, 20, 20, 'skin');
    torso.paint(9, 6, 13, 9, 20, 20, 'fur').paint(20, 6, 13, 20, 20, 20, 'fur');
    // grudni misici (senka po sredini i ispod) i cuperak dlaka
    torso.paint(14, 8, 13, 15, 19, 20, 'skinD', 'skin').paint(10, 8, 13, 19, 9, 20, 'skinD', 'skin');
    torso.paint(11, 16, 13, 18, 19, 20, 'skinL', 'skin');
    for (const [x, y] of [
      [13, 12],
      [16, 12],
      [14, 11],
      [15, 13],
      [13, 14],
      [16, 15],
      [14, 16],
    ])
      torso.paint(x, y, 13, x, y, 20, 'hair');
    // senke i odsjaji prsluka
    torso.paint(0, 0, 0, 3, 20, 20, 'vestD', 'vest').paint(26, 0, 0, 29, 20, 20, 'vestD', 'vest');
    torso.paint(4, 19, 0, 25, 20, 20, 'vestL', 'vest');
    for (let x = 4; x <= 25; x += 5) torso.paint(x, 6, 0, x, 18, 6, 'vestD', 'vest');
    // pojas (crveni), sa prugama
    torso.box(2, 0, 1, 27, 5, 18, 'sash');
    torso.paint(2, 0, 0, 27, 0, 20, 'sashD').paint(2, 5, 0, 27, 5, 20, 'sashD').paint(2, 2, 0, 27, 3, 20, 'sashL');
    // kopca sa tri srca
    torso.box(11, 0, 19, 18, 5, 19, 'gold').box(12, 1, 19, 17, 4, 19, 'goldD');
    for (const x of [12, 14, 16]) torso.box(x, 2, 20, x + 1, 3, 20, 'heart').set(x, 3, 20, 'white');
    // nozevi zadenuti za pojas (drske strce gore)
    for (const [x, lean] of [
      [4, -1],
      [7, 0],
      [22, 0],
      [25, 1],
    ]) {
      torso.box(x, 4, 19, x + 1, 4, 19, 'gold'); // balcak
      torso.box(x, 5, 19, x, 8, 19, 'wood').set(x + lean, 9, 19, 'gold');
      torso.box(x, 0, 19, x + 1, 3, 19, 'steelD');
    }
    // remen preko grudi
    for (let t = 0; t <= 18; t++) torso.paint(5 + t, 19 - t, 0, 6 + t, 19 - t, 20, 'boot', 'vest');
    for (let t = 0; t <= 18; t++) torso.paint(5 + t, 19 - t, 0, 6 + t, 19 - t, 20, 'boot', 'skin');
    torso.paint(14, 10, 0, 15, 10, 20, 'gold', 'boot');

    // ---- kabanica: visi sa ramena, pocepan rub i rupe
    const cloak = m.part('cloak', { parent: 'torso', size: [26, 32, 2], pivot: [13, 31, 1], at: [15, 19.5, 1] });
    cloak.box(0, 0, 0, 25, 31, 1, 'cloak');
    for (let x = 2; x < 26; x += 4) cloak.box(x, 0, 0, x, 29, 0, 'cloakD');
    cloak.box(0, 0, 0, 0, 31, 1, 'cloakK').box(25, 0, 0, 25, 31, 1, 'cloakK');
    cloak.box(1, 28, 0, 24, 31, 1, 'cloakL');
    ragBottom(cloak, 6, 7);
    for (const [x, y] of [
      [6, 12],
      [18, 17],
      [12, 6],
    ])
      cloak.box(x, y, 0, x + 1, y + 1, 1, null).box(x - 1, y - 1, 0, x + 2, y - 1, 0, 'cloakK');
    // ---- glava: krupna, uvucena u ramena; lice gleda napred (+z)
    const head = m.part('head', { parent: 'torso', size: [22, 16, 17], pivot: [11, 0, 8], at: [15, 18.5, 11.5] });
    head.ellipsoid(11, 9, 8, 8, 7, 7.2, 'skin').box(4, 3, 2, 17, 12, 13, 'skin');
    head.box(4, 3, 2, 17, 3, 13, 'skinD');
    head.paint(4, 3, 2, 4, 14, 13, 'skinD').paint(17, 3, 2, 17, 14, 13, 'skinD');
    // kosa pozadi
    head.box(3, 6, 1, 18, 14, 6, 'hair').box(5, 12, 9, 16, 14, 13, 'skin');
    // usta: zubi i tamno grlo (vidi se kad vilica padne)
    head.box(7, 3, 9, 14, 3, 13, 'mouth').box(7, 3, 14, 14, 3, 14, 'tooth');
    head.set(9, 3, 14, 'mouth').set(12, 3, 14, 'mouth');
    // oci: male, ljute, sa svetlom tackom
    head.box(6, 8, 14, 8, 9, 14, 'white').box(13, 8, 14, 15, 9, 14, 'white');
    head.box(7, 8, 14, 8, 9, 14, 'eye').box(13, 8, 14, 14, 9, 14, 'eye');
    // jedna debela obrva, spustena u sredini (namrgoden)
    head.box(5, 11, 14, 16, 12, 15, 'hair').box(9, 10, 15, 12, 11, 15, 'hair');
    head.box(5, 12, 14, 6, 13, 14, 'hair').box(15, 12, 14, 16, 13, 14, 'hair');
    // veliki krompirast nos
    head.ellipsoid(11, 7, 15, 2, 2.2, 1.8, 'blush').box(10, 6, 16, 11, 7, 16, 'skinL');
    head.box(5, 6, 14, 6, 7, 14, 'blush').box(15, 6, 14, 16, 7, 14, 'blush');
    // ogromni brkovi, zavrnuti na krajevima
    head.box(4, 4, 15, 17, 5, 15, 'hair').box(6, 5, 16, 15, 5, 16, 'hairL');
    head.box(1, 5, 14, 4, 5, 15, 'hair').box(17, 5, 14, 20, 5, 15, 'hair');
    head.box(0, 6, 14, 1, 8, 15, 'hair').box(20, 6, 14, 21, 8, 15, 'hair');
    head.set(1, 8, 14, 'hairL').set(20, 8, 14, 'hairL');
    // usi sa zlatnom minđušom
    head.box(3, 7, 7, 3, 9, 9, 'skinD').box(18, 7, 7, 18, 9, 9, 'skinD');
    head.box(2, 5, 8, 2, 6, 8, 'gold');

    // vilica sa bradom (otvara se kad rice)
    const jaw = m.part('jaw', { parent: 'head', size: [20, 13, 17], pivot: [10, 11, 3], at: [11, 3, 4] });
    jaw.box(4, 8, 2, 15, 10, 12, 'skin');
    // brada: siroka i okrugla, spusta se na grudi u siljak, sa par tamnijih pramenova
    jaw.ellipsoid(10, 5, 9.5, 7.6, 5.5, 5.6, 'hair').box(2, 6, 4, 17, 11, 12, 'hair');
    jaw.box(3, 8, 13, 16, 9, 14, 'hair').box(7, 9, 13, 12, 10, 13, null).box(6, 10, 13, 13, 10, 13, 'tooth');
    jaw.ellipsoid(10, 1.5, 11, 4, 3, 3.6, 'hair').box(9, 0, 12, 10, 0, 13, 'hair');
    for (const x of [5, 9, 12, 15]) jaw.paint(x, 1, 13, x, 7, 16, 'hairK');
    jaw.paint(5, 9, 14, 14, 9, 16, 'hairL');

    // turban sa fesom i kitom
    const turban = m.part('turban', { parent: 'head', size: [22, 10, 20], pivot: [11, 0, 10], at: [11, 13, 7.5] });
    turban.ellipsoid(11, 2.5, 10, 9.5, 3.2, 8.6, 'wrap').cylinder('y', 11, 10, 8, 0, 2, 'wrap');
    for (let x = 2; x <= 20; x += 3) turban.paint(x, 0, 0, x + 1, 1, 19, 'wrapD');
    turban.paint(0, 4, 0, 21, 5, 19, 'wrapL');
    turban.cylinder('y', 11, 10, 5.5, 3, 6, 'fez').cylinder('y', 11, 10, 4.5, 7, 7, 'fezD');
    turban.cylinder('y', 11, 10, 5.5, 3, 3, 'fezD');
    turban.box(10, 8, 9, 11, 8, 10, 'gold').box(16, 4, 9, 16, 7, 9, 'gold').box(15, 2, 8, 17, 3, 10, 'gold');
    turban.box(9, 2, 18, 12, 4, 19, 'gold').set(10, 3, 19, 'heart'); // kopca napred

    // ---- ruke: rame + nadlaktica (rukav kosulje), podlaktica (gola, ogromna) i pesnica
    for (const side of [-1, 1]) {
      const R = side > 0;
      const arm = m.part(R ? 'armR' : 'armL', {
        parent: 'torso',
        size: [11, 13, 11],
        pivot: [5.5, 11, 5.5],
        at: [15 + side * 16, 17, 9.5],
      });
      arm.ellipsoid(5.5, 6, 5.5, 4.8, 7, 4.8, 'shirt');
      arm.ellipsoid(5.5, 10.5, 5.5, 5.5, 3.5, 5.5, 'fur'); // krzno na ramenu
      arm.paint(R ? 9 : 0, 0, 0, R ? 10 : 1, 9, 10, 'shirtD', 'shirt');
      arm.paint(0, 12, 0, 10, 12, 10, 'furL', 'fur');
      const fore = m.part(R ? 'foreR' : 'foreL', {
        parent: R ? 'armR' : 'armL',
        size: [11, 15, 11],
        pivot: [5.5, 14, 5.5],
        at: [5.5, 2, 5.5],
      });
      fore.ellipsoid(5.5, 9.5, 5.5, 4.6, 5.5, 4.6, 'skin').box(2, 12, 2, 8, 14, 8, 'shirtD'); // zavrnut rukav
      fore.paint(R ? 9 : 0, 4, 0, R ? 10 : 1, 13, 10, 'skinD', 'skin');
      fore.box(1, 6, 1, 9, 8, 9, 'boot').box(1, 7, 1, 9, 7, 9, 'gold'); // kozni stitnik
      // pesnica
      fore.box(1, 0, 1, 9, 5, 9, 'skin').box(1, 0, 1, 9, 0, 9, 'skinD');
      fore.box(2, 1, 10, 8, 4, 10, 'skin');
      for (let x = 2; x <= 8; x += 2) fore.box(x, 1, 10, x, 4, 10, 'skinD');
    }

    // ---- sablja (krivа, siroka pri vrhu) u desnoj pesnici, sečivo napred (+z)
    const saber = m.part('saber', { parent: 'foreR', size: [6, 14, 40], pivot: [3, 3, 4], at: [5.5, 3, 5.5] });
    saber.box(2, 2, 0, 3, 4, 7, 'wood').box(2, 2, 0, 3, 4, 0, 'gold').box(1, 1, 0, 4, 5, 0, 'gold');
    for (let z = 1; z <= 7; z += 2) saber.box(2, 2, z, 3, 4, z, 'woodD');
    saber.box(0, 1, 8, 5, 5, 8, 'gold').box(1, 5, 8, 4, 6, 8, 'goldL'); // stitnik
    for (let z = 9; z <= 39; z++) {
      const u = (z - 9) / 30,
        lift = Math.round(u * u * 7),
        wide = z > 30 ? 5 : 4,
        top = Math.min(13, 2 + lift + wide - (z > 36 ? z - 36 : 0));
      const bot = 2 + lift;
      if (top < bot) continue;
      saber.box(2, bot, z, 3, top, z, 'steel');
      saber.box(2, bot, z, 3, bot, z, 'steelL'); // ostrica (dole)
      saber.box(2, top, z, 3, top, z, 'steelD'); // hrbat
    }
    saber.box(2, 3, 10, 3, 3, 26, 'steelK'); // zleb

    // ---- animacije
    m.anim('idle', {
      dur: 2,
      keys: {
        hips: [
          [0, { y: 0 }],
          [0.5, { y: -0.8 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.5, { rx: 3 }],
        ],
        head: [
          [0, { ry: -6, rx: 0 }],
          [0.5, { ry: 6, rx: -3 }],
        ],
        jaw: [
          [0, { rx: 0 }],
          [0.5, { rx: 6 }],
        ],
        turban: [
          [0, { rz: 0 }],
          [0.5, { rz: 3 }],
        ],
        armL: [
          [0, { rx: 4, rz: -10 }],
          [0.5, { rx: -2, rz: -13 }],
        ],
        foreL: [
          [0, { rx: -20 }],
          [0.5, { rx: -26 }],
        ],
        armR: [
          [0, { rx: -6, rz: 10 }],
          [0.5, { rx: -10, rz: 12 }],
        ],
        foreR: [
          [0, { rx: -30 }],
          [0.5, { rx: -36 }],
        ],
        saber: [
          [0, { rx: 70, ry: 14 }],
          [0.5, { rx: 74, ry: 18 }],
        ],
        cloak: [
          [0, { rx: 4 }],
          [0.5, { rx: 8 }],
        ],
      },
    });
    m.anim('walk', {
      dur: 0.9,
      keys: {
        hips: [
          [0, { y: 0, rz: 3 }],
          [0.25, { y: 1.5, rz: 0 }],
          [0.5, { y: 0, rz: -3 }],
          [0.75, { y: 1.5, rz: 0 }],
        ],
        legL: [
          [0, { rx: 28 }],
          [0.5, { rx: -28 }],
        ],
        legR: [
          [0, { rx: -28 }],
          [0.5, { rx: 28 }],
        ],
        torso: [
          [0, { ry: 8, rx: 6, rz: -3 }],
          [0.5, { ry: -8, rx: 6, rz: 3 }],
        ],
        head: [
          [0, { ry: -6 }],
          [0.5, { ry: 6 }],
        ],
        armL: [
          [0, { rx: -28, rz: -10 }],
          [0.5, { rx: 26, rz: -10 }],
        ],
        foreL: [
          [0, { rx: -30 }],
          [0.5, { rx: -10 }],
        ],
        armR: [
          [0, { rx: 16, rz: 10 }],
          [0.5, { rx: -24, rz: 10 }],
        ],
        foreR: [
          [0, { rx: -30 }],
          [0.5, { rx: -45 }],
        ],
        saber: [
          [0, { rx: 70, ry: 14 }],
          [0.5, { rx: 76, ry: 14 }],
        ],
        cloak: [
          [0, { rx: 14 }],
          [0.25, { rx: 22 }],
          [0.5, { rx: 14 }],
          [0.75, { rx: 22 }],
        ],
        jaw: [
          [0, { rx: 2 }],
          [0.25, { rx: 5 }],
        ],
      },
    });
    // napad: zamah sabljom preko glave pa dijagonalno dole
    m.anim('attack', {
      dur: 0.9,
      loop: false,
      hit: 0.55,
      keys: {
        torso: [
          [0, { rx: 0, ry: 0 }],
          [0.35, { rx: -14, ry: 28 }],
          [0.55, { rx: 22, ry: -20 }],
          [0.75, { rx: 16, ry: -16 }],
          [1, { rx: 0, ry: 0 }],
        ],
        armR: [
          [0, { rx: -6, rz: 10 }],
          [0.35, { rx: -150, rz: 55 }],
          [0.55, { rx: -40, rz: -10 }],
          [0.75, { rx: -30, rz: -8 }],
          [1, { rx: -6, rz: 10 }],
        ],
        foreR: [
          [0, { rx: -30 }],
          [0.35, { rx: -30 }],
          [0.55, { rx: -10 }],
          [1, { rx: -30 }],
        ],
        saber: [
          [0, { rx: 70, ry: 14 }],
          [0.35, { rx: 60, ry: 0 }],
          [0.55, { rx: 50, ry: 0 }],
          [0.75, { rx: 55, ry: 0 }],
          [1, { rx: 70, ry: 14 }],
        ],
        armL: [
          [0, { rx: 0, rz: -10 }],
          [0.35, { rx: -50, rz: -40 }],
          [0.55, { rx: 30, rz: -20 }],
          [1, { rx: 0, rz: -10 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.35, { rx: -8 }],
          [0.55, { rx: 10 }],
          [1, { rx: 0 }],
        ],
        jaw: [
          [0, { rx: 0 }],
          [0.35, { rx: 4 }],
          [0.55, { rx: 24 }],
          [0.8, { rx: 20 }],
          [1, { rx: 0 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.35, { y: 1.5 }],
          [0.55, { y: -2 }],
          [1, { y: 0 }],
        ],
        legL: [
          [0.35, { rx: -12 }],
          [0.55, { rx: -28 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0.35, { rx: 10 }],
          [0.55, { rx: 22 }],
          [1, { rx: 0 }],
        ],
        cloak: [
          [0, { rx: 6 }],
          [0.55, { rx: 40 }],
          [1, { rx: 6 }],
        ],
      },
    });
    // posebna moc: "tri srca" - lupa se u grudi i rice (jaca, poziva hajduke)
    m.anim('cast', {
      dur: 1.3,
      loop: false,
      hit: 0.6,
      keys: {
        armL: [
          [0, { rx: 0, rz: -10 }],
          [0.15, { rx: -70, rz: 30 }],
          [0.3, { rx: -50, rz: 20 }],
          [0.45, { rx: -70, rz: 30 }],
          [0.6, { rx: -150, rz: -40 }],
          [0.85, { rx: -150, rz: -40 }],
          [1, { rx: 0, rz: -10 }],
        ],
        foreL: [
          [0, { rx: -20 }],
          [0.15, { rx: -90 }],
          [0.45, { rx: -90 }],
          [0.6, { rx: -10 }],
          [1, { rx: -20 }],
        ],
        armR: [
          [0, { rx: -6, rz: 10 }],
          [0.6, { rx: -150, rz: 40 }],
          [0.85, { rx: -150, rz: 40 }],
          [1, { rx: -6, rz: 10 }],
        ],
        foreR: [
          [0, { rx: -30 }],
          [0.6, { rx: -20 }],
          [1, { rx: -30 }],
        ],
        saber: [
          [0, { rx: 70, ry: 14 }],
          [0.6, { rx: 110, ry: 0 }],
          [0.85, { rx: 110, ry: 0 }],
          [1, { rx: 70, ry: 14 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.15, { rx: 6 }],
          [0.3, { rx: -4 }],
          [0.45, { rx: 6 }],
          [0.6, { rx: -16 }],
          [0.85, { rx: -14 }],
          [1, { rx: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.6, { rx: -22 }],
          [0.85, { rx: -20 }],
          [1, { rx: 0 }],
        ],
        jaw: [
          [0, { rx: 0 }],
          [0.5, { rx: 4 }],
          [0.6, { rx: 32 }],
          [0.85, { rx: 30 }],
          [1, { rx: 0 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.6, { y: 1 }],
          [0.7, { y: -1.5 }],
          [1, { y: 0 }],
        ],
        cloak: [
          [0, { rx: 4 }],
          [0.6, { rx: 30 }],
          [0.85, { rx: 24 }],
          [1, { rx: 4 }],
        ],
      },
    });
  },
);
