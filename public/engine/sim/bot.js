// Bot junak (CISTO, bez DOM-a i bez id-jeva sadrzaja): ide na stazu, brani bunar kad horda stigne, kupuje knjige
// i predmete, baca magije cim su spremne. Koristi samo javni API simulacije (siegeInput, siegeCommand), kao pravi
// telefon, pa radi i u testovima balansa i u pregledacu (partija botova za gledaoce, popuna praznih mesta).
// Sta kupuje dolazi iz plana; botPlan(content) ga izvodi iz oblika predmeta (vrsta, statovi, cena).
import { siegeInput, siegeCommand, siegeTick, takeEvents, STEP } from './siege.js';
import { bossTactic } from './boss-mech.js';
import { realSec } from './tempo.js';
import { initTalents, autoTalents } from './talents.js';
import { shopsInReach } from './shop.js';
import { createHero, giveXp, xpToNext } from './heroes.js';
import { rebuild, dist2 } from './units.js';
import {
  tdTypes,
  costFor,
  canPlaceType,
  needsBranch,
  maxLevel,
  upCost,
  repairCost,
  towerCap,
  pathCells,
  coverAt,
  tryCells,
  tdFootprint,
} from './td.js';
import { mazePlan } from './td-maze.js';
import { botWantsGuard } from './kombo.js';

// Koliko cesto bot misli: svakih 6 koraka simulacije (5x u sekundi na 30 koraka/s).
export const THINK_EVERY = 6;
// Statovi po kojima bot bira po jedan predmet (redom), i najveca cena predmeta koji kupuje usput.
const ITEM_STATS = ['dmg', 'hp', 'atkSpeed', 'power', 'armor'];
const ITEM_MAX_COST = 600;
const FIELD_KEEP = 48; // koliko flow field-ova bot drzi (isto kao kes nav-a; svaki je ~1 MB na velikoj mapi)

// Plan kupovine iz sadrzaja: knjige (kind 'book'), najjeftiniji potrosni napitak koji leci i po jedan obican predmet
// (bez recepta, do ITEM_MAX_COST) koji najvise daje svaki stat iz ITEM_STATS.
export function botPlan(content) {
  const items = content?.items ?? [];
  const books = items.filter(d => d.kind === 'book').map(d => d.id);
  const heals = items
    .filter(d => d.kind === 'consumable' && d.use?.effects?.some(e => e.type === 'heal'))
    .sort((a, b) => (a.cost ?? 0) - (b.cost ?? 0));
  const shelf = items.filter(d => d.kind === 'item' && !d.recipe && d.cost > 0 && d.cost <= ITEM_MAX_COST);
  const picked = [];
  for (const k of ITEM_STATS) {
    let best = null;
    for (const d of shelf) {
      const v = d.stats?.[k] ?? 0;
      if (v > 0 && (!best || v > best.stats[k] || (v === best.stats[k] && d.cost < best.cost))) best = d;
    }
    if (best && !picked.includes(best.id)) picked.push(best.id);
  }
  return { potion: heals[0]?.id ?? null, items: picked, books };
}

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

const costOf = (s, h, id) => {
  const it = s.content.item(id);
  return Math.round(it.cost * (1 + (it.costGrowth ?? 0.1) * (h.books[id] || 0)));
};

// Isto sto i pogled telefona (view.shop): ponuda kula u dometu, ili ponuda moda kad nijedna nije blizu.
function shopOffer(s, h) {
  const near = shopsInReach(s, h);
  return {
    inReach: near.length > 0,
    ids: [...new Set(near.length ? near.flatMap(sh => sh.items) : s.mode.shop.items)],
  };
}

function shopping(s, b, h) {
  const { plan, pid } = b;
  const offer = shopOffer(s, h);
  if (!offer.inReach) return;
  if (plan.potion) {
    const pots = h.inv.filter(x => x && x.id === plan.potion).reduce((a, x) => a + x.n, 0);
    if (pots < 2) siegeCommand(s, pid, { kind: 'buy', item: plan.potion });
  }
  for (const id of plan.items) {
    if (h.inv.some(x => x && x.id === id)) continue;
    if (h.inv.filter(x => !x).length <= 1) break; // jedno mesto za predmet sa bosa
    if (siegeCommand(s, pid, { kind: 'buy', item: id }).ok) continue;
    break;
  }
  // knjige: uvek najjeftinija, dok ima zlata (cena raste sa svakom kupovinom)
  const books = offer.ids.filter(id => plan.books.includes(id));
  for (let k = 0; k < 40 && books.length; k++) {
    const list = books.map(id => ({ id, cost: costOf(s, h, id) }));
    list.sort((a, b) => a.cost - b.cost);
    if (!siegeCommand(s, pid, { kind: 'buy', item: list[0].id }).ok) break;
  }
}

