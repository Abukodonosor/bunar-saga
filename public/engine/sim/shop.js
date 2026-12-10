// Prodavnice i inventar (6 mesta): kule-prodavnice na mapi, kupovina, prodaja, korisceni predmeti, knjige (trajni
// statovi, cena raste), recepti (spajanje delova u jaci predmet) i mesta za brzu upotrebu (napici).
// Kule: map.shops [{ id, kind, x, z, r }] + ponuda iz content/shops/<kind>. Stara mapa sa jednom prodavnicom
// (map.shop) radi kao jedna kula sa ponudom moda (mode.shop.items), pa sve postojece radi i dalje.
import { recalc, castCtx } from './heroes.js';
import { runEffects } from './effects.js';
import { emit, dist2 } from './units.js';

export const fail = reason => ({ ok: false, reason });
const OK = { ok: true };

// Kule iz mape, jednom pri pravljenju partije (s.shops).
export function buildShops(s) {
  const out = [];
  for (const m of s.map.shops || []) {
    const d = s.content.shop?.(m.kind);
    if (!d) continue;
    out.push({
      id: m.id,
      kind: m.kind,
      name: d.name,
      model: d.model,
      x: m.x,
      z: m.z,
      r: m.r ?? 3,
      items: d.items,
      far: !!d.far,
    });
  }
  if (!out.length && s.map.shop) {
    const sh = s.map.shop;
    out.push({
      id: s.mode.shop.id ?? 'shop',
      kind: null,
      name: s.mode.shop.name ?? '',
      model: null,
      x: sh.x,
      z: sh.z,
      r: sh.r ?? 3,
      items: s.mode.shop.items,
      far: false,
    });
  }
  return out;
}

// Da li junak sme da kupuje u ovoj kuli: u dometu; u areni (mode.shop.inArena) i mrtav = sve koje nisu daleke.
export function shopReach(s, h, sh) {
  if (s.area !== 'main') return !!s.mode.shop.inArena && !sh.far;
  if (h.dead) return !sh.far;
  return dist2(h, sh) <= sh.r * sh.r;
}

export const shopsInReach = (s, h) => s.shops.filter(sh => shopReach(s, h, sh));
export const shopInReach = (s, h) => s.shops.some(sh => shopReach(s, h, sh));

// Cena: knjiga poskupljuje sa svakom kupovinom; recept kosta samo doplatu (`cost`), delovi se trose.
export function priceOf(s, h, it) {
  if (it.permanent) return Math.round(it.cost * (1 + (it.costGrowth ?? 0.1) * (h.books[it.id] || 0)));
  return it.cost || 0;
}

// Ukupna vrednost (recept = delovi + doplata), za prodaju.
export function totalCost(s, it, depth = 0) {
  if (!it) return 0;
  let c = it.cost || 0;
  if (it.recipe && depth < 4) for (const p of it.recipe) c += totalCost(s, s.content.item(p), depth + 1);
  return c;
}

export function sellValue(s, it) {
  if (it.value !== undefined) return it.value;
  return Math.floor(totalCost(s, it) * (s.mode.shop.sell ?? 0.5));
}

// Mesta u torbi koja bi recept potrosio (svaki deo jednom; slozeni komadi se racunaju po komadu) ili null.
export function recipeSlots(h, recipe) {
  const used = new Map(),
    out = [];
  for (const id of recipe) {
    const slot = h.inv.findIndex((x, i) => x && x.id === id && (used.get(i) || 0) < x.n);
    if (slot < 0) return null;
    used.set(slot, (used.get(slot) || 0) + 1);
    out.push(slot);
  }
  return out;
}

function consume(h, slots) {
  for (const i of slots) if (h.inv[i] && --h.inv[i].n <= 0) h.inv[i] = null;
}

function combine(s, h, it, slots) {
  consume(h, slots);
  addToInv(h, it);
  emit(s, { e: 'combine', id: h.id, item: it.id, x: h.x, z: h.z });
}

// Recepti bez doplate se spoje sami cim su svi delovi u torbi.
export function autoCombine(s, h) {
  const free = (s.freeRecipes ||= s.content.items.filter(it => it.recipe && !(it.cost > 0)));
  for (let guard = 0, again = true; again && guard < 6; guard++) {
    again = false;
    for (const it of free) {
      const slots = recipeSlots(h, it.recipe);
      if (slots) {
        combine(s, h, it, slots);
        again = true;
      }
    }
  }
}

