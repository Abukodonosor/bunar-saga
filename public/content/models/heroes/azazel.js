// Azazel, pali: bleda koza, zakrivljeni rogovi, duga crna kosa, tamna krila od opne sa zarkocrvenim rubom,
// okovane narukvice sa lancem i zakrivljeno secivo sa zarnom ostricom. Strasno-smesan, a ne krvav: krupne
// zarke oci, poluosmeh sa jednim ocnjakom.
import { model } from '../../../engine/voxel/builder.js';

export default model(
  'azazel',
  {
    voxel: 0.055,
    meta: { name: 'Azazel', group: 'heroes' },
    palette: {
      skin: '#ece0e8',
      skinD: '#c8b6c8',
      skinL: '#faf4f8',
      blush: '#e6a6b8',
      hair: '#231b2e',
      hairL: '#3d3150',
      hairD: '#140f1c',
      eye: '#2a0f14',
      ember: '#ff5a2e',
      emberL: '#ffb45a',
      emberD: '#b8321e',
      white: '#fff6ee',
      horn: '#4a3c46',
      hornL: '#7a6672',
      hornT: '#d8c6b2',
      robe: '#3a2b4c',
      robeD: '#291e38',
      robeL: '#523f6a',
      plate: '#4c4658',
      plateL: '#6f6880',
      plateD: '#332e3e',
      iron: '#8e8a9c',
      ironL: '#c6c2d2',
      ironD: '#5c586a',
      boot: '#2a2030',
      bootL: '#463852',
      wing: '#4a3462',
      wingL: '#644888',
      wingD: '#33244a',
      bone: '#231a2c',
      steel: '#c7ccd8',
      steelL: '#eef1f7',
      steelD: '#8a90a2',
      grip: '#3a2420',
    },
  },
  m => {
    // ---- kukovi i noge: tamni okovani skornjevi sa zarnim porubom
    const hips = m.part('hips', { size: [11, 3, 7], pivot: [5.5, 0, 3.5], at: [0, 9.5, 0] });
    hips.box(1, 0, 0, 9, 2, 6, 'robeD').box(1, 2, 0, 9, 2, 6, 'plateD');
    for (const side of [-1, 1]) {
      const leg = m.part(side < 0 ? 'legL' : 'legR', {
        parent: 'hips',
        size: [5, 10, 7],
        pivot: [2.5, 10, 3],
        at: [5.5 + side * 2.6, 0.5, 3.5],
      });
      leg.box(0, 4, 1, 4, 9, 5, 'robeD').box(side < 0 ? 0 : 4, 4, 1, side < 0 ? 0 : 4, 9, 5, 'hairD');
      leg.box(0, 0, 0, 4, 4, 6, 'boot').box(0, 0, 0, 4, 0, 6, 'hairD').box(0, 4, 0, 4, 4, 6, 'emberD');
      leg.box(1, 1, 6, 3, 3, 6, 'bootL').set(2, 2, 6, 'plateL'); // stitnik na cevanici
      leg.box(1, 0, 6, 3, 0, 6, 'boot');
    }
    // ---- trup: tamna odora, oklop na grudima sa zarnim znakom, V izrez, pojas sa draguljem
    const torso = m.part('torso', { parent: 'hips', size: [14, 11, 8], pivot: [7, 0, 4], at: [5.5, 2, 3.5] });
    torso.box(1, 0, 0, 12, 10, 7, 'robe');
    torso.box(0, 7, 1, 13, 10, 6, 'robe');
    torso.paint(1, 0, 0, 1, 10, 7, 'robeD', 'robe').paint(12, 0, 0, 12, 10, 7, 'robeD', 'robe');
    torso.box(2, 10, 1, 11, 10, 6, 'robeL');
    torso.box(3, 2, 7, 10, 7, 7, 'plate').box(3, 7, 7, 10, 7, 7, 'plateL').box(3, 2, 7, 3, 7, 7, 'plateD');
    torso.box(6, 8, 7, 7, 10, 7, 'skin').box(5, 9, 7, 8, 10, 7, 'skin').box(6, 7, 7, 7, 7, 7, 'skinD'); // V izrez
    // zarni znak na oklopu (stilizovan plamen)
    for (const [x0, x1, y, c] of [
      [5, 8, 2, 'emberD'],
      [5, 8, 3, 'ember'],
      [5, 7, 4, 'ember'],
      [6, 7, 5, 'ember'],
      [7, 7, 6, 'emberL'],
    ])
      torso.box(x0, y, 7, x1, y, 7, c);
    torso.set(6, 3, 7, 'emberL').set(6, 4, 7, 'emberL').set(4, 5, 7, 'emberD'); // srce plamena i iskra
    torso.box(1, 0, 0, 12, 1, 7, 'plateD').box(1, 1, 7, 12, 1, 7, 'ironD').box(6, 1, 7, 7, 1, 7, 'ember'); // pojas sa zarnom kopcom
    // ---- naramenice sa siljcima (deo trupa, da silueta bude siroka i "pala")
    for (const x of [0, 10]) {
      torso.box(x, 9, 1, x + 3, 11 - 1, 6, 'plate').box(x, 10, 1, x + 3, 10, 6, 'plateL');
      torso.box(x + (x ? 3 : 0), 8, 2, x + (x ? 3 : 0), 10, 5, 'plateD');
    }
    // ---- glava: bleda, zarke oci, kosi obrve, poluosmeh sa ocnjakom; kosa pada niz ledja
    const head = m.part('head', { parent: 'torso', size: [11, 10, 11], pivot: [5.5, 0, 5.5], at: [7, 11, 4] });
    head.box(1, 0, 1, 9, 8, 9, 'skin').box(0, 1, 2, 10, 7, 8, 'skin');
    head.box(1, 0, 1, 9, 0, 9, 'skinD');
    // oci: tamne, sa zarnom zenicom ka sredini i belim odsjajem
    head.box(2, 3, 9, 3, 5, 9, 'eye').box(7, 3, 9, 8, 5, 9, 'eye');
    head.box(3, 3, 9, 3, 4, 9, 'ember').box(7, 3, 9, 7, 4, 9, 'ember');
    head.set(3, 4, 9, 'emberL').set(7, 4, 9, 'emberL').set(2, 5, 9, 'white').set(8, 5, 9, 'white');
    head.box(1, 6, 9, 2, 6, 9, 'hairD').set(3, 5, 9, 'hairD').box(8, 6, 9, 9, 6, 9, 'hairD').set(7, 5, 9, 'hairD'); // kose obrve
    head.box(5, 3, 10, 5, 3, 10, 'skinD'); // nos
    head.box(4, 1, 9, 6, 1, 9, 'hairD').set(7, 2, 9, 'hairD').set(5, 0, 9, 'white'); // poluosmeh i ocnjak
    head.box(0, 3, 4, 0, 5, 5, 'skinD').box(10, 3, 4, 10, 5, 6, 'skinD').set(10, 5, 6, 'skin'); // siljate usi
    head.set(0, 6, 5, 'skinD').set(10, 6, 5, 'skinD');
    // kosa: razdeljak sa strane, pramen preko cela, duga pozadi
    head.box(1, 8, 1, 9, 9, 9, 'hair').box(0, 4, 0, 10, 8, 3, 'hair').box(1, 0, 0, 9, 3, 0, 'hair');
    head.box(0, 6, 4, 0, 8, 7, 'hair').box(10, 6, 7, 10, 8, 8, 'hair');
    head.box(1, 7, 9, 6, 8, 9, 'hair').box(1, 6, 9, 3, 6, 9, 'hair').set(1, 5, 9, 'hair'); // pramen
    head.box(2, 9, 2, 6, 9, 7, 'hairL').box(1, 8, 9, 3, 8, 9, 'hairL').box(0, 8, 1, 0, 8, 3, 'hairL');
    const hairBack = m.part('hairBack', { parent: 'head', size: [9, 9, 3], pivot: [4.5, 8, 2], at: [5.5, 3, 1] });
    hairBack.box(0, 1, 0, 8, 8, 2, 'hair').box(1, 0, 0, 7, 0, 2, 'hair').box(0, 1, 0, 8, 1, 2, 'hairD');
    hairBack.box(2, 3, 0, 2, 8, 0, 'hairL').box(6, 2, 0, 6, 7, 0, 'hairL');
    // rogovi: debeli u korenu, savijaju se napolje pa nagore i tanje ka svetlom vrhu
    for (const side of [-1, 1]) {
      const horn = m.part(side < 0 ? 'hornL' : 'hornR', {
        parent: 'head',
        size: [7, 10, 6],
        pivot: [side < 0 ? 6 : 1, 1, 3],
        at: [5.5 + side * 3.5, 8, 5],
      });
      const X = x => (side < 0 ? 7 - x : x);
      const pts = [
        [1, 1, 3, 1.6, 'horn'],
        [2.2, 1.8, 3, 1.5, 'horn'],
        [3.4, 2.8, 2.7, 1.35, 'hornL'],
        [4.3, 4, 2.4, 1.2, 'hornL'],
        [4.9, 5.3, 2.3, 1.0, 'hornL'],
        [5.2, 6.6, 2.5, 0.85, 'hornT'],
        [5.3, 7.8, 2.9, 0.7, 'hornT'],
        [5.2, 8.9, 3.3, 0.6, 'hornT'],
      ];
      for (const [x, y, z, r, c] of pts) horn.sphere(X(x), y, z, r, c);
      horn.paint(0, 0, 0, 6, 1, 5, 'horn').paint(0, 0, 0, 6, 0, 5, 'hairD', 'horn');
    }
    // ---- krila: kost gore, opna sa nazubljenim donjim rubom, zarni rub
    for (const side of [-1, 1]) {
      const wing = m.part(side < 0 ? 'wingL' : 'wingR', {
        parent: 'torso',
        size: [17, 19, 2],
        pivot: [side < 0 ? 16.5 : 0.5, 9, 1],
        at: [7 + side * 1.5, 8, 0],
      });
      const X = x => (side < 0 ? 16 - x : x);
      for (let x = 0; x <= 16; x++) {
        const top = 9 + Math.round((x * 8) / 16) - (x > 13 ? x - 13 : 0),
          f = x % 4,
          bottom = Math.max(0, Math.round(3 + x * 0.35 - (f === 0 ? 3 : f === 2 ? 0 : 1.5) + (x < 2 ? 3 : 0)));
        wing.box(X(x), bottom, 0, X(x), top - 1, 0, f === 0 ? 'bone' : f === 2 ? 'wing' : 'wingL');
        if (f === 2) wing.box(X(x), bottom + 1, 0, X(x), top - 3, 0, 'wingD');
        wing.set(X(x), bottom, 0, f === 0 ? 'bone' : 'emberD');
        if (f === 0 && x > 0) wing.set(X(x), bottom, 1, 'bone').set(X(x), bottom + 1, 1, 'bone'); // vrh prsta
        wing.box(X(x), top, 0, X(x), top + 1, 1, 'bone'); // gornja kost
      }
      wing.box(X(13), 17, 0, X(13), 18, 1, 'hornT'); // kandzica na pregibu krila
    }
    // ---- ruke: tamni rukavi, okovane narukvice sa karikama lanca
    for (const side of [-1, 1]) {
      const arm = m.part(side < 0 ? 'armL' : 'armR', {
        parent: 'torso',
        size: [4, 10, 5],
        pivot: [2, 9, 2.5],
        at: [7 + side * 8.6, 10, 4],
      });
      arm.box(0, 5, 0, 3, 9, 4, 'robe').box(side < 0 ? 0 : 3, 5, 0, side < 0 ? 0 : 3, 9, 4, 'robeD');
      arm.box(0, 2, 0, 3, 4, 4, 'iron').box(0, 4, 0, 3, 4, 4, 'ironL').box(0, 2, 0, 3, 2, 4, 'ironD'); // narukvica
      arm.set(1, 3, 4, 'ember').set(2, 3, 4, 'ember');
      arm.box(0, 0, 0, 3, 1, 4, 'skin').box(0, 0, 0, 3, 0, 4, 'skinD');
      // lanac visi sa spoljne strane narukvice
      const cx = side < 0 ? 0 : 3;
      const chain = m.part(side < 0 ? 'chainL' : 'chainR', {
        parent: side < 0 ? 'armL' : 'armR',
        size: [1, 5, 3],
        pivot: [0.5, 4, 1.5],
        at: [cx + 0.5, 2.5, 2.5],
      });
      chain.box(0, 3, 0, 0, 4, 0, 'ironD').box(0, 3, 2, 0, 4, 2, 'ironD').set(0, 3, 1, 'iron');
      chain.box(0, 1, 1, 0, 2, 1, 'iron').set(0, 0, 1, 'ironL');
    }
    // ---- zakrivljeno secivo u desnoj ruci (drska duz z, ostrica se savija nagore)
    const blade = m.part('blade', { parent: 'armR', size: [3, 9, 20], pivot: [1.5, 1.5, 3], at: [2, 1, 2.5] });
    blade.box(1, 1, 0, 1, 2, 4, 'grip').box(0, 1, 0, 2, 2, 0, 'emberD').set(1, 1, 0, 'ember'); // drska i jabuka
    blade.box(0, 0, 5, 2, 3, 5, 'plateL').box(0, 1, 5, 2, 2, 5, 'iron').set(1, 3, 5, 'ember'); // stitnik
    for (let z = 6; z <= 19; z++) {
      const k = (z - 6) / 13,
        lift = Math.round(k * k * 5),
        w = z >= 18 ? 1 : 2;
      blade.box(1, 1 + lift, z, 1, 1 + lift + w, z, 'steel');
      blade.set(1, 1 + lift + w, z, z % 3 ? 'steelL' : 'steel'); // ledja secive
      blade.set(1, 1 + lift - (z < 18 ? 0 : 0), z, 'ember'); // zarna ostrica dole
      if (w === 2) blade.set(1, 2 + lift, z, 'steelD');
    }
    blade.set(1, 7, 19, 'emberL');

    // ---- animacije
    const wingRest = (l, r) => ({
      wingL: l,
      wingR: r,
    });
    m.anim('idle', {
      dur: 1.6,
      keys: {
        hips: [
          [0, { y: 0 }],
          [0.5, { y: -0.5 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.5, { rx: 3 }],
        ],
        head: [
          [0, { ry: -6, rz: 0 }],
          [0.5, { ry: 4, rz: 4 }],
        ],
        hairBack: [
          [0, { rx: 4 }],
          [0.5, { rx: 10 }],
        ],
        armR: [
          [0, { rx: -14, rz: 8 }],
          [0.5, { rx: -20, rz: 10 }],
        ],
        armL: [
          [0, { rx: 4, rz: -8 }],
          [0.5, { rx: -4, rz: -10 }],
        ],
        chainL: [
          [0, { rx: 6 }],
          [0.5, { rx: -6 }],
        ],
        chainR: [
          [0, { rx: -6 }],
          [0.5, { rx: 6 }],
        ],
        ...wingRest(
          [
            [0, { ry: -18, rz: 0 }],
            [0.5, { ry: -12, rz: -10 }],
          ],
          [
            [0, { ry: 18, rz: 0 }],
            [0.5, { ry: 12, rz: 10 }],
          ],
        ),
      },
    });
    m.anim('walk', {
      dur: 0.6,
      keys: {
        hips: [
          [0, { y: 0 }],
          [0.25, { y: 1.2 }],
          [0.5, { y: 0 }],
          [0.75, { y: 1.2 }],
        ],
        legL: [
          [0, { rx: 30 }],
          [0.5, { rx: -30 }],
        ],
        legR: [
          [0, { rx: -30 }],
          [0.5, { rx: 30 }],
        ],
        torso: [
          [0, { ry: 6, rx: 6 }],
          [0.5, { ry: -6, rx: 6 }],
        ],
        armL: [
          [0, { rx: -28, rz: -8 }],
          [0.5, { rx: 28, rz: -8 }],
        ],
        armR: [
          [0, { rx: 8, rz: 8 }],
          [0.5, { rx: -34, rz: 8 }],
        ],
        hairBack: [
          [0, { rx: 12 }],
          [0.25, { rx: 20 }],
          [0.5, { rx: 12 }],
          [0.75, { rx: 20 }],
        ],
        chainL: [
          [0, { rx: 20 }],
          [0.5, { rx: -20 }],
        ],
        chainR: [
          [0, { rx: -20 }],
          [0.5, { rx: 20 }],
        ],
        ...wingRest(
          [
            [0, { ry: -24, rz: -6 }],
            [0.25, { ry: -20, rz: 8 }],
            [0.5, { ry: -24, rz: -6 }],
            [0.75, { ry: -20, rz: 8 }],
          ],
          [
            [0, { ry: 24, rz: 6 }],
            [0.25, { ry: 20, rz: -8 }],
            [0.5, { ry: 24, rz: 6 }],
            [0.75, { ry: 20, rz: -8 }],
          ],
        ),
      },
    });
    // napad: krila se rasire, secivo iznad glave pa dijagonalni zasek (pogodak u 0.45)
    m.anim('attack', {
      dur: 0.6,
      loop: false,
      hit: 0.45,
      keys: {
        hips: [
          [0, { y: 0 }],
          [0.25, { y: 1.2 }],
          [0.45, { y: -1 }],
          [1, { y: 0 }],
        ],
        torso: [
          [0, { rx: 0, ry: 0 }],
          [0.25, { rx: -12, ry: 24 }],
          [0.45, { rx: 20, ry: -16 }],
          [1, { rx: 0, ry: 0 }],
        ],
        armR: [
          [0, { rx: -14, rz: 8 }],
          [0.25, { rx: -170, rz: 20 }],
          [0.45, { rx: -30, rz: -18 }],
          [1, { rx: -14, rz: 8 }],
        ],
        armL: [
          [0, { rx: 0, rz: -8 }],
          [0.25, { rx: -50, rz: -40 }],
          [0.45, { rx: 25, rz: -20 }],
          [1, { rx: 0, rz: -8 }],
        ],
        blade: [
          [0, { rz: 0 }],
          [0.25, { rz: 20 }],
          [0.45, { rz: -10 }],
          [1, { rz: 0 }],
        ],
        legL: [
          [0.25, { rx: -10 }],
          [0.45, { rx: -26 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0.25, { rx: 10 }],
          [0.45, { rx: 22 }],
          [1, { rx: 0 }],
        ],
        hairBack: [
          [0, { rx: 6 }],
          [0.45, { rx: 30 }],
          [1, { rx: 6 }],
        ],
        chainR: [
          [0, { rx: 0 }],
          [0.45, { rx: 60 }],
          [0.7, { rx: -30 }],
          [1, { rx: 0 }],
        ],
        ...wingRest(
          [
            [0, { ry: -18, rz: 0 }],
            [0.25, { ry: -5, rz: 25 }],
            [0.45, { ry: -40, rz: -15 }],
            [1, { ry: -18, rz: 0 }],
          ],
          [
            [0, { ry: 18, rz: 0 }],
            [0.25, { ry: 5, rz: -25 }],
            [0.45, { ry: 40, rz: 15 }],
            [1, { ry: 18, rz: 0 }],
          ],
        ),
      },
    });
    // cast: lebdi, rasiri krila i ruke, troseci svoj zivot za veliki udar
    m.anim('cast', {
      dur: 1,
      loop: false,
      hit: 0.55,
      keys: {
        hips: [
          [0, { y: 0 }],
          [0.45, { y: 3.5 }],
          [0.6, { y: 2.5 }],
          [1, { y: 0 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.3, { rx: 10 }],
          [0.55, { rx: -12 }],
          [1, { rx: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.3, { rx: 12 }],
          [0.55, { rx: -16 }],
          [1, { rx: 0 }],
        ],
        armR: [
          [0, { rx: -14, rz: 8 }],
          [0.3, { rx: -20, rz: -10 }],
          [0.55, { rx: -40, rz: 100 }],
          [0.8, { rx: -40, rz: 95 }],
          [1, { rx: -14, rz: 8 }],
        ],
        armL: [
          [0, { rx: 0, rz: -8 }],
          [0.3, { rx: -20, rz: 10 }],
          [0.55, { rx: -40, rz: -100 }],
          [0.8, { rx: -40, rz: -95 }],
          [1, { rx: 0, rz: -8 }],
        ],
        legL: [
          [0, { rx: 0 }],
          [0.5, { rx: 15 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0, { rx: 0 }],
          [0.5, { rx: 25 }],
          [1, { rx: 0 }],
        ],
        hairBack: [
          [0, { rx: 6 }],
          [0.55, { rx: 35 }],
          [1, { rx: 6 }],
        ],
        ...wingRest(
          [
            [0, { ry: -18, rz: 0 }],
            [0.3, { ry: -50, rz: -20 }],
            [0.55, { ry: 0, rz: 30 }],
            [0.8, { ry: -5, rz: 20 }],
            [1, { ry: -18, rz: 0 }],
          ],
          [
            [0, { ry: 18, rz: 0 }],
            [0.3, { ry: 50, rz: 20 }],
            [0.55, { ry: 0, rz: -30 }],
            [0.8, { ry: 5, rz: -20 }],
            [1, { ry: 18, rz: 0 }],
          ],
        ),
      },
    });
  },
);