// Sta bot sada zeli i moze da plati: napitak (ima ih manje od 2), predmet iz plana koji nema, najjeftinija knjiga.
function wants(s, b, h) {
  const out = new Set(),
    { plan } = b;
  const can = id => s.content.item(id) && costOf(s, h, id) <= h.gold;
  if (plan.potion && can(plan.potion)) {
    const pots = h.inv.filter(x => x && x.id === plan.potion).reduce((a, x) => a + x.n, 0);
    if (pots < 2) out.add(plan.potion);
  }
  if (h.inv.filter(x => !x).length > 1)
    for (const id of plan.items) if (!h.inv.some(x => x && x.id === id) && can(id)) out.add(id);
  for (const id of plan.books) if (can(id)) out.add(id);
  return out;
}

// Najbliza kula-prodavnica (ne daleka) koja prodaje nesto sto bot zeli; bez zelje najbliza uopste (lecenje kod
// bunara). Mapa sa jednom prodavnicom (ili starim map.shop) uvek daje tu jednu.
function shopGoal(s, b, h) {
  const want = wants(s, b, h);
  let best = null,
    bd = Infinity,
    any = null,
    ad = Infinity;
  for (const sh of s.shops) {
    if (sh.far) continue;
    const d = (sh.x - h.x) ** 2 + (sh.z - h.z) ** 2;
    if (d < ad) ((ad = d), (any = sh));
    if (d < bd && sh.items.some(id => want.has(id))) ((bd = d), (best = sh));
  }
  return { shop: best || any || s.map.shop, wanted: !!best };
}

// Put kroz sumu: flow field ka cilju (nav.flowTo), kesiran po polju cilja. Na velikoj mapi jedno polje kosta
// ~10 ms, pa `budget` (novih polja po jednom razmisljanju svih botova) cuva frejm u pregledacu; preko budzeta
// bot ide pravo ka cilju do sledeceg razmisljanja.
const fields = new WeakMap();
function pathDir(s, h, goal, ctx) {
  let cache = fields.get(s);
  if (!cache) fields.set(s, (cache = new Map()));
  const key = Math.floor(goal.x) + ',' + Math.floor(goal.z);
  let f = cache.get(key);
  if (f) {
    cache.delete(key);
    cache.set(key, f);
  } else if (ctx.budget > 0) {
    ctx.budget--;
    cache.set(key, (f = s.nav.flowTo(goal.x, goal.z)));
    if (cache.size > FIELD_KEEP) cache.delete(cache.keys().next().value);
  }
  const d = f ? s.nav.dirToWell(f, h.x, h.z) : { x: 0, z: 0 };
  if (d.x === 0 && d.z === 0) {
    const l = Math.hypot(goal.x - h.x, goal.z - h.z) || 1;
    return { x: (goal.x - h.x) / l, z: (goal.z - h.z) / l };
  }
  return d;
}

// TD (s.td): bot je prvo junak (bori se gde je najopasnije), a zlato trosi na lavirint: redovi po planu (td-maze.js),
// kule koje ubijaju na zavojima, jeftini zidovi izmedju, blato i siljci na samom putu; pa popravke i unapredjenja.
// Vrste bira po tome sta kula radi (TD_WEIGHT: koliko takvih treba u odnosu na obicnu), bez id-jeva sadrzaja.
const TD_WEIGHT = { aura: 0.4, heal: 0.4, summon: 0.5, income: 0.35 };
const tdBuilding = s => s.td.towers.some(t => t.level < maxLevel(t.def)) || s.td.towers.length < towerCap(s);

