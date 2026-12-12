// Talent stablo (docs/TALENTI.md): nivo daje poen, a poen otvara cvor. Stablo je podatak junaka (content/talents);
// ovde su samo opsti tipovi cvorova. Junak bez stabla, ili mod bez `talents`, radi po nivoima (rangovi i preobrazaj
// sami od sebe), pa `h.tal` uvek treba proveriti.
import { emit } from './units.js';
import { recalc } from './heroes.js';
import { fail } from './shop.js';
import { realSec } from './tempo.js';

export const TALENT_TYPES = ['unlock', 'rank', 'power', 'passive', 'stats', 'transform'];
const ULT = 3;

export function initTalents(s, h) {
  const cfg = s.mode.talents,
    tree = cfg && s.talents !== false ? s.content.talent(h.heroId) : null;
  if (!tree) return;
  h.tal = {
    tree,
    points: h.level,
    got: {}, // id cvora -> koliko puta
    open: [false, false, false, false],
    rank: [0, 0, 0, 0],
    passive: 0,
    mod: h.def.abilities.map(() => ({ power: 1, cd: 1 })), // cvorovi `power`
    t: cfg.first ?? 20, // za koliko s se prva magija otkljuca sama
  };
}

const count = (h, n) => h.tal.got[n.id] || 0;
const openedSmall = h => h.tal.open.filter((o, i) => o && i !== ULT).length;

// Nivo od kog cvor moze da se uzme. Otkljucavanje obicnih magija zavisi od toga koliko ih je vec otkljucano.
export function needLevel(h, n) {
  if (n.type !== 'unlock') return n.level ?? 1;
  const U = h.tal.tree.unlock;
  return n.slot === ULT ? U.ult : (U.levels[openedSmall(h)] ?? U.levels.at(-1));
}

// null = moze; inace razlog: max | needs | level | noPoints
export function whyNot(h, n) {
  if (count(h, n) >= (n.max ?? 1)) return 'max';
  if ((n.needs || []).some(id => !h.tal.got[id])) return 'needs';
  if (!openedSmall(h) && n.type !== 'unlock') return 'needs'; // prvi poen je uvek prva magija
  if (h.level < needLevel(h, n)) return 'level';
  if (h.tal.points < 1) return 'noPoints';
  return null;
}

export function take(s, h, id) {
  if (!h.tal) return fail('noTalents');
  const n = h.tal.tree.nodes.find(x => x.id === id);
  if (!n) return fail('badNode');
  const why = whyNot(h, n);
  if (why) return fail(why);
  h.tal.points--;
  h.tal.got[n.id] = count(h, n) + 1;
  if (n.type === 'unlock') h.tal.open[n.slot] = true;
  else if (n.type === 'rank') h.tal.rank[n.slot] = n.rank;
  else if (n.type === 'passive') h.tal.passive = n.rank;
  else if (n.type === 'power') {
    const m = h.tal.mod[n.slot];
    m.power *= n.power ?? 1;
    m.cd *= n.cd ?? 1;
  } else if (n.type === 'stats') h.bonus.push(n.stats);
  else if (n.type === 'transform') transform(s, h);
  const before = h.maxHp;
  recalc(s, h);
  if (!h.dead) h.hp = Math.min(h.maxHp, h.hp + Math.max(0, h.maxHp - before)); // novi zivot je odmah pun
  emit(s, { e: 'talent', id: h.id, node: n.id, type: n.type, slot: n.slot ?? -1, name: n.name, x: h.x, z: h.z });
  return { ok: true, node: n.id };
}

// Preobrazaj junaka (cvor stabla, ili nivo kad stabla nema; zove i heroes.giveXp).
export function transform(s, h) {
  const tr = h.def.transform;
  if (!tr || h.transformed) return;
  h.transformed = true;
  h.model = tr.model || h.def.model;
  emit(s, { e: 'transform', id: h.id, model: h.model, x: h.x, z: h.z });
}

// Otkljucana prva magija bez izbora igraca: preporuka stabla.
export function tickTalents(s, h, dt) {
  const T = h.tal;
  if (!T || T.t <= 0 || openedSmall(h)) return;
  if ((T.t -= dt) <= 0) take(s, h, slotNode(T.tree, T.tree.first).id);
}

const slotNode = (tree, slot) => tree.nodes.find(n => n.type === 'unlock' && n.slot === slot);

// Bot (i Auto): trosi sve poene. Redom: magije, preobrazaj, rangovi (ultimate i prva magija pre ostalih), pasiva,
// pa statovi i moc naizmenicno.
const ORDER = { unlock: 0, transform: 1, rank: 2, passive: 3, stats: 4, power: 5 };
export function autoTalents(s, h) {
  const T = h.tal;
  while (T && T.points > 0) {
    const pref = [T.tree.first, ULT, ...T.tree.order.filter(x => x !== T.tree.first)];
    const prio = n =>
      ORDER[n.type] * 100 + (n.rank ?? count(h, n)) * 10 + (n.slot === undefined ? 0 : pref.indexOf(n.slot));
    let best = null;
    for (const n of T.tree.nodes) if (!whyNot(h, n) && (!best || prio(n) < prio(best))) best = n;
    // poen se cuva kad je sledeca magija blizu (samo pre nego sto su sve otkljucane)
    if (!best || !take(s, h, best.id).ok) return;
  }
}

// Mnozioci jednog mesta magije: izbor poboljsanja na nivou (slotUp) i cvorovi „Moc".
export function slotMod(h, slot) {
  const a = h.slotUp?.[slot],
    b = h.tal?.mod[slot];
  return { power: (a?.power ?? 1) * (b?.power ?? 1), cd: (a?.cd ?? 1) * (b?.cd ?? 1) };
}
export const isOpen = (h, slot) => !h.tal || !!h.tal.open[slot];

// Pogled: poeni, koliko je puta uzet svaki cvor i koji sada mogu (redom kao u stablu; tekst stabla ide posebno).
export function talentsView(h) {
  const T = h.tal;
  if (!T) return null;
  const nodes = T.tree.nodes;
  return {
    points: T.points,
    got: nodes.map(n => count(h, n)),
    can: nodes.map((n, i) => (whyNot(h, n) ? -1 : i)).filter(i => i >= 0),
    need: nodes.map(n => needLevel(h, n)),
    first: !openedSmall(h),
    left: openedSmall(h) ? 0 : Math.round(realSec(Math.max(0, T.t)) * 10) / 10,
  };
}

// Oznaka iznad junaka: koliko poena moze sada da potrosi (0 = nema oznake). Junaka koga vodi bot (ili Auto) ne
// oznacavamo, jer bot trosi sam.
export function levelMark(h, { auto = false } = {}) {
  const T = h.tal;
  if (!T || auto || T.points < 1) return 0;
  return T.tree.nodes.some(n => !whyNot(h, n)) ? T.points : 0;
}

// Tekst stabla za ekran (ide jednom): samo ono sto se crta.
export const treeView = h =>
  h.tal
    ? h.tal.tree.nodes.map(n => ({
        id: n.id,
        branch: n.branch,
        type: n.type,
        slot: n.slot ?? -1,
        max: n.max ?? 1,
        name: n.name,
        desc: n.desc,
      }))
    : null;
