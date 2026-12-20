// Stanje -> instance za renderer. Samo CITA podatke (mreza, partija), nikad ih ne menja.
// Teren je u terrain.js, modeli u models.js; ovde su staza i kursori, a sve se izvozi odavde kao i ranije.
import { GATE, cellsOf, flowField, pathFrom, xy } from '../logic/grid.js';
import { hex } from './common.js';
import { TILE_TOP } from './terrain.js';

export { TILE_TOP, drawTerrain, drawWell, drawGates } from './terrain.js';
export { drawTowers, drawMobs, drawShots } from './models.js';

// Polja kojima trenutno idu cudovista od kapija (svetlija staza): igraci vide svoj lavirint.
export function pathCells(g, field = flowField(g)) {
  const on = new Set();
  for (const gi of cellsOf(g, GATE)) {
    const { x, y } = xy(g, gi);
    for (const p of pathFrom(g, field, x, y)) on.add(p.y * g.w + p.x);
  }
  return on;
}

// Kursor: okvir u boji igraca, cuvar stoji na polju; na kuli pokazuje domet.
export function drawCursors(r, state, t, colors, sprite, rangeOf) {
  let k = 0;
  for (const p of state.players.values()) {
    const c = hex(colors[p.color % colors.length]),
      x = p.x + 0.5,
      z = p.y + 0.5,
      y = TILE_TOP + 0.02,
      s = 0.5 + Math.sin(t * 5) * 0.02;
    r.shape('box', x, y, z - s, 1.0, 0.06, 0.08, 0, c);
    r.shape('box', x, y, z + s, 1.0, 0.06, 0.08, 0, c);
    r.shape('box', x - s, y, z, 0.08, 0.06, 1.0, 0, c);
    r.shape('box', x + s, y, z, 0.08, 0.06, 1.0, 0, c);
    const range = rangeOf(p);
    if (range) r.ring(x, z, range, c, 0.7, TILE_TOP + 0.02);
    const bob = Math.abs(Math.sin(t * 3 + k)) * 0.08,
      onTower = state.towers.some(tw => tw.x === p.x && tw.y === p.y);
    r.blob(x, z, 0.32, 0.35, TILE_TOP + 0.015);
    r.sprite(x, (onTower ? 1.3 : TILE_TOP) + bob, z, 0.9, 1.125, sprite.charRect(p.ch));
    k++;
  }
}