// buy { item, shop? }: kula mora biti u dometu i imati predmet; bez `shop` bira se bilo koja kula u dometu koja ga ima.
export function buy(s, h, id, shopId) {
  const it = typeof id === 'string' ? s.content.item(id) : null;
  if (!it) return fail('unknownItem');
  if (shopId !== undefined && shopId !== null) {
    const sh = s.shops.find(x => x.id === shopId);
    if (!sh) return fail('unknownShop');
    if (!sh.items.includes(id)) return fail('notInStock');
    if (!shopReach(s, h, sh)) return fail('farFromShop');
  } else {
    const stocked = s.shops.filter(sh => sh.items.includes(id));
    if (!stocked.length) return fail('unknownItem');
    if (!stocked.some(sh => shopReach(s, h, sh))) return fail('farFromShop');
  }
  const price = priceOf(s, h, it);
  if (h.gold < price) return fail('noGold');
  if (it.recipe) {
    const slots = recipeSlots(h, it.recipe);
    if (!slots) return fail('missingParts');
    h.gold -= price;
    combine(s, h, it, slots);
  } else if (it.permanent) {
    h.books[id] = (h.books[id] || 0) + 1;
    h.gold -= price;
  } else {
    if (!addToInv(h, it)) return fail('full');
    h.gold -= price;
  }
  autoCombine(s, h);
  recalc(s, h);
  emit(s, { e: 'buy', id: h.id, item: id });
  return OK;
}

function addToInv(h, it) {
  if (it.stack) {
    const cur = h.inv.find(x => x && x.id === it.id && x.n < it.stack);
    if (cur) {
      cur.n++;
      return true;
    }
  }
  const i = h.inv.indexOf(null);
  if (i < 0) return false;
  h.inv[i] = { id: it.id, n: 1, cd: 0 };
  return true;
}

// Predmet sa bosa: u slobodno mesto, a ako je torba puna, junak dobija njegovu vrednost u zlatu.
export function giveItem(s, h, id) {
  const it = s.content.item(id);
  if (!it) return false;
  const ok = addToInv(h, it);
  if (ok) {
    autoCombine(s, h);
    recalc(s, h);
  } else h.gold += sellValue(s, it);
  emit(s, { e: 'drop', id: h.id, item: id, x: h.x, z: h.z, inv: ok });
  return ok;
}

// Mesta sa potrosnim predmetima za brza dugmad (view.quick), redom po torbi.
export function quickSlots(s, h) {
  const out = [];
  h.inv.forEach((x, i) => {
    const d = x && s.content.item(x.id);
    if (d && d.use && d.use.consume) out.push(i);
  });
  return out;
}

export function itemCommand(s, h, slot, act) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= h.inv.length) return fail('badSlot');
  const cur = h.inv[slot];
  if (!cur) return fail('empty');
  const it = s.content.item(cur.id);
  if (act === 'sell') {
    if (!shopInReach(s, h)) return fail('farFromShop');
    h.gold += sellValue(s, it);
    if (--cur.n <= 0) h.inv[slot] = null;
    recalc(s, h);
    emit(s, { e: 'sell', id: h.id, item: it.id });
    return OK;
  }
  if (act === 'use') {
    if (!it.use) return fail('notUsable');
    if (h.dead) return fail('dead');
    if (cur.cd > 0) return fail('cooldown');
    if (h.stun) return fail('stunned');
    if (it.use.effects) {
      const ab = { id: it.id, target: it.use.target || 'self', range: it.use.range, effects: it.use.effects };
      const ctx = castCtx(s, h, ab, h.input);
      if (ctx.reason) return fail(ctx.reason);
      runEffects(s, ctx, ctx.effects);
    }
    // oporavak: preostala hladjenja magija su krace za deo `refresh`
    if (it.use.refresh) for (let i = 0; i < h.cds.length; i++) h.cds[i] *= 1 - it.use.refresh;
    emit(s, { e: 'use', id: h.id, item: it.id, x: h.x, z: h.z });
    cur.cd = it.use.cd || 0;
    if (it.use.consume) {
      if (--cur.n <= 0) h.inv[slot] = null;
      recalc(s, h);
    }
    return OK;
  }
  return fail('badAct');
}
