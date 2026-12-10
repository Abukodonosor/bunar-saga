// Begunac sa tackama (`perch: {...}` u podacima jedinice, npr. ptica u kojoj je snaga bosa): sedi na jednoj od tacaka arene, a kad junak
// pridje blize od `scare`, posle kratkog `react` (prozor za udarac) odleti na tacku najdalju od junaka. Sto je ranjenija,
// to je sporija i duze odmara, pa lov ima kraj. Vezivanje i omama je obore na zemlju (kombinacije junaka).
// Tacke: arena.perches, inace pored stubova (arena.pillars), inace krug unutar arene. Podaci: `perch: {...}` jedinice.
import { emit, setAnim, tickStatuses } from './units.js';
import { nearest } from './hash.js';

function points(s, e) {
  const a = s.areaDef;
  if (a?.perches?.length) return a.perches.map(p => ({ x: p.x, z: p.z }));
  const r = s.areaRect || [Math.max(0, e.x - 12), Math.max(0, e.z - 12), 24, 24];
  const cx = r[0] + r[2] / 2,
    cz = r[1] + r[3] / 2;
  if (a?.pillars?.length)
    return a.pillars.map(p => {
      const dx = cx - p.x,
        dz = cz - p.z,
        l = Math.hypot(dx, dz) || 1,
        off = (p.r ?? 1) + 1.5;
      return { x: p.x + (dx / l) * off, z: p.z + (dz / l) * off };
    });
  const n = e.def.perch?.points ?? 6,
    out = [];
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2;
    out.push({ x: cx + Math.cos(ang) * r[2] * 0.36, z: cz + Math.sin(ang) * r[3] * 0.36 });
  }
  return out;
}

const tired = e => 1 - e.hp / e.maxHp; // 0 = zdrava, 1 = skoro mrtva

function takeOff(s, e, from) {
  const P = e.perch;
  // najdalja tacka od junaka koji je preplasio (uz malo nasumicnosti medju dve najbolje)
  const scored = P.pts
    .map((p, i) => ({ p, i, d: (p.x - from.x) ** 2 + (p.z - from.z) ** 2 }))
    .filter(o => o.i !== P.at)
    .sort((a, b) => b.d - a.d);
  const best = scored[Math.min(scored.length - 1, s.rng.int(2))];
  if (!best) return;
  P.at = best.i;
  P.state = 'fly';
  P.alarm = -1;
  emit(s, { e: 'pulse', kind: 'flee', id: e.id, x: e.x, z: e.z, tx: best.p.x, tz: best.p.z });
}

export function tickPerch(s, e, dt) {
  e.animT += dt;
  if (e.animLock > 0) e.animLock -= dt;
  if (e.dead) {
    e.deadT += dt;
    return;
  }
  tickStatuses(s, e, dt);
  if (e.dead) return;
  const D = e.def.perch || {};
  if (!e.perch) {
    const pts = points(s, e);
    e.perch = { pts, at: -1, state: 'rest', t: D.rest ?? 3, alarm: -1 };
    if (pts.length) {
      e.perch.at = 0;
      e.perch.state = 'fly';
    }
  }
  const P = e.perch;
  if (e.stun || e.root) {
    if (e.animLock <= 0) setAnim(e, 'idle');
    return; // oboren: sad je lak plen
  }
  const h = nearest(s.hash[0], e.x, e.z, D.scare ?? 4, o => o.type === 'hero');
  if (P.state === 'rest') {
    if (h && P.alarm < 0) P.alarm = D.react ?? 0.6;
    if (P.alarm >= 0 && (P.alarm -= dt) <= 0) {
      const from = h || nearest(s.hash[0], e.x, e.z, 30, o => o.type === 'hero') || e;
      return takeOff(s, e, from);
    }
    if ((P.t -= dt) <= 0 && P.pts.length > 1) {
      // dosadi joj: preleti dalje i bez junaka u blizini
      return takeOff(s, e, e);
    }
    if (e.animLock <= 0) setAnim(e, 'idle');
    return;
  }
  // let ka tacki: brzina pada sa ranama i usporenjem
  const tp = P.pts[P.at];
  if (!tp) return;
  const dx = tp.x - e.x,
    dz = tp.z - e.z,
    l = Math.hypot(dx, dz);
  const sp = (D.speed ?? e.speed) * (1 - (D.tired ?? 0.5) * tired(e)) * (1 - e.slow) * dt;
  if (l <= sp) {
    e.x = tp.x;
    e.z = tp.z;
    P.state = 'rest';
    P.t = (D.rest ?? 3) * (1 + tired(e));
    P.alarm = -1;
    emit(s, { e: 'pulse', kind: 'perch', id: e.id, x: e.x, z: e.z });
  } else {
    e.x += (dx / l) * sp;
    e.z += (dz / l) * sp;
    e.face = Math.atan2(dz, dx);
  }
  if (e.animLock <= 0) setAnim(e, P.state === 'rest' ? 'idle' : 'walk');
}
