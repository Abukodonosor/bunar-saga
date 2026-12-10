// Gilgames: kralj Uruka. Crna kovrdzava brada u redovima, zlatna kruna-traka sa rozetom, gole misicave ruke sa
// zlatnim narukvicama, kilt sa resama i plavim (lapis) pojasom, sandale; u desnoj ruci zakrivljeni bronzani mac.
import { model } from '../../../engine/voxel/builder.js';
import { tones, rbox, toneShade, both, rig, merge, idleKeys, walkKeys } from './predanja-kit.js';

export default model(
  'gilgames',
  {
    voxel: 0.055,
    meta: { name: 'Gilgameš', group: 'heroes' },
    palette: {
      ...tones({
        skin: '#c98a5a',
        beard: '#2a2033',
        gold: '#f3c443',
        kilt: '#f1e4c0',
        lapis: '#2f5fc0',
        belt: '#b5342c',
        leather: '#7a4a28',
        blade: '#cdd6df',
      }),
      eye: '#160f18',
      white: '#ffffff',
      mouth: '#7a2b22',
      curl: '#54466e',
      blush: '#d9785e',
    },
  },
  m => {
    const r = rig(m, {
      leg: [4, 10, 6],
      legPivotZ: 3,
      legGap: 2.6,
      hips: [13, 6, 9],
      hipsDrop: 3,
      torso: [15, 10, 8],
      head: [12, 10, 11],
      headAt: [0, -1, 0.5],
      arm: [4, 10, 5],
      armOut: 8.9,
      armY: 8,
    });
    // noge: gole, sandale sa kaisevima
    for (const leg of [r.legL, r.legR]) {
      rbox(leg, 0, 2, 0, 3, 10, 4, 'skin', { flatTop: true });
      leg.box(0, 0, 0, 3, 0, 5, 'leather').box(0, 1, 0, 3, 1, 5, 'skin');
      leg
        .box(0, 2, 0, 3, 2, 4, 'leather')
        .box(0, 4, 0, 3, 4, 4, 'leather')
        .set(1, 1, 5, 'leather')
        .set(2, 1, 5, 'leather');
      leg.paint(0, 5, 0, 3, 5, 0, 'skinD');
      toneShade(leg, ['skin', 'leather']);
    }
    // kilt sa tri reda resa, crveni pojas sa zlatnom kopcom, plava traka napred
    const k = r.hips;
    rbox(k, 0, 0, 0, 12, 5, 8, 'kilt', { r: 1 });
    for (const y of [0, 2])
      for (let x = 0; x <= 12; x++)
        for (const z of [0, 8]) k.paint(x, y, z, x, y, z, (x + y / 2) % 2 ? 'kiltD' : 'kiltL');
    for (const y of [0, 2])
      for (let z = 0; z <= 8; z++)
        for (const x of [0, 12]) k.paint(x, y, z, x, y, z, (z + y / 2) % 2 ? 'kiltD' : 'kiltL');
    k.box(0, 5, 0, 12, 5, 8, 'belt').paint(1, 5, 0, 11, 5, 8, 'belt');
    k.box(5, 0, 8, 7, 4, 8, 'lapis').box(6, 0, 8, 6, 4, 8, 'lapisL').box(5, 5, 8, 7, 5, 8, 'gold');
    toneShade(k, ['kilt']);
    // trup: V oblik, gole grudi sa senkama misica, ogrtac preko levog ramena, sirok zlatni okovratnik
    const t = r.torso;
    rbox(t, 2, 0, 0, 12, 9, 7, 'skin', { flatBottom: true });
    rbox(t, 0, 5, 1, 14, 9, 6, 'skin');
    rbox(t, 1, 3, 0, 13, 7, 7, 'skin');
    both(t, 3, 5, 7, 6, 5, 7, 'skinD');
    t.box(7, 1, 7, 7, 6, 7, 'skinD').box(5, 3, 7, 9, 3, 7, 'skinD');
    for (let y = 0; y <= 9; y++) {
      const x = 2 + y;
      t.box(x, y, 7, x + 2, y, 7, 'kilt').box(x, y, 0, x + 2, y, 0, 'kilt');
    }
    t.box(11, 9, 0, 13, 9, 7, 'kilt').paint(2, 0, 7, 14, 9, 7, 'kiltD', 'kilt');
    for (let y = 0; y <= 9; y++) t.paint(2 + y, y, 7, 2 + y, y, 7, 'kilt', 'kiltD');
    t.box(4, 8, 7, 10, 9, 7, 'gold').box(5, 7, 7, 9, 7, 7, 'gold');
    for (const x of [5, 7, 9]) t.set(x, 7, 7, 'lapis');
    toneShade(t, ['skin', 'gold']);
    // glava: okrugla, crna kosa pozadi i na temenu, stroge obrve i kohl oko ociju, nos, brkovi uvijenih krajeva
    const h = r.head;
    rbox(h, 0, 0, 0, 11, 9, 10, 'skin', { r: 2 });
    rbox(h, 1, 0, 1, 10, 9, 10, 'skin');
    h.paint(0, 1, 0, 11, 9, 4, 'beard').paint(0, 8, 0, 11, 9, 10, 'beard');
    both(h, 0, 1, 5, 0, 7, 7, 'beard');
    both(h, 3, 5, 10, 4, 6, 10, 'eye');
    h.set(3, 6, 10, 'white').set(7, 6, 10, 'white');
    both(h, 2, 8, 10, 4, 8, 10, 'beard');
    both(h, 1, 7, 10, 1, 7, 10, 'beard');
    both(h, 2, 4, 10, 2, 4, 10, 'blush');
    h.box(5, 4, 11, 6, 5, 11, 'skin').box(5, 4, 11, 6, 4, 11, 'skinD');
    h.box(3, 3, 10, 8, 3, 10, 'beard').box(4, 3, 11, 7, 3, 11, 'beard');
    both(h, 2, 2, 10, 2, 3, 10, 'beard');
    h.box(4, 2, 10, 7, 2, 10, 'mouth').box(5, 2, 10, 6, 2, 10, 'white');
    // brada: ispod usana, suzava se nadole; kovrdze su ispupcena zrna 2x2 u redovima (svetlo gore, senka dole)
    const b = m.part('beard', { parent: 'head', size: [10, 7, 5], pivot: [5, 6, 1], at: [6, 1.2, 9.2] });
    for (let y = 0; y <= 6; y++) {
      const inset = y >= 3 ? 0 : y >= 1 ? 1 : 2;
      b.box(inset, y, 0, 9 - inset, y, 2, 'beard');
    }
    // ispupceni redovi (parni) sa zrnima kovrdza; neparni su uvuceni, pa AO daje senku izmedju redova
    for (let y = 0; y <= 6; y += 2) {
      const inset = y >= 3 ? 0 : y >= 1 ? 1 : 2;
      for (let x = inset; x <= 9 - inset; x++) b.set(x, y, 3, (x + y / 2) % 3 === 0 ? 'curl' : 'beard');
      b.paint(inset, y + 1, 2, 9 - inset, y + 1, 2, 'beardD');
    }
    b.box(4, 0, 3, 5, 1, 4, 'gold').set(4, 1, 4, 'goldL');
    // kosa koja pada niz potiljak do ramena, kovrdze na krajevima
    const hair = m.part('hair', { parent: 'head', size: [12, 7, 3], pivot: [6, 6, 2], at: [6, 5, 1] });
    rbox(hair, 0, 0, 0, 11, 6, 2, 'beard', { r: 1 });
    for (let x = 0; x <= 11; x++) hair.paint(x, 0, 0, x, 1, 2, x % 2 ? 'beardL' : 'beardD');
    // kruna: zlatna traka oko glave sa rozetom od lapisa i tri vrha napred
    const crown = m.part('crown', { parent: 'head', size: [13, 4, 12], pivot: [6.5, 0, 6], at: [6, 7.6, 5.5] });
    rbox(crown, 0, 0, 0, 12, 1, 11, 'gold', { r: 1 }).box(1, 0, 1, 11, 1, 10, null);
    crown.box(5, 0, 11, 7, 2, 11, 'gold').set(6, 1, 11, 'lapisL').set(6, 2, 11, 'goldL');
    for (const x of [2, 6, 10]) crown.box(x, 2, 11, x, x === 6 ? 3 : 2, 11, 'gold');
    crown.paint(0, 1, 0, 12, 1, 11, 'goldL').paint(0, 0, 0, 12, 0, 11, 'gold');
    // ruke: gole, misicave, zlatna narukvica iznad lakta i na zglobu
    for (const [arm, side] of [
      [r.armL, -1],
      [r.armR, 1],
    ]) {
      rbox(arm, 0, 3, 0, 3, 9, 4, 'skin');
      arm.box(0, 6, 0, 3, 6, 4, 'gold').box(0, 3, 0, 3, 3, 4, 'gold');
      arm.paint(side < 0 ? 3 : 0, 4, 0, side < 0 ? 3 : 0, 9, 4, 'skinD', 'skin');
      rbox(arm, 0, 0, 0, 3, 2, 4, 'skin');
      toneShade(arm, ['skin']);
    }
    // zakrivljeni mac (kopis, svetlo secivo da se cita naspram koze): drska, zlatni stitnik, ravan deo sececi pa luk koji se zavija napred i gore
    const s = m.part('sword', { parent: 'armR', size: [4, 13, 18], pivot: [2, 3.5, 2], at: [2, 1, 2.5] });
    s.box(1, 3, 0, 2, 3, 3, 'leather').box(0, 2, 4, 3, 4, 4, 'gold').box(1, 3, 0, 2, 3, 0, 'gold');
    s.box(1, 2, 5, 2, 4, 10, 'blade').box(1, 2, 5, 2, 2, 10, 'bladeL');
    const yc = 8.5,
      zc = 10.5,
      R = 5.5;
    for (let z = 10; z < 18; z++)
      for (let y = 0; y < 13; y++) {
        const dy = y + 0.5 - yc,
          dz = z + 0.5 - zc,
          d = Math.hypot(dy, dz),
          a = Math.atan2(dz, -dy);
        if (a < 0 || a > 2.1 || d < R - 2.4 || d > R + 0.6) continue;
        s.box(1, y, z, 2, y, z, d > R - 0.4 ? 'bladeL' : 'blade');
      }
    s.box(1, 3, 5, 2, 3, 9, 'bladeD');

    m.anim('idle', {
      dur: 1.8,
      keys: merge(idleKeys({ bob: 0.4, breathe: 3, armR: -20, out: 7 }), {
        sword: [
          [0, { rx: -30 }],
          [0.5, { rx: -36 }],
        ],
        beard: [
          [0, { rx: 0 }],
          [0.5, { rx: -4 }],
        ],
        hair: [
          [0, { rx: 0 }],
          [0.5, { rx: 6 }],
        ],
      }),
    });
    m.anim('walk', {
      dur: 0.64,
      keys: merge(walkKeys({ stride: 28, arm: 26, bob: 1, armR: -24 }), {
        sword: [
          [0, { rx: -20 }],
          [0.5, { rx: -34 }],
        ],
        hair: [
          [0, { rx: 8 }],
          [0.25, { rx: 16 }],
          [0.5, { rx: 8 }],
          [0.75, { rx: 16 }],
        ],
        beard: [
          [0, { rx: 0 }],
          [0.25, { rx: -6 }],
          [0.5, { rx: 0 }],
          [0.75, { rx: -6 }],
        ],
      }),
    });
    // vodoravan zamah: ruka podignuta napred, zamah iz strane preko tela (ry), trup se uvrce
    m.anim('attack', {
      dur: 0.58,
      loop: false,
      hit: 0.55,
      keys: {
        hips: [
          [0, { y: 0, ry: 0 }],
          [0.35, { y: 0.4, ry: 14 }],
          [0.55, { y: -0.9, ry: -16 }],
          [1, { y: 0, ry: 0 }],
        ],
        torso: [
          [0, { ry: 0, rx: 0 }],
          [0.35, { ry: 26, rx: -6 }],
          [0.55, { ry: -26, rx: 10 }],
          [1, { ry: 0, rx: 0 }],
        ],
        armR: [
          [0, { rx: -20, ry: 0, rz: 7 }],
          [0.35, { rx: -95, ry: 70, rz: 10 }],
          [0.55, { rx: -80, ry: -45, rz: 0 }],
          [1, { rx: -20, ry: 0, rz: 7 }],
        ],
        sword: [
          [0, { rx: -30 }],
          [0.35, { rx: 0, ry: 30 }],
          [0.55, { rx: 10, ry: -20 }],
          [1, { rx: -30 }],
        ],
        armL: [
          [0, { rx: 0, rz: -7 }],
          [0.35, { rx: -30, rz: -40 }],
          [0.55, { rx: 20, rz: -20 }],
          [1, { rx: 0, rz: -7 }],
        ],
        legL: [
          [0, { rx: 0 }],
          [0.35, { rx: -12 }],
          [0.55, { rx: -22 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0, { rx: 0 }],
          [0.35, { rx: 8 }],
          [0.55, { rx: 16 }],
          [1, { rx: 0 }],
        ],
        beard: [
          [0, { rx: 0 }],
          [0.55, { rx: -10 }],
          [1, { rx: 0 }],
        ],
        hair: [
          [0, { rx: 0 }],
          [0.55, { rx: 20 }],
          [1, { rx: 0 }],
        ],
      },
    });
    // kraljevska zapovest: mac visoko gore, leva ruka ispruzena napred sa otvorenim dlanom
    m.anim('cast', {
      dur: 0.85,
      loop: false,
      hit: 0.5,
      keys: {
        armR: [
          [0, { rx: -20, rz: 7 }],
          [0.45, { rx: -165, rz: 10 }],
          [1, { rx: -20, rz: 7 }],
        ],
        sword: [
          [0, { rx: -30 }],
          [0.45, { rx: 75 }],
          [1, { rx: -30 }],
        ],
        armL: [
          [0, { rx: 0, rz: -7 }],
          [0.45, { rx: -85, rz: -10 }],
          [0.55, { rx: -95, rz: -10 }],
          [1, { rx: 0, rz: -7 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.45, { rx: -8 }],
          [0.6, { rx: 4 }],
          [1, { rx: 0 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.25, { y: -0.8 }],
          [0.45, { y: 1.8 }],
          [0.62, { y: -0.4 }],
          [1, { y: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.45, { rx: -12 }],
          [1, { rx: 0 }],
        ],
        hair: [
          [0, { rx: 0 }],
          [0.45, { rx: 14 }],
          [1, { rx: 0 }],
        ],
      },
    });
  },
);
