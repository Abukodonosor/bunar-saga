// Pogled za telefon: sve sto kontroler treba da prikaze, u malom i stabilnom obliku (salje se ~10x/s).
import { xpToNext, abilityCd } from './heroes.js';
import { shopsInReach, priceOf, sellValue, recipeSlots, quickSlots } from './shop.js';
import { phaseOf } from './director.js';
import { recallView } from './recall.js';
import { choiceView } from './upgrades.js';
import { campsView } from './camps.js';
import { defensesView, jobView, minimapDefenses } from './castle.js';

export const MINIMAP = 64; // mini-mapa je mreza 64x64 (kvantizovano, da poruka bude mala)

const r1 = v => Math.round(v * 10) / 10;

function itemView(s, it) {
  return { id: it.id, name: it.name, desc: it.desc, kind: it.kind };
}

// Predmet u ponudi kule (sazeto: ime, opis i statove dopunjuje phone-view iz sadrzaja): cena, da li moze, knjiga,
// recept („iz: ...", `from` sa oznakom koje delove junak vec ima, `ready` = svi delovi su u torbi).
function offerView(s, h, id) {
  const d = s.content.item(id),
    cost = priceOf(s, h, d);
  const o = { id, cost, canAfford: h.gold >= cost, book: !!d.permanent };
  if (d.permanent) o.owned = h.books[id] || 0;
  if (d.recipe) {
    const taken = new Map();
    o.from = d.recipe.map(pid => {
      const slot = h.inv.findIndex((x, i) => x && x.id === pid && (taken.get(i) || 0) < x.n);
      if (slot >= 0) taken.set(slot, (taken.get(slot) || 0) + 1);
      return { id: pid, have: slot >= 0 };
    });
    o.ready = !!recipeSlots(h, d.recipe);
    o.canAfford = o.canAfford && o.ready;
  }
  return o;
}

