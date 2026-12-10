// Vampir: bled gospodin u tamnom odelu i plastu sa visokom kragnom i crvenom postavom, zalizana kosa sa
// spicem, crvene oci i ocnjaci. Ukoceno poskakuje sa obe noge; napada ugrizom uz rasirene ruke.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, addAnims } from './kit.js';

const ANIMS = {
  idle: {
    dur: 1.6,
    keys: {
      hips: cyc({ y: 0 }, { y: -0.4 }),
      torso: cyc({ rx: 2 }, { rx: 5 }),
      head: cyc({ rx: 6, ry: -10 }, { rx: 4, ry: 10 }),
      armL: cyc({ rx: -40, rz: -10 }, { rx: -46, rz: -14 }),
      armR: cyc({ rx: -46, rz: 14 }, { rx: -40, rz: 10 }),
      cape: cyc({ rx: -4 }, { rx: -9 }),
    },
  },
  // ukocen skok: noge zajedno, telo pravo, plast leprsa kad padne
  walk: {
    dur: 0.52,
    keys: {
      hips: [
        [0, { y: 0 }],
        [0.15, { y: -0.8 }],
        [0.5, { y: 4 }],
        [0.85, { y: 0.4 }],
      ],
      legL: cyc({ rx: 0 }, { rx: 8 }),
      legR: cyc({ rx: 0 }, { rx: 8 }),
      torso: cyc({ rx: 6 }, { rx: 2 }),
      armL: cyc({ rx: -78, rz: -6 }, { rx: -86, rz: -6 }),
      armR: cyc({ rx: -78, rz: 6 }, { rx: -86, rz: 6 }),
      cape: [
        [0, { rx: -30 }],
        [0.5, { rx: -8 }],
        [0.85, { rx: -38 }],
      ],
      head: cyc({ rx: 4 }, { rx: -2 }),
    },
  },
  attack: {
    dur: 0.7,
    loop: false,
    hit: 0.55,
    keys: {
      hips: [
        [0, { y: 0, z: 0 }],
        [0.35, { y: 1.5, z: -1 }],
        [0.55, { y: 0, z: 3 }],
        [1, { y: 0, z: 0 }],
      ],
      torso: [
        [0, { rx: 3 }],
        [0.35, { rx: -10 }],
        [0.55, { rx: 32 }],
        [1, { rx: 3 }],
      ],
      head: [
        [0, { rx: 4 }],
        [0.35, { rx: -22 }],
        [0.55, { rx: 14 }],
        [1, { rx: 4 }],
      ],
      armL: [
        [0, { rx: -40 }],
        [0.35, { rx: -120, rz: -70 }],
        [0.55, { rx: -70, rz: 10 }],
        [1, { rx: -40 }],
      ],
      armR: [
        [0, { rx: -40 }],
        [0.35, { rx: -120, rz: 70 }],
        [0.55, { rx: -70, rz: -10 }],
        [1, { rx: -40 }],
      ],
      cape: [
        [0, { rx: -6 }],
        [0.35, { rx: -50 }],
        [0.55, { rx: -20 }],
        [1, { rx: -6 }],
      ],
    },
  },
};

