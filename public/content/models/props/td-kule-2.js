// Kule TD moda uvedene redizajnom (content/td/kule.js): gnezdo, lubarda, barjak, vidarica, vilinsko kolo, siljci,
// rudnik zelja i Junakov kip. Isti dogovor kao td-kule.js: 2x2 polja, tri modela po vrsti (`td-<vrsta>-1..3`, treci je
// za nivoe 3-5), svaki visi i bogatiji, a deo 'top' je ono sto se pomera u animaciji 'attack'.
import { model } from '../../../engine/voxel/builder.js';
import { cyc, stoneBox, planks, line, noise } from './kit.js';
import { PAL, ROMAN, meta, plinth, anims } from './td-kule.js';

const P = {
  ...PAL,
  bone: '#cfc7ae',
  snake: '#5f8f3a',
  snakeD: '#3d6226',
  glowPoison: '#a6f04a',
  glowHeal: '#8affc0',
  glowWish: '#ffe27a',
  glowFairy: '#d7a6ff',
  water: '#5cc0ee',
};
const make = (id, name, L, glow, fn) =>
  model(`td-${id}-${L}`, { voxel: 1 / 12, meta: meta(`${name} ${ROMAN[L]}`), palette: P, glow }, m => fn(m, L));
const RECOIL = [
  [0, { sy: 1 }],
  [0.25, { sy: 1.18, sx: 0.92, sz: 0.92 }],
  [1, { sy: 1 }],
];
const base = (m, H, extra = 6) => m.part('base', { size: [24, H + extra, 24], pivot: [12, 0, 12], at: [0, 0, 0] });

// ---- Zmijsko gnezdo: koren i granje, u sredini kotao otrova, zmija se uspravlja i pljuje
const gnezdo = L =>
  make('zmijsko-gnezdo', 'Zmijsko gnezdo', L, ['glowPoison'], m => {
    const H = [0, 8, 10, 12][L],
      b = base(m, H);
    plinth(b, L);
    for (let i = 0; i < 18 + L * 4; i++) {
      const a = i * 2.4,
        r = 7.5 + (i % 3);
      line(
        b,
        [12 + Math.cos(a) * r, 2 + (i % 4), 12 + Math.sin(a) * r],
        [12 + Math.cos(a + 1) * (r - 1), 3 + ((i * 3) % H), 12 + Math.sin(a + 1) * (r - 1)],
        0.8,
        0.6,
        i % 3 ? 'woodD' : 'wood',
      );
    }
    b.cylinder('y', 12, 12, 6, 2, H - 2, 'stoneD').cylinder('y', 12, 12, 4.8, H - 2, H - 2, 'glowPoison');
    for (let i = 0; i < L * 2; i++) b.set(5 + ((i * 7) % 14), 2, 4 + ((i * 5) % 15), 'bone');
    const t = m.part('top', { parent: 'base', size: [12, 16, 14], pivot: [6, 0, 5], at: [12, H - 2, 12] });
    const top = 8 + L * 2;
    line(t, [6, 0, 5], [4, 4, 4], 1.6, 1.5, 'snakeD');
    line(t, [4, 4, 4], [7, top - 2, 5], 1.5, 1.3, 'snake');
    t.box(5, top - 2, 4, 8, top, 10, 'snake').box(5, top, 5, 8, top, 8, 'snakeD');
    t.set(5, top - 1, 10, 'glowPoison')
      .set(8, top - 1, 10, 'glowPoison')
      .box(6, top - 3, 10, 7, top - 3, 11, 'red');
    anims(m, { top: cyc({ rz: -4, ry: -12 }, { rz: 4, ry: 12 }) }, [
      [0, { rx: 0 }],
      [0.3, { rx: 22, z: 1.5 }],
      [1, { rx: 0 }],
    ]);
  });

