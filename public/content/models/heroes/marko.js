// Marko Kraljevic: krupan junak sa velikim brkovima, krznenim kalpakom sa crvenim vrhom i perjanicom, crvenim
// dolamom sa zlatnim gajtanima, plavim pojasom i plastom; buzdovan u desnoj ruci. Referentni model za stil:
// okrugla glava sa zaobljenim uglovima, izrazajno lice, tri tona po boji (~33 voxela).
import { model } from '../../../engine/voxel/builder.js';
import { tones, rbox, toneShade, both, rig, merge, idleKeys, walkKeys } from './predanja-kit.js';

export const MARKO_PALETTE = {
  ...tones({
    skin: '#efb88e',
    tunic: '#c9372d',
    gold: '#f4c34c',
    sash: '#2f68ba',
    pants: '#3d4568',
    boot: '#6e4024',
    fur: '#5f3d25',
    capR: '#cf3b2f',
    cape: '#8a2230',
    hair: '#3d2517',
    wood: '#7c5631',
    iron: '#a4adb8',
    shirt: '#f4efe3',
  }),
  eye: '#1b1420',
  white: '#ffffff',
  blush: '#f08f7d',
  mouth: '#7c2a25',
};

// Telo Marka (koristi ga i preobrazeni Marko, sa drugim bojama i dodacima).
export function markoBody(m, c = {}, { capeLen = 13 } = {}) {
  const k = { tunic: 'tunic', sash: 'sash', pants: 'pants', cape: 'cape', ...c };
  const r = rig(m, {
    leg: [5, 9, 7],
    legPivotZ: 3,
    legGap: 2.7,
    hips: [13, 3, 8],
    torso: [14, 9, 8],
    head: [12, 10, 12],
    headAt: [0, -1, 0.5],
    arm: [4, 10, 5],
    armOut: 8.3,
    armY: 8,
  });
  // noge: corsirane pantalone, cizme sa zlatnim porubom i malo podignutim vrhom
  for (const leg of [r.legL, r.legR]) {
    rbox(leg, 0, 4, 0, 4, 9, 4, k.pants, { flatTop: true });
    rbox(leg, 0, 0, 0, 4, 3, 5, 'boot', { flatBottom: true });
    leg.box(1, 0, 6, 3, 1, 6, 'boot').set(2, 2, 6, 'bootL');
    leg.box(0, 4, 0, 4, 4, 4, 'gold');
    toneShade(leg, [k.pants, 'boot', 'gold']);
  }
  // kukovi: pantalone i siroki plavi pojas sa cvorom koji visi napred-desno
  rbox(r.hips, 0, 0, 0, 12, 2, 7, k.pants);
  r.hips.box(0, 1, 0, 12, 2, 7, k.sash).box(1, 1, 7, 11, 1, 7, k.sash + 'L');
  r.hips.box(9, 0, 7, 10, 2, 7, k.sash + 'D').set(9, 0, 7, k.sash);
  // trup: dolama sa ramenima, bela kosulja u V, zlatni gajtani i dugmad
  const t = r.torso;
  rbox(t, 1, 0, 0, 12, 8, 7, k.tunic, { flatBottom: true });
  rbox(t, 0, 4, 1, 13, 8, 6, k.tunic);
  t.box(5, 4, 7, 8, 8, 7, 'shirt').box(6, 2, 7, 7, 3, 7, 'shirt');
  t.box(4, 8, 7, 9, 8, 7, 'shirtL');
  for (const y of [2, 4, 6]) both(t, 3, y, 7, 4, y, 7, 'gold');
  both(t, 2, 2, 7, 2, 6, 7, 'goldD');
  t.box(1, 0, 0, 12, 0, 7, 'gold');
  t.paint(0, 1, 0, 0, 8, 7, k.tunic + 'D', k.tunic).paint(13, 1, 0, 13, 8, 7, k.tunic + 'D', k.tunic);
  toneShade(t, [k.tunic, 'shirt']);
  // plast iza ramena: zlatni porub gore, tamniji nabori
  const top = capeLen - 1;
  const cape = m.part('cape', { parent: 'torso', size: [14, capeLen, 2], pivot: [7, top, 1], at: [7, 8.5, -0.3] });
  rbox(cape, 0, 0, 0, 13, top, 1, k.cape, { flatTop: true });
  for (const x of [3, 6, 9, 12]) cape.paint(x, 0, 1, x, top - 1, 1, k.cape + 'D');
  cape.box(0, 0, 0, 13, 0, 1, k.cape + 'D').box(0, top, 0, 13, top, 1, 'gold');
  // ruke: rukavi sa zlatnim manzetnama, okrugle sake
  for (const [arm, side] of [
    [r.armL, -1],
    [r.armR, 1],
  ]) {
    rbox(arm, 0, 3, 0, 3, 9, 4, k.tunic);
    arm.box(0, 3, 0, 3, 3, 4, 'gold');
    arm.paint(side < 0 ? 3 : 0, 4, 0, side < 0 ? 3 : 0, 8, 4, k.tunic + 'D', k.tunic);
    arm.box(side < 0 ? 0 : 3, 7, 1, side < 0 ? 0 : 3, 8, 3, 'gold');
    rbox(arm, 0, 0, 0, 3, 2, 4, 'skin');
    toneShade(arm, [k.tunic, 'skin']);
  }
  return r;
}

