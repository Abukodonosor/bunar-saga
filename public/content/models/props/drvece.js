// Drvece nivoa: hrast, breza, bor, jela sa snegom, vrba, suvo drvo i vocka (vise velicina). Svako drvo ima dva
// dela: 'trunk' (stablo, koren) i 'crown' (krosnja ili grane) koja se lagano njise. Voxel 1/12 (12 voxela po polju):
// dovoljno detalja, a budzet lica mali, jer suma ima stotine stabala na ekranu.
import { model } from '../../../engine/voxel/builder.js';
import { fam, leafBlob, trunk, line, swayKeys, noise, cleanup } from './kit.js';

let V = 1 / 12,
  S = 18, // sirina dela: 1 polje + prepust krosnje
  C = S / 2;
// Velika stabla se grade krupnijim voxelom (1/10), da suma od stotina stabala ostane u budzetu lica; k se
// preracunava tako da velicina u svetu ostane ista.
function coarse(fn, k) {
  const keep = [V, S, C];
  V = 1 / 10;
  S = 15;
  C = 7.5;
  const md = fn(k * (10 / 12));
  [V, S, C] = keep;
  return md;
}

const bark = {
  ...fam('bark', '#4e3a2c', 0.7, 1.25),
  ...fam('birch', '#c4c0b4', 0.82, 1.06),
  ...fam('deadw', '#5e564c', 0.72, 1.2),
  ...fam('willowb', '#4a4232', 0.72, 1.25),
  knot: '#2a2420',
  moss: '#4a6a3a',
};

// Opsti kostur drveta: stablo do visine trunkH, krosnja kao deo na visini crownY (lokalno od 0).
function tree(id, name, palette, { trunkH, crownY, crownH, dur = 3.4, sway = 2 }, fnTrunk, fnCrown) {
  return model(id, { voxel: V, meta: { name, group: 'props' }, palette: { ...bark, ...palette } }, m => {
    const t = m.part('trunk', { size: [S, trunkH, S], pivot: [C, 0, C], at: [0, 0, 0] });
    fnTrunk(t);
    cleanup(t);
    // krosnja sme da prepusti preko polja: deo je siri od stabla, a sredina (C) se za nju privremeno pomera
    const keepC = C,
      Sc = S + 4;
    const c = m.part('crown', {
      parent: 'trunk',
      size: [Sc, crownH, Sc],
      pivot: [Sc / 2, 0, Sc / 2],
      at: [C, crownY, C],
    });
    C = Sc / 2;
    fnCrown(c);
    cleanup(c);
    C = keepC;
    m.anim('idle', { dur, keys: { crown: swayKeys(sway, sway * 0.7) } });
  });
}

// Koren: kratke kose grane pri dnu stabla.
function roots(t, r, k, n = 4, seed = 0) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + seed;
    line(
      t,
      [C + Math.cos(a) * r * 0.6, 2, C + Math.sin(a) * r * 0.6],
      [C + Math.cos(a) * (r + 2.5), 0, C + Math.sin(a) * (r + 2.5)],
      1.1,
      0.6,
      k,
    );
  }
}

// ---- hrast: debelo stablo, dve grane, okrugla krosnja od vise grupa lisca
function oak(id, name, k) {
  const th = Math.round(13 * k),
    ch = Math.round(24 * k);
  return tree(
    id,
    name,
    { ...fam('oak', '#3a5e34', 0.7, 1.28), acorn: '#7a5a34' },
    { trunkH: th + 4, crownY: th - 3, crownH: ch },
    t => {
      trunk(t, C, C, 2.2 * Math.min(1, k + 0.15), 0, th + 3, 'bark', 1);
      roots(t, 2.2, 'barkD', 5, 0.4);
      line(t, [C, th - 3, C], [C + 4 * k, th + 3, C + 1], 1.2, 0.8, 'bark');
      line(t, [C, th - 2, C], [C - 4 * k, th + 3, C - 1], 1.2, 0.8, 'barkD');
      t.set(C - 2, Math.round(th * 0.5), C + 1, 'knot')
        .set(C + 1, 2, C - 1, 'moss')
        .set(C - 1, 1, C + 1, 'moss');
    },
    c => {
      const r = 9 * k;
      leafBlob(c, C, ch * 0.45, C, r, ch * 0.32, r, 'oak', 1);
      leafBlob(c, C + 3.5 * k, ch * 0.58, C - 2 * k, r * 0.62, ch * 0.27, r * 0.62, 'oak', 2);
      leafBlob(c, C - 3.5 * k, ch * 0.62, C + 2 * k, r * 0.6, ch * 0.26, r * 0.6, 'oak', 3);
      leafBlob(c, C, ch * 0.8, C, r * 0.55, ch * 0.2, r * 0.55, 'oak', 4);
    },
  );
}
export const hrast = coarse(k => oak('hrast', 'Hrast', k), 1);
export const hrastMali = oak('hrast-mali', 'Mladi hrast', 0.64);

