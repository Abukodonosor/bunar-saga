// Testna mapa u formatu iz docs/ENGINE.md (odeljak 3): bojiste 64x64 sa 8 staza kroz sumu do bunara u sredini,
// a desno dve arene (teleport). Prava mapa dolazi iz public/content/maps (drugi deo tima).
import { createFakeNav } from './fake-nav.js';

const W = 98,
  H = 64,
  F = 64; // sirina glavnog bojista

const C = { x: 32, z: 32 };
// suprotne staze prvo, pa ostale: otvaranje je ravnomerno po broju igraca
const ENDS = [
  ['sever', 32, 2.5],
  ['jug', 32, 61.5],
  ['zapad', 2.5, 32],
  ['istok', 61.5, 32],
  ['severozapad', 3.5, 3.5],
  ['jugoistok', 60.5, 60.5],
  ['severoistok', 60.5, 3.5],
  ['jugozapad', 3.5, 60.5],
];

const toward = (p, k) => ({ x: p.x + (C.x - p.x) * k, z: p.z + (C.z - p.z) * k });

function segDist(px, pz, a, b) {
  const vx = b.x - a.x,
    vz = b.z - a.z,
    t = Math.max(0, Math.min(1, ((px - a.x) * vx + (pz - a.z) * vz) / (vx * vx + vz * vz)));
  return Math.hypot(px - (a.x + vx * t), pz - (a.z + vz * t));
}

export function createFakeMap() {
  const lanes = ENDS.map(([id, x, z], order) => {
    const b = { x, z };
    return { id, order, barracks: b, spawn: toward(b, 0.08), iceTower: toward(b, 0.25) };
  });
  const arenas = [
    { id: 'arena-a', rect: [67, 3, 28, 26], entry: { x: 72, z: 16 }, bossSpawn: { x: 88, z: 16 } },
    { id: 'arena-b', rect: [67, 35, 28, 26], entry: { x: 72, z: 48 }, bossSpawn: { x: 88, z: 48 } },
  ];
  const grid = new Uint8Array(W * H);
  for (let z = 0; z < H; z++)
    for (let x = 0; x < W; x++) {
      const cx = x + 0.5,
        cz = z + 0.5;
      let walk = false;
      if (x >= 1 && z >= 1 && x < F - 1 && z < H - 1) {
        // cistina oko bunara i staze sirine ~7 polja; ostalo je suma
        if (Math.hypot(cx - C.x, cz - C.z) < 11) walk = true;
        else for (const l of lanes) if (segDist(cx, cz, l.barracks, C) < 3.6) walk = true;
      }
      for (const a of arenas) {
        const [ax, az, aw, ah] = a.rect;
        if (cx > ax && cz > az && cx < ax + aw && cz < az + ah) walk = true;
      }
      grid[z * W + x] = walk ? 1 : 0;
    }
  // kamen pored bunara: put nije uvek prava linija
  for (const [x, z] of [
    [26, 26],
    [27, 26],
    [37, 37],
    [38, 37],
  ])
    grid[z * W + x] = 0;
  const map = {
    id: 'test-dolina',
    name: 'Testna dolina',
    size: [W, H],
    regions: [{ id: 'livada', theme: 'livada', rect: [0, 0, W, H] }],
    well: { x: C.x, z: C.z },
    shop: { x: C.x + 3, z: C.z + 3, r: 3.5 },
    lanes,
    arenas,
    props: [],
  };
  return { map, grid, nav: createFakeNav({ w: W, h: H, grid, well: { ...map.well, r: 1.6 } }) };
}
