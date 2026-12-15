// Dopune pogleda v2 (docs/ENGINE.md 7.1-7.4, 7.10; docs/KONTROLE.md odeljak 5): prodavnice-kule,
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
// Put cudovista kroz lavirint: duzina, produzenje, zatvorene staze sa metom i linije [x, z, x, z, ...] za crtanje
function parsePath(p) {
  if (!isObj(p)) return null;
  const n = v => Math.round(num(v, 0, 9999, 0));
  return {
    on: p.on === true,
    len: n(p.len),
    grow: n(p.grow),
    closed: n(p.closed),
    lanes: list(p.lanes, 64, L => {
      if (!isObj(L)) return null;
      const t = isObj(L.target) ? L.target : null;
      return {
        open: L.open === true,
        target: t ? { name: safeText(t.name, LIMITS.name), x: num(t.x, 0, 999, 0), z: num(t.z, 0, 999, 0) } : null,
        line: Array.isArray(L.line) ? L.line.slice(0, 400).map(v => num(v, 0, 999, 0)) : [],
      };
    }),
  };
}

// kula u blizini ili izabrana: ime, nivo, cene
function parseTower(hr) {
  if (!isObj(hr) || !safeId(hr.id)) return null;
  return {
    id: safeId(hr.id),
    name: safeText(hr.name, LIMITS.name),
    level: level(hr.level),
    max: level(hr.max),
    up: cost(hr.up),
    sell: cost(hr.sell),
    repair: cost(hr.repair),
    broken: hr.broken === true,
    power: Math.round(num(hr.power, 0, 999, 100)),
    branches: Array.isArray(hr.branches)
      ? list(hr.branches, 2, b =>
          isObj(b) ? { name: safeText(b.name, LIMITS.name), desc: safeText(b.desc), cost: cost(b.cost) ?? 0 } : null,
        )
      : null,
  };
}

// izabrana kula (klik): panel uz nju sa prodajom, unapredjenjem i popravkom
const WHYS = ['broken', 'maxLevel', 'far', 'noGold', 'owner'];
function parseSel(x) {
  const b = parseTower(x);
  if (!b) return null;
  const g = isObj(x.gain) ? x.gain : null;
  return {
    ...b,
    hp: Math.round(num(x.hp, 0, 1e6, 0)),
    maxHp: Math.round(num(x.maxHp, 1, 1e6, 1)),
    range: num(x.range, 0, 30, 0),
    x: num(x.x, 0, 9999, 0),
    z: num(x.z, 0, 9999, 0),
    wall: x.wall === true,
    near: x.near === true,
    reach: num(x.reach, 0, 20, 4.5),
    upWhy: WHYS.includes(x.upWhy) ? x.upWhy : null,
    sellWhy: WHYS.includes(x.sellWhy) ? x.sellWhy : null,
    sellConfirm: x.sellConfirm === true,
    gain: g
      ? {
          dmg: Math.round(num(g.dmg, -1e5, 1e5, 0)),
          range: num(g.range, -30, 30, 0),
          hp: Math.round(num(g.hp, -1e6, 1e6, 0)),
        }
      : null,
  };
}

