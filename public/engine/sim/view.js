// Pogled za telefon: sve sto kontroler treba da prikaze, u malom i stabilnom obliku (salje se ~10x/s).
import { xpToNext, abilityCd } from './heroes.js';
import { shopInReach, priceOf, sellValue } from './shop.js';
import { phaseOf } from './director.js';

export const MINIMAP = 64; // mini-mapa je mreza 64x64 (kvantizovano, da poruka bude mala)

const r1 = v => Math.round(v * 10) / 10;

function itemView(s, it) {
  return { id: it.id, name: it.name, desc: it.desc, kind: it.kind };
}

export function viewFor(s, pid) {
  const h = s?.players?.[pid];
  if (!h) return null;
  const content = s.content;
  const reach = shopInReach(s, h) || h.dead;
  const q = (x, z) => [
    Math.max(0, Math.min(MINIMAP - 1, Math.floor((x / s.w) * MINIMAP))),
    Math.max(0, Math.min(MINIMAP - 1, Math.floor((z / s.h) * MINIMAP))),
  ];
  // neprijatelji: jedna tacka po polju mini-mape (horda od 400 ne pravi poruku od 400 tacaka)
  const seen = new Set(),
    enemies = [];
  let boss = null;
  for (const e of s.enemies) {
    if (e.dead || e.area !== s.area) continue;
    const p = q(e.x, e.z);
    if (e.boss) boss = [...p, e.id];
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
        cdMax: r1(abilityCd(h, ab)),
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
    shop: {
      inReach: reach,
      items: s.mode.shop.items.map(id => {
        const d = content.item(id),
          cost = priceOf(s, h, d);
        return { ...itemView(s, d), cost, canAfford: h.gold >= cost, owned: d.permanent ? h.books[id] || 0 : 0 };
      }),
    },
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
    event: E ? { id: E.def.id, kind: E.def.kind, text: E.def.text, t: r1(Math.max(0, (E.def.dur || 0) - E.t)) } : null,
    well: { hp: Math.ceil(s.well.hp), maxHp: Math.ceil(s.well.maxHp) },
    kills: s.kills,
    wave: s.dir.wave,
  };
}
