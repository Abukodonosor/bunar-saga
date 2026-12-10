// Teme za voxel teren: postojece teme iz render/themes.js (iste boje kao TD verzija) plus ono sto voxel svetu
// treba a TD nije imao (zidovi kuca, dno reke, zito) i nova tema 'polje'. Samo podaci.
import { THEMES } from '../../render/themes.js';
import { hex } from '../../render/gl.js';

const conv = o =>
  Object.fromEntries(
    Object.entries(o).map(([k, v]) => [
      k,
      typeof v === 'string' && v[0] === '#'
        ? hex(v)
        : Array.isArray(v) && typeof v[0] === 'string'
          ? v.map(hex)
          : v && typeof v === 'object' && !Array.isArray(v)
            ? conv(v)
            : v,
    ]),
  );

// Dodaci za svaku temu (ako ih tema nema): zid kuce, greda, dno vode, zito.
const EXTRA = conv({
  wall: '#e6dcc4',
  beam: '#6e4a2e',
  bed: '#b9a578',
  wheat: '#d9b95a',
  plank: '#9a7046',
});

const OWN = {
  mocvara: conv({ wall: '#b8b09a', bed: '#5d5a3e', plank: '#7a6446' }),
  planina: conv({ wall: '#d0d4da', bed: '#8a8f98', plank: '#8a6a4a', path: '#c8b48c' }),
  suma: conv({ wall: '#d8c8a8', bed: '#8a7a54' }),
  // Polje: zlatne njive, crveni krovovi, vedro svetlo
  polje: conv({
    grassA: '#86b552',
    grassB: '#7dac4b',
    path: '#dcc189',
    soil: '#76512f',
    soilDark: '#563a22',
    outer: '#6a9e48',
    water: '#4aa6e0',
    waterDeep: '#2f80ba',
    foam: '#dff4ff',
    rock: '#9a958a',
    rockDark: '#7a766c',
    cliff: '#9a958a',
    trunk: '#7a5232',
    leaf: '#4a9440',
    leaf2: '#64a948',
    tree: 'round',
    tuft: '#6aa244',
    flowers: ['#f4f1ea', '#f2d36b', '#e9607a', '#9fb8f0'],
    roof: '#c4503a',
    stone: '#c2b8a2',
    wall: '#efe4c8',
    wheat: '#e2c25e',
    look: {
      sky: '#8cc4ea',
      fog: '#a8d0ec',
      light: [-0.42, -0.8, -0.38],
      sun: '#cabb9c',
      ambSky: '#a0b2cc',
      ambGround: '#6e6674',
      fogNear: 4,
      fogFar: 18,
      vignette: 0.24,
      vignetteColor: '#0d1220',
    },
  }),
};

const cache = new Map();
export function terrainTheme(id) {
  if (cache.has(id)) return cache.get(id);
  const base = THEMES[id] ?? (OWN[id] ? THEMES.dolina : THEMES.dolina);
  const th = { ...base, ...EXTRA, ...(OWN[id] ?? {}), id: THEMES[id] || OWN[id] ? id : 'dolina' };
  th.moss ??= null;
  cache.set(id, th);
  return th;
}
