// Kule TD rezima (mod 'td', content/td/kule.js), prvih pet vrsta (ostale: td-kule-2.js) x tri modela, 2x2 polja (24 voxela od 1/12).
// Dark fantasy slovenski stil kao kule zamka: tamno drvo i kamen, gvozdje, malo zlata; svaki nivo je visi i
// bogatiji. Deo 'top' je ono sto puca (luk, kristal, plamen, krosnja sa munjama, poluga kamenometa) i trza se u
// animaciji 'attack'; id modela je `td-<vrsta>-<nivo>`.
import { model } from '../../../engine/voxel/builder.js';
import { fam, cyc, stoneBox, planks, line, noise } from './kit.js';

export const meta = name => ({ name, group: 'props' });
export const PAL = {
  ...fam('stone', '#6c707a', 0.75, 1.15),
  ...fam('wood', '#4a3626', 0.72, 1.25),
  ...fam('iron', '#3b3f47', 0.72, 1.35),
  ...fam('gold', '#a8873a', 0.78, 1.2),
  ...fam('red', '#7a2a24', 0.75, 1.25),
  ...fam('ice', '#9fd8f0', 0.8, 1.15),
  moss: '#45603a',
  snow: '#e6eef4',
  glowIce: '#c8f4ff',
  glowFire: '#ffb03a',
  glowEmber: '#ff6a1a',
  glowBolt: '#bfe9ff',
};
export const ROMAN = ['', 'I', 'II', 'III'];

// zajednicko: kamena ploca (temelj) i nivo kao zlatne trake (vidi se sa daljine koliko je kula jaka)
export function plinth(b, L) {
  stoneBox(b, 1, 0, 1, 22, 1, 22, 'stone', 4, 2);
  for (let i = 0; i < L; i++) b.box(10 - 2 * i + 2 * (L - 1), 2, 22, 11 - 2 * i + 2 * (L - 1), 2, 22, 'goldL');
}

export function anims(m, idleKeys, recoil) {
  m.anim('idle', { dur: 3, keys: idleKeys });
  m.anim('attack', { dur: 0.5, loop: false, hit: 0.25, keys: { top: recoil } });
}

// ---- Strelara: drvena osmatracnica na balvanima, gore strelac-samostrel; nivo 2 kameno prizemlje, 3 barjak
function strelara(L) {
  const H = [0, 18, 21, 24][L];
  return model(`td-strelara-${L}`, { voxel: 1 / 12, meta: meta(`Strelara ${ROMAN[L]}`), palette: PAL }, m => {
    const b = m.part('base', { size: [24, H + 6, 24], pivot: [12, 0, 12], at: [0, 0, 0] });
    plinth(b, L);
    if (L >= 2) stoneBox(b, 3, 2, 3, 20, 7, 20, 'stone', 4, 3);
    for (const x of [3, 19]) for (const z of [3, 19]) b.box(x, 2, z, x + 1, H, z + 1, 'woodD');
    line(b, [4, 3, 4], [19, H - 3, 4], 0.5, 0.5, 'wood');
    line(b, [19, 3, 20], [4, H - 3, 20], 0.5, 0.5, 'wood');
    planks(b, 1, H, 1, 22, H + 1, 22, 'wood', 'x', 2);
    for (let i = 1; i < 23; i += 3)
      b.box(i, H + 2, 1, i, H + 4, 1, 'woodL')
        .box(i, H + 2, 22, i, H + 4, 22, 'woodL')
        .box(1, H + 2, i, 1, H + 4, i, 'woodL')
        .box(22, H + 2, i, 22, H + 4, i, 'woodL');
    if (L === 3) b.box(2, H + 2, 2, 2, H + 5, 2, 'iron').box(3, H + 3, 2, 6, H + 5, 2, 'red');
    const t = m.part('top', { parent: 'base', size: [12, 8, 12], pivot: [6, 0, 6], at: [12, H + 2, 12] });
    t.box(5, 0, 5, 6, 2, 6, 'woodD');
    t.box(5, 3, 1, 6, 3, 10, 'wood').box(1, 4, 8, 10, 4, 8, L === 3 ? 'gold' : 'woodD');
    t.box(5, 4, 10, 6, 4, 11, 'iron');
    anims(m, { top: cyc({ ry: -25 }, { ry: 25 }) }, [
      [0, { z: 0 }],
      [0.3, { z: -1.2, rx: 5 }],
      [1, { z: 0 }],
    ]);
  });
}