// ---- Lubarda: okovan top na drvenoj lafeti, iza zidica od kamena
const lubarda = L =>
  make('lubarda', 'Lubarda', L, [], m => {
    const H = [0, 8, 10, 12][L],
      b = base(m, H);
    plinth(b, L);
    stoneBox(b, 2, 2, 2, 21, H - 3, 21, 'stone', 4, 3);
    planks(b, 4, H - 2, 3, 19, H - 1, 20, 'wood', 'z', 2);
    for (const x of [2, 20]) for (let z = 2; z < 21; z += 5) b.box(x, H - 2, z, x + 1, H, z + 2, 'stoneL');
    for (let i = 0; i < L + 1; i++) b.ellipsoid(5 + i * 3, H, 4, 1.2, 1.2, 1.2, 'ironD'); // djulad
    const t = m.part('top', { parent: 'base', size: [12, 11, 22], pivot: [6, 3, 9], at: [12, H, 12] });
    for (const x of [1, 10]) t.cylinder('x', 3, 8, 2.8, x - 1, x, 'woodD');
    t.box(3, 2, 2, 8, 4, 13, 'wood').cylinder('z', 6, 6, 2.6, 2, 20, 'iron').cylinder('z', 6, 6, 1.4, 18, 21, 'ironD');
    for (const z of [5, 11, 19]) t.cylinder('z', 6, 6, 3.1, z, z, L >= 2 ? 'gold' : 'ironL');
    if (L === 3) t.cylinder('z', 6, 6, 3.1, 8, 8, 'red');
    anims(m, { top: cyc({ rx: -3 }, { rx: -6 }) }, [
      [0, { z: 0, rx: -5 }],
      [0.2, { z: -3.5, rx: -12 }],
      [1, { z: 0, rx: -5 }],
    ]);
  });

// ---- Barjak: kameni postament i visoko koplje sa velikom zastavom
const barjak = L =>
  make('barjak', 'Barjak', L, ['glowWish'], m => {
    const H = [0, 6, 8, 10][L],
      pole = 20 + L * 4,
      b = base(m, H, 2);
    plinth(b, L);
    stoneBox(b, 5, 2, 5, 18, H - 2, 18, 'stone', 4, 2);
    stoneBox(b, 8, H - 2, 8, 15, H, 15, 'stone', 3, 2);
    for (const [x, z] of [
      [3, 3],
      [20, 3],
      [3, 20],
      [20, 20],
    ])
      b.box(x, 2, z, x, 4 + L, z, 'iron').set(x, 5 + L, z, 'goldL');
    const t = m.part('top', { parent: 'base', size: [18, pole + 3, 6], pivot: [2, 0, 3], at: [12, H, 12] });
    t.box(2, 0, 3, 2, pole, 3, 'woodL').box(1, pole, 2, 3, pole + 2, 4, L === 3 ? 'glowWish' : 'gold');
    const h = 8 + L * 2;
    for (let x = 3; x < 16; x++)
      for (let y = 0; y < h; y++) {
        if (x > 11 && Math.abs(y - h / 2) < x - 11) continue; // lastin rep
        const z = 3 + Math.round(Math.sin(x * 0.7) * 0.8);
        const cross = Math.abs(x - 7) < 1 || Math.abs(y - h / 2) < 1;
        t.set(x, pole - 1 - y, z, cross ? 'goldL' : noise(x, y, 1) < 0.2 ? 'redD' : 'red');
      }
    anims(m, { top: cyc({ ry: -8 }, { ry: 10 }) }, RECOIL);
  });