function tdWant(s, h) {
  const fav = s.mode.td.favorites?.[h.heroId] || [];
  let best = null,
    bs = Infinity;
  for (const d of tdTypes(s)) {
    if (d.wall || !canPlaceType(s, h, d)) continue;
    const w = (d.trap ? 0.8 : (TD_WEIGHT[d.effect.type] ?? 1)) * (fav.includes(d.id) ? 1.6 : 1),
      have = s.td.towers.reduce((n, t) => n + (t.def === d ? 1 : 0), 0),
      score = d.heroLevel ? -1 : (have + 0.5) / w + costFor(s, h, d) / 400;
    if (score < bs) ((bs = score), (best = d));
  }
  return best;
}

const taken = (s, c) => tdFootprint(s, c.cx, c.cz).some(([x, z]) => s.td.cell.has(z * s.td.grid.w + x));
// najblize slobodno mesto u prvom nedovrsenom redu plana
function planSpot(s, b, dist, turn) {
  const list = mazePlan(s).filter(c => !taken(s, c) && !b.tdBad.has(c.cz * 4096 + c.cx));
  const row = list.slice(0, 6).filter(c => turn === undefined || c.turn === turn);
  return row.sort((x, y) => dist(x) - dist(y) || x.cz - y.cz || x.cx - y.cx)[0] ?? null;
}
// mesto van plana: zamka na sam put, kula tik uz njega, tamo gde je u dometu najvise puta
function coverSpot(s, b, dist, def) {
  const T = s.td,
    w = T.grid.w,
    range = def.levels[0].range + (def.trap ? 1 : 0);
  let best = null,
    bs = -Infinity,
    k = 0;
  for (const i of pathCells(s)) {
    if (k++ % 3) continue;
    const x = i % w,
      z = Math.floor(i / w);
    for (const [dx, dz] of def.trap
      ? [[0, 0]]
      : [
          [4, -1],
          [-5, -1],
          [-1, 4],
          [-1, -5],
        ]) {
      const c = { cx: x + dx, cz: z + dz, x: x + dx + 1, z: z + dz + 1 };
      if (c.cx < 0 || c.cz < 0 || b.tdBad.has(c.cz * 4096 + c.cx) || taken(s, c)) continue;
      const cells = tdFootprint(s, c.cx, c.cz).map(([p, q]) => q * w + p);
      if (!cells.every(q => T.grid.zone[q])) continue;
      const v = coverAt(s, c.x, c.z, range) - dist(c) * 0.15;
      if (v > bs && (def.trap || !tryCells(s, cells).closes)) ((bs = v), (best = c));
    }
  }
  return best;
}

// Daleki cilj se zameni najblizim cvorom puta (racvanje, spajanje, ulaz): cudoviste se stalno pomera, a svako novo
// polje cilja trazi novo flow field (~10 ms). Cvorova je ~30, pa se polja racunaju jednom po partiji.
function tdVia(s, h, g) {
  const d = Math.hypot(g.goal.x - h.x, g.goal.z - h.z);
  if (g.direct || d < 9) return { ...g, direct: true };
  const N = (s.td.nodes ||= [
    ...new Map((s.map.paths || []).flatMap(p => [p.points[0], p.points.at(-1)]).map(q => [String(q), q])).values(),
  ]);
  let best = null,
    bd = Infinity;
  for (const [x, z] of N) {
    const q = (x - g.goal.x) ** 2 + (z - g.goal.z) ** 2;
    if (q < bd) ((bd = q), (best = { x, z }));
  }
  // vec je kod tog cvora: dalje pravo
  return Math.hypot(best.x - h.x, best.z - h.z) < 5 ? { ...g, direct: true } : { ...g, goal: best };
}