// TD rezim (docs/KONTROLE.md 5): talas, mesto ispred junaka, vrste kula, kula u blizini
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
    size: Math.round(num(t.size, 1, 4, 2)),
    towers: Math.round(num(t.towers, 0, 999, 0)),
    cap: isNum(t.cap) ? Math.round(num(t.cap, 1, 999, 1)) : null,
    walls: Math.round(num(t.walls, 0, 999, 0)),
    wallCap: isNum(t.wallCap) ? Math.round(num(t.wallCap, 1, 999, 1)) : null,
    path: parsePath(t.path),
    // krugovi pri otvorenoj gradnji: domet junaka i mali krug oko Bunara u kom se ne gradi
    reach: num(t.reach, 1, 10, 3.5),
    keep: isObj(t.keep)
      ? { x: num(t.keep.x, 0, 9999, 0), z: num(t.keep.z, 0, 9999, 0), r: num(t.keep.r, 0, 20, 0) }
      : null,
    strays: Math.round(num(t.strays, 0, 999, 0)),
    // sledeci ulaz: talas, sekundi do otvaranja (null = posle tekuceg talasa) i strane sveta 0..7
    next: isObj(t.next)
      ? {
          n: Math.round(num(t.next.n, 1, 999, 1)),
          t: isNum(t.next.t) ? num(t.next.t, 0, 9999, 0) : null,
          sides: list(t.next.sides, 8, v => (Number.isInteger(v) && v >= 0 && v < 8 ? { v } : null)).map(x => x.v),
        }
      : null,
    lit: list(t.lit, 32, q =>
      Array.isArray(q) && q.length === 2 ? [num(q[0], 0, 9999, 0), num(q[1], 0, 9999, 0)] : null,
    ),
    // cx, cz, range: gde prikaz B crta mesto i krug dometa
    spot: sp
      ? {
          ok: sp.ok === true,
          reason: safeId(sp.reason),
          cx: Math.round(num(sp.cx, 0, 9999, 0)),
          cz: Math.round(num(sp.cz, 0, 9999, 0)),
          range: num(sp.range, 0, 30, 0),
          cover: Math.round(num(sp.cover, 0, 999, 0)),
          grow: Math.round(num(sp.grow, 0, 999, 0)),
          closes: sp.closes === true,
        }
      : null,
    types: list(t.types, 16, x => {
      const id = isObj(x) ? safeId(x.id) : null;
      return id
        ? {
            id,
            name: safeText(x.name, LIMITS.name) || id,
            cat: safeId(x.cat) ?? 'napad',
            cost: cost(x.cost) ?? 0,
            can: x.can === true,
            why: safeId(x.why),
          }
        : null;
    }),
    here: parseTower(hr),
    sel: parseSel(t.sel),
  };
}

export function parseViewExt(d) {
  const v = isObj(d) ? d : {};
  const ch = isObj(v.choice) ? v.choice : null;
  const opts = ch
    ? list(ch.options ?? ch.opts, 4, o => {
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
    choice: opts.length ? { level: Math.round(num(ch.level ?? ch.lvl, 1, 999, 1)), options: opts } : null,
    // povratak do bunara (7.3): hladjenje i kanalisanje; bez polja dugme je uvek spremno (domacin odbije ako nije)
    // domacin salje { state: ready | channel | cooldown, t, max, can }
    recall: rc
      ? {
          cd: num(rc.state === 'cooldown' ? rc.t : 0, 0, 999, 0),
          cdMax: num(rc.max, 0, 999, 30),
          chan: num(rc.state === 'channel' ? rc.t : 0, 0, 99, 0), // preostalo kanalisanje (s), 0 = ne kanalise
          on: rc.can !== false,
        }
      : null,
    gates: list(v.gates, 16, g => {
      const id = isObj(g) ? (safeId(g.id) ?? (Number.isInteger(g.id) ? g.id : null)) : null;
      if (id === null) return null;
      const { hp, maxHp } = hpOf(g);
      return {
        id,
        hp,
        maxHp,
        near: g.near === true,
        broken: g.broken === true || hp <= 0,
        cost: cost(g.repair ?? g.cost),
      };
    }),
    td: parseTd(v.td),
    // predstraze i kuce sela koje nisu cele: [[id, 1 gori | 2 ruševina]]
    bld: list(v.bld, 96, p =>
      Array.isArray(p) && safeId(p[0]) && (p[1] === 1 || p[1] === 2) ? [safeId(p[0]), p[1]] : null,
    ),
    towers: list(v.towers, 16, t => {
      const id = isObj(t) ? (safeId(t.id) ?? (Number.isInteger(t.id) ? t.id : null)) : null;
      if (id === null) return null;
      const { hp, maxHp } = hpOf(t);
      return {
        id,
        name: safeText(t.name, LIMITS.name),
        hp,
        maxHp,
        level: Math.round(num(t.lvl ?? t.level, 1, 99, 1)),
        kind: t.kind === 'outpost' || t.kind === 'house' ? t.kind : 'tower', // predstraza / kuca sela / kula zamka
        broken: t.broken === true,
        near: t.near === true,
        upgradeCost: cost(t.upgrade ?? t.upgradeCost),
        repairCost: cost(t.repair ?? t.repairCost),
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

// Dugmad za ono sto je blizu junaka (kapija, kula zamka): [{ key, params, msg, off? }]. gold = zlato junaka.
// TD ima svoju traku (engine/ui/td-panel.js).
export function contextActions(ext, gold = Infinity) {
  const out = [];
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
        // predstraza ili kuca sela: popravi / podigni sa imenom; kula zamka kao ranije
        key: t.kind === 'tower' || !t.kind ? 'act.repairTower' : t.broken ? 'act.rebuild' : 'act.repairBuilding',
        params: { cost: t.repairCost, name: t.name || '' },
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
  return out.slice(0, 4);
}