// ---- Vidarica: kameno vrelo sa zdelom vode i svetlim cvetom
const vidarica = L =>
  make('vidarica', 'Vidarica', L, ['glowHeal'], m => {
    const H = [0, 9, 11, 13][L],
      b = base(m, H);
    plinth(b, L);
    b.cylinder('y', 12, 12, 4, 2, H - 2, 'stone').cylinder('y', 12, 12, 8, H - 2, H, 'stoneL');
    b.cylinder('y', 12, 12, 6.6, H, H, 'water').cylinder('y', 12, 12, 9.5, 2, 2, 'water');
    for (let i = 0; i < 6 + L * 2; i++) {
      const a = (i / (6 + L * 2)) * Math.PI * 2;
      b.box(
        Math.round(12 + Math.cos(a) * 9),
        2,
        Math.round(12 + Math.sin(a) * 9),
        Math.round(12 + Math.cos(a) * 9),
        3 + (i % 3),
        Math.round(12 + Math.sin(a) * 9),
        i % 2 ? 'moss' : 'snakeD',
      );
    }
    const t = m.part('top', { parent: 'base', size: [14, 14, 14], pivot: [7, 0, 7], at: [12, H + 1, 12] });
    t.box(6, 0, 6, 7, 4 + L, 7, 'snakeD').ellipsoid(7, 5 + L, 7, 2, 2.4, 2, 'glowHeal');
    for (let i = 0; i < 4 + L; i++) {
      const a = (i / (4 + L)) * Math.PI * 2;
      line(t, [7, 4 + L, 7], [7 + Math.cos(a) * 5, 6 + L, 7 + Math.sin(a) * 5], 1.1, 0.6, i % 2 ? 'snow' : 'iceL');
    }
    anims(m, { top: cyc({ ry: 0, y: 0 }, { ry: 40, y: 0.8 }, { ry: 80, y: 0 }) }, RECOIL);
  });

// ---- Vilinsko kolo: krug kamenova sa runama, u sredini lebdeca vila-svetlost
const kolo = L =>
  make('vilinsko-kolo', 'Vilinsko kolo', L, ['glowFairy'], m => {
    const H = [0, 12, 14, 17][L],
      b = base(m, H);
    plinth(b, L);
    const n = 5 + L;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        x = Math.round(12 + Math.cos(a) * 8),
        z = Math.round(12 + Math.sin(a) * 8),
        h = H - (i % 3) * 2;
      b.box(x - 1, 2, z - 1, x + 1, h, z + 1, i % 2 ? 'stone' : 'stoneD').box(x - 1, h, z - 1, x + 1, h, z + 1, 'moss');
      b.set(x, h - 3, z + 1, 'glowFairy').set(x, h - 5, z + 1, 'glowFairy');
    }
    b.cylinder('y', 12, 12, 5, 2, 2, 'glowFairy');
    const t = m.part('top', { parent: 'base', size: [14, 12, 10], pivot: [7, 0, 5], at: [12, 5 + L, 12] });
    t.ellipsoid(7, 5, 5, 1.6, 3.4, 1.6, 'glowFairy').ellipsoid(7, 9, 5, 1.4, 1.4, 1.4, 'snow');
    for (const s of [-1, 1]) line(t, [7, 6, 5], [7 + s * 5, 9, 4], 1.4, 0.5, 'iceL');
    anims(m, { top: cyc({ y: 0, ry: 0 }, { y: 1.5, ry: 60 }, { y: 0, ry: 120 }) }, RECOIL);
  });

// ---- Siljci: gvozdena resetka na putu, siljci iskacu pri ubodu (nisko, da se preko njih vidi)
const siljci = L =>
  make('siljci', 'Siljci', L, ['glowEmber'], m => {
    const H = [0, 5, 7, 9][L],
      b = m.part('base', { size: [24, 3, 24], pivot: [12, 0, 12], at: [0, 0, 0] });
    b.box(1, 0, 1, 22, 0, 22, 'stoneD');
    for (let i = 1; i < 23; i += 3) b.box(i, 1, 1, i, 1, 22, 'iron').box(1, 1, i, 22, 1, i, 'ironD');
    b.box(1, 1, 1, 22, 1, 1, L >= 2 ? 'gold' : 'ironL').box(1, 1, 22, 22, 1, 22, L >= 2 ? 'gold' : 'ironL');
    const t = m.part('top', { parent: 'base', size: [22, H + 1, 22], pivot: [11, 0, 11], at: [12, 1, 12] });
    for (let z = 2; z < 22; z += 4)
      for (let x = 2 + ((z / 2) % 2) * 2; x < 22; x += 4) {
        const h = H - ((x + z) % 3);
        t.box(x, 0, z, x, h - 1, z, 'ironL').set(x, h, z, L === 3 ? 'glowEmber' : 'snow');
      }
    anims(m, { top: cyc({ sy: 0.55 }, { sy: 0.62 }) }, [
      [0, { sy: 0.6 }],
      [0.2, { sy: 1.3 }],
      [1, { sy: 0.6 }],
    ]);
  });