const TD_HOLD = 24; // polja od Bunara: tu bot ceka talas
function tdMazeGoal(s, b, h, near) {
  const T = s.td,
    n = s.heroes.length,
    R = (s.mode.td.build?.reach ?? 5) - 1;
  const dist = o => Math.hypot(o.x - h.x, o.z - h.z);
  const mine = T.towers.filter(t => t.owner === h);
  b.tdBad ||= new Set();
  // 1) popravka: srusena ili jako ostecena kula u blizini
  let fix = null;
  for (const t of T.towers)
    if (
      t.hp < t.maxHp * 0.5 &&
      h.gold >= (repairCost(s, t) ?? 1e9) &&
      dist(t) < (T.state === 'build' ? 60 : 30) &&
      (!fix || dist(t) < dist(fix))
    )
      fix = t;
  if (fix && dist(fix) <= R) siegeCommand(s, b.pid, { kind: 'repair', tower: fix.id });
  // 2) lavirint: kula koju tim najvise zeli ide na zavoj, a red se odmah dopuni zidovima; mesto se pamti do gradnje
  const share = Math.ceil(towerCap(s) / n),
    plan = Math.min(share, 3 + Math.floor(T.wave * 0.9));
  const wall = tdTypes(s).find(d => d.wall),
    want = mine.filter(t => !t.def.wall).length < plan ? tdWant(s, h) : null;
  let spot = null,
    def = null;
  const job = b.tdJob;
  if (
    job &&
    job.ver === T.ver &&
    !taken(s, job.spot) &&
    canPlaceType(s, h, job.def) &&
    h.gold >= costFor(s, h, job.def)
  )
    ({ spot, def } = job);
  else {
    const next = planSpot(s, b, dist);
    // zapocet red bez kule na zavoju ne koristi nicemu, ali ni kula bez zida: naizmenicno
    if (next && !next.turn && wall && canPlaceType(s, h, wall) && h.gold >= costFor(s, h, wall))
      ((spot = next), (def = wall));
    else if (want && h.gold >= costFor(s, h, want)) {
      def = want;
      spot = want.trap ? coverSpot(s, b, dist, want) : (planSpot(s, b, dist, true) ?? coverSpot(s, b, dist, want));
    } else if (next && !want && wall && canPlaceType(s, h, wall) && h.gold >= costFor(s, h, wall))
      ((spot = next), (def = wall));
    b.tdJob = spot ? { spot, def, ver: T.ver } : null;
  }
  if (spot && dist(spot) <= R) {
    const r = siegeCommand(s, b.pid, { kind: 'build', type: def.id, cx: spot.cx, cz: spot.cz });
    if (!r.ok && r.reason !== 'noGold' && r.reason !== 'mob') b.tdBad.add(spot.cz * 4096 + spot.cx);
    spot = null;
  }
  // 3) unapredjenje: najnizi nivo prvo, pa najblize
  let up = null;
  if (!spot && !(want && h.gold < costFor(s, h, want) && mine.length < 3))
    for (const t of T.towers) {
      // zidovi se unapredjuju tek kad imaju cime da se plate (bedem na zavojima)
      if (t.broken || t.level >= maxLevel(t.def) || (t.def.wall && (t.level >= 3 || h.gold < 600))) continue;
      const branch = needsBranch(t) ? (t.def.wall ? 0 : t.uid % 2) : t.branch,
        c = upCost(s, h, t, branch),
        v = t.level * 40 + dist(t) * 0.6 + (t.owner === h ? 0 : 15);
      if (c <= h.gold && (!up || v < up.v)) up = { t, v, branch };
    }
  if (up && dist(up.t) <= R) siegeCommand(s, b.pid, { kind: 'upgrade', tower: up.t.id, branch: up.branch });
  // 4) kretanje: opasnost kod Bunara, pa borba u blizini, pa posao, pa sledece cudoviste
  const threat = nearestOf(alive(s), s.well.x, s.well.z);
  if (threat && threat.d < 16 && b.i % 2 === 0) return { goal: threat.e, direct: threat.d < 14 && dist(threat.e) < 14 };
  const work = fix || spot || up?.t;
  if (near && near.d < 9 && !(work && T.state === 'build')) return { goal: near.e, direct: true };
  if (work && (T.state === 'build' || !threat || dist(work) < 14 || threat.d > 45)) {
    const key = work.cz * 4096 + work.cx;
    if (b.tdTry?.key !== key) b.tdTry = { key, n: 0 };
    if (++b.tdTry.n > 60) (b.tdBad.add(key), (b.tdTry.n = 0));
    return { goal: work, direct: dist(work) < 4, rush: T.state === 'build' };
  }
  if (threat) {
    // svako drugo cudoviste po redu: botovi se dele po stazama umesto da svi jure isto
    const foes = alive(s)
      .filter(e => e.td)
      .sort(
        (x, y) =>
          Math.hypot(x.x - s.well.x, x.z - s.well.z) - Math.hypot(y.x - s.well.x, y.z - s.well.z) || x.id - y.id,
      );
    const lanes = [...new Set(foes.map(e => e.td.lane))],
      lane = lanes[b.i % Math.max(1, lanes.length)];
    const e = foes.find(x => x.td.lane === lane) || threat.e;
    return { goal: e, direct: dist(e) < 6 };
  }
  // mir: ceka kod svojih kula, na najblizem zavoju prema ulazu
  const own = mine.find(t => !t.def.wall && !t.broken);
  if (own) return { goal: own };
  const L = T.lanes[b.i % T.lanes.length].lane.spawn,
    l = Math.hypot(L.x - s.well.x, L.z - s.well.z) || 1;
  return { goal: { x: s.well.x + ((L.x - s.well.x) / l) * TD_HOLD, z: s.well.z + ((L.z - s.well.z) / l) * TD_HOLD } };
}

