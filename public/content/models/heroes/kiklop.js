// Kiklop: dobroćudni div sa jednim ogromnim okom. Krupan trup sa stomakom, glava uvucena u ramena, duge ruke kao
// u gorile, kratke debele noge; kozna tunika preko jednog ramena i konopac umesto pojasa. Nosi kamenu gromadu.
// I dalje velicine junaka (~35 voxela), samo sitniji voxel.
import { model } from '../../../engine/voxel/builder.js';
import { tones, rbox, toneShade, both, face, rig, merge, idleKeys, walkKeys } from './predanja-kit.js';

export default model(
  'kiklop',
  {
    voxel: 0.052,
    meta: { name: 'Kiklop', group: 'heroes' },
    palette: {
      ...tones({
        skin: '#86c29a',
        tunic: '#9a6b3c',
        fur: '#6e4a2a',
        rope: '#d9b46a',
        boulder: '#9a9088',
        moss: '#6cae48',
        hair: '#4a3a2a',
      }),
      eye: '#1a1420',
      iris: '#e89a2a',
      white: '#ffffff',
      sclera: '#f4f1e8',
      mouth: '#5a2232',
      tooth: '#fbf6e6',
      blush: '#e88a8a',
    },
  },
  m => {
    const r = rig(m, {
      leg: [6, 9, 7],
      legPivotZ: 3.5,
      legGap: 3.6,
      hips: [16, 6, 11],
      hipsDrop: 2,
      torso: [19, 12, 11],
      head: [14, 11, 12],
      headAt: [0, -2, 1],
      arm: [6, 14, 6],
      armOut: 11.6,
      armY: 10,
    });
    // noge: debele, bose, krupni prsti
    for (const leg of [r.legL, r.legR]) {
      rbox(leg, 0, 1, 0, 5, 9, 5, 'skin', { flatTop: true });
      rbox(leg, 0, 0, 0, 5, 1, 6, 'skin', { flatBottom: true });
      for (const x of [0, 2, 4]) leg.box(x, 0, 6, x + 1, 0, 6, 'skinD').set(x, 1, 6, 'skinL');
      leg.box(0, 5, 0, 5, 5, 5, 'fur');
      toneShade(leg, ['skin', 'fur']);
    }
    // krzneni donji deo tunike sa recama i konopac kao pojas
    const k = r.hips;
    rbox(k, 0, 0, 0, 15, 5, 10, 'fur', { r: 1 });
    for (let x = 0; x <= 15; x += 2) k.paint(x, 0, 0, x, 1, 10, 'furD').paint(x + 1, 0, 0, x + 1, 0, 10, 'furL');
    k.box(0, 5, 0, 15, 5, 10, 'rope').paint(1, 5, 1, 14, 5, 9, 'rope');
    k.box(10, 2, 11 - 1, 11, 5, 10, 'rope').set(10, 1, 10, 'ropeD');
    toneShade(k, ['fur']);
    // trup: siroka ramena, okrugao stomak napred, tunika preko desnog ramena (levo rame golo)
    const t = r.torso;
    rbox(t, 1, 0, 0, 17, 11, 10, 'skin', { r: 2, flatBottom: true });
    rbox(t, 0, 6, 1, 18, 11, 9, 'skin', { r: 2 });
    t.ellipsoid(9.5, 4, 8, 7, 5, 3, 'skin');
    t.paint(0, 0, 0, 18, 7, 10, 'tunic', 'skin');
    for (let y = 7; y <= 11; y++) t.paint(0, y, 0, 18 - (y - 7) * 3, y, 10, 'tunic', 'skin');
    t.paint(0, 0, 0, 18, 0, 10, 'tunicD');
    for (let x = 2; x <= 16; x += 4) t.paint(x, 1, 10, x, 6, 10, 'tunicD', 'tunic');
    t.paint(3, 2, 10, 5, 3, 10, 'fur').paint(13, 4, 10, 15, 5, 10, 'fur');
    toneShade(t, ['skin', 'tunic']);
    // glava: jedno veliko oko (beonjaca, zuta duzica, zenica, odsjaj), jedna obrva, siroki nos, osmeh sa dva zuba
    const h = r.head;
    rbox(h, 0, 0, 0, 13, 10, 10, 'skin', { r: 3 });
    h.ellipsoid(7, 6.6, 9.8, 3.7, 3.3, 1.8, 'sclera');
    face(h, 5, 5, 8, 8, 'iris');
    face(h, 6, 5, 7, 7, 'eye');
    face(h, 5, 8, 5, 8, 'white');
    face(h, 6, 7, 6, 7, 'white');
    face(h, 5, 10, 9, 10, 'hair');
    face(h, 4, 9, 4, 9, 'hair');
    face(h, 10, 9, 10, 9, 'hair');
    h.box(6, 3, 11, 7, 3, 11, 'skinD').box(6, 4, 11, 7, 4, 11, 'skin');
    face(h, 3, 1, 10, 2, 'mouth');
    face(h, 2, 2, 2, 2, 'mouth');
    face(h, 11, 2, 11, 2, 'mouth');
    for (const x of [4, 9]) face(h, x, 1, x, 2, 'tooth');
    face(h, 2, 4, 2, 4, 'blush');
    face(h, 11, 4, 11, 4, 'blush');
    toneShade(h, ['skin']);
    const ears = m.part('ears', { parent: 'head', size: [18, 5, 3], pivot: [9, 0, 1.5], at: [7, 4, 6] });
    both(ears, 0, 0, 0, 1, 4, 2, 'skin');
    both(ears, 0, 1, 2, 0, 3, 2, 'blush');
    toneShade(ears, ['skin']);
    const tuft = m.part('tuft', { parent: 'head', size: [5, 4, 4], pivot: [2.5, 0, 2], at: [7, 10.6, 5.5] });
    tuft.box(1, 0, 1, 3, 1, 2, 'hair').box(2, 2, 1, 2, 3, 2, 'hair').set(3, 3, 2, 'hairL').set(1, 1, 3, 'hairL');
    // ruke: duge, debele, sake velike
    for (const [arm, side] of [
      [r.armL, -1],
      [r.armR, 1],
    ]) {
      rbox(arm, 0, 4, 0, 5, 13, 5, 'skin', { r: 1 });
      if (side > 0) arm.box(0, 11, 0, 5, 13, 5, 'tunic');
      arm.box(0, 4, 0, 5, 5, 5, 'fur');
      rbox(arm, 0, 0, 0, 5, 3, 5, 'skin', { r: 1 });
      arm.paint(side < 0 ? 5 : 0, 6, 0, side < 0 ? 5 : 0, 12, 5, 'skinD', 'skin');
      toneShade(arm, ['skin', 'tunic', 'fur']);
    }
    // kamena gromada u desnoj sakci, sa mrljama mahovine
    const rock = m.part('rock', { parent: 'armR', size: [11, 11, 11], pivot: [5.5, 5.5, 3], at: [3, 1, 3] });
    rock.sphere(5.5, 5.5, 6, 4.8, 'boulder');
    rock.ellipsoid(5.5, 4.5, 6, 4.4, 3.8, 4.4, 'boulderD');
    rock.sphere(5.8, 6, 6.3, 4.6, 'boulder');
    for (let z = 0; z < 11; z++)
      for (let x = 0; x < 11; x++)
        for (let y = 10; y >= 6; y--)
          if (rock.get(x, y, z)) {
            const n = (x * 7 + z * 5 + ((x * z) % 4)) % 9;
            if (n < 4) rock.set(x, y, z, n === 0 ? 'mossL' : 'moss');
            break;
          }
    for (const [x, y, z] of [
      [1, 4, 8],
      [9, 6, 4],
      [5, 2, 10],
    ])
      rock.paint(x, y, z, x + 1, y, z, 'boulderD');
    toneShade(rock, ['boulder']);

    m.anim('idle', {
      dur: 2.1,
      keys: merge(idleKeys({ bob: 0.7, breathe: 4, arm: 5, out: 8, head: 6, armR: -8 }), {
        rock: [
          [0, { rx: 0 }],
          [0.5, { rx: -4 }],
        ],
        tuft: [
          [0, { rz: -10 }],
          [0.5, { rz: 10 }],
        ],
        ears: [
          [0, { rz: 0 }],
          [0.5, { rz: 3 }],
        ],
      }),
    });
    m.anim('walk', {
      dur: 0.8,
      keys: merge(walkKeys({ stride: 24, arm: 20, bob: 1.4, lean: 6, twist: 10, armR: -10, out: 8 }), {
        tuft: [
          [0, { rz: -16 }],
          [0.5, { rz: 16 }],
        ],
      }),
    });
    // gromada iznad glave, pa tresak ispred sebe
    m.anim('attack', {
      dur: 0.8,
      loop: false,
      hit: 0.62,
      keys: {
        hips: [
          [0, { y: 0 }],
          [0.42, { y: 1.5 }],
          [0.62, { y: -0.8 }],
          [1, { y: 0 }],
        ],
        torso: [
          [0, { rx: 0, ry: 0 }],
          [0.42, { rx: -16, ry: 14 }],
          [0.62, { rx: 26, ry: -6 }],
          [1, { rx: 0, ry: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.42, { rx: -10 }],
          [0.62, { rx: -14 }],
          [1, { rx: 0 }],
        ],
        armR: [
          [0, { rx: -8, rz: 8 }],
          [0.42, { rx: -172, rz: -6 }],
          [0.62, { rx: -48, rz: -6 }],
          [1, { rx: -8, rz: 8 }],
        ],
        armL: [
          [0, { rx: 0, rz: -8 }],
          [0.42, { rx: -150, rz: 12 }],
          [0.62, { rx: -30, rz: -12 }],
          [1, { rx: 0, rz: -8 }],
        ],
        legL: [
          [0, { rx: 0 }],
          [0.42, { rx: -10 }],
          [0.62, { rx: -24 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0, { rx: 0 }],
          [0.42, { rx: 8 }],
          [0.62, { rx: 18 }],
          [1, { rx: 0 }],
        ],
        tuft: [
          [0, { rz: 0 }],
          [0.62, { rz: 24 }],
          [0.8, { rz: -14 }],
          [1, { rz: 0 }],
        ],
      },
    });
    // rik: rasiri duge ruke, glava unazad, poskoci i udari nogom o zemlju
    m.anim('cast', {
      dur: 0.9,
      loop: false,
      hit: 0.55,
      keys: {
        armR: [
          [0, { rx: -8, rz: 8 }],
          [0.4, { rx: -40, rz: 80 }],
          [0.55, { rx: -30, rz: 70 }],
          [1, { rx: -8, rz: 8 }],
        ],
        armL: [
          [0, { rx: 0, rz: -8 }],
          [0.4, { rx: -40, rz: -80 }],
          [0.55, { rx: -30, rz: -70 }],
          [1, { rx: 0, rz: -8 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.4, { rx: -20 }],
          [0.55, { rx: -16 }],
          [1, { rx: 0 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.4, { rx: -10 }],
          [0.55, { rx: 4 }],
          [1, { rx: 0 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.4, { y: 2 }],
          [0.55, { y: -1.2 }],
          [1, { y: 0 }],
        ],
        legL: [
          [0, { rx: 0 }],
          [0.4, { rx: -20 }],
          [0.55, { rx: 0 }],
        ],
        tuft: [
          [0, { rz: 0 }],
          [0.55, { rz: -24 }],
          [0.75, { rz: 14 }],
          [1, { rz: 0 }],
        ],
      },
    });
  },
);