// ---- breza: tanko belo stablo sa crnim crticama, uska svetla krosnja u slojevima
export const breza = tree(
  'breza',
  'Breza',
  { ...fam('birchl', '#62844a', 0.72, 1.22) },
  { trunkH: 26, crownY: 10, crownH: 23 },
  t => {
    trunk(t, C, C, 1.3, 0, 25, 'birch', 3);
    for (let y = 2; y < 25; y += 3) t.set(C - 1 + (y % 2), y, C, 'knot').set(C - 1, y + 1, C - 1 + (y % 2), 'knot');
    line(t, [C, 14, C], [C + 4, 20, C + 1], 0.6, 0.5, 'birchD');
    line(t, [C, 17, C], [C - 4, 22, C], 0.6, 0.5, 'birchD');
    roots(t, 1.3, 'birchD', 3, 1);
  },
  c => {
    leafBlob(c, C, 7, C, 5.6, 6, 5.6, 'birchl', 5);
    leafBlob(c, C + 1, 13, C - 1, 5, 6, 5, 'birchl', 6);
    leafBlob(c, C - 1, 18, C + 1, 4, 5, 4, 'birchl', 7);
    leafBlob(c, C + 3.5, 9, C + 2, 3, 3.5, 3, 'birchl', 8);
  },
);

// ---- bor i jela: slojevi kupa od sirokog ka uskom; jela ima sneg na vrhu svakog sloja
function conifer(id, name, k, snow) {
  const th = Math.round(8 * k),
    ch = Math.round(31 * k),
    tiers = 4;
  return tree(
    id,
    name,
    snow
      ? { ...fam('fir', '#234a40', 0.7, 1.3), ...fam('snow', '#dce4ec', 0.86, 1.05) }
      : { ...fam('fir', '#24503a', 0.7, 1.3), cone: '#8a5a32' },
    { trunkH: th + 3, crownY: th - 1, crownH: ch + 2, dur: 4, sway: 1.5 },
    t => {
      trunk(t, C, C, 1.4 * Math.min(1, k + 0.2), 0, th + 2, 'bark', 2);
      roots(t, 1.4, 'barkD', 4, 0.2);
    },
    c => {
      c.box(C - 1, 0, C - 1, C, ch, C, 'barkD');
      const step = ch / (tiers + 0.6);
      for (let i = 0; i < tiers; i++) {
        const y0 = Math.round(i * step),
          hgt = Math.round(step * 1.45),
          r0 = (7.6 - i * (5.4 / tiers)) * Math.min(1, k + 0.1);
        for (let y = 0; y < hgt; y++) {
          const r = r0 * (1 - y / hgt) + 0.6;
          for (let z = Math.floor(C - r); z <= Math.ceil(C + r); z++)
            for (let x = Math.floor(C - r); x <= Math.ceil(C + r); x++) {
              const d = Math.hypot(x + 0.5 - C, z + 0.5 - C);
              if (d > r) continue;
              const n = noise(x, y0 + y, z + (snow ? 50 : 0)),
                rim = d > r - 1.2;
              const col = rim && y < 2 ? 'firD' : n > 0.8 ? 'firL' : n < 0.18 ? 'firD' : 'fir';
              c.set(x, y0 + y, z, col);
            }
        }
        // spusteni vrhovi grana na ivici sloja
        for (let a = 0; a < 6; a++) {
          const ang = a * 1.05 + i,
            r = r0 + 0.3;
          c.set(Math.floor(C + Math.cos(ang) * r), y0, Math.floor(C + Math.sin(ang) * r), 'firD');
        }
      }
      // sneg: kape na svakoj gornjoj povrsini slojeva (voxel bez suseda iznad), ponegde zelena proviruje
      if (snow) {
        const [w, hh, d] = c.size;
        for (let z = 0; z < d; z++)
          for (let x = 0; x < w; x++)
            for (let y = 0; y < hh - 1; y++)
              if (c.get(x, y, z) && !c.get(x, y + 1, z) && noise(x, y, z + 77) < 0.42)
                c.set(x, y, z, noise(z, x, y) < 0.3 ? 'snowD' : noise(x, z, 3) < 0.5 ? 'snowL' : 'snow');
      }
      c.set(C, ch + 1, C, snow ? 'snowL' : 'firL').set(C - 1, ch, C, snow ? 'snow' : 'fir');
      if (!snow)
        for (const [x, z] of [
          [C + 3, C + 2],
          [C - 3, C - 1],
        ])
          c.set(x, Math.round(step * 0.9), z, 'cone');
    },
  );
}
export const bor = coarse(k => conifer('bor', 'Bor', k, false), 1);
export const borMali = conifer('bor-mali', 'Mladi bor', 0.6, false);
export const jela = coarse(k => conifer('jela', 'Jela pod snegom', k, true), 0.94);
export const jelaMala = conifer('jela-mala', 'Mlada jela pod snegom', 0.56, true);