// Glava sa licem: okrugla (r=2), oci sa odsjajem, guste obrve, nos, veliki brkovi koji se spustaju niz obraze.
export function markoHead(m, r, { brow = 'hair' } = {}) {
  const h = r.head;
  rbox(h, 0, 0, 0, 11, 9, 10, 'skin', { r: 2 });
  rbox(h, 1, 0, 1, 10, 9, 10, 'skin');
  h.paint(0, 0, 0, 11, 9, 3, 'hair').paint(0, 3, 0, 11, 9, 5, 'hair', 'skin');
  h.paint(0, 2, 4, 11, 8, 6, 'skin');
  both(h, 0, 3, 4, 0, 7, 6, 'hair'); // zalisci
  // oci (2x3) sa belim odsjajem, obrve nakrivljene ka sredini: odlucan, ali vedar pogled
  both(h, 3, 4, 10, 4, 6, 10, 'eye');
  h.set(3, 6, 10, 'white').set(7, 6, 10, 'white');
  both(h, 2, 7, 10, 3, 7, 10, brow);
  both(h, 4, 8, 10, 2, 8, 10, brow);
  h.set(4, 7, 10, brow).set(7, 7, 10, brow);
  both(h, 2, 3, 10, 2, 3, 10, 'blush');
  h.box(5, 3, 11, 6, 4, 11, 'skin').box(5, 3, 11, 6, 3, 11, 'skinD');
  // brkovi: preko gornje usne, krajevi niz obraze
  h.box(2, 2, 10, 9, 2, 10, 'hair').box(3, 2, 11, 8, 2, 11, 'hair').box(4, 2, 11, 7, 2, 11, 'hairL');
  both(h, 1, 1, 9, 2, 2, 10, 'hair');
  both(h, 1, 0, 9, 1, 1, 10, 'hair');
  h.box(4, 1, 10, 7, 1, 10, 'mouth').set(5, 1, 10, 'white').set(6, 1, 10, 'white');
  h.box(4, 0, 10, 7, 0, 10, 'skinD');
  return h;
}

// Kalpak: visok krzneni obod (pruge krzna), crveni vrh sa kesom koja pada pozadi, zlatna kopca sa perjanicom.
export function cap(m) {
  const c = m.part('cap', { parent: 'head', size: [13, 7, 12], pivot: [6.5, 0, 6], at: [6, 8.6, 5.5] });
  rbox(c, 0, 0, 0, 12, 2, 11, 'fur');
  for (let x = 0; x <= 12; x += 2) c.paint(x, 0, 0, x, 2, 11, 'furL', 'fur');
  c.paint(0, 0, 0, 12, 0, 11, 'furD');
  rbox(c, 1, 3, 1, 11, 5, 10, 'capR', { r: 2, flatBottom: true });
  rbox(c, 7, 2, 0, 11, 4, 3, 'capR');
  c.box(5, 1, 11, 7, 2, 11, 'gold').set(6, 2, 11, 'goldL');
  c.box(6, 3, 11, 6, 5, 11, 'white').box(7, 5, 11, 7, 6, 11, 'white').set(7, 6, 10, 'white');
  toneShade(c, ['capR']);
  return c;
}

