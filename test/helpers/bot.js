// Bot igrac za testove balansa: ide na svoju stazu, brani bunar kad horda stigne, kupuje knjige i predmete,
// baca magije cim su spremne. Koristi samo javni API (siegeInput, siegeCommand, viewFor), kao pravi telefon.
import { siegeInput, siegeCommand, siegeTick, takeEvents, viewFor } from '../../public/engine/sim/siege.js';

const ITEMS = ['mac', 'srce', 'prsten-brzine', 'amajlija', 'oklop'];
const BOOKS = ['knjiga-snage', 'knjiga-vitalnosti', 'knjiga-brzine', 'knjiga-mudrosti'];

const alive = s => s.enemies.filter(e => !e.dead && e.area === s.area);

function nearestOf(list, x, z) {
  let best = null,
    bd = Infinity;
  for (const e of list) {
    const d = (e.x - x) ** 2 + (e.z - z) ** 2;
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best ? { e: best, d: Math.sqrt(bd) } : null;
}

function shopping(s, pid, h) {
  const v = viewFor(s, pid);
  if (!v.shop.inReach) return;
  const pots = h.inv.filter(x => x && x.id === 'napitak').reduce((a, x) => a + x.n, 0);
  if (pots < 2) siegeCommand(s, pid, { kind: 'buy', item: 'napitak' });
  for (const id of ITEMS) {
    if (h.inv.some(x => x && x.id === id)) continue;
    if (h.inv.filter(x => !x).length <= 1) break; // jedno mesto za predmet sa bosa
    if (siegeCommand(s, pid, { kind: 'buy', item: id }).ok) continue;
    break;
  }
  // knjige: uvek najjeftinija, dok ima zlata (cena raste 10% po kupovini)
  for (let k = 0; k < 40; k++) {
    const offer = v.shop.items.filter(i => BOOKS.includes(i.id)).map(i => ({ id: i.id, cost: costOf(s, h, i.id) }));
    offer.sort((a, b) => a.cost - b.cost);
    if (!siegeCommand(s, pid, { kind: 'buy', item: offer[0].id }).ok) break;
  }
}

const costOf = (s, h, id) => {
  const it = s.content.item(id);
  return Math.round(it.cost * (1 + (it.costGrowth ?? 0.1) * (h.books[id] || 0)));
};

export function createBots(s, pids) {
  return pids.map((pid, i) => ({ pid, i, mode: 'fight' }));
}

// Jedan korak odluke za sve botove (zove se 5x u sekundi).
export function botsThink(s, bots) {
  const foes = alive(s);
  const phase = s.mode.phases[s.dir.phase];
  const open = s.dir.lanes;
  for (const b of bots) {
    const h = s.players[b.pid];
    if (h.dead) {
      shopping(s, b.pid, h);
      siegeInput(s, b.pid, { mx: 0, my: 0 });
      continue;
    }
    // malo zivota: napitak, pa nazad do bunara
    if (h.hp < h.maxHp * 0.4) {
      const slot = h.inv.findIndex(x => x && x.id === 'napitak');
      if (slot >= 0) siegeCommand(s, b.pid, { kind: 'item', slot, act: 'use' });
    }
    if (s.area === 'main' && (h.gold > 700 || h.hp < h.maxHp * 0.25)) b.mode = 'shop';
    if (b.mode === 'shop') {
      shopping(s, b.pid, h);
      if (viewFor(s, b.pid).shop.inReach && (h.gold < 250 || s.area !== 'main') && h.hp > h.maxHp * 0.6)
        b.mode = 'fight';
    }
    // magije: cim su spremne i ima neprijatelja u blizini
    const near = nearestOf(foes, h.x, h.z);
    if (near && near.d < 8)
      for (let slot = 0; slot < 4; slot++) if (h.cds[slot] <= 0) siegeCommand(s, b.pid, { kind: 'cast', slot });
    let goal;
    if (b.mode === 'shop' && s.area === 'main') goal = s.map.shop;
    else if (s.area !== 'main') {
      // arena: bori se sa najblizim (ptica bezi, pa je jurimo i zakljucavamo)
      const key = foes.find(e => e.behavior === 'flee');
      if (key) {
        siegeCommand(s, b.pid, { kind: 'target', id: key.id });
        goal = key;
      } else goal = near ? near.e : null;
    } else {
      const atWell = nearestOf(foes, s.well.x, s.well.z);
      if (atWell && atWell.d < 9 && (b.i % 2 === 0 || bots.length === 1)) goal = atWell.e;
      else if (phase?.kind === 'lanes') {
        const live = open.filter(L => L.barracks && !L.barracks.dead);
        const L = live[b.i % Math.max(1, live.length)];
        goal = L ? L.barracks : null;
      } else if (phase?.kind === 'towers') {
        const t = nearestOf(
          open.map(L => L.tower).filter(t => t && !t.dead),
          h.x,
          h.z,
        );
        goal = t ? t.e : null;
      } else goal = near ? near.e : s.well;
    }
    let mx = 0,
      my = 0;
    const busy = near && near.d < h.range + 3 && b.mode !== 'shop';
    if (goal && !busy) {
      const dx = goal.x - h.x,
        dz = goal.z - h.z,
        l = Math.hypot(dx, dz);
      if (l > 1.5) {
        mx = dx / l;
        my = dz / l;
      }
    }
    siegeInput(s, b.pid, { mx, my });
  }
}

// Cela partija sa botovima. idle = junaci ne rade nista. Vraca rezultat i vremenski tok (za izvestaj).
export function playMatch(s, { idle = false, maxMin = 45, log = null } = {}) {
  const pids = Object.keys(s.players);
  const bots = createBots(s, pids);
  const steps = maxMin * 60 * 30;
  const timeline = [];
  for (let i = 0; i < steps && !s.over; i++) {
    if (!idle && i % 6 === 0) botsThink(s, bots);
    siegeTick(s, 1 / 30);
    for (const ev of takeEvents(s))
      if (['phase', 'event', 'won', 'lost', 'teleport'].includes(ev.e)) {
        const row = { t: Math.round(s.t), ...ev };
        timeline.push(row);
        if (log) log(row, s);
      }
  }
  return { over: s.over, t: s.t, timeline };
}