const tdGoal = (s, b, h, near) => tdVia(s, h, tdMazeGoal(s, b, h, near));

// pids: id-jevi junaka kojima upravljaju botovi. opts.plan: { potion, items: [id], books: [id] } (podrazumevano
// botPlan(s.content)); opts.recall: daleko od prodavnice a treba mu (malo zivota, puno zlata) = povratak do
// bunara (testovi balansa ga ne koriste, pa njihovi brojevi ostaju isti). Redni broj `i` deli botove po stazama.
export function createBots(s, pids, { plan = botPlan(s.content), recall = false, push = false } = {}) {
  return pids.map((pid, i) => ({ pid, i, mode: 'fight', plan, recall, push }));
}
const RECALL_SAFE = 6; // polja: bez povratka dok je neprijatelj ovoliko blizu
const RECALL_FAR = 30; // polja od bunara: dalje od ovoga bot se vraca povratkom umesto peske

const FAR_SHOP = 60; // polja od bunara
const FAR_SHOP_GOLD = 4000;
const SOLO_ALARM = 25; // polja od bunara: sam junak se vraca kad je horda ovoliko blizu (i bunar strada)
const KEEP_LEVEL = 18; // cuvar bunara (push) ide i on u napad od ovog nivoa
const PUSH_LEVEL = 8; // slabiji junak ne ide na kasarnu/kulu (pogine usput i ne skuplja iskustvo), nego brani
const HOME_R = 60; // ... i bije hordu u ovom krugu oko bunara (na velikoj mapi to su i kapije zamka)
const SHOP_REST = 45; // s posle kupovine pre sledece (osim kad je pri kraju zivota): bez vrtnje oko prodavnice
const RAID = 6; // vise tezine: ovoliko cudovista kod zamka = horda sa strane, neparni junaci se vracaju
const raidSize = (s, foes) =>
  foes.reduce((n, e) => n + (!e.camp && Math.hypot(e.x - s.well.x, e.z - s.well.z) < HOME_R ? 1 : 0), 0);