// Buzdovan: drska duz z (drzi se napred), zlatni okovi, okrugla gvozdena glava sa siljcima i zlatnim vrhom.
export function mace(m, parent, { big = 1, metal = 'iron', tip = metal + 'L' } = {}) {
  const R = 3.5 * big,
    L = Math.round(11 * big),
    n = Math.ceil(R) * 2 + 3,
    c = n / 2,
    hz = L + R + 0.5;
  const md = m.part('mace', { parent, size: [n, n, Math.ceil(hz + R + 2)], pivot: [c, c, 3], at: [2, 1, 2.5] });
  md.cylinder('z', c, c, 1, 0, L, 'wood')
    .cylinder('z', c, c, 1.6, 0, 1, 'gold')
    .cylinder('z', c, c, 1.6, L - 1, L, 'gold');
  md.sphere(c, c, hz, R, metal);
  md.ellipsoid(c, c - 0.9, hz, R - 0.4, R - 1.1, R - 0.4, metal + 'D');
  md.ellipsoid(c, c + 0.4, hz, R - 0.3, R - 0.6, R - 0.3, metal);
  // siljci: kratki klinovi od povrsine napolje (spojeni sa kuglom), vrhovi svetliji
  const f = Math.floor,
    q = Math.SQRT1_2;
  for (const [dx, dy, dz] of [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [q, q, 0.4],
    [-q, q, -0.4],
    [q, -q, -0.4],
    [-q, -q, 0.4],
    [0, q, -q],
    [0, -q, -q],
  ])
    for (const s of [R - 1, R - 0.3, R + 0.6])
      md.set(f(c + dx * s), f(c + dy * s), f(hz + dz * s), s > R ? tip : metal);
  md.box(f(c) - 1, f(c) - 1, f(hz + R), f(c), f(c), f(hz + R) + 1, 'gold').box(
    f(c) - 1,
    f(c) - 1,
    f(hz + R) + 1,
    f(c),
    f(c),
    f(hz + R) + 1,
    'goldL',
  );
  toneShade(md, ['wood']);
  return md;
}