// ---- Rudnik zelja: ulaz u okno sa drvenom dizalicom i cupom zlata
const rudnik = L =>
  make('rudnik-zelja', 'Rudnik zelja', L, ['glowWish'], m => {
    const H = [0, 11, 13, 16][L],
      b = base(m, H);
    plinth(b, L);
    stoneBox(b, 2, 2, 2, 21, H - 5, 15, 'stone', 4, 3);
    b.box(8, 2, 14, 15, H - 6, 16, 'woodD')
      .box(9, 2, 15, 14, H - 7, 17, 'stoneD')
      .box(9, 2, 17, 14, 2, 18, 'glowWish');
    for (const x of [3, 20]) line(b, [x, 2, 18], [12, H + 3, 12], 0.8, 0.7, 'wood');
    for (let i = 0; i < 4 + L * 3; i++)
      b.ellipsoid(4 + ((i * 5) % 16), H - 4 + (i % 2), 4 + ((i * 3) % 9), 1.3, 1, 1.3, i % 3 ? 'gold' : 'glowWish');
    const t = m.part('top', { parent: 'base', size: [10, 10, 10], pivot: [5, 9, 5], at: [12, H + 3, 13] });
    t.box(5, 6, 5, 5, 9, 5, 'ironL')
      .ellipsoid(5, 3, 5, 3.2, 3, 3.2, 'woodL')
      .cylinder('y', 5, 5, 2.4, 5, 5, 'glowWish');
    anims(m, { top: cyc({ y: 0, rz: -3 }, { y: -2, rz: 3 }) }, [
      [0, { y: 0 }],
      [0.35, { y: -4 }],
      [1, { y: 0 }],
    ]);
  });

// ---- Junakov kip: kameni junak sa podignutim macem na visokom postamentu
const kip = L =>
  make('junakov-kip', 'Junakov kip', L, ['glowWish'], m => {
    const H = [0, 7, 9, 11][L],
      c = L === 3 ? 'gold' : 'stone',
      b = base(m, H, 14);
    plinth(b, L);
    stoneBox(b, 4, 2, 4, 19, H - 2, 19, 'stone', 4, 3);
    b.box(5, H - 1, 5, 18, H, 18, L >= 2 ? 'gold' : 'stoneL').box(8, 3, 19, 15, H - 3, 19, 'goldL');
    b.box(9, H + 1, 10, 10, H + 5, 13, c).box(13, H + 1, 10, 14, H + 5, 13, c); // noge
    b.box(8, H + 6, 9, 15, H + 12, 14, c).box(8, H + 6, 8, 15, H + 11, 8, 'red'); // trup i plast
    const t = m.part('top', { parent: 'base', size: [16, 18, 8], pivot: [8, 0, 4], at: [12, H + 12, 12] });
    t.box(5, 1, 1, 10, 6, 6, c).box(6, 3, 6, 6, 3, 6, 'glowWish').box(9, 3, 6, 9, 3, 6, 'glowWish');
    t.box(4, 6, 0, 11, 7, 7, 'goldL');
    t.box(12, 0, 3, 13, 6, 5, c)
      .box(12, 7, 4, 13, 15 + Math.min(2, L), 4, 'ironL')
      .box(10, 7, 4, 15, 7, 4, 'goldL');
    anims(m, { top: cyc({ ry: -6 }, { ry: 6 }) }, [
      [0, { rx: 0 }],
      [0.3, { rx: 18 }],
      [1, { rx: 0 }],
    ]);
  });