// ---- Moranin kamen: obelisk tamnog kamena okovan injem, na vrhu ledeni kristal koji svetli
function moranin(L) {
  const H = [0, 14, 17, 20][L];
  return model(
    `td-moranin-kamen-${L}`,
    { voxel: 1 / 12, meta: meta(`Moranin kamen ${ROMAN[L]}`), palette: PAL, glow: ['glowIce'] },
    m => {
      const b = m.part('base', { size: [24, H + 4, 24], pivot: [12, 0, 12], at: [0, 0, 0] });
      plinth(b, L);
      for (let y = 2; y < H; y++) {
        const r = 6.5 - (y / H) * 3;
        for (let z = 0; z < 24; z++)
          for (let x = 0; x < 24; x++)
            if (Math.abs(x + 0.5 - 12) + Math.abs(z + 0.5 - 12) <= r * 1.3)
              b.set(x, y, z, noise(x, y, z) < 0.15 ? 'snow' : noise(x, y, z + 7) < 0.3 ? 'stoneD' : 'stone');
      }
      // runske crte i inje
      for (let y = 4; y < H - 2; y += 3) b.box(12, y, 5, 12, y + 1, 5, 'iceL').box(12, y, 18, 12, y + 1, 18, 'iceL');
      for (let i = 0; i < L + 1; i++) {
        const a = (i / (L + 1)) * Math.PI * 2;
        const x = Math.round(12 + Math.cos(a) * 8),
          z = Math.round(12 + Math.sin(a) * 8);
        b.box(x, 2, z, x, 4 + i, z, 'ice').set(x, 5 + i, z, 'iceL');
      }
      const t = m.part('top', { parent: 'base', size: [10, 12, 10], pivot: [5, 0, 5], at: [12, H, 12] });
      t.ellipsoid(5, 5, 5, 2.4 + L * 0.3, 5, 2.4 + L * 0.3, 'ice').ellipsoid(5, 5, 5, 1.4, 3.5, 1.4, 'glowIce');
      anims(m, { top: cyc({ ry: 0, y: 0 }, { ry: 45, y: 0.6 }, { ry: 90, y: 0 }) }, [
        [0, { sy: 1 }],
        [0.3, { sy: 1.25, sx: 0.85, sz: 0.85 }],
        [1, { sy: 1 }],
      ]);
    },
  );
}

// ---- Svarogova vatra: kamena kovacnica sa gvozdenim kotlom zara; plamen je deo 'top'
function vatra(L) {
  const H = [0, 10, 13, 16][L];
  return model(
    `td-svarogova-vatra-${L}`,
    { voxel: 1 / 12, meta: meta(`Svarogova vatra ${ROMAN[L]}`), palette: PAL, glow: ['glowFire', 'glowEmber'] },
    m => {
      const b = m.part('base', { size: [24, H + 6, 24], pivot: [12, 0, 12], at: [0, 0, 0] });
      plinth(b, L);
      stoneBox(b, 4, 2, 4, 19, H - 1, 19, 'stone', 4, 3);
      b.box(9, 2, 19, 14, 5, 19, 'glowEmber'); // otvor kovacnice
      b.box(3, H, 3, 20, H + 1, 20, 'iron').box(5, H + 2, 5, 18, H + 2, 18, 'ironD');
      for (const x of [3, 20]) for (const z of [3, 20]) b.box(x, H + 2, z, x, H + 3, z, 'iron');
      b.box(6, H + 2, 6, 17, H + 2, 17, 'glowEmber');
      if (L >= 2) for (const z of [8, 15]) b.box(0, 3, z, 3, 4, z, 'iron').box(0, 5, z, 0, 6, z, 'iron'); // nakovanj
      if (L === 3) b.box(4, H - 1, 4, 19, H - 1, 19, 'gold');
      const t = m.part('top', { parent: 'base', size: [14, 12, 14], pivot: [7, 0, 7], at: [12, H + 3, 12] });
      t.ellipsoid(7, 3, 7, 5, 4, 5, 'glowEmber').ellipsoid(7, 5, 7, 3.5, 5, 3.5, 'glowFire');
      t.ellipsoid(7, 8 + L * 0.5, 7, 1.5, 2.5, 1.5, 'glowFire');
      anims(m, { top: cyc({ sy: 1, sx: 1 }, { sy: 1.15, sx: 0.92 }, { sy: 0.95, sx: 1.05 }) }, [
        [0, { sy: 1 }],
        [0.25, { sy: 1.4, sx: 1.1, sz: 1.1 }],
        [1, { sy: 1 }],
      ]);
    },
  );
}