// ---- vrba: kratko debelo stablo, siroka kapa i niti lisca koje vise do tla
export const vrba = tree(
  'vrba',
  'Vrba',
  { ...fam('wil', '#566e42', 0.7, 1.25) },
  { trunkH: 14, crownY: 4, crownH: 26, dur: 4.2, sway: 2.4 },
  t => {
    trunk(t, C, C, 2.1, 0, 12, 'willowb', 4);
    roots(t, 2, 'willowbD', 5, 0.9);
    line(t, [C, 9, C], [C + 4, 13, C + 2], 1.1, 0.8, 'willowb');
    line(t, [C, 10, C], [C - 4, 13, C - 2], 1.1, 0.8, 'willowbD');
    t.set(C + 2, 3, C + 1, 'moss')
      .set(C - 2, 5, C - 1, 'moss')
      .set(C + 1, 7, C + 2, 'moss');
  },
  c => {
    leafBlob(c, C, 18, C, 7.6, 4.6, 7.6, 'wil', 9);
    leafBlob(c, C, 22, C, 5.5, 3.5, 5.5, 'wil', 10);
    // niti: od ivice kape naniže, razlicite duzine, svetli vrhovi
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2,
        r = 7.2 + noise(i, 1, 1) * 1.3,
        x = Math.floor(C + Math.cos(a) * r),
        z = Math.floor(C + Math.sin(a) * r),
        len = 6 + Math.floor(noise(i, 2, 2) * 9);
      for (let y = 16; y > 16 - len && y >= 1; y--)
        c.set(x, y, z, y === 17 - len ? 'wilL' : (y + i) % 4 ? 'wil' : 'wilD');
    }
  },
);

// ---- suvo drvo: krivo sivo stablo, grane u svim pravcima bez lisca (mocvara)
export const suvoDrvo = tree(
  'suvo-drvo',
  'Suvo drvo',
  { fungus: '#a8946a', crow: '#222028' },
  { trunkH: 14, crownY: 11, crownH: 16, dur: 5, sway: 1 },
  t => {
    line(t, [C, 0, C], [C + 1, 13, C - 1], 1.8, 1.1, 'deadw');
    roots(t, 1.6, 'deadwD', 4, 0.6);
    t.set(C - 1, 4, C + 1, 'fungus')
      .set(C, 4, C + 2, 'fungus')
      .set(C + 1, 6, C - 2, 'deadwD');
  },
  c => {
    const br = [
      [[C + 1, 0, C - 1], [C + 7, 9, C + 1], 1, 0.5],
      [[C + 1, 2, C - 1], [C - 6, 11, C - 2], 1, 0.5],
      [[C + 1, 1, C - 1], [C + 1, 15, C], 0.9, 0.5],
      [[C + 1, 4, C - 1], [C + 3, 10, C - 7], 0.7, 0.5],
      [[C + 4, 5, C], [C + 7, 13, C + 4], 0.6, 0.5],
      [[C - 3, 6, C - 1], [C - 7, 8, C + 5], 0.6, 0.5],
    ];
    br.forEach(([a, b, r0, r1], i) => line(c, a, b, r0, r1, i % 2 ? 'deadwD' : 'deadw'));
    c.box(C - 7, 8, C + 5, C - 6, 9, C + 5, 'crow')
      .set(C - 6, 10, C + 5, 'crow')
      .set(C - 5, 9, C + 5, 'fungus');
  },
);

// ---- vocka: niska okrugla krosnja sa crvenim jabukama (sela, polja)
export const vocka = tree(
  'vocka',
  'Voćka',
  { ...fam('fruit', '#40683a', 0.7, 1.25), ...fam('apple', '#a8342a', 0.75, 1.25), blossom: '#d0c4c8' },
  { trunkH: 11, crownY: 8, crownH: 16 },
  t => {
    trunk(t, C, C, 1.4, 0, 10, 'bark', 5);
    line(t, [C, 7, C], [C + 3, 10, C + 1], 0.9, 0.7, 'bark');
    line(t, [C, 8, C], [C - 3, 10, C - 1], 0.9, 0.7, 'barkD');
    roots(t, 1.4, 'barkD', 3, 0.3);
  },
  c => {
    leafBlob(c, C, 7, C, 7.2, 5.4, 7.2, 'fruit', 11);
    leafBlob(c, C + 1, 10.5, C - 1, 4.8, 3.6, 4.8, 'fruit', 12);
    for (let i = 0; i < 14; i++) {
      const a = i * 2.39,
        y = 3 + (i % 5) * 2,
        r = 6.4 - Math.abs(y - 7) * 0.45,
        x = Math.floor(C + Math.cos(a) * r),
        z = Math.floor(C + Math.sin(a) * r);
      c.set(x, y, z, i % 3 ? 'apple' : 'appleL');
      if (i % 4 === 0) c.set(x, y + 1, z, 'blossom');
    }
  },
);
