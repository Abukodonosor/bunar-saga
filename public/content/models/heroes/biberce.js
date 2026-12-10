// Biberce: sicusni lukavi spadalo (~23 voxela). Prevelika kapa u obliku crvene paprike (zeleni venac kao peteljka,
// vrh se klati unazad), velika glava, jedno oko namignuto, podignuta obrva i iskrivljen osmeh; zuti prsluk, mali
// bodez u desnoj ruci i kesica bibera o pojasu. Preobrazaj na nivou 10 ('biberce-t') je veci i smeliji: zlatni
// ukrasi, ljubicasti sal koji leprsa, veci zakrivljeni bodez i kesica koja svetli.
import { model } from '../../../engine/voxel/builder.js';
import { tones, rbox, toneShade, both, face, rig, merge, idleKeys, walkKeys } from './predanja-kit.js';

const PALETTE = {
  ...tones({
    skin: '#f6c39a',
    cap: '#e0352b',
    leaf: '#4fb042',
    vest: '#f2b632',
    shirt: '#f6f1e6',
    pants: '#3f8a6a',
    shoe: '#c8402e',
    leather: '#8a5a2c',
    iron: '#b4bcc6',
    gold: '#f6c84a',
    scarf: '#8a4ac8',
    glow: '#ff9a3a',
  }),
  eye: '#1b1420',
  white: '#ffffff',
  mouth: '#7a2a2a',
  blush: '#f29080',
  hair: '#7a4a24',
};

