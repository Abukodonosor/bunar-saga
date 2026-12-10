// Format mape (vidi docs/MAPA.md). CISTO: bez DOM-a, testira se u node-u.
// terrain.ground: redovi znakova (vrsta tla po polju), terrain.height: redovi cifara 0..4 (nivo po polju).
// Polje (cx, cz) pokriva svet [cx, cx+1) x [cz, cz+1); nivo n je na visini n * HEIGHT_STEP.

export const HEIGHT_STEP = 0.5; // pola polja po nivou: brda se vide, a junak i dalje izgleda veci od stepenika
export const MAX_LEVEL = 4;
// Razlika nivoa veca od ovoga izmedju susednih polja je litica (ne prelazi se).
export const MAX_STEP = 1;

// Vrste tla: walk = hoda se, water = voda (crta se voda), solid = prepreka koja se crta kao blok/objekat.
export const GROUND = {
  '.': { name: 'trava', walk: true },
  ',': { name: 'staza', walk: true },
  '=': { name: 'kamen', walk: true },
  s: { name: 'plicak', walk: true, water: true },
  b: { name: 'most', walk: true },
  '~': { name: 'voda', walk: false, water: true },
  T: { name: 'drvo', walk: false },
  '#': { name: 'stena', walk: false },
  B: { name: 'kuca', walk: false },
  R: { name: 'rusevina', walk: false },
  W: { name: 'bunar', walk: false },
  S: { name: 'prodavnica', walk: false },
  _: { name: 'praznina', walk: false, void: true },
};
export const GROUND_CHARS = Object.keys(GROUND);

// Kodovi polja u Uint8Array (indeks u GROUND_CHARS), da nav i render ne porede stringove po frejmu.
export const CODE = Object.fromEntries(GROUND_CHARS.map((c, i) => [c, i]));
export const WALK = Uint8Array.from(GROUND_CHARS, c => (GROUND[c].walk ? 1 : 0));
export const WATER = Uint8Array.from(GROUND_CHARS, c => (GROUND[c].water ? 1 : 0));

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

// Mapa kao tekst JS modula (izvoz iz editora i generatora). Kljucevi idu stalnim redom da diff bude citljiv.
export function mapToModule(map, comment = '') {
  const j = v =>
    JSON.stringify(v)
      .replace(/"([a-zA-Z_][a-zA-Z0-9_]*)":/g, '$1: ')
      .replace(/,(?=[^\s])/g, ', ');
  const q = s => `'${s}'`;
  const pt = p => `{ x: ${p.x}, z: ${p.z} }`;
  const L = [];
  if (comment) for (const line of comment.split('\n')) L.push(`// ${line}`);
  L.push('export default {');
  L.push(`  id: ${q(map.id)},`);
  L.push(`  name: ${q(map.name)},`);
  L.push(`  size: [${map.size.join(', ')}],`);
  if (map.play) L.push(`  play: [${map.play.join(', ')}],`);
  L.push('  regions: [');
  for (const r of map.regions) L.push(`    { id: ${q(r.id)}, theme: ${q(r.theme)}, rect: [${r.rect.join(', ')}] },`);
  L.push('  ],');
  L.push(`  well: ${pt(map.well)},`);
  L.push(`  shop: { x: ${map.shop.x}, z: ${map.shop.z}, r: ${map.shop.r} },`);
  L.push('  lanes: [');
  for (const l of map.lanes)
    L.push(
      `    { id: ${q(l.id)}, order: ${l.order}, spawn: ${pt(l.spawn)}, barracks: ${pt(l.barracks)}, ` +
        `iceTower: ${pt(l.iceTower)} },`,
    );
  L.push('  ],');
  L.push('  arenas: [');
  for (const a of map.arenas)
    L.push(
      `    { id: ${q(a.id)}, theme: ${q(a.theme ?? '')}, rect: [${a.rect.join(', ')}], entry: ${pt(a.entry)}, ` +
        `bossSpawn: ${pt(a.bossSpawn)} },`,
    );
  L.push('  ],');
  L.push('  props: [');
  for (const p of map.props ?? []) L.push(`    ${j(p).replace(/^\{/, '{ ').replace(/\}$/, ' }')},`);
  L.push('  ],');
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
