// Prodavnica: vesela pijacna tezga sa prugastom tendom, plavim stolnjakom, jabukama, hlebom i napicima u
// bocama, policom pozadi, tablom sa zlatnikom koja se njise i zastavicom na stubu.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc } from '../monsters/kit.js';

export default model(
  'shop',
  {
    voxel: 0.06,
    meta: { name: 'Prodavnica', group: 'props' },
    palette: {
      ...fam('wood', '#9a6a3a', 0.72, 1.25),
      ...fam('plank', '#c08a50', 0.78, 1.2),
      ...fam('red', '#e84a4a', 0.74, 1.2),
      ...fam('cloth', '#3a7ac0', 0.74, 1.3),
      ...fam('gold', '#f2c14e', 0.76, 1.2),
      ...fam('bread', '#d8a050', 0.72, 1.2),
      cream: '#fff2d0',
      apple: '#e83a3a',
      leaf: '#5aa648',
      blue: '#4ac0ff',
      pink: '#ff5aa8',
      green: '#6ee05a',
      glass: '#e8f8ff',
      cork: '#a87a4a',
    },
  },
  m => {
    const s = m.part('stall', { size: [32, 30, 22], pivot: [16, 0, 11], at: [0, 0, 0] });
    // ---- tezga: daske, ploca, stolnjak sa zlatnim rubom
    s.box(3, 0, 12, 28, 9, 18, 'plank');
    for (let x = 3; x <= 28; x += 3) s.box(x, 0, 18, x, 9, 18, 'plankD');
    s.box(2, 10, 11, 29, 10, 19, 'wood').box(2, 10, 19, 29, 10, 19, 'woodL');
    s.box(3, 6, 19, 28, 9, 19, 'cloth').box(3, 6, 19, 28, 6, 19, 'gold');
    for (let x = 4; x <= 27; x += 4) s.set(x, 5, 19, 'cloth');
    // ---- polica pozadi sa teglama
    s.box(3, 0, 2, 28, 16, 3, 'wood').box(3, 6, 4, 28, 6, 5, 'woodL').box(3, 12, 4, 28, 12, 5, 'woodL');
    for (let x = 5; x < 27; x += 3) {
      const c = ['blue', 'pink', 'green', 'gold'][((x / 3) % 4) | 0];
      s.box(x, 7, 4, x + 1, 8, 5, c).set(x, 9, 4, 'cork');
      s.box(x, 13, 4, x + 1, 14, 5, (x / 3) % 2 < 1 ? 'bread' : 'apple');
    }
    // ---- stubovi
    for (const [x, z, h] of [
      [2, 18, 23],
      [28, 18, 23],
      [2, 2, 27],
      [28, 2, 27],
    ])
      s.box(x, 0, z, x + 1, h, z + 1, 'wood').box(x, 0, z, x, h, z, 'woodD');
    // ---- roba na tezgi: sanduce jabuka, napici, hleb, zlatnici
    s.box(4, 11, 13, 10, 12, 17, 'wood')
      .box(5, 13, 14, 9, 13, 16, 'apple')
      .box(6, 14, 15, 8, 14, 15, 'apple')
      .set(7, 15, 15, 'leaf');
    for (const x of [5, 7, 9]) s.set(x, 13, 14, 'red');
    for (const [x, c] of [
      [13, 'blue'],
      [16, 'pink'],
      [19, 'green'],
    ]) {
      s.box(x, 11, 14, x + 1, 13, 15, c)
        .box(x, 14, 14, x + 1, 14, 15, 'glass')
        .set(x, 15, 14, 'cork');
      s.set(x + 1, 13, 15, 'glass');
    }
    s.ellipsoid(24, 12, 15, 3, 1.4, 1.6, 'bread')
      .box(22, 12, 15, 26, 12, 15, 'breadL')
      .box(23, 13, 14, 25, 13, 16, 'breadD');
    s.box(21, 11, 17, 22, 12, 18, 'gold').set(21, 13, 17, 'goldL').box(26, 11, 18, 27, 11, 18, 'gold');
    // ---- prugasta tenda (crveno-krem), nagnuta napred, sa zaobljenim zupcima
    const aw = m.part('awning', { parent: 'stall', size: [32, 9, 22], pivot: [16, 7.5, 1], at: [16, 27, 2] });
    for (let z = 0; z < 22; z++) {
      const y = 8 - Math.floor(z * 0.33);
      for (let x = 0; x < 32; x++) aw.set(x, y, z, Math.floor(x / 4) % 2 ? 'cream' : 'red');
    }
    for (let x = 0; x < 32; x++) if (x % 4 !== 3) aw.set(x, 1, 21, Math.floor(x / 4) % 2 ? 'cream' : 'red');
    aw.paint(0, 0, 0, 31, 8, 0, 'redD', 'red');
    // ---- tabla sa zlatnikom na desnom stubu
    s.box(29, 22, 19, 31, 22, 19, 'wood');
    const sign = m.part('sign', { parent: 'stall', size: [9, 8, 1], pivot: [4.5, 7.5, 0.5], at: [30.5, 22, 20] });
    sign
      .box(4, 6, 0, 4, 7, 0, 'gold')
      .box(0, 0, 0, 8, 5, 0, 'plank')
      .box(0, 0, 0, 8, 0, 0, 'plankD')
      .box(0, 5, 0, 8, 5, 0, 'plankL');
    sign.box(3, 1, 0, 5, 4, 0, 'gold').box(4, 2, 0, 4, 3, 0, 'goldD');
    // ---- zastavica na zadnjem stubu
    const pen = m.part('pennant', { parent: 'stall', size: [7, 4, 1], pivot: [0, 3.5, 0.5], at: [3.5, 27, 2.5] });
    pen
      .box(0, 0, 0, 6, 3, 0, 'cloth')
      .box(0, 3, 0, 6, 3, 0, 'clothL')
      .set(6, 0, 0, null)
      .set(5, 0, 0, null)
      .set(6, 1, 0, null);
    pen.box(1, 1, 0, 2, 2, 0, 'gold');

    m.anim('idle', {
      dur: 2.2,
      keys: {
        awning: cyc({ rx: 0 }, { rx: 2 }),
        sign: cyc({ rx: -8 }, { rx: 8 }),
        pennant: cyc({ ry: -18 }, { ry: 12 }, { ry: -8 }, { ry: 18 }),
      },
    });
  },
);
