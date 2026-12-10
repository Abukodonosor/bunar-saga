// Projektili: navodjeni (ka meti) ili pravi (smer desne palice, pogadja prvog na putu).
import { damage, addStatus, heal } from './units.js';
import { nearest } from './hash.js';

// opts: { dir, range, speed, kind, onHit: { status, dur, value } }
export function fireProjectile(s, src, target, dmg, opts = {}) {
  s.projectiles.push({
    id: s.nextId++,
    kind: opts.kind || 'strela',
    side: src.side,
    src,
    target,
    x: src.x,
    z: src.z,
    dx: opts.dir ? opts.dir.x : 0,
    dz: opts.dir ? opts.dir.z : 0,
    left: opts.range ?? 30,
    speed: opts.speed ?? 14,
    dmg,
    onHit: opts.onHit || null,
    hook: opts.hook || null, // (s, p, t, dealt) posle pogotka: rasprsak, pasiva junaka
    area: src.area,
  });
}

function land(s, p, t) {
  if (p.src.miss && s.rng.next() < p.src.miss) return;
  const dealt = damage(s, p.src, t, p.dmg);
  if (p.onHit && !t.dead) addStatus(s, t, p.onHit.status, p.onHit.dur ?? 2, p.onHit.value ?? 0, p.src);
  if (p.src.lifesteal > 0 && dealt > 0 && !p.src.dead) heal(s, p.src, p.src, dealt * p.src.lifesteal);
  if (p.hook && !p.src.dead) p.hook(s, p, t, dealt);
}

export function tickProjectiles(s, dt) {
  const ps = s.projectiles;
  let w = 0;
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    if (p.area !== s.area) {
      ps[w++] = p;
      continue;
    }
    const step = p.speed * dt;
    let keep = true;
    if (p.target) {
      const t = p.target;
      if (t.dead || t.area !== s.area) keep = false;
      else {
        const dx = t.x - p.x,
          dz = t.z - p.z,
          l = Math.hypot(dx, dz);
        if (l <= step + (t.r || 0.3)) {
          land(s, p, t);
          keep = false;
        } else {
          p.x += (dx / l) * step;
          p.z += (dz / l) * step;
          p.dx = dx / l;
          p.dz = dz / l;
        }
      }
    } else {
      p.x += p.dx * step;
      p.z += p.dz * step;
      p.left -= step;
      const t = nearest(s.hash[1 - p.side], p.x, p.z, 0.35, null);
      if (t) {
        land(s, p, t);
        keep = false;
      } else if (p.left <= 0) keep = false;
    }
    if (keep) ps[w++] = p;
  }
  ps.length = w;
}
