// Jednostavan bot za testove partije: u svakoj fazi gradnje trosi zelje na kule uz trenutni put, blizu bunara.
// Nije pametan; sluzi da dokaze da je igra pobediva i da se ne lomi tokom cele partije.
import { command, tick, cursorInfo } from '../public/logic/game.js';
import { flowField } from '../public/logic/grid.js';
import { TOWER_TYPES } from '../public/logic/towers.js';
import { pathCells } from './paths.js';

export function goTo(state, id, x, y) {
  const p = state.players.get(id);
  while (p.x !== x) command(state, id, { k: 'move', dx: Math.sign(x - p.x), dy: 0 });
  while (p.y !== y) command(state, id, { k: 'move', dx: 0, dy: Math.sign(y - p.y) });
}

// Kandidati: slobodna polja, sortirana po tome koliko NEpokrivenog puta bi kula videla (kao igrac koji pokriva
// sve prilaze, a ne samo jedan), pa po blizini bunara.
function candidates(state, range) {
  const g = state.grid,
    f = flowField(g),
    path = [...pathCells(g, f)].map(i => ({ x: (i % g.w) + 0.5, z: Math.floor(i / g.w) + 0.5 })),
    // linije letaca (od kapije pravo do bunara), na svakih pola polja
    flight = state.gates.flatMap(gi => {
      const gx = (gi % g.w) + 0.5,
        gz = Math.floor(gi / g.w) + 0.5,
        n = Math.ceil(Math.hypot(state.well.x - gx, state.well.z - gz) * 2);
      return Array.from({ length: n }, (_, k) => ({
        x: gx + ((state.well.x - gx) * k) / n,
        z: gz + ((state.well.z - gz) * k) / n,
      }));
    }),
    targets = [...path, ...flight],
    cover = targets.map(c => state.towers.filter(t => Math.hypot(t.x + 0.5 - c.x, t.y + 0.5 - c.z) <= 3).length),
    out = [];
  for (let y = 0; y < g.h; y++)
    for (let x = 0; x < g.w; x++) {
      const i = y * g.w + x;
      if (g.cells[i] !== 0 || f.dist[i] < 2) continue;
      let score = 0;
      targets.forEach((c, k) => {
        if (Math.hypot(x + 0.5 - c.x, y + 0.5 - c.z) <= range) score += 1 / (1 + cover[k]);
      });
      if (score > 0) out.push({ x, y, score, d: f.dist[i] });
    }
  return out.sort((a, b) => b.score - a.score || a.d - b.d || a.y - b.y || a.x - b.x).slice(0, 12);
}

export function botBuild(state, id) {
  let built = 0;
  for (let guard = 0; guard < 60; guard++) {
    const kind = state.wave >= 2 && built % 3 === 2 ? 'catapult' : built % 5 === 4 ? 'frost' : 'sling';
    if (state.wishes < 10) break;
    let ok = false;
    for (const c of candidates(state, TOWER_TYPES[kind].range)) {
      goTo(state, id, c.x, c.y);
      const info = cursorInfo(state, id),
        want = info.can[kind] ? kind : info.can.sling ? 'sling' : null;
      if (want && command(state, id, { k: 'build', tower: want }).ok) {
        ok = true;
        built++;
        break;
      }
    }
    if (!ok) break;
  }
  return built;
}

// Cela partija: bot gradi pa pusta talas. Vraca konacno stanje.
export function playOut(state, { bot = true, dt = 1 / 30, maxSeconds = 3600 } = {}) {
  const id = [...state.players.keys()][0];
  for (let k = 0; k < maxSeconds / dt && state.phase !== 'won' && state.phase !== 'lost'; k++) {
    if (state.phase === 'build') {
      if (bot) botBuild(state, id);
      command(state, id, { k: 'go' });
    }
    tick(state, dt);
  }
  return state;
}
