// Dopune pogleda v2 (docs/ENGINE.md 7.1-7.4, 7.10; docs/KONTROLE.md odeljak 5): prodavnice-kule, brzi napici,
// povratak, izbor poboljsanja, kapije i kule zamka. CISTO. Kao parseView: uvek pun oblik, polje koje domacin jos ne
// salje je prazno, pa telefon radi i sa starim domacinom. Predmeti prodavnice prolaze isti parser kao view.shop.
import { parseView, safeId, safeText, LIMITS, INV_SLOTS } from '../engine/net/protocol.js';

const isObj = d => d !== null && typeof d === 'object' && !Array.isArray(d);
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const num = (v, lo, hi, d) => (isNum(v) ? Math.min(hi, Math.max(lo, v)) : d);
const list = (a, cap, f) => (Array.isArray(a) ? a.slice(0, cap).map(f).filter(Boolean) : []);
const shopItems = items => parseView({ k: 'view', shop: { items } }).shop.items;
const cost = v => (isNum(v) && v >= 0 ? Math.round(Math.min(v, 1e7)) : null);

// zivot: apsolutno (hp, maxHp) ili udeo 0..1 kad maxHp nema
const hpOf = o => {
  const maxHp = num(o.maxHp, 1, 1e9, null);
  const hp = num(o.hp, 0, maxHp ?? 1, maxHp ?? 1);
  return { hp, maxHp: maxHp ?? 1 };
};

const TD_STATES = ['build', 'wave', 'done'];
const level = v => Math.round(num(v, 1, 9, 1));
// TD rezim (docs/KONTROLE.md 5): talas, mesto ispred junaka, vrste kula (najvise 8), kula u blizini
function parseTd(t) {
  if (!isObj(t)) return null;
  const sp = isObj(t.spot) ? t.spot : null,
    hr = isObj(t.here) ? t.here : null;
  return {
    state: TD_STATES.includes(t.state) ? t.state : 'wave',
    t: num(t.t, 0, 999, 0),
    wave: Math.round(num(t.wave, 0, 999, 0)),
    of: Math.round(num(t.of, 1, 999, 1)),
    boss: t.boss === true,
    spot: sp ? { ok: sp.ok === true, reason: safeId(sp.reason) } : null,
    types: list(t.types, 8, x => {
      const id = isObj(x) ? safeId(x.id) : null;
      return id
        ? { id, name: safeText(x.name, LIMITS.name) || id, cost: cost(x.cost) ?? 0, can: x.can === true }
        : null;
    }),
    here:
      hr && safeId(hr.id)
        ? {
            id: safeId(hr.id),
            name: safeText(hr.name, LIMITS.name),
            level: level(hr.level),
            max: level(hr.max),
            up: cost(hr.up),
            sell: cost(hr.sell),
          }
        : null,
  };
}

export function parseViewExt(d) {
  const v = isObj(d) ? d : {};
  const ch = isObj(v.choice) ? v.choice : null;
  const opts = ch
    ? list(ch.options, 4, o => {
        const id = isObj(o) ? safeId(o.id) : null;
        return id ? { id, name: safeText(o.name, LIMITS.name) || id, desc: safeText(o.desc) } : null;
      })
    : [];
  const rc = isObj(v.recall) ? v.recall : null;
  return {
    shops: list(v.shops, 8, s => {
      const id = isObj(s) ? safeId(s.id) : null;
      if (!id) return null;
      return {
        id,
        kind: safeId(s.kind) ?? '',
        name: safeText(s.name, LIMITS.name) || id,
        near: s.near !== false, // pogled salje samo kule u dometu
        items: shopItems(Array.isArray(s.items) ? s.items.map(it => ({ ...it, can: it?.canAfford ?? it?.can })) : []),
      };
    }),
    quick: [
      ...new Set((Array.isArray(v.quick) ? v.quick : []).filter(i => Number.isInteger(i) && i >= 0 && i < INV_SLOTS)),
    ].slice(0, 3),
    choice: opts.length ? { level: Math.round(num(ch.level, 1, 999, 1)), options: opts } : null,
    // povratak do bunara (7.3): hladjenje i kanalisanje; bez polja dugme je uvek spremno (domacin odbije ako nije)
    recall: rc
      ? {
          cd: num(rc.cd, 0, 999, 0),
          cdMax: num(rc.cdMax, 0, 999, 30),
          chan: num(rc.chan, 0, 99, 0), // preostalo kanalisanje (s), 0 = ne kanalise
          on: rc.on !== false,
        }
      : null,
    gates: list(v.gates, 16, g => {
      const id = isObj(g) ? (safeId(g.id) ?? (Number.isInteger(g.id) ? g.id : null)) : null;
      if (id === null) return null;
      const { hp, maxHp } = hpOf(g);
      return { id, hp, maxHp, near: g.near === true, broken: g.broken === true || hp <= 0, cost: cost(g.cost) };
    }),
    td: parseTd(v.td),
    towers: list(v.towers, 16, t => {
      const id = isObj(t) ? (safeId(t.id) ?? (Number.isInteger(t.id) ? t.id : null)) : null;
      if (id === null) return null;
      const { hp, maxHp } = hpOf(t);
      return {
        id,
        name: safeText(t.name, LIMITS.name),
        hp,
        maxHp,
        level: Math.round(num(t.level, 1, 99, 1)),
        near: t.near === true,
        upgradeCost: cost(t.upgradeCost),
        repairCost: cost(t.repairCost),
      };
    }),
  };
}

