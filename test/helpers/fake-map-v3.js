// Testna mapa rasporeda v3 (docs/PLAN-HERO-SIEGE.md 12, ENGINE.md 7.1/7.3/7.6/7.10) dok prava mapa ne stigne:
// kasarne GORE, paralelni hodnici nadole do trga, zamak DOLE sa zidinama, dve kapije i cetiri nase kule, kule-
// prodavnice oko bunara (+ daleka na trgu), kamene ploce za povratak, dve farme, mreza soba za dogadjaje i velika
// arena bosova sa stubovima. Sva nova polja mape su ovde, u formatu iz ugovora.
import { createFakeNav } from './fake-nav.js';

const W = 100,
  H = 74;
const LANES = [10, 22, 38, 50];
const CASTLE = [8, 40, 44, 30]; // x, z, w, h (zid je ivica pravougaonika)
const GATES = [
  { id: 'kapija-zapad', x: 20, z: 40.5, w: 3, rot: 0, lane: 'l2' },
  { id: 'kapija-istok', x: 40, z: 40.5, w: 3, rot: 0, lane: 'l3' },
];
const PILLARS = [
  { x: 70, z: 38, r: 1 },
  { x: 90, z: 38, r: 1 },
  { x: 70, z: 56, r: 1 },
  { x: 90, z: 56, r: 1 },
];

export function createFakeMapV3() {
  const lanes = LANES.map((x, order) => ({
    id: 'l' + (order + 1),
    order,
    barracks: { x, z: 3 },
    spawn: { x, z: 6 },
    iceTower: { x, z: 12 },
    corridor: [x - 3, 1, 6, 21],
  }));
  const rooms = [
    { id: 'soba-1', kind: 'farm', rect: [62, 2, 16, 12] },
    { id: 'soba-2', kind: 'survive', rect: [80, 2, 16, 12] },
    { id: 'soba-3', kind: 'guardian', rect: [62, 16, 16, 12] },
    { id: 'soba-4', kind: 'hunt', rect: [80, 16, 16, 12] },
  ];
  const arenas = [
    {
      id: 'arena-bosova',
      rect: [62, 32, 36, 30],
      entry: { x: 65, z: 47 },
      bossSpawn: { x: 92, z: 47 },
      pillars: PILLARS,
    },
  ];
  const grid = new Uint8Array(W * H);
  const set = (x, z, v) => {
    if (x >= 0 && z >= 0 && x < W && z < H) grid[z * W + x] = v;
  };
  for (let z = 0; z < H; z++)
    for (let x = 0; x < W; x++) {
      let walk = false;
      for (const lx of LANES) if (Math.abs(x + 0.5 - lx) < 3 && z >= 1 && z < 22) walk = true;
      if (x >= 1 && x < 59 && z >= 22 && z < 40) walk = true; // trg i prilaz zidinama
      const [cx, cz, cw, ch] = CASTLE;
      if (x > cx && x < cx + cw - 1 && z > cz && z < cz + ch - 1) walk = true; // dvoriste
      for (const r of [...rooms.map(o => o.rect), ...arenas.map(a => a.rect)])
        if (x > r[0] && z > r[1] && x < r[0] + r[2] - 1 && z < r[1] + r[3] - 1) walk = true;
      grid[z * W + x] = walk ? 1 : 0;
    }
  // otvori kapija u gornjem zidu zamka
  for (const g of GATES) for (let x = Math.floor(g.x - g.w / 2); x < Math.ceil(g.x + g.w / 2); x++) set(x, 40, 1);
  for (const p of PILLARS) for (let dz = -1; dz <= 0; dz++) for (let dx = -1; dx <= 0; dx++) set(p.x + dx, p.z + dz, 0);
  const well = { x: 30, z: 58 };
  const map = {
    id: 'test-v3',
    name: 'Testni zamak',
    layout: 'siege-v3',
    size: [W, H],
    play: [0, 0, 60, H],
    regions: [{ id: 'livada', theme: 'livada', rect: [0, 0, W, H] }],
    well,
    shops: [
      { id: 'prodavnica-oruzje', kind: 'oruzje', x: 24, z: 52, r: 3 },
      { id: 'prodavnica-oklop', kind: 'oklop', x: 36, z: 52, r: 3 },
      { id: 'prodavnica-knjige', kind: 'knjige', x: 24, z: 64, r: 3 },
      { id: 'prodavnica-napici', kind: 'napici', x: 36, z: 64, r: 3 },
      { id: 'prodavnica-retko', kind: 'retko', x: 30, z: 26, r: 3 },
    ],
    teleports: [
      { id: 'ploca-trg-zapad', x: 6, z: 30 },
      { id: 'ploca-trg-istok', x: 54, z: 30 },
    ],
    farms: [
      { id: 'farma-zapad', x: 5, z: 36, r: 3, tier: 1 },
      { id: 'farma-istok', x: 55, z: 36, r: 3, tier: 2 },
    ],
    castle: { rect: CASTLE, gates: GATES },
    towers: [
      { id: 'kula-1', kind: 'odbrana', x: 16, z: 41.5, wall: 'kapija-zapad' },
      { id: 'kula-2', kind: 'odbrana', x: 24, z: 41.5, wall: 'kapija-zapad' },
      { id: 'kula-3', kind: 'odbrana', x: 36, z: 41.5, wall: 'kapija-istok' },
      { id: 'kula-4', kind: 'odbrana', x: 44, z: 41.5, wall: 'kapija-istok' },
    ],
    plaza: { rect: [1, 22, 58, 18] },
    lanes,
    rooms,
    arenas,
    props: [],
  };
  return { map, grid, nav: createFakeNav({ w: W, h: H, grid, well: { ...well, r: 1.6 } }) };
}