// Animacije Marka (deli ih i preobrazeni Marko): sirok, samouveren stav, buzdovan na ramenu u mirovanju.
export function markoAnims(m) {
  m.anim('idle', {
    dur: 1.7,
    keys: merge(idleKeys({ bob: 0.5, breathe: 3, armR: -28, out: 12 }), {
      cap: [
        [0, { rz: 0 }],
        [0.5, { rz: 3 }],
      ],
      cape: [
        [0, { rx: -6 }],
        [0.5, { rx: -10 }],
      ],
      mace: [
        [0, { rx: -58 }],
        [0.5, { rx: -54 }],
      ],
    }),
  });
  m.anim('walk', {
    dur: 0.62,
    keys: merge(walkKeys({ stride: 30, arm: 26, bob: 1.1, armR: -25 }), {
      cape: [
        [0, { rx: -20 }],
        [0.25, { rx: -30 }],
        [0.5, { rx: -20 }],
        [0.75, { rx: -30 }],
      ],
      cap: [
        [0, { rz: -3 }],
        [0.5, { rz: 3 }],
      ],
      mace: [
        [0, { rx: -45 }],
        [0.5, { rx: -60 }],
      ],
    }),
  });
  // zamah iznad glave pa udarac ka zemlji ispred: zglob (mace) se savija da glava buzdovana padne nadole
  m.anim('attack', {
    dur: 0.62,
    loop: false,
    hit: 0.6,
    keys: {
      hips: [
        [0, { y: 0 }],
        [0.38, { y: 1 }],
        [0.6, { y: -0.6 }],
        [1, { y: 0 }],
      ],
      torso: [
        [0, { rx: 0, ry: 0 }],
        [0.38, { rx: -12, ry: 20 }],
        [0.6, { rx: 18, ry: -10 }],
        [1, { rx: 0, ry: 0 }],
      ],
      head: [
        [0, { rx: 0 }],
        [0.38, { rx: -8 }],
        [0.6, { rx: 6 }],
        [1, { rx: 0 }],
      ],
      armR: [
        [0, { rx: -28, rz: 6 }],
        [0.38, { rx: -170, rz: 12 }],
        [0.6, { rx: -55, rz: -6 }],
        [1, { rx: -28, rz: 6 }],
      ],
      mace: [
        [0, { rx: -58 }],
        [0.38, { rx: 40 }],
        [0.6, { rx: 70 }],
        [1, { rx: -58 }],
      ],
      armL: [
        [0, { rx: 0, rz: -6 }],
        [0.38, { rx: -50, rz: -30 }],
        [0.6, { rx: 25, rz: -14 }],
        [1, { rx: 0, rz: -6 }],
      ],
      legL: [
        [0, { rx: 0 }],
        [0.38, { rx: -14 }],
        [0.6, { rx: -26 }],
        [1, { rx: 0 }],
      ],
      legR: [
        [0, { rx: 0 }],
        [0.38, { rx: 10 }],
        [0.6, { rx: 18 }],
        [1, { rx: 0 }],
      ],
      cape: [
        [0, { rx: -8 }],
        [0.38, { rx: -14 }],
        [0.6, { rx: -45 }],
        [1, { rx: -8 }],
      ],
      cap: [
        [0, { rz: 0 }],
        [0.6, { rz: -6 }],
        [1, { rz: 0 }],
      ],
    },
  });
  // junacka snaga: buzdovan visoko u vis, leva pesnica stegnuta, mali skok
  m.anim('cast', {
    dur: 0.85,
    loop: false,
    hit: 0.5,
    keys: {
      armR: [
        [0, { rx: -28, rz: 6 }],
        [0.45, { rx: -172, rz: 4 }],
        [0.55, { rx: -176, rz: 14 }],
        [1, { rx: -28, rz: 6 }],
      ],
      mace: [
        [0, { rx: -58 }],
        [0.45, { rx: 80 }],
        [1, { rx: -58 }],
      ],
      armL: [
        [0, { rx: 0, rz: -6 }],
        [0.45, { rx: -40, rz: -50 }],
        [1, { rx: 0, rz: -6 }],
      ],
      torso: [
        [0, { rx: 0 }],
        [0.45, { rx: -10 }],
        [0.6, { rx: 6 }],
        [1, { rx: 0 }],
      ],
      hips: [
        [0, { y: 0 }],
        [0.25, { y: -1 }],
        [0.45, { y: 2.5 }],
        [0.62, { y: -0.6 }],
        [1, { y: 0 }],
      ],
      legL: [
        [0.25, { rx: -8 }],
        [0.45, { rx: 6 }],
        [1, { rx: 0 }],
      ],
      legR: [
        [0.25, { rx: -8 }],
        [0.45, { rx: 10 }],
        [1, { rx: 0 }],
      ],
      head: [
        [0, { rx: 0 }],
        [0.45, { rx: -14 }],
        [1, { rx: 0 }],
      ],
      cape: [
        [0, { rx: -8 }],
        [0.45, { rx: -30 }],
        [1, { rx: -8 }],
      ],
    },
  });
}

export default model(
  'marko',
  { voxel: 0.055, meta: { name: 'Marko Kraljević', group: 'heroes' }, palette: MARKO_PALETTE },
  m => {
    const r = markoBody(m);
    markoHead(m, r);
    cap(m);
    mace(m, 'armR');
    markoAnims(m);
  },
);
