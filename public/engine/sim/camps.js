// Farme (docs/ENGINE.md 7.6): logori neutralnih cudovista sa mape (map.farms [{ id, x, z, r, tier }]). Jedinice
// cuvaju svoj logor: napadaju junake koji pridju, ne idu ka bunaru, a kad se udalje vise od `leash` vracaju se kuci i
// lece. Kad je logor ociscen, posle `respawn` s se obnavlja; brojke rastu sa talasima. Sve iz `mode.farms`.
import { createRng } from './rng.js';
import { emit, setAnim } from './units.js';
import { spawnEnemy } from './spawn.js';
import { waveScale } from './director.js';

const cfg = s => s.mode.farms;
const tierOf = (s, n) => cfg(s).tiers.find(t => t.tier === n) || cfg(s).tiers[0];

export function initCamps(s, seed) {
  s.camps = [];
  if (!cfg(s) || !(s.map.farms || []).length) return;
  s.campRng = createRng((seed ^ 0x27d4eb2f) >>> 0);
  for (const f of s.map.farms)
    s.camps.push({ id: f.id, x: f.x, z: f.z, r: f.r ?? 3, tier: f.tier ?? 1, units: [], t: cfg(s).first ?? 0 });
}

function spawnCamp(s, c) {
  const T = tierOf(s, c.tier),
    sc = waveScale(s),
    m = T.mult || {};
  const scale = {
    hp: sc.hp * (m.hp || 1),
    dmg: sc.dmg * (m.dmg || 1),
    gold: sc.gold * (m.gold || 1),
    xp: sc.xp * (m.xp || 1),
  };
  c.units = [];
  let k = 0;
  for (const [kind, n] of T.units)
    for (let i = 0; i < n; i++, k++) {
      const a = (k / 6) * Math.PI * 2 + s.campRng.next() * 0.5,
        rr = c.r * 0.5 * s.campRng.next();
      let x = c.x + Math.cos(a) * rr,
        z = c.z + Math.sin(a) * rr;
      if (!s.nav.walkable(x, z)) ((x = c.x), (z = c.z));
      const e = spawnEnemy(s, kind, x, z, { scale, aggroR: T.aggro ?? 5, camp: c.id });
      if (!e) continue;
      e.home = { x, z };
      c.units.push(e);
    }
  emit(s, { e: 'camp', id: c.id, phase: 'spawn', x: c.x, z: c.z, tier: c.tier, n: c.units.length });
}

export function tickCamps(s, dt) {
  if (!s.camps || !s.camps.length || s.area !== 'main') return;
  for (const c of s.camps) {
    if (c.units.length && c.units.every(u => u.dead)) {
      c.units = [];
      c.t = tierOf(s, c.tier).respawn ?? 45;
      emit(s, { e: 'camp', id: c.id, phase: 'cleared', x: c.x, z: c.z, tier: c.tier, t: c.t });
    }
    if (!c.units.length && (c.t -= dt) <= 0) spawnCamp(s, c);
  }
}

// Posle tickEnemy za jedinicu logora: bez mete ne ide ka bunaru nego kuci; predaleko od kuce = vraca se i leci.
export function afterCampMove(s, e, px, pz, dt) {
  if (e.dead) return;
  const leash = cfg(s).leash ?? 8,
    h = e.home;
  const far = (e.x - h.x) ** 2 + (e.z - h.z) ** 2 > leash * leash;
  if (far && !e.returning) e.returning = true;
  if (e.aggro && !e.returning) return; // bori se normalno
  e.aggro = null;
  e.x = px;
  e.z = pz;
  const dx = h.x - e.x,
    dz = h.z - e.z,
    l = Math.hypot(dx, dz);
  if (l < 0.3) {
    if (e.returning) {
      e.returning = false;
      e.hp = e.maxHp;
    }
    if (e.animLock <= 0) setAnim(e, 'idle');
    return;
  }
  const sp = Math.min(l, e.speed * (e.returning ? 1.5 : 1) * dt);
  const p = s.nav.move(e.x, e.z, (dx / l) * sp, (dz / l) * sp, e.r);
  e.x = p.x;
  e.z = p.z;
  e.face = Math.atan2(dz, dx);
  if (e.animLock <= 0) setAnim(e, 'walk');
}

export function campsView(s, q) {
  return (s.camps || []).map(c => [...q(c.x, c.z), c.tier, c.units.some(u => !u.dead) ? 1 : 0]);
}
