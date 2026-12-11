// Izbor poboljsanja na nivou (docs/ENGINE.md 7.4). Na nivoima iz `mode.upgrades.levels` junak dobije ponudu od
// `offer` poboljsanja iz content/upgrades; bira komandom `choose`, a posle `auto` s bez izbora uzima se prvo.
// Opsti tipovi: `stat` (trajni statovi kao predmet), `ability` (jedno mesto magije jace i brze), `passive` (efekti na
// ubistvo ili na svakih `every` s). Ponude koriste svoj RNG, pa izbor ne menja tok ostatka partije.
import { createRng } from './rng.js';
import { recalc, castCtx } from './heroes.js';
import { runEffects } from './effects.js';
import { emit } from './units.js';
import { fail } from './shop.js';
import { realSec } from './tempo.js';

export const UPGRADE_TYPES = ['stat', 'ability', 'passive'];
export const PASSIVE_ON = ['kill', 'tick'];

const cfg = s => s.mode.upgrades;

export function initUpgrades(s, seed) {
  s.upRng = createRng((seed ^ 0x5bd1e995) >>> 0);
  for (const h of s.heroes) {
    h.bonus = [];
    h.ups = {}; // id -> koliko puta izabrano
    h.slotUp = h.def.abilities.map(() => ({ power: 1, cd: 1 }));
    h.passives = [];
    h.choices = []; // red ponuda (vise nivoa odjednom = vise ponuda redom)
    h.seenLevel = h.level;
  }
}

function eligible(s, h, level) {
  return s.content.upgrades.filter(u => {
    if ((h.ups[u.id] || 0) >= (u.max ?? 1)) return false;
    if (u.minLevel && level < u.minLevel) return false;
    if (u.type === 'ability' && !h.def.abilities[u.slot]) return false;
    return true;
  });
}

function offer(s, h, level) {
  const pool = eligible(s, h, level),
    n = Math.min(cfg(s).offer ?? 3, pool.length);
  if (!n) return;
  const options = [];
  while (options.length < n) options.push(pool.splice(s.upRng.int(pool.length), 1)[0].id);
  h.choices.push({ level, options, t: cfg(s).auto ?? 20 });
  if (h.choices.length === 1) emit(s, { e: 'choice', id: h.id, level, options });
}

export function apply(s, h, id) {
  const u = s.content.upgrade(id);
  if (!u) return;
  h.ups[id] = (h.ups[id] || 0) + 1;
  if (u.type === 'stat') h.bonus.push(u.stats);
  else if (u.type === 'ability') {
    const su = h.slotUp[u.slot];
    su.power *= u.power ?? 1;
    su.cd *= u.cd ?? 1;
  } else if (u.type === 'passive') h.passives.push({ def: u.passive, id, t: u.passive.every ?? 0 });
  recalc(s, h);
  emit(s, { e: 'upgrade', id: h.id, upgrade: id, x: h.x, z: h.z });
}

export function choose(s, h, option) {
  const c = h.choices[0];
  if (!c) return fail('noChoice');
  const i = Number.isInteger(option) ? option : c.options.indexOf(option);
  if (!(i >= 0 && i < c.options.length)) return fail('badOption');
  h.choices.shift();
  apply(s, h, c.options[i]);
  const next = h.choices[0];
  if (next) emit(s, { e: 'choice', id: h.id, level: next.level, options: next.options });
  return { ok: true, upgrade: c.options[i] };
}

function runPassive(s, h, p) {
  if (!p.def.effects) return;
  const ab = { id: p.id, target: 'self', effects: p.def.effects };
  const ctx = castCtx(s, h, ab, null);
  if (!ctx.reason) runEffects(s, ctx, ctx.effects);
}

// Pasive na ubistvo (zove director.onKill za junaka ubicu).
export function onHeroKill(s, h) {
  for (const p of h.passives || []) {
    if (p.def.on !== 'kill') continue;
    if (p.def.gold) h.gold += p.def.gold;
    if (!h.dead) runPassive(s, h, p);
  }
}

export function tickUpgrades(s, h, dt) {
  const U = cfg(s);
  if (U && h.level > h.seenLevel) {
    for (let L = h.seenLevel + 1; L <= h.level; L++) if (U.levels.includes(L)) offer(s, h, L);
    h.seenLevel = h.level;
  }
  const c = h.choices[0];
  if (c && (c.t -= dt) <= 0) choose(s, h, 0);
  if (h.dead || h.area !== s.area) return;
  for (const p of h.passives)
    if (p.def.on === 'tick' && (p.t -= dt) <= 0) {
      p.t += p.def.every ?? 5;
      runPassive(s, h, p);
    }
}

export function choiceView(s, h) {
  const c = h.choices?.[0];
  if (!c) return null;
  return {
    level: c.level,
    t: Math.round(realSec(Math.max(0, c.t)) * 10) / 10,
    more: h.choices.length - 1,
    options: c.options.map(id => {
      const u = s.content.upgrade(id);
      const ab = u.type === 'ability' ? h.def.abilities[u.slot] : null;
      return { id, name: u.name, desc: u.desc, type: u.type, ability: ab ? ab.name : null, have: h.ups[id] || 0 };
    }),
  };
}