function biberce(m, big) {
  const r = rig(m, {
    leg: [3, 4, 6],
    legPivotZ: 2.5,
    legGap: 2,
    hips: [9, 3, 7],
    torso: [10, 6, 7],
    head: [14, 10, 11],
    headAt: [0, -2, 0.5],
    arm: [3, 7, 4],
    armOut: 6.4,
    armY: 5,
  });
  // noge: kratke pantalone, gola list, siljate crvene cipele sa podvrnutim vrhom
  for (const leg of [r.legL, r.legR]) {
    leg.box(0, 3, 0, 2, 4, 4, 'pants').box(0, 2, 1, 2, 2, 3, 'skin');
    leg.box(0, 0, 0, 2, 1, 4, 'shoe').box(1, 0, 5, 1, 1, 5, 'shoe').set(1, 2, 5, 'shoeL');
    toneShade(leg, ['pants', 'shoe']);
  }
  r.hips.box(0, 0, 0, 8, 2, 6, 'pants').box(0, 2, 0, 8, 2, 6, 'leather').set(4, 2, 6, 'gold');
  toneShade(r.hips, ['pants']);
  // kesica bibera na levom boku: platnena kesa vezana kanapom, sa paprikom nacrtanom spreda
  const pouch = m.part('pouch', { parent: 'hips', size: [4, 5, 4], pivot: [2, 4, 2], at: [9.5, 2.5, 4] });
  rbox(pouch, 0, 0, 0, 3, 3, 3, 'leather').box(1, 4, 1, 2, 4, 2, 'leatherL').box(0, 3, 0, 3, 3, 3, 'leatherD');
  pouch
    .set(1, 1, 3, big ? 'glowL' : 'cap')
    .set(2, 1, 3, big ? 'glow' : 'cap')
    .set(2, 2, 3, 'leaf');
  if (big) pouch.box(1, 1, 0, 2, 2, 0, 'glow');
  toneShade(pouch, ['leather']);
  // trup: bela kosulja, zuti prsluk otvoren napred, zlatna dugmad na preobrazaju
  const t = r.torso;
  rbox(t, 0, 0, 0, 9, 5, 6, 'vest', { flatBottom: true });
  t.box(4, 1, 6, 5, 5, 6, 'shirt');
  t.box(3, 5, 6, 6, 5, 6, 'shirtL');
  both(t, 3, 1, 6, 3, 4, 6, big ? 'gold' : 'vestD');
  // preobrazaj: sal oko vrata sa cvorom napred (rep sala leprsa iza, vidi deo 'scarf')
  if (big)
    t.box(1, 5, 0, 8, 5, 6, 'scarf').box(5, 2, 6, 6, 4, 6, 'scarf').set(5, 2, 6, 'scarfD').set(6, 4, 6, 'scarfL');
  toneShade(t, ['vest']);
  // glava: velika, siljate usi, jedno oko otvoreno sa odsjajem, drugo namignuto; obrva gore, osmeh na stranu
  const h = r.head;
  rbox(h, 1, 0, 0, 12, 9, 10, 'skin', { r: 2 });
  rbox(h, 2, 0, 1, 11, 9, 10, 'skin');
  both(h, 0, 3, 5, 0, 5, 6, 'skin');
  both(h, 0, 6, 5, 0, 6, 5, 'skinD');
  h.paint(0, 0, 0, 13, 9, 3, 'hair').paint(1, 7, 0, 12, 9, 6, 'hair');
  h.box(3, 3, 10, 4, 5, 10, 'eye').set(3, 5, 10, 'white');
  h.box(8, 4, 10, 9, 4, 10, 'eye').set(10, 5, 10, 'eye').set(7, 5, 10, 'eye');
  h.box(2, 7, 10, 4, 7, 10, 'hair').set(5, 6, 10, 'hair').set(2, 6, 10, 'hair');
  h.box(8, 6, 10, 10, 6, 10, 'hair');
  h.box(6, 3, 11, 7, 3, 11, 'skin').set(6, 3, 11, 'skinD');
  h.box(5, 2, 10, 8, 2, 10, 'white').box(5, 1, 10, 8, 1, 10, 'mouth').set(6, 1, 10, 'white');
  h.set(4, 2, 10, 'mouth').set(9, 2, 10, 'mouth').set(9, 3, 10, 'mouth');
  h.set(2, 3, 10, 'blush').set(11, 2, 10, 'blush');
  toneShade(h, ['skin'], { bottom: false });
  // kapa-paprika: kupola preko temena, zeleni venac-peteljka oko oboda, vrh se savija unazad (poseban deo)
  const cap = m.part('cap', { parent: 'head', size: [15, 7, 13], pivot: [7.5, 0, 6.5], at: [7, 7.8, 5.5] });
  cap.ellipsoid(7.5, 0.5, 6.5, 7.5, 4.4, 6.5, 'cap');
  rbox(cap, 0, 0, 0, 14, 1, 12, 'leaf', { r: 2 });
  // zeleni listici casice (kao na peteljci paprike) spusteni preko oboda
  for (const x of [2, 7, 12]) face(cap, x, 0, x, 1, 'leafL');
  if (big) face(cap, 5, 2, 9, 3, 'gold');
  // vrh kape: kupa od kugli koja ide unazad, pa pada, kao vrh paprike; zelena peteljka na kraju
  const tip = m.part('tip', { parent: 'cap', size: [9, 7, 11], pivot: [4.5, 0, 9], at: [7.5, 2.6, 5] });
  for (let i = 0; i <= 6; i++)
    tip.sphere(4.5, 1 + i * 0.4 - Math.max(0, i - 3) * 1, 9 - i * 1.25, 3.2 - i * 0.38, 'cap');
  tip.box(4, 0, 0, 4, 1, 0, 'leaf').set(4, 2, 0, 'leafL');
  // ruke: kratki rukavi kosulje, male sake
  for (const arm of [r.armL, r.armR]) {
    arm.box(0, 3, 0, 2, 6, 3, 'shirt').box(0, 3, 0, 2, 3, 3, 'vest');
    rbox(arm, 0, 0, 0, 2, 2, 3, 'skin');
    toneShade(arm, ['shirt', 'skin']);
  }
  // bodez: drska, zlatni stitnik, kratko secivo; na preobrazaju duze i zakrivljeno na vrhu
  const L = big ? 8 : 5;
  const d = m.part('dagger', { parent: 'armR', size: [3, 5, L + 6], pivot: [1.5, 1.5, 2], at: [1.5, 1, 2] });
  d.box(1, 1, 0, 1, 1, 2, 'leather').box(0, 1, 3, 2, 1, 3, 'gold').set(1, 2, 3, 'gold').set(1, 1, 0, 'gold');
  d.box(1, 0, 4, 1, 2, 3 + L, 'iron')
    .box(1, 2, 4, 1, 2, 3 + L, 'ironL')
    .set(1, 0, 3 + L, null)
    .set(1, 2, 3 + L, null);
  if (big)
    d.set(1, 3, 2 + L, 'ironL')
      .set(1, 3, 3 + L, 'iron')
      .set(1, 4, 3 + L, 'ironL');
  else d.set(1, 1, 4 + L, 'ironL');
  // preobrazaj: ljubicasti sal oko vrata koji leprsa iza
  if (big) {
    const sc = m.part('scarf', { parent: 'torso', size: [12, 9, 3], pivot: [6, 8, 2], at: [5, 6, 0.6] });
    sc.box(0, 7, 0, 11, 8, 2, 'scarf').box(1, 0, 0, 10, 6, 0, 'scarf');
    for (let y = 0; y <= 6; y += 2) sc.box(1, y, 0, 10, y, 0, 'scarfD');
    sc.box(1, 0, 0, 10, 0, 0, 'gold');
    toneShade(sc, ['scarf']);
  }

  const scarf = (a, b) =>
    big
      ? {
          scarf: [
            [0, { rx: a }],
            [0.5, { rx: b }],
          ],
        }
      : {};
  m.anim('idle', {
    dur: 1.2,
    keys: merge(idleKeys({ bob: 0.8, breathe: 3, arm: 6, out: 8, head: 6, armR: -30 }), {
      head: [
        [0, { rz: -4, ry: -6 }],
        [0.5, { rz: 5, ry: 6, rx: -2 }],
      ],
      legR: [
        [0, { rx: 0 }],
        [0.25, { rx: -12 }],
        [0.5, { rx: 0 }],
      ],
      dagger: [
        [0, { rx: -20 }],
        [0.5, { rx: -40 }],
      ],
      tip: [
        [0, { rx: 0, rz: -8 }],
        [0.5, { rx: 10, rz: 8 }],
      ],
      pouch: [
        [0, { rz: 0 }],
        [0.5, { rz: 6 }],
      ],
      ...scarf(-10, -20),
    }),
  });
  m.anim('walk', {
    dur: 0.46,
    keys: merge(walkKeys({ stride: 32, arm: 34, bob: 1.6, lean: 8, twist: 8, armR: -30, out: 8, low: 0.9 }), {
      dagger: [
        [0, { rx: -20 }],
        [0.5, { rx: -10 }],
      ],
      tip: [
        [0, { rx: 12, rz: -10 }],
        [0.25, { rx: 24 }],
        [0.5, { rx: 12, rz: 10 }],
        [0.75, { rx: 24 }],
      ],
      pouch: [
        [0, { rx: -14 }],
        [0.5, { rx: 14 }],
      ],
      ...scarf(-30, -45),
    }),
  });
  // brz ubod: ruka unazad, pa iskorak i ubod napred
  m.anim('attack', {
    dur: 0.42,
    loop: false,
    hit: 0.5,
    keys: {
      hips: [
        [0, { y: 0, z: 0 }],
        [0.3, { y: 0.6, z: -1 }],
        [0.5, { y: -0.6, z: 1.5 }],
        [1, { y: 0, z: 0 }],
      ],
      torso: [
        [0, { rx: 0, ry: 0 }],
        [0.3, { rx: -6, ry: 24 }],
        [0.5, { rx: 16, ry: -16 }],
        [1, { rx: 0, ry: 0 }],
      ],
      armR: [
        [0, { rx: -30, rz: 8 }],
        [0.3, { rx: 40, rz: 20 }],
        [0.5, { rx: -95, rz: -6 }],
        [1, { rx: -30, rz: 8 }],
      ],
      dagger: [
        [0, { rx: -20 }],
        [0.3, { rx: -30 }],
        [0.5, { rx: 0 }],
        [1, { rx: -20 }],
      ],
      armL: [
        [0, { rx: 0, rz: -8 }],
        [0.3, { rx: -40, rz: -30 }],
        [0.5, { rx: 30, rz: -20 }],
        [1, { rx: 0, rz: -8 }],
      ],
      legL: [
        [0, { rx: 0 }],
        [0.5, { rx: -30 }],
        [1, { rx: 0 }],
      ],
      legR: [
        [0, { rx: 0 }],
        [0.5, { rx: 24 }],
        [1, { rx: 0 }],
      ],
      tip: [
        [0, { rx: 0 }],
        [0.3, { rx: -10 }],
        [0.5, { rx: 30 }],
        [1, { rx: 0 }],
      ],
      ...(big
        ? {
            scarf: [
              [0, { rx: -10 }],
              [0.5, { rx: -50 }],
              [1, { rx: -10 }],
            ],
          }
        : {}),
    },
  });
  // bacanje bibera: leva ruka do kesice, pa zamah uvis iznad glave; poskok
  m.anim('cast', {
    dur: 0.7,
    loop: false,
    hit: 0.55,
    keys: {
      armL: [
        [0, { rx: 0, rz: -8 }],
        [0.3, { rx: 20, rz: -4 }],
        [0.55, { rx: -165, rz: -20 }],
        [1, { rx: 0, rz: -8 }],
      ],
      armR: [
        [0, { rx: -30, rz: 8 }],
        [0.55, { rx: -10, rz: 30 }],
        [1, { rx: -30, rz: 8 }],
      ],
      torso: [
        [0, { rx: 0, ry: 0 }],
        [0.3, { rx: 10, ry: 14 }],
        [0.55, { rx: -10, ry: -10 }],
        [1, { rx: 0, ry: 0 }],
      ],
      hips: [
        [0, { y: 0 }],
        [0.3, { y: -0.8 }],
        [0.55, { y: 2.5 }],
        [0.75, { y: -0.3 }],
        [1, { y: 0 }],
      ],
      head: [
        [0, { rx: 0 }],
        [0.55, { rx: -14, rz: 6 }],
        [1, { rx: 0 }],
      ],
      legL: [
        [0.3, { rx: 0 }],
        [0.55, { rx: -20 }],
        [0.75, { rx: 0 }],
      ],
      legR: [
        [0.3, { rx: 0 }],
        [0.55, { rx: 16 }],
        [0.75, { rx: 0 }],
      ],
      tip: [
        [0, { rx: 0 }],
        [0.55, { rx: 26 }],
        [0.8, { rx: -10 }],
        [1, { rx: 0 }],
      ],
      ...(big
        ? {
            scarf: [
              [0, { rx: -10 }],
              [0.55, { rx: -40 }],
              [1, { rx: -10 }],
            ],
          }
        : {}),
    },
  });
}

export const biberceT = model(
  'biberce-t',
  { voxel: 0.075, meta: { name: 'Biberče (preobražaj)', group: 'heroes' }, palette: PALETTE },
  m => biberce(m, true),
);

export default model('biberce', { voxel: 0.062, meta: { name: 'Biberče', group: 'heroes' }, palette: PALETTE }, m =>
  biberce(m, false),
);
