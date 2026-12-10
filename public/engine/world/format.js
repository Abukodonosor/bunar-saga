// Format mape (vidi docs/MAPA.md). CISTO: bez DOM-a, testira se u node-u.
// terrain.ground: redovi znakova (vrsta tla po polju), terrain.height: redovi cifara 0..4 (nivo po polju).
// Polje (cx, cz) pokriva svet [cx, cx+1) x [cz, cz+1); nivo n je na visini n * HEIGHT_STEP.

export const HEIGHT_STEP = 0.5; // pola polja po nivou: brda se vide, a junak i dalje izgleda veci od stepenika
export const MAX_LEVEL = 4;
// Razlika nivoa veca od ovoga izmedju susednih polja je litica (ne prelazi se).
export const MAX_STEP = 1;

// Vrste tla: walk = hoda se, water = voda (crta se voda), solid = prepreka koja se crta kao blok/objekat.
// cost = cena koraka za flow field (podrazumevano 1): putevi su jeftiniji od trave, pa cudovista drze stazu i ne
// seku preko trga ka susednoj stazi. Novi znakovi se dodaju NA KRAJ (kodovi postojecih se ne menjaju).
export const GROUND = {
  '.': { name: 'trava', walk: true, cost: 2.5 },
  ',': { name: 'staza', walk: true },
  '=': { name: 'kamen', walk: true },
  s: { name: 'plicak', walk: true, water: true, cost: 3 },
  b: { name: 'most', walk: true },
  '~': { name: 'voda', walk: false, water: true },
  T: { name: 'drvo', walk: false },
  '#': { name: 'stena', walk: false },
  B: { name: 'kuca', walk: false },
  R: { name: 'rusevina', walk: false },
  W: { name: 'bunar', walk: false },
  S: { name: 'prodavnica', walk: false },
  _: { name: 'praznina', walk: false, void: true },
  c: { name: 'kaldrma', walk: true },
  f: { name: 'njiva', walk: true, cost: 3 },
  Z: { name: 'zid', walk: false },
  X: { name: 'prepreka', walk: false },
  k: { name: 'kapija', walk: true },
};
export const GROUND_CHARS = Object.keys(GROUND);

// Kodovi polja u Uint8Array (indeks u GROUND_CHARS), da nav i render ne porede stringove po frejmu.
export const CODE = Object.fromEntries(GROUND_CHARS.map((c, i) => [c, i]));
export const WALK = Uint8Array.from(GROUND_CHARS, c => (GROUND[c].walk ? 1 : 0));
export const WATER = Uint8Array.from(GROUND_CHARS, c => (GROUND[c].water ? 1 : 0));
export const STEP_COST = Float32Array.from(GROUND_CHARS, c => GROUND[c].cost ?? 1);

// Dekodira terrain u nizove: kind[i] (kod tla), level[i] (0..4). Nepoznat znak postaje praznina; validateMap to
// prijavljuje, a ovde ne bacamo gresku da bi editor mogao da prikaze i pokvarenu mapu.
export function decodeTerrain(map) {
  const [w, h] = map.size,
    n = w * h,
    kind = new Uint8Array(n).fill(CODE._),
    level = new Uint8Array(n),
    g = map.terrain?.ground ?? [],
    hs = map.terrain?.height ?? [];
  for (let z = 0; z < h; z++) {
    const row = g[z] ?? '',
      hr = hs[z] ?? '';
    for (let x = 0; x < w; x++) {
      const k = CODE[row[x]],
        l = hr.charCodeAt(x) - 48;
      kind[z * w + x] = k ?? CODE._;
      level[z * w + x] = l >= 0 && l <= MAX_LEVEL ? l : 0;
    }
  }
  return { w, h, kind, level };
}

// Nazad u redove (editor menja nizove, pa pravi novu mapu).
export function encodeTerrain(w, h, kind, level) {
  const ground = [],
    height = [];
  for (let z = 0; z < h; z++) {
    let g = '',
      hs = '';
    for (let x = 0; x < w; x++) {
      g += GROUND_CHARS[kind[z * w + x]];
      hs += String(level[z * w + x]);
    }
    ground.push(g);
    height.push(hs);
  }
  return { ground, height };
}

// Mapa kao tekst JS modula (izvoz iz editora i generatora). Kljucevi idu stalnim redom da diff bude citljiv;
// nizovi objekata idu red po red, teren poslednji. Prettier posle sredi duge redove.
const KEY_ORDER = ['id', 'name', 'layout', 'size', 'play', 'regions', 'well', 'shop', 'castle', 'plaza', 'shops'];
KEY_ORDER.push('towers', 'lanes', 'teleports', 'farms', 'landmarks', 'arenas', 'rooms', 'props');
export function mapToModule(map, comment = '') {
  // JSON -> JS literal: kljucevi bez navodnika, stringovi u jednostrukim navodnicima
  const j = v =>
    JSON.stringify(v)
      .replace(/"([a-zA-Z_][a-zA-Z0-9_]*)":/g, '$1: ')
      .replace(/"((?:[^"\\]|\\.)*)"/g, (_, t) => `'${t.replace(/\\"/g, '"').replace(/'/g, "\\'")}'`)
      .replace(/,(?=[^\s])/g, ', ')
      .replace(/^\{/, '{ ')
      .replace(/\}$/, ' }');
  const L = [];
  if (comment) for (const line of comment.split('\n')) L.push(`// ${line}`);
  L.push('export default {');
  const keys = [...KEY_ORDER.filter(k => k in map), ...Object.keys(map).filter(k => !KEY_ORDER.includes(k))];
  for (const key of keys) {
    const v = map[key];
    if (key === 'terrain' || v === undefined) continue;
    if (Array.isArray(v) && v.length && typeof v[0] === 'object') {
      L.push(`  ${key}: [`);
      for (const o of v) L.push(`    ${j(o)},`);
      L.push('  ],');
    } else L.push(`  ${key}: ${j(v)},`);
  }
  L.push('  terrain: {');
  for (const key of ['ground', 'height']) {
    L.push(`    ${key}: [`);
    for (const row of map.terrain[key]) L.push(`      '${row}',`);
    L.push('    ],');
  }
  L.push('  },');
  L.push('};');
  return L.join('\n') + '\n';
}
