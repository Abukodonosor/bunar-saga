// Stanje -> instance za renderer. Samo CITA podatke (mreza, kasnije partija), nikad ih ne menja.
import { WELL, GATE, ROCK, cellsOf, flowField, pathFrom, xy } from '../logic/grid.js';
import { hex } from './gl.js';

const C = {
  soil: hex('#6b4a2f'),
  grassA: hex('#6fae55'),
  grassB: hex('#66a44e'),
  path: hex('#d9c28a'),
  rock: hex('#8a8f98'),
  stone: hex('#b9b2a4'),
  water: hex('#4aa3df'),
  wood: hex('#7a5232'),
  roof: hex('#b8483a'),
  gate: hex('#9b8f7d'),
  leaf: hex('#3f8a4a'),
};
export const TILE_TOP = 0.12;

// Deterministicki "slucaj" po polju (dekor ne treperi izmedju frejmova).
const hash = (a, b) => {
  let n = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

// Polja kojima trenutno idu cudovista od kapija (svetlija staza): igraci vide svoj lavirint.
export function pathCells(g, field = flowField(g)) {
  const on = new Set();
  for (const gi of cellsOf(g, GATE)) {
    const { x, y } = xy(g, gi);
    for (const p of pathFrom(g, field, x, y)) on.add(p.y * g.w + p.x);
  }
  return on;
}

// Teren: tlo ispod mape, polja (razmak izmedju njih je mreza), stene, drvece oko ivice.
export function drawTerrain(r, g, path) {
  r.shape('box', g.w / 2, -0.6, g.h / 2, g.w + 1.6, 0.6, g.h + 1.6, 0, C.soil);
  r.shape('box', g.w / 2, -0.62, g.h / 2, g.w + 14, 0.6, g.h + 10, 0, hex('#4f8a42'));
  for (let y = 0; y < g.h; y++)
    for (let x = 0; x < g.w; x++) {
      const t = g.cells[y * g.w + x];
      if (t === WELL) continue;
      const col = path.has(y * g.w + x) || t === GATE ? C.path : (x + y) % 2 ? C.grassA : C.grassB;
      r.shape('box', x + 0.5, 0, y + 0.5, 0.94, TILE_TOP, 0.94, 0, col);
      if (t === ROCK) {
        const k = hash(x, y);
        r.shape('oct', x + 0.5, TILE_TOP - 0.1, y + 0.5, 0.95, 0.7 + k * 0.5, 0.9, k * 3, C.rock);
      }
    }
  // drvece van mape (okvir), ne zavisi od stanja
  for (let i = 0; i < 40; i++) {
    const side = i % 4,
      k = hash(i, 3),
      along = k * (side < 2 ? g.w : g.h);
    const x = side === 0 || side === 1 ? along : side === 2 ? -1.5 - hash(i, 5) * 2 : g.w + 1.5 + hash(i, 5) * 2;
    const z = side === 2 || side === 3 ? along : side === 0 ? -1.5 - hash(i, 6) * 2 : g.h + 1.5 + hash(i, 6) * 2;
    const s = 0.8 + hash(i, 9) * 0.6;
    r.shape('cyl', x, -0.1, z, 0.25 * s, 0.5 * s, 0.25 * s, 0, C.wood);
    r.shape('cone', x, 0.35 * s, z, 1.1 * s, 1.6 * s, 1.1 * s, k, C.leaf);
    r.blob(x, z, 0.7 * s, 0.25, -0.3);
  }
}

// Bunar: kameni prsten, voda (nivo pokazuje cistocu 0-1), drveni stubovi i krov.
export function drawWell(r, g, cleanness = 1, t = 0) {
  const cells = cellsOf(g, WELL).map(i => xy(g, i));
  const cx = cells.reduce((s, c) => s + c.x + 0.5, 0) / cells.length,
    cz = cells.reduce((s, c) => s + c.y + 0.5, 0) / cells.length;
  r.shape('box', cx, 0, cz, 3, TILE_TOP, 3, 0, C.path);
  r.shape('cyl', cx, 0, cz, 2.4, 0.8, 2.4, 0, C.stone);
  const muddy = [0.45, 0.35, 0.22];
  const w = C.water.map((v, k) => v * cleanness + muddy[k] * (1 - cleanness));
  r.shape('cyl', cx, 0.05, cz, 1.9, 0.78 + Math.sin(t * 2) * 0.015, 1.9, 0, w);
  for (const s of [-1, 1]) r.shape('box', cx + s * 1.05, 0.8, cz, 0.18, 1.5, 0.18, 0, C.wood);
  r.shape('box', cx, 2.2, cz, 2.4, 0.12, 0.14, 0, C.wood);
  r.shape('pyr', cx, 2.3, cz, 3.3, 0.9, 2.2, Math.PI / 4, C.roof);
  r.blob(cx, cz, 1.9, 0.3, TILE_TOP + 0.01);
  return { x: cx, z: cz };
}

// Kapije: dva stuba i greda, okrenute niz ivicu na kojoj su.
export function drawGates(r, g) {
  for (const gi of cellsOf(g, GATE)) {
    const { x, y } = xy(g, gi),
      alongX = y === 0 || y === g.h - 1;
    const ox = alongX ? 0 : x === 0 ? -0.4 : 0.4,
      oz = alongX ? (y === 0 ? -0.4 : 0.4) : 0;
    const px = x + 0.5 + ox,
      pz = y + 0.5 + oz;
    for (const s of [-0.55, 0.55])
      r.shape('box', px + (alongX ? s : 0), 0, pz + (alongX ? 0 : s), 0.25, 1.4, 0.25, 0, C.gate);
    r.shape('box', px, 1.4, pz, alongX ? 1.5 : 0.3, 0.25, alongX ? 0.3 : 1.5, 0, C.gate);
  }
}
