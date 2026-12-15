// Zajednicko za testove TD moda: partija na zadatoj mapi, tok vremena, gradnja na tacnom mestu i mesta za gradnju.
import index from '../../public/content/index.js';
import { createRegistry } from '../../public/engine/content/registry.js';
import { createNav } from '../../public/engine/world/nav.js';
import { pathCells, coverAt } from '../../public/engine/sim/td.js';
import { createSiege, siegeTick, STEP, takeEvents, siegeCommand } from '../../public/engine/sim/siege.js';

export { index };
export const content = createRegistry(index);
const HEROES = ['marko', 'perun', 'vesna', 'tesla', 'biberce', 'mravojed', 'kiklop', 'mokos'];

export function makeTd({ n = 1, seed = 1, registry = content, heroes = HEROES, difficulty = 1, gold = null } = {}) {
  const map = registry.map(registry.mode('td').map);
  const s = createSiege({
    content: registry,
    nav: createNav(map),
    map,
    mode: 'td',
    difficulty,
    players: Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, heroId: heroes[i], color: '#ffffff', slot: i })),
    seed,
  });
  if (gold !== null) for (const h of s.heroes) h.gold = gold;
  return s;
}
export const run = (s, sec) => {
  const out = [];
  for (let i = 0; i < Math.round(sec * 30); i++) {
    siegeTick(s, STEP);
    out.push(...takeEvents(s));
  }
  return out;
};
// junak stane uz mesto i gradi tacno tu
export function buildAt(s, pid, type, spot) {
  const h = s.players[pid];
  h.x = spot.cx + 1;
  h.z = spot.cz + 3;
  return siegeCommand(s, pid, { kind: 'build', type, cx: spot.cx, cz: spot.cz });
}
// slobodna mesta uz put (ili na putu za zamku), gde je u dometu 6 najvise puta prvo; razmak bar `gap` polja
export function spots(s, { trap = false, gap = 0 } = {}) {
  const w = s.td.grid.w,
    list = [],
    seen = new Set();
  for (const i of pathCells(s)) {
    const x = i % w,
      z = Math.floor(i / w);
    for (const [dx, dz] of trap
      ? [[0, 0]]
      : [
          [4, -1],
          [-5, -1],
          [-1, 4],
          [-1, -5],
        ]) {
      const c = { cx: x + dx, cz: z + dz, x: x + dx + 1, z: z + dz + 1 },
        cells = [0, 1].flatMap(b => [0, 1].map(a => (c.cz + b) * w + c.cx + a));
      if (seen.has(cells[0]) || !cells.every(q => s.td.grid.zone[q] && !s.td.cell.has(q))) continue;
      seen.add(cells[0]);
      list.push({ ...c, v: coverAt(s, c.x, c.z, 6) });
    }
  }
  list.sort((a, b) => b.v - a.v || a.cz - b.cz || a.cx - b.cx);
  const out = [];
  for (const c of list)
    if (out.every(o => Math.max(Math.abs(o.x - c.x), Math.abs(o.z - c.z)) >= Math.max(2, gap))) out.push(c);
  return out;
}
export const tower = (s, r) => s.td.byId.get(r.id);
// red kula ili zidova popreko preko celog severnog prilaza (13 polja sirok pod), uz prolaz na jednoj strani ili bez njega
export function barrier(s, z, { type = 'zid', gap = null, pid = 'p1' } = {}) {
  const w = s.td.grid.w,
    free = [];
  for (let x = 70; x < 106; x++) if (s.td.grid.zone[z * w + x] && s.td.grid.zone[(z + 1) * w + x]) free.push(x);
  const lo = free[0],
    hi = free.at(-1);
  const xs = [];
  if (gap === 'right') for (let x = lo; x + 1 <= hi - 2; x += 2) xs.push(x);
  else if (gap === 'left') for (let x = hi - 1; x >= lo + 2; x -= 2) xs.push(x);
  else {
    for (let x = lo; x + 1 <= hi; x += 2) xs.push(x);
  }
  return xs.map(cx => tower(s, buildAt(s, pid, type, { cx, cz: z })));
}