// Jedan korak odluke za sve botove (zove se svakih THINK_EVERY koraka). opts.fieldBudget: najvise novih flow
// field-ova po pozivu (Infinity u testovima; pregledac daje malo, da partija na 4x ne secka).
export function botsThink(s, bots, { fieldBudget = Infinity } = {}) {
  const foes = alive(s);
  const phase = s.mode.phases[s.dir.phase];
  const open = s.dir.lanes;
  const ctx = { budget: fieldBudget };
  const raid = s.level?.surge && !s.td ? raidSize(s, foes) : 0;
  for (const b of bots) {
    const h = s.players[b.pid];
    if (!h) continue;
    if (s.vote) s.vote.skip[b.pid] = true; // glasanje ne ceka junake koje vodi bot
    autoTalents(s, h);
    if (h.choices?.length) siegeCommand(s, b.pid, { kind: 'choose', option: 0 }); // bot uzima prvo poboljsanje
    if (h.dead) {
      shopping(s, b, h);
      siegeInput(s, b.pid, { mx: 0, my: 0 });
      continue;
    }
    // kontekstno dugme: parry/izmicanje kad najavljen udarac pada na njega, zavrsni kad je brojac pun (kombo.js);
    // ide pre bezanja iz upozorenja, jer uspesan parry je bolji od bezanja (kad kombo nije ukljucen, ne radi nista)
    if (botWantsGuard(s, h)) siegeCommand(s, b.pid, { kind: 'guard' });
    // mehanika bosa (kugla, siguran krug, lanac, rasirivanje, upozorenje): to ide pre svega ostalog
    const must = b.tactics === false ? null : bossTactic(s, h);
    if (must) {
      const l = Math.hypot(must.x - h.x, must.z - h.z) || 1;
      siegeInput(s, b.pid, { mx: (must.x - h.x) / l, my: (must.z - h.z) / l });
      continue;
    }
    // malo zivota: napitak, pa nazad do bunara
    if (h.hp < h.maxHp * 0.4 && b.plan.potion) {
      const slot = h.inv.findIndex(x => x && x.id === b.plan.potion);
      if (slot >= 0) siegeCommand(s, b.pid, { kind: 'item', slot, act: 'use' });
    }
    // u prodavnicu kad ima za bar dve knjige (ili kad je pri kraju zivota)
    const cheapest = b.plan.books.length ? Math.min(...b.plan.books.map(id => costOf(s, h, id))) : Infinity;
    // daleko od bunara (velika mapa: kasarna je ~200 polja od prodavnica) ne vredi pesaciti nazad za dve knjige:
    // tamo ide tek sa puno zlata, inace bi se vrteo izmedju kapije i prodavnice i nikad ne bi stigao do kasarne.
    // TD: zlato prvo ide na kule (prodavnica tek kad su sve sagradjene i na najvisem nivou)
    const farOut = Math.hypot(h.x - s.well.x, h.z - s.well.z) > FAR_SHOP;
    // TD na zajednickoj mapi: junak je glavno oruzje, pa posle svakog drugog talasa zlato ide na predmete i knjige
    const heroTurn = s.td && s.td.wave % 2 === 1 && s.td.state === 'build' ? 500 : Infinity;
    const floor = s.td ? (tdBuilding(s) ? heroTurn : 1500) : 700;
    const rich = h.gold > (farOut && !s.td ? FAR_SHOP_GOLD : Math.max(floor, cheapest * 2));
    const rested = s.t - (b.shopT ?? -Infinity) > SHOP_REST;
    if (s.area === 'main' && ((rich && rested) || h.hp < h.maxHp * 0.25)) b.mode = 'shop';
    if (b.mode === 'shop') {
      shopping(s, b, h);
      // izlaz kad je kod kule i nema vise druge kule sa necim sto zeli (vise kula: knjige su u jednoj, oruzje u
      // drugoj, pa bot obidje one koje mu trebaju)
      if (shopOffer(s, h).inReach && h.hp > h.maxHp * 0.6) {
        const g = shopGoal(s, b, h);
        if (!g.wanted || shopsInReach(s, h).includes(g.shop)) ((b.mode = 'fight'), (b.shopT = s.t));
      }
    }
    // povratak: stoji dok kanalise (magija ili palica bi ga prekinuli); pokrece ga kad krene u kupovinu izdaleka
    if (b.recall && h.recall) {
      siegeInput(s, b.pid, { mx: 0, my: 0 });
      continue;
    }
    // magije: cim su spremne i ima neprijatelja u blizini
    const near = nearestOf(foes, h.x, h.z);
    // povratak ima smisla samo daleko od bunara i kad niko ne udara (steta prekida kanalisanje, a bot bi ga
    // ponovo pokretao i stajao pod udarcima)
    const canRecall =
      b.recall &&
      s.area === 'main' &&
      !(h.recallCd > 0) &&
      !(near && near.d < RECALL_SAFE) &&
      Math.hypot(h.x - s.well.x, h.z - s.well.z) > RECALL_FAR;
    if (canRecall && b.mode === 'shop') {
      siegeInput(s, b.pid, { mx: 0, my: 0 });
      if (siegeCommand(s, b.pid, { kind: 'recall' }).ok) continue;
    }
    if (near && near.d < 8)
      for (let slot = 0; slot < 4; slot++) if (h.cds[slot] <= 0) siegeCommand(s, b.pid, { kind: 'cast', slot });
    let goal,
      direct = false, // TD: pravo ka cilju u sobi (bez novog flow field-a)
      rush = false, // TD: ide da gradi/unapredi i kroz borbu (puno zlata)
      structure = false; // cilj je kasarna ili kula (napad na stazu)
    if (b.mode === 'shop' && s.area === 'main') goal = shopGoal(s, b, h).shop;
    else if (s.area !== 'main') {
      // arena: bori se sa najblizim; kljucne jedinice prve (ptica bezi, pa je jurimo; kotlovi dok je boss neranjiv)
      const key =
        foes.find(e => e.behavior === 'flee' || e.def.perch) ??
        (foes.some(e => e.boss && e.immune)
          ? foes
              .filter(e => e.def.tags?.includes('key'))
              .reduce((a, e) => (!a || dist2(e, h) < dist2(a, h) ? e : a), null)
          : null);
      if (key) {
        siegeCommand(s, b.pid, { kind: 'target', id: key.id });
        goal = key;
      } else goal = near ? near.e : null;
    } else if (s.td) {
      const g = tdGoal(s, b, h, near);
      goal = g ? g.goal : near ? near.e : null;
      direct = !!g?.direct;
      rush = !!g?.rush;
    } else {
      const atWell = nearestOf(foes, s.well.x, s.well.z);
      // manje junaka nego staza: cuvaj bunar (horde dolaze same) dok junak ne ojaca
      // i kasnije ide na kasarnu samo kad se nijedna horda ne primice bunaru
      // push (velika mapa sa zamkom: horda stalno stoji pred kapijama): jak junak ne ceka da bunar bude miran
      const guard = bots.length < open.length && (h.level < 12 || (!b.push && atWell && atWell.d < 20));
      // push: neparni cuvaju bunar dok ne ojacaju (KEEP_LEVEL) ili dok bunar strada, pa se i oni pridruze napadu
      const keep = h.level < KEEP_LEVEL || s.well.hp < s.well.maxHp * 0.75;
      const defend = b.push ? b.i % 2 === 1 && bots.length > 1 && keep : b.i % 2 === 0 || bots.length === 1;
      // sam junak (niko ne cuva bunar): kad horda udje do bunara i bunar strada, vraca se (povratkom ako je daleko)
      const solo = bots.length === 1 && atWell && atWell.d < SOLO_ALARM && s.well.hp < s.well.maxHp * 0.75;
      // horda sa strane dok su svi u napadu: polovina tima brani, a kad bunar strada vracaju se svi
      const raided = raid >= RAID && (b.i % 2 === 1 || s.well.hp < s.well.maxHp * 0.7) && bots.length > 1;
      if ((solo || raided) && canRecall) {
        siegeInput(s, b.pid, { mx: 0, my: 0 });
        if (siegeCommand(s, b.pid, { kind: 'recall' }).ok) continue;
      }
      if (solo || raided) goal = atWell.e;
      else if (atWell && atWell.d < (guard ? 14 : 9) && (defend || (b.push && guard))) goal = atWell.e;
      else if (guard && phase?.kind === 'lanes') goal = { x: s.well.x, z: s.well.z - 3 };
      else if (bots.length > 1 && h.level < PUSH_LEVEL && (phase?.kind === 'lanes' || phase?.kind === 'towers')) {
        const home = nearestOf(foes, s.well.x, s.well.z);
        goal = home && home.d < HOME_R ? home.e : { x: s.well.x, z: s.well.z - 3 };
      } else if (phase?.kind === 'lanes') {
        const live = open.filter(L => L.barracks && !L.barracks.dead);
        const L = live[b.i % Math.max(1, live.length)];
        goal = L ? L.barracks : null;
        structure = !!L;
      } else if (phase?.kind === 'towers') {
        const t = nearestOf(
          open.map(L => L.tower).filter(t => t && !t.dead),
          h.x,
          h.z,
        );
        goal = t ? t.e : null;
        structure = !!t;
      } else if (phase?.kind === 'final') {
        // poslednji talas juri pravo na bunar: svi se vracaju i brane ga (povratkom ako su daleko)
        if (canRecall) {
          siegeInput(s, b.pid, { mx: 0, my: 0 });
          if (siegeCommand(s, b.pid, { kind: 'recall' }).ok) continue;
        }
        goal = atWell && atWell.d < HOME_R ? atWell.e : s.well;
      } else goal = near ? near.e : s.well;
    }
    let mx = 0,
      my = 0;
    // push: zdrav bot ide na kasarnu/kulu i kroz hordu (napada u hodu); inace stoji i bije najblizeg
    const pushing = b.push && structure && h.hp > h.maxHp * 0.5;
    // poslednji talas: ne zaustavlja se kod svakog cudovista usput, nego zuri do bunara
    const busy = near && near.d < h.range + 3 && b.mode !== 'shop' && !pushing && !rush && phase?.kind !== 'final';
    if (goal && !busy) {
      const l = Math.hypot(goal.x - h.x, goal.z - h.z);
      if (l > (direct ? 0.4 : 1.5)) {
        const d = direct ? { x: (goal.x - h.x) / l, z: (goal.z - h.z) / l } : pathDir(s, h, goal, ctx);
        mx = d.x;
        my = d.z;
      }
    }
    siegeInput(s, b.pid, { mx, my });
  }
}