export default model(
  'vampir',
  {
    voxel: 0.05,
    meta: { name: 'Vampir', group: 'monsters' },
    palette: {
      ...fam('skin', '#dfe3f0', 0.78, 1.15),
      ...fam('hair', '#22203a', 0.7, 1.35),
      ...fam('cloak', '#2e2446', 0.7, 1.4),
      ...fam('lining', '#c2223e', 0.72, 1.25),
      ...fam('suit', '#3d3756', 0.72, 1.3),
      shirt: '#f4f2f8',
      eye: '#ff2f48',
      eyeL: '#ffb0b8',
      mouth: '#3a0a18',
      fang: '#ffffff',
      gold: '#f2c14e',
      goldD: '#c8952e',
      shoe: '#17141f',
    },
  },
  m => {
    // ---- kukovi i ukocene noge u pantalonama sa siljatim cipelama
    const hips = m.part('hips', { size: [10, 4, 7], pivot: [5, 0, 3.5], at: [0, 9, 0] });
    hips.box(1, 0, 1, 8, 3, 5, 'suit').box(1, 3, 1, 8, 3, 5, 'suitD');
    for (const side of [-1, 1]) {
      const leg = m.part(side < 0 ? 'legL' : 'legR', {
        parent: 'hips',
        size: [4, 9, 7],
        pivot: [2, 9, 3],
        at: [5 + side * 2, 0, 3.5],
      });
      leg.box(0, 2, 1, 3, 8, 4, 'suit').box(side < 0 ? 0 : 3, 2, 1, side < 0 ? 0 : 3, 8, 4, 'suitD');
      leg.box(1, 3, 4, 2, 8, 4, 'suitL'); // pegla na nogavici
      leg.box(0, 0, 0, 3, 1, 5, 'shoe').box(1, 0, 6, 2, 0, 6, 'shoe').box(1, 1, 3, 2, 1, 5, 'hairL');
    }
    // ---- trup: odelo, bela kosulja, crvena masna, zlatni medaljon
    const torso = m.part('torso', { parent: 'hips', size: [12, 9, 8], pivot: [6, 0, 4], at: [5, 3.5, 3.5] });
    torso.box(1, 0, 1, 10, 8, 6, 'suit').box(0, 6, 1, 11, 8, 6, 'suit').box(1, 8, 1, 10, 8, 6, 'suitL');
    torso.box(4, 2, 7, 7, 8, 7, 'shirt').box(3, 4, 7, 3, 8, 7, 'cloakL').box(8, 4, 7, 8, 8, 7, 'cloakL'); // revere
    torso.box(4, 7, 7, 7, 7, 7, 'lining').box(5, 7, 7, 6, 7, 7, 'liningD');
    torso.box(5, 4, 7, 6, 5, 7, 'gold').set(5, 5, 7, 'goldD').set(6, 4, 7, 'lining');
    torso.paint(1, 0, 1, 10, 0, 6, 'suitD');
    // ---- plast sa visokom kragnom (crvena postava se vidi spreda i u kragni)
    const cape = m.part('cape', { parent: 'torso', size: [20, 31, 4], pivot: [10, 19, 3], at: [6, 8, 1] });
    for (let y = 0; y <= 19; y++) {
      const half = 7 + Math.round((19 - y) * 0.12);
      cape.box(10 - half, y, 1, 9 + half, y, 1, 'cloak').box(10 - half, y, 2, 9 + half, y, 2, 'lining');
    }
    for (let x = 0; x < 20; x += 3) cape.box(x, 0, 0, x, 1, 2, null); // zubcast rub kao krila slepog misa
    cape.paint(0, 2, 0, 19, 2, 2, 'cloakL', 'cloak');
    // kragna: dve polovine pored glave koje se sire navise, spojene iza potiljka
    for (let y = 19; y <= 30; y++) {
      const out = Math.round((y - 19) * 0.5);
      cape.box(3 - out, y, 2, 5, y, 2, 'cloak').box(14, y, 2, 16 + out, y, 2, 'cloak');
      cape.box(3 - out, y, 3, 5, y, 3, 'lining').box(14, y, 3, 16 + out, y, 3, 'lining');
    }
    cape.box(5, 19, 1, 14, 27, 1, 'cloak');
    cape.paint(0, 29, 0, 19, 30, 3, 'cloakL', 'cloak');
    // ---- glava: bledo lice, zalizana kosa sa spicem, siljate usi, crvene oci, ocnjaci
    const head = m.part('head', { parent: 'torso', size: [10, 10, 9], pivot: [5, 0, 4.5], at: [6, 8.5, 4] });
    head.box(1, 1, 1, 8, 7, 8, 'skin').box(2, 0, 2, 7, 0, 7, 'skinD').box(3, 0, 8, 6, 0, 8, 'skin');
    head.paint(8, 0, 1, 8, 7, 8, 'skinD');
    head.box(0, 7, 0, 9, 9, 7, 'hair').box(0, 8, 8, 9, 9, 8, 'hair').box(0, 2, 0, 9, 7, 2, 'hair');
    head.box(2, 9, 2, 3, 9, 6, 'hairL'); // sjaj zalizane kose
    head.box(0, 4, 3, 0, 7, 5, 'hair').box(9, 4, 3, 9, 7, 5, 'hair');
    head
      .box(0, 7, 8, 1, 7, 8, 'hair')
      .box(8, 7, 8, 9, 7, 8, 'hair')
      .box(3, 7, 8, 6, 7, 8, 'hair')
      .box(4, 6, 8, 5, 6, 8, 'hair'); // spic
    head.box(0, 3, 4, 0, 5, 5, 'skin').set(0, 6, 4, 'skin').box(9, 3, 4, 9, 5, 5, 'skin').set(9, 6, 4, 'skin');
    head.box(2, 4, 8, 3, 4, 8, 'eye').box(6, 4, 8, 7, 4, 8, 'eye').set(2, 4, 8, 'eyeL').set(7, 4, 8, 'eyeL');
    head
      .set(1, 6, 8, 'hairD')
      .set(2, 5, 8, 'hairD')
      .set(3, 5, 8, 'hairD')
      .set(8, 6, 8, 'hairD')
      .set(7, 5, 8, 'hairD')
      .set(6, 5, 8, 'hairD');
    head.box(3, 2, 8, 6, 2, 8, 'mouth').set(3, 1, 8, 'fang').set(6, 1, 8, 'fang').set(4, 3, 8, 'skinD');
    // ---- ruke: rukavi odela, bela manzetna, bleda saka sa dugim noktima
    for (const side of [-1, 1]) {
      const arm = m.part(side < 0 ? 'armL' : 'armR', {
        parent: 'torso',
        size: [4, 12, 4],
        pivot: [2, 11, 2],
        at: [6 + side * 7, 8, 4],
      });
      arm.box(0, 4, 0, 3, 11, 3, 'suit').box(side < 0 ? 0 : 3, 4, 0, side < 0 ? 0 : 3, 11, 3, 'suitD');
      arm.box(0, 3, 0, 3, 3, 3, 'shirt').box(0, 1, 0, 3, 2, 3, 'skin');
      for (const x of [0, 1, 2, 3]) arm.set(x, 0, 3, 'skinD');
    }
    addAnims(m, ANIMS);

    // ---- horda: plast i kragna su deo trupa
    m.lod('horde', { voxel: 0.1 }, l => {
      l.part('hips', { size: [1, 1, 1], pivot: [0.5, 0, 0.5], at: [0, 5, 0] });
      // noge skacu zajedno, pa su u hordi jedan deo
      l.part('legL', { parent: 'hips', size: [4, 5, 3], pivot: [2, 5, 1.5], at: [0.5, 0, 0.5] })
        .box(0, 1, 0, 3, 4, 1, 'suit')
        .box(0, 0, 0, 3, 0, 1, 'shoe');
      const t = l.part('torso', { parent: 'hips', size: [9, 12, 3], pivot: [4.5, 4, 1.5], at: [0.5, 0, 0.5] });
      t.box(1, 0, 0, 7, 8, 0, 'cloak').paint(1, 0, 0, 1, 8, 0, 'lining').paint(7, 0, 0, 7, 8, 0, 'lining');
      t.box(2, 4, 1, 6, 8, 2, 'suit').paint(4, 5, 2, 4, 8, 2, 'shirt').set(4, 8, 2, 'lining');
      t.box(0, 9, 0, 1, 11, 0, 'lining').box(7, 9, 0, 8, 11, 0, 'lining');
      const h = l.part('head', { parent: 'torso', size: [5, 4, 4], pivot: [2.5, 0, 2], at: [4.5, 9, 1.5] });
      h.box(0, 0, 0, 4, 3, 3, 'skin')
        .paint(0, 3, 0, 4, 3, 3, 'hair')
        .paint(0, 1, 0, 4, 2, 0, 'hair')
        .set(2, 2, 3, 'hair');
      h.set(1, 2, 3, 'eye').set(3, 2, 3, 'eye').set(1, 0, 3, 'fang').set(3, 0, 3, 'fang').set(2, 0, 3, 'mouth');
      for (const side of [-1, 1])
        l.part(side < 0 ? 'armL' : 'armR', {
          parent: 'torso',
          size: [1, 5, 2],
          pivot: [0.5, 4.5, 1],
          at: [4.5 + side * 3, 8.5, 1.5],
        })
          .box(0, 1, 0, 0, 4, 1, 'suit')
          .box(0, 0, 0, 0, 0, 1, 'skin');
      addAnims(l, ANIMS, 0.5);
    });
  },
);
