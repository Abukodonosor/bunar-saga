// Preobrazeni Marko (nivo 10): isti junak, ali velicanstveniji. Zlatni oklop na grudima i naramenici, tamnocrveni
// dolama, dug plavi plast sa zlatnim porubom koji leprsa, kalpak sa zlatnom krunom i svetlecim kamenom, i veci
// zlatni buzdovan sa svetlecim siljcima. Telo, lice i animacije deli sa obicnim Markom (marko.js).
import { model } from '../../../engine/voxel/builder.js';
import { tones, rbox, toneShade, both } from './predanja-kit.js';
import { MARKO_PALETTE, markoBody, markoHead, mace, markoAnims } from './marko.js';

export default model(
  'marko-t',
  {
    voxel: 0.056,
    meta: { name: 'Marko Kraljević (preobražaj)', group: 'heroes' },
    palette: {
      ...MARKO_PALETTE,
      ...tones({ royal: '#a81f30', capeT: '#2a4fae', glow: '#fff09a', gem: '#4ad8ff' }),
    },
  },
  m => {
    const r = markoBody(m, { tunic: 'royal', cape: 'capeT' }, { capeLen: 17 });
    markoHead(m, r);
    // zlatni grudni oklop preko dolame, sa svetlecim kamenom u sredini
    const t = m.part('plate', { parent: 'torso', size: [12, 7, 2], pivot: [6, 0, 0], at: [7, 1.6, 7.4] });
    rbox(t, 0, 0, 0, 11, 6, 1, 'gold', { r: 1 });
    t.box(3, 1, 1, 8, 6, 1, 'goldL').box(5, 2, 1, 6, 4, 1, 'gem').set(5, 4, 1, 'gemL');
    both(t, 1, 0, 1, 3, 0, 1, 'goldD');
    t.box(4, 0, 1, 7, 0, 1, 'goldD');
    toneShade(t, ['gold'], { bottom: false });
    // zlatne cizme (stitnici potkolenice)
    for (const leg of [r.legL, r.legR]) leg.box(0, 4, 5, 4, 6, 5, 'gold').box(1, 5, 5, 3, 5, 5, 'goldL');
    // naramenice: zaobljene zlatne ploce na vrhu ruku, sa tri sloja i svetlecom zakivkom
    for (const [arm, side] of [
      [r.armL, -1],
      [r.armR, 1],
    ]) {
      const pad = m.part(side < 0 ? 'padL' : 'padR', {
        parent: arm.name,
        size: [7, 5, 7],
        pivot: [3.5, 2, 3.5],
        at: [2 + side * 0.5, 8.5, 2.5],
      });
      rbox(pad, 0, 1, 0, 6, 4, 6, 'gold', { r: 2, flatBottom: true });
      pad.box(0, 1, 0, 6, 1, 6, 'goldD').paint(0, 1, 0, 6, 1, 6, 'goldD');
      pad.box(1, 0, 1, 5, 0, 5, 'goldD');
      pad.set(3, 3, 6, 'glow').set(3, 4, 5, 'glowL');
      toneShade(pad, ['gold'], { bottom: false });
    }
    // kalpak sa zlatnom krunom: krzno, crveni vrh, zlatni zupci sa kamenjem i svetleca perjanica
    const c = m.part('cap', { parent: 'head', size: [13, 9, 12], pivot: [6.5, 0, 6], at: [6, 8.6, 5.5] });
    rbox(c, 0, 0, 0, 12, 2, 11, 'fur');
    for (let x = 0; x <= 12; x += 2) c.paint(x, 0, 0, x, 2, 11, 'furL', 'fur');
    rbox(c, 1, 3, 1, 11, 5, 10, 'capR', { r: 2, flatBottom: true });
    rbox(c, 0, 1, 0, 12, 3, 11, 'gold', { r: 1 }).box(1, 1, 1, 11, 3, 10, 'capR');
    for (const [x, z] of [
      [6, 11],
      [2, 10],
      [10, 10],
      [0, 6],
      [12, 6],
    ])
      c.box(x, 4, z, x, x === 6 ? 5 : 4, z, 'gold');
    c.box(5, 2, 11, 7, 2, 11, 'gem').set(6, 2, 11, 'gemL');
    c.box(6, 5, 10, 6, 7, 10, 'glow').box(7, 6, 9, 7, 8, 9, 'glowL').set(6, 8, 9, 'glowL');
    toneShade(c, ['capR', 'gold']);
    // veci zlatni buzdovan sa svetlecim siljcima
    mace(m, 'armR', { big: 1.18, metal: 'gold', tip: 'glow' });
    markoAnims(m);
  },
);