// Botovi biraju junake sami (Auto play, popuna mesta): n razlicitih iz `ids`, prvo oni koje ljudi nisu uzeli
// (`taken`), nasumicnim redom iz rand() (0..1); ponavljanje tek kad se svi potrose.
export function pickBotHeroes(ids, taken, n, rand = Math.random) {
  const pool = ids.map(id => ({ id, k: rand() }));
  pool.sort((a, b) => taken.has(a.id) - taken.has(b.id) || a.k - b.k);
  return Array.from({ length: Math.max(0, n) }, (_, i) => pool[i % pool.length]?.id).filter(Boolean);
}

// Bot misli u koraku `tick` (posle THINK_EVERY koraka od pocetka), isto u testu i u pregledacu.
export const thinkDue = tick => tick % THINK_EVERY === 0;

// Cela partija sa botovima. idle = junaci ne rade nista. Vraca rezultat i vremenski tok (za izvestaj);
// sva vremena (maxMin, t, timeline) su prava, sa uracunatim tempom.
// opts.plan / recall / push idu u createBots (testovi balansa: podrazumevano, kao uvek).
export function playMatch(s, { idle = false, maxMin = 45, log = null, plan, recall = false, push = false } = {}) {
  const bots = createBots(s, Object.keys(s.players), { ...(plan ? { plan } : {}), recall, push });
  const steps = Math.round((maxMin * 60) / STEP);
  const timeline = [];
  for (let i = 0; i < steps && !s.over; i++) {
    if (!idle && thinkDue(i)) botsThink(s, bots);
    siegeTick(s, STEP);
    for (const ev of takeEvents(s))
      if (['phase', 'event', 'won', 'lost', 'teleport'].includes(ev.e)) {
        const row = { t: Math.round(realSec(s.t)), ...ev };
        timeline.push(row);
        if (log) log(row, s);
      }
  }
  return { over: s.over, t: realSec(s.t), timeline };
}

