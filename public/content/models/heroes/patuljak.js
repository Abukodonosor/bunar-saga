// Patuljak: nizak i sirok rudar. Zelena siljata kapuljaca sa vrhom koji pada unazad, duga rida brada do pojasa,
// krupan crven nos, plava tunika, kozni pojas sa zlatnom kopcom, teske cizme; pijuk na ramenu (~26 voxela).
import { model } from '../../../engine/voxel/builder.js';
import { tones, rbox, toneShade, both, rig, merge, idleKeys, walkKeys } from './predanja-kit.js';

export default model(
  'patuljak',
  {
    voxel: 0.062,
    meta: { name: 'Patuljak', group: 'heroes' },
    palette: {
      ...tones({
        skin: '#f0b48a',
        hood: '#3f9a52',
        beard: '#e58a34',
        tunic: '#3f7fd0',
        pants: '#7a5232',
        boot: '#4a3022',
        leather: '#8a5a2c',
        gold: '#f4c44a',
        iron: '#a8b0ba',
        wood: '#8f6236',
      }),
      eye: '#1b1420',
      white: '#ffffff',
      ...tones({ nose: '#e2736a' }),
      blush: '#f08a7a',
    },
  },
  m => {
    const r = rig(m, {
      leg: [5, 5, 7],
      legPivotZ: 3,
      legGap: 3,
      hips: [14, 3, 9],
      torso: [16, 8, 9],
      head: [12, 9, 12],
      headAt: [0, -1, 0.5],
      arm: [5, 8, 5],
      armOut: 9.6,
      armY: 7,
    });
    // noge: kratke, teske cizme sa podvrnutim vrhom
    for (const leg of [r.legL, r.legR]) {
      rbox(leg, 0, 3, 0, 4, 5, 4, 'pants', { flatTop: true });
      rbox(leg, 0, 0, 0, 4, 3, 6, 'boot', { flatBottom: true });
      leg.box(0, 3, 0, 4, 3, 5, 'bootL');
      toneShade(leg, ['pants', 'boot']);
    }
    rbox(r.hips, 0, 0, 0, 13, 2, 8, 'pants');
    toneShade(r.hips, ['pants']);
    // trup: bacvast, plava tunika, siroki kozni pojas sa zlatnom kopcom, kozna torbica sa strane
    const t = r.torso;
    rbox(t, 0, 0, 0, 15, 7, 8, 'tunic', { r: 2, flatBottom: true });
    t.box(1, 0, 0, 14, 0, 8, 'tunic');
    t.box(0, 1, 0, 15, 2, 8, 'leather').paint(1, 1, 0, 14, 2, 8, 'leather');
    t.box(6, 0, 8, 9, 3, 8, 'gold').box(7, 1, 8, 8, 2, 8, 'leather');
    t.box(0, 0, 0, 15, 0, 8, 'tunicD');
    toneShade(t, ['tunic']);
    const pouch = m.part('pouch', { parent: 'hips', size: [3, 4, 4], pivot: [1.5, 3, 2], at: [-0.5, 3, 4.5] });
    rbox(pouch, 0, 0, 0, 2, 3, 3, 'leather').set(1, 2, 3, 'gold');
    // glava: okrugla, oci male i sjajne ispod cupavih obrva, veliki nos, rumeni obrazi
    const h = r.head;
    rbox(h, 0, 0, 0, 11, 8, 10, 'skin', { r: 2 });
    rbox(h, 1, 0, 1, 10, 8, 10, 'skin');
    both(h, 3, 4, 10, 4, 5, 10, 'eye');
    h.set(3, 5, 10, 'white').set(7, 5, 10, 'white');
    both(h, 2, 6, 10, 4, 6, 10, 'beard');
    both(h, 1, 6, 9, 1, 7, 10, 'beard');
    h.box(5, 2, 11, 6, 4, 11, 'nose').box(4, 3, 11, 7, 3, 11, 'nose').box(5, 4, 11, 6, 4, 11, 'noseL');
    h.box(5, 2, 10, 6, 2, 10, 'nose');
    both(h, 2, 3, 10, 2, 3, 10, 'blush');
    both(h, 0, 1, 4, 0, 5, 9, 'beard');
    h.box(2, 0, 9, 9, 2, 10, 'beard');
    // dugi brkovi i brada do pojasa: siroka gore, pa se suzava u vrh; pramenovi naizmenicno svetli i tamni
    const b = m.part('beard', { parent: 'head', size: [12, 12, 4], pivot: [6, 11, 1.5], at: [6, 1.6, 9.6] });
    for (let y = 0; y <= 11; y++) {
      const w = y >= 8 ? 6 : y >= 4 ? 5 : y >= 2 ? 3 : 2;
      b.box(6 - w, y, 0, 5 + w, y, 2, 'beard');
      if (y >= 6) b.box(6 - w, y, 3, 5 + w, y, 3, 'beard');
    }
    for (let x = 0; x <= 11; x++) b.paint(x, 0, 0, x, 11, 3, x % 3 === 0 ? 'beardL' : x % 3 === 2 ? 'beardD' : 'beard');
    b.box(2, 10, 3, 9, 11, 3, 'beard').box(1, 11, 3, 4, 11, 3, 'beardL').box(7, 11, 3, 10, 11, 3, 'beardL');
    b.box(5, 9, 3, 6, 10, 3, 'skinD').box(4, 10, 3, 7, 10, 3, 'beardD');
    b.box(5, 2, 3, 6, 2, 3, 'gold');
    toneShade(b, ['beard'], { bottom: false });
    // kapuljaca: obuhvata glavu, pa se siljati unazad u vrh koji se klati (poseban deo)
    const hood = m.part('hood', { parent: 'head', size: [14, 8, 14], pivot: [7, 2, 6.5], at: [6, 5.5, 5.5] });
    hood.ellipsoid(7, 2.5, 6.5, 7, 5.4, 7, 'hood');
    hood.box(2, 0, 10, 11, 3, 13, null).box(3, 0, 9, 10, 2, 13, null);
    for (let x = 1; x <= 12; x++)
      for (let z = 13; z >= 0; z--)
        if (hood.get(x, 4, z)) {
          hood.set(x, 4, z, 'hoodD');
          break;
        }

    // vrh kapuljace: kupa od kugli koja se savija unazad i pada, sa zlatnim praporcem na kraju
    const tip = m.part('tip', { parent: 'hood', size: [8, 7, 11], pivot: [4, 0, 9], at: [7, 5.5, 5.5] });
    for (let i = 0; i <= 7; i++)
      tip.sphere(4, 1 + i * 0.6 - Math.max(0, i - 4) * 0.9, 9 - i * 1.2, 3.1 - i * 0.33, 'hood');
    tip.box(3, 1, 0, 4, 2, 1, 'gold').set(3, 2, 0, 'goldL');
    // ruke: kratke i debele, rukavi sa kaisem, velike sake
    for (const [arm, side] of [
      [r.armL, -1],
      [r.armR, 1],
    ]) {
      rbox(arm, 0, 3, 0, 4, 7, 4, 'tunic');
      arm.box(0, 3, 0, 4, 3, 4, 'leather');
      arm.paint(side < 0 ? 4 : 0, 4, 0, side < 0 ? 4 : 0, 7, 4, 'tunicD', 'tunic');
      rbox(arm, 0, 0, 0, 4, 2, 4, 'skin');
      toneShade(arm, ['tunic', 'skin']);
    }
    // pijuk: drska duz z, gvozdena glava popreko (vrhovi gore i dole, savijeni napred), zlatni klin
    const pick = m.part('pick', { parent: 'armR', size: [4, 15, 17], pivot: [2, 7.5, 3], at: [2.5, 1, 2.5] });
    pick.box(1, 7, 0, 2, 8, 15, 'wood').box(1, 7, 0, 2, 7, 15, 'woodD').box(1, 7, 0, 2, 8, 2, 'leather');
    pick.box(0, 6, 12, 3, 9, 15, 'iron').box(1, 6, 15, 2, 9, 15, 'gold');
    for (let i = 1; i <= 6; i++) {
      const bend = Math.floor((i * i) / 12);
      pick.box(1, 9 + i - 1, 13 - bend, 2, 9 + i - 1, 14 - bend, i > 4 ? 'ironL' : 'iron');
      pick.box(1, 6 - i, 13 - bend, 2, 6 - i, 14 - bend, i > 4 ? 'ironL' : 'iron');
    }
    toneShade(pick, ['iron']);

    m.anim('idle', {
      dur: 1.5,
      keys: merge(idleKeys({ bob: 0.4, breathe: 3, arm: 4, out: 5, armR: -40 }), {
        pick: [
          [0, { rx: -40 }],
          [0.5, { rx: -44 }],
        ],
        beard: [
          [0, { rx: 0, rz: -2 }],
          [0.5, { rx: -4, rz: 2 }],
        ],
        tip: [
          [0, { rx: 0, rz: -6 }],
          [0.5, { rx: 6, rz: 6 }],
        ],
      }),
    });
    m.anim('walk', {
      dur: 0.5,
      keys: merge(walkKeys({ stride: 28, arm: 26, bob: 1.2, lean: 4, twist: 8, armR: -40, out: 5, low: 0.9 }), {
        pick: [
          [0, { rx: -36 }],
          [0.5, { rx: -50 }],
        ],
        beard: [
          [0, { rx: -2, rz: -5 }],
          [0.25, { rx: -8 }],
          [0.5, { rx: -2, rz: 5 }],
          [0.75, { rx: -8 }],
        ],
        tip: [
          [0, { rx: 10, rz: -10 }],
          [0.25, { rx: 18 }],
          [0.5, { rx: 10, rz: 10 }],
          [0.75, { rx: 18 }],
        ],
      }),
    });
    // pijuk iza glave pa zabijanje ispred nogu
    m.anim('attack', {
      dur: 0.6,
      loop: false,
      hit: 0.6,
      keys: {
        hips: [
          [0, { y: 0 }],
          [0.38, { y: 1 }],
          [0.6, { y: -0.5 }],
          [1, { y: 0 }],
        ],
        torso: [
          [0, { rx: 0 }],
          [0.38, { rx: -14 }],
          [0.6, { rx: 24 }],
          [1, { rx: 0 }],
        ],
        armR: [
          [0, { rx: -40, rz: 5 }],
          [0.38, { rx: -175, rz: -4 }],
          [0.6, { rx: -50, rz: -8 }],
          [1, { rx: -40, rz: 5 }],
        ],
        armL: [
          [0, { rx: 0, rz: -5 }],
          [0.38, { rx: -160, rz: 16 }],
          [0.6, { rx: -50, rz: 14 }],
          [1, { rx: 0, rz: -5 }],
        ],
        pick: [
          [0, { rx: -40 }],
          [0.38, { rx: 10 }],
          [0.6, { rx: 40 }],
          [1, { rx: -40 }],
        ],
        legL: [
          [0, { rx: 0 }],
          [0.6, { rx: -20 }],
          [1, { rx: 0 }],
        ],
        legR: [
          [0, { rx: 0 }],
          [0.6, { rx: 16 }],
          [1, { rx: 0 }],
        ],
        beard: [
          [0, { rx: 0 }],
          [0.38, { rx: 8 }],
          [0.6, { rx: -18 }],
          [1, { rx: 0 }],
        ],
        tip: [
          [0, { rx: 0 }],
          [0.38, { rx: -10 }],
          [0.6, { rx: 26 }],
          [1, { rx: 0 }],
        ],
      },
    });
    // pijuk visoko gore, slobodna ruka u pesnicu, mali skok od radosti
    m.anim('cast', {
      dur: 0.8,
      loop: false,
      hit: 0.5,
      keys: {
        armR: [
          [0, { rx: -40, rz: 5 }],
          [0.45, { rx: -170, rz: 10 }],
          [1, { rx: -40, rz: 5 }],
        ],
        pick: [
          [0, { rx: -40 }],
          [0.45, { rx: 70 }],
          [1, { rx: -40 }],
        ],
        armL: [
          [0, { rx: 0, rz: -5 }],
          [0.45, { rx: -60, rz: -60 }],
          [1, { rx: 0, rz: -5 }],
        ],
        hips: [
          [0, { y: 0 }],
          [0.25, { y: -0.8 }],
          [0.45, { y: 2.2 }],
          [0.62, { y: -0.4 }],
          [1, { y: 0 }],
        ],
        legL: [
          [0.25, { rx: 0 }],
          [0.45, { rx: -20 }],
          [0.62, { rx: 0 }],
        ],
        legR: [
          [0.25, { rx: 0 }],
          [0.45, { rx: 14 }],
          [0.62, { rx: 0 }],
        ],
        head: [
          [0, { rx: 0 }],
          [0.45, { rx: -12 }],
          [1, { rx: 0 }],
        ],
        tip: [
          [0, { rx: 0 }],
          [0.45, { rx: 20 }],
          [0.7, { rx: -10 }],
          [1, { rx: 0 }],
        ],
      },
    });
  },
);
