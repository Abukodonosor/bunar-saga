// Plan lavirinta za botove (TD mod): redovi kula i zidova popreko na put, sa prolazom naizmenicno levo i desno. Svaki red
// se prvo proba na kopiji polja puta i ostaje samo ako put zaista produzi, a ne zatvori ga. Ne zna za id-jeve sadrzaja.
import { createFlow, tracePath, BLOCK } from '../world/td-flow.js';
import { tdFootprint, openLanes } from './td.js';

const ROW = 4; // red je debeo 2 polja, izmedju redova su 2 polja hodnika
const GAIN = 1; // prvi red samo skrene put; tek sledeci (prolaz na drugoj strani) pravi cik-cak
const MAX_ROWS = 6; // po stazi

// [{ cx, cz, x, z, turn }] redom gradnje; turn = uz prolaz (zavoj): tu idu kule koje ubijaju. Kes do nove staze.
export function mazePlan(s) {
  const T = s.td,
    g = T.grid,
    lanes = openLanes(s);
  if (T.plan?.n === lanes.length) return T.plan.slots;
  const f = createFlow(g),
    slots = [],
    taken = new Set();
  const free = c =>
    tdFootprint(s, c.cx, c.cz).every(
      ([x, z]) => x >= 0 && z >= 0 && x < g.w && z < g.h && g.zone[z * g.w + x] === 1 && !taken.has(z * g.w + x),
    );
  const idx = c => tdFootprint(s, c.cx, c.cz).map(([x, z]) => z * g.w + x);
  const perLane = lanes.map(L => {
    const rows = [];
    const [a, b] = (s.map.paths.find(p => p.id === L.lane.path) || {}).points || [];
    if (!b) return rows;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ux = (b[0] - a[0]) / len,
      uz = (b[1] - a[1]) / len;
    // popreko: pravo za uspravne i vodoravne staze, stepenasto za kose (uglovi kula se dodiruju, pa nema rupe)
    const px = Math.round(-uz * 1.2),
      pz = Math.round(ux * 1.2);
    let side = 1;
    for (let d = 5; d < len + 2 && rows.length < MAX_ROWS; d += ROW * (px && pz ? 1.3 : 1)) {
      const ox = Math.round(a[0] + ux * d) - 1,
        oz = Math.round(a[1] + uz * d) - 1;
      // slobodna mesta popreko na put, od jedne do druge ivice (korak 1 polje)
      const at = k => ({ cx: ox + px * k, cz: oz + pz * k });
      if (!free(at(0))) continue;
      let lo = 0,
        hi = 0;
      while (hi < 14 && free(at(hi + 1))) hi++;
      while (lo > -14 && free(at(lo - 1))) lo--;
      let best = null;
      const before = tracePath(f, L.spawn).len;
      for (const sd of [side, -side]) {
        // red krece tik od jedne ivice i ostavlja prolaz od 2-3 polja na drugoj
        const from = sd > 0 ? hi : lo,
          use = [];
        for (let k = from; sd > 0 ? k >= lo + 2 : k <= hi - 2; k -= 2 * sd) use.unshift(at(k));
        if (use.length < 3) continue;
        const cells = use.flatMap(idx),
          gap = idx(at(sd > 0 ? lo : hi)).concat(idx(at(sd > 0 ? lo + 1 : hi - 1)));
        // sme da ostane samo taj prolaz: sa zatvorenim prolazom puta vise nema
        f.update([...cells, ...gap].map(i => [i, BLOCK]));
        const sealed = !tracePath(f, L.spawn).open;
        f.update(gap.filter(i => !cells.includes(i)).map(i => [i, 0]));
        const p = tracePath(f, L.spawn),
          gain = sealed && p.open ? p.len - before : -1;
        f.update(cells.map(i => [i, 0]));
        if (gain >= GAIN && (!best || gain > best.gain)) best = { gain, use, cells, sd };
      }
      if (!best) continue;
      f.update(best.cells.map(i => [i, BLOCK]));
      for (const i of best.cells) taken.add(i);
      side = -best.sd;
      rows.push(best.use.map((c, k) => ({ ...c, x: c.cx + 1, z: c.cz + 1, turn: k < 2 })));
    }
    return rows;
  });
  // prvo po jedan red na svakoj stazi, pa drugi...
  for (let r = 0; r < MAX_ROWS; r++) for (const rows of perLane) if (rows[r]) slots.push(...rows[r]);
  T.plan = { n: lanes.length, slots };
  return slots;
}
