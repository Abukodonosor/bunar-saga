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

// najbliza kula-prodavnica koja nije daleka (stara mapa: jedina prodavnica)
function shopGoal(s, h) {
  let best = null,
    bd = Infinity;
  for (const sh of s.shops) {
    const d = (sh.x - h.x) ** 2 + (sh.z - h.z) ** 2;
    if (!sh.far && d < bd) ((bd = d), (best = sh));
  }
  return best || s.map.shop;
}

const costOf = (s, h, id) => {
  const it = s.content.item(id);
  return Math.round(it.cost * (1 + (it.costGrowth ?? 0.1) * (h.books[id] || 0)));
};

// Put kroz sumu: flow field ka cilju (nav.flowTo), kesiran po polju cilja.
const fields = new WeakMap();
function pathDir(s, h, goal) {
  let cache = fields.get(s);
  if (!cache) fields.set(s, (cache = new Map()));
  const key = Math.floor(goal.x) + ',' + Math.floor(goal.z);
  let f = cache.get(key);
  if (!f) cache.set(key, (f = s.nav.flowTo(goal.x, goal.z)));
  const d = s.nav.dirToWell(f, h.x, h.z);
  if (d.x === 0 && d.z === 0) {
    const l = Math.hypot(goal.x - h.x, goal.z - h.z) || 1;
    return { x: (goal.x - h.x) / l, z: (goal.z - h.z) / l };
  }
  return d;
}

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
    if (h.choices?.length) siegeCommand(s, b.pid, { kind: 'choose', option: 0 }); // bot uzima prvo poboljsanje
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
    // u prodavnicu kad ima za bar dve knjige (ili kad je pri kraju zivota)
    const cheapest = Math.min(...BOOKS.map(id => costOf(s, h, id)));
    if (s.area === 'main' && (h.gold > Math.max(700, cheapest * 2) || h.hp < h.maxHp * 0.25)) b.mode = 'shop';
    if (b.mode === 'shop') {
      shopping(s, b.pid, h);
      if (viewFor(s, b.pid).shop.inReach && h.hp > h.maxHp * 0.6) b.mode = 'fight';
    }
    // magije: cim su spremne i ima neprijatelja u blizini
    const near = nearestOf(foes, h.x, h.z);
    if (near && near.d < 8)
      for (let slot = 0; slot < 4; slot++) if (h.cds[slot] <= 0) siegeCommand(s, b.pid, { kind: 'cast', slot });
    let goal;
    if (b.mode === 'shop' && s.area === 'main') goal = shopGoal(s, h);
    else if (s.area !== 'main') {
      // arena: bori se sa najblizim (ptica bezi, pa je jurimo i zakljucavamo)
      const key = foes.find(e => e.behavior === 'flee' || e.def.perch);
      if (key) {
        siegeCommand(s, b.pid, { kind: 'target', id: key.id });
        goal = key;
      } else goal = near ? near.e : null;
    } else {
      const atWell = nearestOf(foes, s.well.x, s.well.z);
      // manje junaka nego staza: cuvaj bunar (horde dolaze same) dok junak ne ojaca
      // i kasnije ide na kasarnu samo kad se nijedna horda ne primice bunaru
      const guard = bots.length < open.length && (h.level < 12 || (atWell && atWell.d < 20));
      if (atWell && atWell.d < (guard ? 14 : 9) && (b.i % 2 === 0 || bots.length === 1)) goal = atWell.e;
      else if (guard && phase?.kind === 'lanes') goal = { x: s.well.x, z: s.well.z - 3 };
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
      const l = Math.hypot(goal.x - h.x, goal.z - h.z);
      if (l > 1.5) {
        const d = pathDir(s, h, goal);
        mx = d.x;
        my = d.z;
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
