// Polja na putu od kapija do bunara (isto sto render prikazuje kao stazu), bez zavisnosti od rendera.
import { cellsOf, xy, pathFrom, GATE } from '../public/logic/grid.js';

export function pathCells(g, field) {
  const on = new Set();
  for (const gi of cellsOf(g, GATE)) {
    const { x, y } = xy(g, gi);
    for (const p of pathFrom(g, field, x, y)) on.add(p.y * g.w + p.x);
  }
  return on;
}
