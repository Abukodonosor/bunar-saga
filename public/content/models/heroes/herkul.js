// Herkules: lavlja koza kao kapuljaca (lavlja njuska, oci, usi i ocnjaci iznad njegovog lica), sapi lava vezane
// na grudima, griva niz ramena i ogrtac sa repom; misicav, kratka kovrdzava brada, gola ramena i velika kvrgava
// toljaga u desnoj ruci.
import { model } from '../../../engine/voxel/builder.js';
import { tones, rbox, toneShade, both, rig, merge, idleKeys, walkKeys } from './predanja-kit.js';

export default model(
  'herkul',
  {
    voxel: 0.055,
    meta: { name: 'Herkules', group: 'heroes' },
    palette: {
      ...tones({
        skin: '#e9a878',
        lion: '#e0a63c',
        mane: '#b8692a',
        hair: '#5a3418',
        tunic: '#f3ecdc',
        leather: '#7c4a26',
        wood: '#8f5f33',
      }),
      eye: '#1b1420',
      white: '#ffffff',
      mouth: '#7a2b22',
      blush: '#f08a72',
      nose: '#4a2a1c',
      lionEye: '#2a1a0e',
      amber: '#ffd24a',
    },
  },
  m => {
    const r = rig(m, {
      leg: [5, 10, 6],
      legPivotZ: 3,
      legGap: 2.8,
      hips: [14, 5, 9],
      hipsDrop: 2,
      torso: [16, 10, 8],
      head: [12, 10, 11],
      headAt: [0, -1, 0.5],
      arm: [5, 10, 5],
      armOut: 9.6,
      armY: 8,
    });
    // noge: misicave, sandale sa kaisevima do pola lista
    for (const leg of [r.legL, r.legR]) {
      rbox(leg, 0, 2, 0, 4, 10, 4, 'skin', { flatTop: true });
      leg.box(0, 0, 0, 4, 0, 5, 'leather').box(0, 1, 0, 4, 1, 5, 'skin');
      for (const y of [2, 5]) leg.box(0, y, 0, 4, y, 4, 'leather');
      leg.box(1, 1, 5, 3, 1, 5, 'leather');
      leg.paint(0, 7, 4, 4, 7, 4, 'skinD');
      toneShade(leg, ['skin', 'leather']);
    }
    // kratka bela tunika i kozni pojas sa bronzanim kopcama
    const k = r.hips;
    rbox(k, 0, 0, 0, 13, 4, 8, 'tunic', { r: 1 });
    for (let x = 1; x <= 12; x += 3) k.paint(x, 0, 0, x, 3, 8, 'tunicD');
    k.box(0, 3, 0, 13, 4, 8, 'leather').paint(1, 3, 0, 12, 4, 8, 'leather');
    k.box(6, 3, 8, 7, 4, 8, 'amber');
    toneShade(k, ['tunic', 'leather']);
    // trup: siroka ramena, grudi i trbusnjaci, lavlje sape preko ramena vezane u cvor na grudima
    const t = r.torso;
    rbox(t, 2, 0, 0, 13, 9, 7, 'skin', { flatBottom: true });
    rbox(t, 0, 5, 1, 15, 9, 6, 'skin');
    rbox(t, 1, 3, 0, 14, 7, 7, 'skin');
    both(t, 3, 5, 7, 6, 5, 7, 'skinD');
    t.box(7, 0, 7, 8, 5, 7, 'skinD').box(5, 2, 7, 10, 2, 7, 'skinD').box(6, 0, 7, 9, 0, 7, 'skinD');
    for (const side of [0, 1])
      for (let i = 0; i <= 4; i++) {
        const x = side ? 13 - i : 2 + i,
          y = 9 - i;
        t.box(x, y, 7, x + (side ? -1 : 1), y, 7, 'lion').box(x, y, 0, x, 9, 0, 'mane');
      }
    t.box(6, 5, 7, 9, 6, 7, 'lionD').box(7, 4, 7, 8, 4, 7, 'lion');
    both(t, 5, 3, 7, 5, 4, 7, 'lion');
    both(t, 5, 3, 7, 5, 3, 7, 'white');
    t.box(1, 9, 0, 14, 9, 3, 'mane');
    toneShade(t, ['skin', 'lion']);
    // ogrtac od lavlje koze niz ledja, svetliji trbuh koze, rep sa cuperkom
    const cape = m.part('cape', { parent: 'torso', size: [14, 14, 2], pivot: [7, 13, 1], at: [8, 9.5, -0.3] });
    rbox(cape, 0, 2, 0, 13, 13, 1, 'lion', { flatTop: true });
    cape.box(2, 0, 0, 11, 1, 1, 'lion').box(0, 0, 0, 1, 3, 1, 'lion').box(12, 0, 0, 13, 3, 1, 'lion');
    for (let x = 0; x <= 13; x += 3) cape.paint(x, 1, 0, x, 13, 0, 'lionD');
    cape.box(0, 11, 0, 13, 13, 1, 'mane').paint(0, 13, 0, 13, 13, 1, 'maneL');
    const tail = m.part('tail', { parent: 'cape', size: [3, 8, 3], pivot: [1.5, 7, 1.5], at: [7, 2, -0.5] });
    tail.box(1, 2, 1, 1, 7, 1, 'lion').box(0, 0, 0, 2, 2, 2, 'mane').set(1, 0, 1, 'maneD');
    // glava: lice ispod lavlje kapuljace, guste obrve, kratka kovrdzava brada
    const h = r.head;
    rbox(h, 0, 0, 0, 11, 9, 10, 'skin', { r: 2 });
    rbox(h, 1, 0, 1, 10, 9, 10, 'skin');
    h.paint(0, 0, 0, 11, 9, 4, 'hair');
    both(h, 3, 3, 10, 4, 4, 10, 'eye');
    h.set(3, 4, 10, 'white').set(7, 4, 10, 'white');
    both(h, 2, 5, 10, 4, 5, 10, 'hair');
    both(h, 2, 3, 10, 2, 3, 10, 'blush');
    h.box(5, 3, 11, 6, 4, 11, 'skin').box(5, 3, 11, 6, 3, 11, 'skinD');
    h.box(2, 0, 9, 9, 2, 10, 'hair').box(3, 1, 11, 8, 1, 11, 'hair');
    for (let x = 2; x <= 9; x += 2) h.set(x, 0, 10, 'hairL').set(x + 1, 2, 10, 'hairL');
    h.box(4, 2, 10, 7, 2, 10, 'mouth').box(5, 2, 10, 6, 2, 10, 'white');
    // lavlja glava kao kapuljaca: lobanja, usi, oci, njuska sa nosom i gornji ocnjaci; griva pada niz strane
    const hood = m.part('hood', { parent: 'head', size: [14, 10, 16], pivot: [7, 2, 7], at: [6, 6.2, 5.5] });
    rbox(hood, 0, 2, 0, 13, 7, 12, 'lion', { r: 2 });
    hood.box(0, 0, 0, 1, 4, 9, 'mane').box(12, 0, 0, 13, 4, 9, 'mane').box(1, 0, 0, 12, 4, 1, 'mane');
    for (let z = 0; z <= 9; z += 2) hood.set(0, 0, z, 'maneD').set(13, 0, z, 'maneD');
    rbox(hood, 3, 2, 11, 10, 5, 14, 'lion');
    hood.box(4, 2, 13, 9, 3, 14, 'lionL').box(5, 4, 14, 8, 5, 14, 'lion');
    hood.box(5, 4, 15, 8, 5, 15, 'nose').box(6, 3, 15, 7, 3, 15, 'nose');
    hood.box(4, 1, 13, 4, 2, 13, 'white').box(9, 1, 13, 9, 2, 13, 'white');
    both(hood, 3, 6, 12, 4, 6, 12, 'lionEye');
    hood.set(4, 6, 12, 'amber').set(9, 6, 12, 'amber');
    both(hood, 1, 7, 3, 3, 9, 5, 'lion');
    both(hood, 2, 8, 5, 2, 8, 5, 'mane');
    toneShade(hood, ['lion']);
    // ruke: debele, gole, kozna narukvica
    for (const [arm, side] of [
      [r.armL, -1],
      [r.armR, 1],
    ]) {
      rbox(arm, 0, 3, 0, 4, 9, 4, 'skin');
      arm.box(0, 3, 0, 4, 4, 4, 'leather');
      arm.paint(side < 0 ? 4 : 0, 5, 0, side < 0 ? 4 : 0, 9, 4, 'skinD', 'skin');
      rbox(arm, 0, 0, 0, 4, 2, 4, 'skin');
      toneShade(arm, ['skin', 'leather']);
    }
    // toljaga: drska se siri ka kraju, kvrge i odsecene grane, sve duz z (napred)
    const club = m.part('club', { parent: 'armR', size: [9, 9, 21], pivot: [4.5, 4.5, 3], at: [2.5, 1, 2.5] });
    for (let z = 0; z <= 19; z++) {
      const rr = 1.2 + Math.max(0, z - 4) * 0.16;
      club.cylinder('z', 4.5, 4.5, rr, z, z, z < 4 ? 'leather' : 'wood');
    }
    rbox(club, 1, 1, 16, 7, 7, 20, 'wood', { r: 2 });
    for (const [x, y, z] of [
      [1, 4, 10],
      [7, 5, 13],
      [4, 7, 15],
      [5, 1, 12],
      [0, 3, 17],
      [8, 6, 18],
      [3, 8, 19],
      [6, 0, 18],
    ])
      club.box(x, y, z, x, y, z + 1, 'woodL');
    club.box(4, 4, 20, 5, 5, 20, 'woodD');
    toneShade(club, ['wood']);

    m.anim('idle', {
      dur: 1.8,
      keys: merge(idleKeys({ bob: 0.5, breathe: 4, armR: -16, out: 9 }), {
        club: [
          [0, { rx: -52 }],
          [0.5, { rx: -48 }],
        ],
        cape: [
          [0, { rx: -5 }],
          [0.5, { rx: -9 }],
        ],
        tail: [
          [0, { rz: -12 }],
          [0.5, { rz: 12 }],
        ],
        hood: [
          [0, { rx: 0 }],
          [0.5, { rx: -2 }],
        ],
      }),
    });
    m.anim('walk', {
      dur: 0.66,
      keys: merge(walkKeys({ stride: 28, arm: 24, bob: 1.2, armR: -20, out: 7 }), {
        club: [
          [0, { rx: -50 }],
          [0.5, { rx: -40 }],
        ],
        cape: [
          [0, { rx: -16 }],
          [0.25, { rx: -26 }],
          [0.5, { rx: -16 }],
          [0.75, { rx: -26 }],
        ],
        tail: [
          [0, { rz: -20, rx: 10 }],
          [0.5, { rz: 20, rx: 10 }],
        ],
      }),
    });
    // dvorucni udarac: toljaga iza glave, obe ruke gore, pa tresak ispred nogu
    m.anim('attack', {
      dur: 0.7,
      loop: false,
      hit: 0.62,
      keys: {
        hips: [
          [0, { y: 0 }],
          [0.4, { y: 1 }],
          [0.62, { y: -0.7 }],
          [1, { y: 0 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.4, { rx: -16 }],
          [0.62, { rx: 24 }],
          [1, { rx: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.4, { rx: -6 }],
          [0.62, { rx: -10 }],
          [1, { rx: 0 }],
        ],
        armR: [
          [0, { rx: -16, rz: 9 }],
          [0.4, { rx: -175, rz: -8 }],
          [0.62, { rx: -60, rz: -14 }],
          [1, { rx: -16, rz: 9 }],
        ],
        armL: [
          [0, { rx: 0, rz: -9 }],
          [0.4, { rx: -170, rz: 18 }],
          [0.62, { rx: -60, rz: 22 }],
          [1, { rx: 0, rz: -9 }],
        ],
        club: [
          [0, { rx: -52 }],
          [0.4, { rx: 20 }],
          [0.62, { rx: 60 }],
          [1, { rx: -52 }],
        ],
        legL: [
          [0, { rx: 0 }],
          [0.4, { rx: -10 }],
          [0.62, { rx: -24 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0, { rx: 0 }],
          [0.4, { rx: 10 }],
          [0.62, { rx: 20 }],
          [1, { rx: 0 }],
        ],
        cape: [
          [0, { rx: -5 }],
          [0.4, { rx: -10 }],
          [0.62, { rx: -40 }],
          [1, { rx: -5 }],
        ],
        tail: [
          [0, { rx: 0 }],
          [0.62, { rx: 40 }],
          [1, { rx: 0 }],
        ],
      },
    });
    // junacka snaga: rasiri ruke i napne misice (dvostruki biceps), mali poskok
    m.anim('cast', {
      dur: 0.9,
      loop: false,
      hit: 0.5,
      keys: {
        armR: [
          [0, { rx: -16, rz: 9 }],
          [0.45, { rx: -20, rz: 95 }],
          [0.6, { rx: -25, rz: 100 }],
          [1, { rx: -16, rz: 9 }],
        ],
        armL: [
          [0, { rx: 0, rz: -9 }],
          [0.45, { rx: -20, rz: -95 }],
          [0.6, { rx: -25, rz: -100 }],
          [1, { rx: 0, rz: -9 }],
        ],
        club: [
          [0, { rx: -52 }],
          [0.45, { rx: -80 }],
          [1, { rx: -52 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.45, { rx: -8 }],
          [1, { rx: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.45, { rx: -14 }],
          [1, { rx: 0 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.25, { y: -1 }],
          [0.45, { y: 1.6 }],
          [0.62, { y: -0.5 }],
          [1, { y: 0 }],
        ],
        cape: [
          [0, { rx: -5 }],
          [0.45, { rx: -26 }],
          [1, { rx: -5 }],
        ],
      },
    });
  },
);