// Izgled predmeta (7.11): ikonica, retkost i recept, iz svih mesta gde se predmet pojavi u pogledu (torba,
// view.shop, kule). Map id -> { icon, rarity, recipe: [{ id, name }] }. Nepoznata retkost = 'obican'.
const RARITY = ['obican', 'redak', 'epski', 'legendarni'];
export function itemMeta(d) {
  const v = isObj(d) ? d : {};
  const out = new Map();
  const add = it => {
    const id = isObj(it) ? safeId(it.id) : null;
    if (!id || out.has(id)) return;
    out.set(id, {
      icon: safeId(it.icon) ?? id,
      rarity: RARITY.includes(it.rarity) ? it.rarity : 'obican',
      recipe: list(it.recipe, 6, p => {
        const pid = typeof p === 'string' ? safeId(p) : isObj(p) ? safeId(p.id) : null;
        return pid ? { id: pid, name: (isObj(p) && safeText(p.name, LIMITS.name)) || pid } : null;
      }),
    });
  };
  for (const it of Array.isArray(v.inv) ? v.inv.slice(0, INV_SLOTS) : []) add(it);
  for (const it of Array.isArray(v.shop?.items) ? v.shop.items.slice(0, LIMITS.shop) : []) add(it);
  for (const s of Array.isArray(v.shops) ? v.shops.slice(0, 8) : [])
    for (const it of Array.isArray(s?.items) ? s.items.slice(0, LIMITS.shop) : []) add(it);
  return out;
}

// delovi recepta sa oznakom da li su u torbi (svaki deo trosi jedan predmet iz torbe)
export function recipeParts(recipe, inv) {
  const have = (inv ?? []).filter(Boolean).map(it => it.id);
  return (recipe ?? []).map(p => {
    const i = have.indexOf(p.id);
    if (i >= 0) have.splice(i, 1);
    return { ...p, owned: i >= 0 };
  });
}

// kula-prodavnica u dometu koju treba prikazati: izabrana ako je jos blizu, inace prva blizu; null = nijedna
export function shopInReach(ext, selId = null) {
  const near = ext.shops.filter(s => s.near);
  return near.find(s => s.id === selId) ?? near[0] ?? null;
}

// Razlozi zbog kojih se ispred junaka ne gradi, a vredi ih reci (van zone i daleko: alat se samo ne prikazuje).
const TD_WHY = ['occupied', 'owner', 'blocks', 'mob'];

// Dugmad za ono sto je blizu junaka (kapija, kula zamka; TD: gradnja, unapredjenje i prodaja kule):
// [{ key, params, msg, off? }] (msg null = samo obavestenje). gold = zlato junaka.
export function contextActions(ext, gold = Infinity) {
  const out = [];
  const td = ext.td;
  if (td) {
    const t = td.here;
    if (t && t.up !== null)
      out.push({
        key: 'act.tdUp',
        params: { name: t.name, lvl: t.level + 1, cost: t.up },
        msg: { k: 'upgrade', tower: t.id },
        off: gold < t.up,
      });
    if (t && t.sell !== null)
      out.push({ key: 'act.tdSell', params: { name: t.name, gold: t.sell }, msg: { k: 'sell', tower: t.id } });
    if (td.spot?.ok)
      for (const ty of td.types)
        out.push({
          key: 'act.tdBuild',
          params: { name: ty.name, cost: ty.cost },
          msg: { k: 'build', type: ty.id },
          off: gold < ty.cost,
        });
    else if (td.spot && TD_WHY.includes(td.spot.reason))
      out.push({ key: `td.why.${td.spot.reason}`, params: {}, msg: null, off: true });
  }
  for (const g of ext.gates)
    if (g.near && g.hp < g.maxHp)
      out.push({
        key: g.broken ? 'act.raise' : 'act.repairGate',
        params: { cost: g.cost === null ? '' : `● ${g.cost}` },
        msg: { k: 'repair', gate: g.id },
        off: g.cost !== null && gold < g.cost,
      });
  for (const t of ext.towers) {
    if (!t.near) continue;
    if (t.hp < t.maxHp && t.repairCost !== null)
      out.push({
        key: 'act.repairTower',
        params: { cost: t.repairCost },
        msg: { k: 'repair', tower: t.id },
        off: gold < t.repairCost,
      });
    if (t.upgradeCost !== null)
      out.push({
        key: 'act.upgrade',
        params: { cost: t.upgradeCost, lvl: t.level + 1 },
        msg: { k: 'upgrade', tower: t.id },
        off: gold < t.upgradeCost,
      });
  }
  return out.slice(0, td ? 10 : 4);
}

// brza dugmad: mesta iz `quick` (7.2), a sa starim domacinom jedno dugme za `potion`
export function quickSlots(ext, view) {
  const q = ext.quick.filter(i => view.inv[i]);
  if (q.length || ext.quick.length) return q;
  return view.potion === null ? [] : [view.potion];
}