// ---- Zid: klada i kamen; jaci nivoi su visi i okovani
const zid = L =>
  make('zid', 'Zid', L, [], m => {
    const H = [0, 8, 10, 13][L],
      b = base(m, H, 4);
    stoneBox(b, 0, 0, 0, 23, 3, 23, 'stone', 4, 2);
    stoneBox(b, 1, 4, 1, 22, H - 1, 22, L >= 2 ? 'stone' : 'wood', 5, 3);
    const t = m.part('top', { parent: 'base', size: [24, 5, 24], pivot: [12, 0, 12], at: [12, H, 12] });
    for (let i = 0; i < 24; i += 6)
      t.box(i, 0, 0, i + 2, 2, 2, 'stoneL')
        .box(i + 3, 0, 21, i + 5, 2, 23, 'stoneL')
        .box(0, 0, i, 2, 2, i + 2, 'stoneL');
    t.box(2, 0, 2, 21, 0, 21, L === 3 ? 'iron' : 'woodD');
    if (L === 3) for (let i = 2; i < 23; i += 5) t.box(i, 1, 23, i, 3, 23, 'ironL').box(23, 1, i, 23, 3, i, 'ironL');
    anims(m, { top: cyc({ sy: 1 }, { sy: 1 }) }, RECOIL);
  });

// ---- Velesovo blato: niska lokva sa mehurima (prelazi se preko nje)
const blato = L =>
  make('velesovo-blato', 'Velesovo blato', L, [], m => {
    const H = [0, 3, 4, 6][L],
      b = m.part('base', { size: [24, 3, 24], pivot: [12, 0, 12], at: [0, 0, 0] });
    for (let z = 0; z < 24; z++)
      for (let x = 0; x < 24; x++) {
        const d = Math.hypot(x - 11.5, z - 11.5) + noise(x, 0, z) * 3;
        if (d < 12.5) b.set(x, 0, z, d < 9 ? 'woodD' : 'moss');
        if (d < 8 && noise(x, 3, z) < 0.2) b.set(x, 1, z, 'wood');
      }
    const t = m.part('top', { parent: 'base', size: [20, H + 1, 20], pivot: [10, 0, 10], at: [12, 1, 12] });
    for (let i = 0; i < 4 + L * 2; i++) {
      const a = i * 2.4,
        r = 2 + (i % 4) * 2;
      t.ellipsoid(10 + Math.cos(a) * r, 0.6, 10 + Math.sin(a) * r, 1.4, 1 + (i % 2), 1.4, i % 3 ? 'wood' : 'snakeD');
    }
    for (let i = 0; i < L; i++) t.box(4 + i * 5, 0, 3 + i * 4, 4 + i * 5, H, 3 + i * 4, 'snake');
    anims(m, { top: cyc({ sy: 0.8 }, { sy: 1.1 }) }, RECOIL);
  });

// ---- Svetogorov kamen: ogromna stena lebdi nad napuklom zemljom
const svetogor = L =>
  make('svetogorov-kamen', 'Svetogorov kamen', L, ['glowFairy'], m => {
    const H = [0, 6, 8, 10][L],
      b = base(m, H);
    plinth(b, L);
    b.cylinder('y', 12, 12, 8, 2, 2, 'glowFairy').cylinder('y', 12, 12, 6.5, 2, 2, 'stoneD');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const x = Math.round(12 + Math.cos(a) * 9),
        z = Math.round(12 + Math.sin(a) * 9);
      b.box(x, 2, z, x + (i % 2), 3 + L + (i % 3), z + 1, 'stoneD');
    }
    const t = m.part('top', { parent: 'base', size: [18, 14, 18], pivot: [9, 0, 9], at: [12, H, 12] });
    t.ellipsoid(9, 7, 9, 5 + L * 0.8, 4 + L * 0.7, 5 + L * 0.8, 'stone').ellipsoid(9, 9, 9, 4, 3, 4, 'stoneL');
    t.box(8, 6, 13 + L, 9, 8, 14 + L, 'glowFairy').box(3, 6, 8, 4, 7, 9, 'glowFairy');
    anims(m, { top: cyc({ y: 1, ry: 0 }, { y: 2.5, ry: 20 }, { y: 1, ry: 40 }) }, [
      [0, { y: 1 }],
      [0.25, { y: -3 }],
      [1, { y: 1 }],
    ]);
  });

export const tdKule2 = [zid, blato, svetogor, gnezdo, lubarda, barjak, vidarica, kolo, siljci, rudnik, kip].flatMap(f =>
  [1, 2, 3].map(f),
);
