// Zajednicko za testove TD moda: partija na zadatoj mapi, tok vremena, gradnja na tacnom mestu i mesta za gradnju.
import index from '../../public/content/index.js';
import { createRegistry } from '../../public/engine/content/registry.js';
import { createNav } from '../../public/engine/world/nav.js';
import { createSiege, siegeTick, STEP, takeEvents, siegeCommand } from '../../public/engine/sim/siege.js';
import { sharedCandidates } from '../../public/engine/sim/td.js';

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
// slobodna mesta pored puta (ili na putu za zamku), najbolja prva, medjusobno razmaknuta bar `gap` polja
export function spots(s, { trap = false, gap = 0 } = {}) {
  const out = [];
  for (const c of sharedCandidates(s, trap))
    if (!s.td.cell.has(c.cz * s.td.grid.w + c.cx) && out.every(o => Math.hypot(o.x - c.x, o.z - c.z) >= gap))
      out.push(c);
  return out;
}
export const tower = (s, r) => s.td.byId.get(r.id);
