// Pasiva junaka (peti, nevidljivi slot): efekti koji se sami okidaju na dogadjaj.
//   on: 'hit' (osnovni napad pogodi; `every: 4` = svaki cetvrti), 'kill' (junak ili njegov prizvani ubije),
//       'tick' (svakih `every` s; sa `range` samo kad je neprijatelj u dometu), 'damaged' (junak primi stetu)
//   cd (unutrasnje hladjenje), chance (0..1), below (samo ispod tog dela zivota), tags, effects, ranks
import { runEffects } from './effects.js';
import { resolveAbility } from './abilities.js';
import { emit } from './units.js';
import { nearest } from './hash.js';

export const PASSIVE_ON = ['hit', 'kill', 'tick', 'damaged'];
const DEFAULT_CD = { hit: 0, kill: 0, tick: 0, damaged: 1 };

// Pasiva za nivo i preobrazaj junaka (rangovi i transform.upgrades[passive.id] kao kod magija).
export function passiveFor(h) {
  const p = h.def.passive;
  if (!p) return null;
  const up = h.transformed ? h.def.transform?.upgrades?.[p.id] || null : null;
  return h.tal ? resolveAbility(p, h.level || 1, up, h.tal.passive) : resolveAbility(p, h.level || 1, up);
}

const state = h => h.pas || (h.pas = { n: 0, t: 0, cd: 0 });

// Okidac: zove se iz napada, projektila, stete i smrti (preko s.hooks.passive). other = meta / ubijeni / napadac.
export function passiveTrigger(s, h, on, other) {
  const p0 = h?.def?.passive;
  if (!p0 || p0.on !== on || h.dead || h.passiveBusy) return false;
  const st = state(h);
  if (st.cd > 0) return false;
  const p = passiveFor(h);
  if (on === 'hit' && (p.every || 1) > 1) {
    if (++st.n < p.every) return false;
    st.n = 0;
  }
  if (p.below !== undefined && h.hp > p.below * h.maxHp) return false;
  if (p.chance !== undefined && s.rng.next() >= p.chance) return false;
  return fire(s, h, p, on, other);
}

function fire(s, h, p, on, other) {
  let target = other && !other.dead && other.side !== h.side && other.type !== 'well' ? other : null;
  if (on === 'tick' && p.range !== undefined) {
    target = nearest(s.hash[1 - h.side], h.x, h.z, p.range, null);
    if (!target) return false;
  }
  const at = target || other || h;
  const point = { x: at.x, z: at.z };
  const dx = point.x - h.x,
    dz = point.z - h.z,
    l = Math.hypot(dx, dz);
  const ctx = {
    caster: h,
    side: h.side,
    level: h.level || 1,
    power: h.power || 1,
    mult: p.mult ?? 1,
    rmult: p.radius ?? 1,
    tags: p.tags || [],
    ability: p.id,
    origin: { x: h.x, z: h.z },
    point,
    dir: l > 1e-6 ? { x: dx / l, z: dz / l } : { x: Math.cos(h.face), z: Math.sin(h.face) },
    target,
    area: h.area,
  };
  state(h).cd = p.cd ?? DEFAULT_CD[on];
  emit(s, { e: 'passive', id: h.id, passive: p.id, on, x: point.x, z: point.z, target: target ? target.id : 0 });
  h.passiveBusy = true; // pasiva ne okida samu sebe (steta iz pasive koja ubije ne zove 'kill' ponovo)
  try {
    runEffects(s, ctx, p.effects);
  } finally {
    h.passiveBusy = false;
  }
  return true;
}

// Svaki korak junaka: unutrasnje hladjenje i pasive na vreme.
export function tickPassive(s, h, dt) {
  const p0 = h.def.passive;
  if (!p0) return;
  const st = state(h);
  if (st.cd > 0) st.cd -= dt;
  if (p0.on !== 'tick') return;
  st.t += dt;
  const every = passiveFor(h).every || 1;
  if (st.t >= every) {
    st.t -= every;
    passiveTrigger(s, h, 'tick', null);
  }
}