export function viewFor(s, pid) {
  const h = s?.players?.[pid];
  if (!h) return null;
  const content = s.content;
  const near = shopsInReach(s, h);
  const reach = near.length > 0;
  const q = (x, z) => [
    Math.max(0, Math.min(MINIMAP - 1, Math.floor((x / s.w) * MINIMAP))),
    Math.max(0, Math.min(MINIMAP - 1, Math.floor((z / s.h) * MINIMAP))),
  ];
  // neprijatelji: jedna tacka po polju mini-mape (horda od 400 ne pravi poruku od 400 tacaka)
  const seen = new Set(),
    enemies = [];
  let boss = null;
  const keys = [];
  for (const e of s.enemies) {
    if (e.dead || e.area !== s.area) continue;
    const p = q(e.x, e.z);
    if (e.boss) boss = [...p, e.id];
    if (e.def.tags?.includes('key')) keys.push([...p, e.id]);
    const k = p[0] * MINIMAP + p[1];
    if (!seen.has(k)) {
      seen.add(k);
      enemies.push(p);
    }
  }
  const lock = h.target ? s.byId.get(h.target) : null;
  const ph = phaseOf(s);
  const E = s.dir.event;
  return {
    t: Math.floor(s.t),
    over: s.over,
    area: s.area,
    hero: {
      id: h.id,
      heroId: h.heroId,
      name: h.name,
      color: h.color,
      level: h.level,
      xp: Math.floor(h.xp),
      xpNext: xpToNext(s, h.level),
      gold: Math.floor(h.gold),
      hp: Math.ceil(h.hp),
      maxHp: Math.ceil(h.maxHp),
      shield: Math.ceil(h.shield),
      dead: h.dead,
      respawn: h.dead ? r1(Math.max(0, h.respawnT)) : 0,
      transformed: h.transformed,
      model: h.model,
      stats: {
        dmg: Math.round(h.dmg),
        armor: r1(h.armor),
        speed: r1(h.speed),
        atkSpeed: r1(1 / h.atkCd),
        power: r1(h.power),
      },
      books: { ...h.books },
      kills: h.kills,
      abilities: h.def.abilities.map((ab, slot) => ({
        slot,
        id: ab.id,
        name: ab.name,
        desc: ab.desc,
        cd: r1(h.cds[slot]),
        cdMax: r1(abilityCd(h, ab) * (h.slotUp?.[slot]?.cd ?? 1)),
        ready: h.cds[slot] <= 0 && !h.dead,
        ult: slot === 3,
      })),
      statuses: h.statuses.map(st => ({ id: st.id, t: r1(st.t) })),
    },
    inventory: h.inv.map((it, slot) => {
      if (!it) return null;
      const d = content.item(it.id);
      return { slot, ...itemView(s, d), n: it.n, sell: sellValue(s, d), usable: !!d.use, cd: r1(it.cd) };
    }),
    // stari oblik (jedna prodavnica): ponuda svih kula u dometu, ili ponuda moda kad nijedna nije blizu
    shop: {
      inReach: reach,
      items: [...new Set(reach ? near.flatMap(sh => sh.items) : s.mode.shop.items)].map(id => {
        const d = content.item(id),
          cost = priceOf(s, h, d);
        return { ...itemView(s, d), cost, canAfford: h.gold >= cost, owned: d.permanent ? h.books[id] || 0 : 0 };
      }),
    },
    // kule-prodavnice u dometu (dugme „Prodavnica"); kupovina { kind: 'buy', item, shop: id }
    shops: near.map(sh => ({
      id: sh.id,
      kind: sh.kind,
      name: sh.name,
      far: sh.far,
      near: true,
      items: sh.items.map(id => offerView(s, h, id)),
    })),
    quick: quickSlots(s, h),
    recall: recallView(s, h),
    choice: choiceView(s, h),
    ...defensesView(s, h),
    job: jobView(s, h),
    mode: { difficulty: s.difficulty, modifiers: s.modifiers },
    target:
      lock && !lock.dead
        ? { id: lock.id, kind: lock.kind, hp: Math.ceil(lock.hp), maxHp: Math.ceil(lock.maxHp) }
        : null,
    minimap: {
      size: MINIMAP,
      enemies,
      boss,
      heroes: s.heroes.filter(o => !o.dead).map(o => [...q(o.x, o.z), o.color, o === h ? 1 : 0]),
      structures: s.structures.filter(o => !o.dead && s.area === 'main').map(o => [...q(o.x, o.z), o.kind]),
      well: s.area === 'main' ? q(s.well.x, s.well.z) : null,
      shop: s.area === 'main' && s.map.shop ? q(s.map.shop.x, s.map.shop.z) : null,
      // sve kule-prodavnice [qx, qz, vrsta, daleka 0|1], farme [qx, qz, tier, ziva 0|1], kljucne jedinice
      // (npr. ptica bosa) [qx, qz, id], teleport ploce [qx, qz], kapije [qx, qz, ziva], kule [qx, qz, nivo|0]
      shops: s.area === 'main' ? s.shops.map(sh => [...q(sh.x, sh.z), sh.kind, sh.far ? 1 : 0]) : [],
      farms: s.area === 'main' ? campsView(s, q) : [],
      keys,
      teleports: s.area === 'main' ? (s.map.teleports || []).map(p => q(p.x, p.z)) : [],
      ...(s.area === 'main' ? minimapDefenses(s, q) : { gates: [], towers: [] }),
    },
    vote: s.vote
      ? {
          t: r1(s.vote.t),
          options: s.vote.options.map(id => {
            const w = s.mode.wishes.pool.find(x => x.id === id);
            return {
              id,
              name: w.name,
              desc: w.desc,
              votes: Object.values(s.vote.votes).filter(v => s.vote.options[v] === id).length,
            };
          }),
          mine: s.vote.votes[pid] ?? null,
        }
      : null,
    phase: ph ? { id: ph.id, kind: ph.kind, text: ph.text, objective: ph.objective } : null,
    event: E ? eventView(s, E) : null,
    well: { hp: Math.ceil(s.well.hp), maxHp: Math.ceil(s.well.maxHp) },
    kills: s.kills,
    wave: s.dir.wave,
  };
}

// Dogadjaj: cilj (kljuc teksta), preostalo vreme i napredak (ubistva prema cilju, ziv boss, uhvaceni).
function eventView(s, E) {
  const ev = E.def;
  const out = {
    id: ev.id,
    kind: ev.kind,
    text: ev.text,
    objective: ev.objective ?? null,
    t: r1(Math.max(0, (ev.dur || 0) - E.t)),
    kills: E.kills,
    goal: ev.goal ?? null,
    reward: ev.reward ? { gold: ev.reward.gold ?? ev.reward.alive ?? 0, item: ev.reward.item ?? null } : null,
  };
  if (ev.kind === 'guardian' || ev.kind === 'survive') {
    const b = E.boss.find(u => !u.dead);
    out.boss = b ? { hp: Math.ceil(b.hp), maxHp: Math.ceil(b.maxHp) } : null;
  }
  if (ev.kind === 'hunt') out.left = E.boss.filter(u => !u.dead).length;
  return out;
}