// ---- Perunov hrast: gromom spaljen hrast sa gvozdenim obrucem, munje igraju u krosnji ('top')
function hrast(L) {
  const H = [0, 18, 21, 25][L];
  return model(
    `td-perunov-hrast-${L}`,
    { voxel: 1 / 12, meta: meta(`Perunov hrast ${ROMAN[L]}`), palette: PAL, glow: ['glowBolt'] },
    m => {
      const b = m.part('base', { size: [24, H + 2, 24], pivot: [12, 0, 12], at: [0, 0, 0] });
      plinth(b, L);
      b.cylinder('y', 12, 12, 3.6, 2, H, 'woodD').cylinder('y', 12, 12, 2.6, 2, H, 'wood');
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        line(b, [12, 3, 12], [12 + dx * 9, 2, 12 + dz * 9], 2, 0.8, 'woodD'); // korenje
      for (let y = 6; y < H; y += 6) b.cylinder('y', 12, 12, 3.8, y, y, L >= 2 ? 'gold' : 'iron');
      line(b, [12, H - 4, 12], [4, H + 1, 6], 1.4, 0.6, 'woodD');
      line(b, [12, H - 6, 12], [20, H, 17], 1.4, 0.6, 'woodD');
      const t = m.part('top', { parent: 'base', size: [20, 10, 20], pivot: [10, 0, 10], at: [12, H - 2, 12] });
      for (let i = 0; i < 5 + L * 2; i++) {
        const a = i * 2.4,
          r = 3 + (i % 3) * 2;
        line(t, [10, 2, 10], [10 + Math.cos(a) * r, 5 + (i % 4), 10 + Math.sin(a) * r], 0.9, 0.5, 'wood');
      }
      t.ellipsoid(10, 7, 10, 2, 2, 2, 'glowBolt');
      for (let i = 0; i < L + 1; i++) t.set(10 + ((i * 5) % 7) - 3, 8 + (i % 2), 10 + ((i * 3) % 5) - 2, 'glowBolt');
      anims(m, { top: cyc({ rz: -2 }, { rz: 2 }) }, [
        [0, { sy: 1 }],
        [0.2, { sy: 1.15, y: 0.6 }],
        [1, { sy: 1 }],
      ]);
    },
  );
}

// ---- Kamenomet: hrastov ram na kamenom podijumu; 'top' je poluga sa kasikom i kamenom (zamah pri pucnju)
function kamenomet(L) {
  const H = [0, 5, 7, 9][L];
  return model(`td-kamenomet-${L}`, { voxel: 1 / 12, meta: meta(`Kamenomet ${ROMAN[L]}`), palette: PAL }, m => {
    const b = m.part('base', { size: [24, H + 16, 24], pivot: [12, 0, 12], at: [0, 0, 0] });
    plinth(b, L);
    stoneBox(b, 2, 2, 2, 21, H, 21, 'stone', 4, 3);
    planks(b, 4, H + 1, 3, 19, H + 2, 20, 'wood', 'z', 2);
    for (const x of [5, 18]) {
      line(b, [x, H + 2, 6], [x, H + 12, 12], 0.8, 0.7, 'woodD');
      line(b, [x, H + 2, 18], [x, H + 12, 12], 0.8, 0.7, 'woodD');
    }
    b.box(5, H + 12, 11, 18, H + 13, 12, 'iron');
    for (const x of [3, 20]) for (const z of [4, 19]) b.cylinder('x', H + 2, z, 1.8, x - 1, x, 'woodL'); // tockovi
    if (L >= 2) b.box(9, H + 3, 4, 14, H + 6, 8, 'woodL').box(10, H + 7, 5, 13, H + 8, 7, 'stoneL'); // zaliha kamenja
    if (L === 3) b.box(2, H, 2, 21, H, 21, 'gold');
    const t = m.part('top', { parent: 'base', size: [6, 4, 22], pivot: [3, 2, 11], at: [12, H + 12, 12] });
    t.box(2, 1, 0, 3, 2, 21, 'wood').box(1, 0, 17, 4, 3, 21, 'woodD').box(2, 2, 18, 3, 3, 20, 'stoneL');
    anims(m, { top: cyc({ rx: 0 }, { rx: -3 }) }, [
      [0, { rx: 0 }],
      [0.25, { rx: -70 }],
      [1, { rx: 0 }],
    ]);
  });
}

export const tdStrelara1 = strelara(1);
export const tdStrelara2 = strelara(2);
export const tdStrelara3 = strelara(3);
export const tdMoranin1 = moranin(1);
export const tdMoranin2 = moranin(2);
export const tdMoranin3 = moranin(3);
export const tdVatra1 = vatra(1);
export const tdVatra2 = vatra(2);
export const tdVatra3 = vatra(3);
export const tdHrast1 = hrast(1);
export const tdHrast2 = hrast(2);
export const tdHrast3 = hrast(3);
export const tdKamenomet1 = kamenomet(1);
export const tdKamenomet2 = kamenomet(2);
export const tdKamenomet3 = kamenomet(3);