// Junak koji ulazi usred partije (racunar predje sa "gledam" na "igram", ili bot popunjava mesto): pojavi se kod
// bunara (ili ulaza arene) sa prosecnim nivoom i zlatom tima, bez predmeta; poboljsanja za predjene nivoe stizu
// kao ponude redom (kao da je upravo dostigao nivo). Kombinacije magija iz junaka se ne dodaju (prave se na
// pocetku partije). p = { id, heroId, color }. Vraca junaka (ili postojeceg ako pid vec igra).
export function joinMidMatch(s, p) {
  if (s.players[p.id]) return s.players[p.id];
  const def = s.content.hero(p.heroId) || s.content.heroes.find(x => !x.draft) || s.content.heroes[0];
  const team = s.heroes;
  const avg = k => (team.length ? team.reduce((a, h) => a + h[k], 0) / team.length : 0);
  const at = s.respawnPoint();
  const h = createHero(s, p, def, at.x, at.z);
  h.area = s.area;
  Object.assign(h, {
    bonus: [],
    ups: {},
    slotUp: def.abilities.map(() => ({ power: 1, cd: 1 })),
    passives: [],
    choices: [],
    seenLevel: 1,
  });
  initTalents(s, h);
  const level = Math.max(1, Math.round(avg('level')));
  for (let k = 0; k < 200 && h.level < level; k++) giveXp(s, h, xpToNext(s, h.level) / (1 + (s.team.xp || 0)) + 1e-6);
  h.xp = 0;
  h.gold = Math.max(h.gold, Math.floor(avg('gold')));
  h.hp = h.maxHp;
  h.slot = Number.isInteger(p.slot) ? p.slot : s.heroes.length;
  s.heroes.push(h);
  s.players[p.id] = h;
  rebuild(s);
  return h;
}
