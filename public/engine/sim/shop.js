// Prodavnica i inventar (6 mesta): kupovina, prodaja, korisceni predmeti, knjige (trajni statovi, cena raste).
import { recalc, castCtx } from './heroes.js';
import { runEffects } from './effects.js';
import { emit, dist2 } from './units.js';

export const fail = reason => ({ ok: false, reason });
const OK = { ok: true };

export function shopInReach(s, h) {
  if (s.area !== 'main') return !!s.mode.shop.inArena;
  const sh = s.map.shop;
  return !!sh && dist2(h, sh) <= (sh.r ?? 3) ** 2;
}

export function priceOf(s, h, it) {
  if (it.permanent) return Math.round(it.cost * (1 + (it.costGrowth ?? 0.1) * (h.books[it.id] || 0)));
  return it.cost;
}

export function sellValue(s, it) {
  if (it.value !== undefined) return it.value;
  return Math.floor((it.cost || 0) * (s.mode.shop.sell ?? 0.5));
}

export const inShop = (s, id) => s.mode.shop.items.includes(id);

export function buy(s, h, id) {
  const it = typeof id === 'string' ? s.content.item(id) : null;
  if (!it || !inShop(s, id)) return fail('unknownItem');
  if (!h.dead && !shopInReach(s, h)) return fail('farFromShop');
  const price = priceOf(s, h, it);
  if (h.gold < price) return fail('noGold');
  if (it.permanent) {
    h.books[id] = (h.books[id] || 0) + 1;
  } else if (!addToInv(h, it)) return fail('full');
  h.gold -= price;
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
  if (ok) recalc(s, h);
  else h.gold += sellValue(s, it);
  emit(s, { e: 'drop', id: h.id, item: id, x: h.x, z: h.z, inv: ok });
  return ok;
}

export function itemCommand(s, h, slot, act) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= h.inv.length) return fail('badSlot');
  const cur = h.inv[slot];
  if (!cur) return fail('empty');
  const it = s.content.item(cur.id);
  if (act === 'sell') {
    if (!h.dead && !shopInReach(s, h)) return fail('farFromShop');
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
    const ab = { id: it.id, target: it.use.target || 'self', range: it.use.range, effects: it.use.effects };
    const ctx = castCtx(s, h, ab, h.input);
    if (ctx.reason) return fail(ctx.reason);
    runEffects(s, ctx, ctx.effects);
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
