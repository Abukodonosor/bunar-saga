// Ponasanje neprijatelja, prizvanih saveznika i zgrada. Neprijatelji idu flow field-om ka bunaru, razmicu se
// preko hesa, napadaju junake u blizini (aggro) i bunar; letaci idu pravo. U areni jure junake.
import { setAnim, emit, damage, dist2, buffSum, tickStatuses, heal, kill, addStatus, armorMult } from './units.js';
import { nearest } from './hash.js';
import { fireProjectile } from './projectiles.js';
import { cast } from './heroes.js';
import { blockByWalls } from './walls.js';
import { abilityOn, tickBossPhases, tickBossArmor } from './bosses.js';
import { heavyStrike } from './kombo.js';
import { seekBuilding } from './buildings.js';

const inReach = (a, b, range) => {
  const r = range + (a.r || 0) + (b.r || 0);
  return dist2(a, b) <= r * r;
};

function step(s, u, dx, dz, dt) {
  const l = Math.hypot(dx, dz);
  if (l < 1e-6 || u.root || u.stun) return false;
  const sp = u.speed * (1 + buffSum(u, 'speed')) * (1 - u.slow) * dt;
  let nx = (dx / l) * sp,
    nz = (dz / l) * sp;
  u.face = Math.atan2(dz, dx);
  if (u.fly) {
    u.x += nx;
    u.z += nz;
  } else {
    // dinamicke prepreke (kule TD rezima) zaustavljaju neprijatelje samo kad ih mod postavi (s.enemyMask)
    const ox = u.x,
      oz = u.z,
      p = s.nav.move(u.x, u.z, nx, nz, u.r, u.side === 1 ? s.enemyMask || 0 : 0);
    u.x = p.x;
    u.z = p.z;
    blockByWalls(s, u, ox, oz); // zid magije: ne prolazi se, klizi se duz njega
    nx = u.x - ox;
    nz = u.z - oz;
  }
  const ar = s.areaRect;
  if (ar) {
    u.x = Math.min(ar[0] + ar[2] - 0.5, Math.max(ar[0] + 0.5, u.x));
    u.z = Math.min(ar[1] + ar[3] - 0.5, Math.max(ar[1] + 0.5, u.z));
  }
  return Math.abs(nx) + Math.abs(nz) > 1e-4;
}

function hitTarget(s, u, t) {
  if (u.type === 'enemy' && heavyStrike(s, u, t)) return; // kombo: najavljen tezak udarac elitnih
  const amt = u.dmg * (1 + buffSum(u, 'dmg'));
  u.atkT = u.atkCd / (1 + buffSum(u, 'atkSpeed'));
  u.face = Math.atan2(t.z - u.z, t.x - u.x);
  setAnim(u, 'attack', Math.min(0.5, u.atkT));
  const d = u.def || u;
  if (d.projectile || u.attack === 'ranged') {
    fireProjectile(s, u, t, amt, { kind: d.projectile || 'kugla', speed: 10, onHit: d.onHit || null });
    return;
  }
  if (u.miss && s.rng.next() < u.miss) return;
  const dealt = damage(s, u, t, amt);
  if (d.lifesteal && dealt > 0) heal(s, u, u, dealt * d.lifesteal);
  if (d.onHit && !t.dead) addStatus(s, t, d.onHit.status, d.onHit.dur ?? 2, d.onHit.value ?? 0, u);
}

function hitWell(s, u) {
  const w = s.well;
  u.atkT = u.atkCd;
  u.face = Math.atan2(w.z - u.z, w.x - u.x);
  setAnim(u, 'attack', Math.min(0.5, u.atkT));
  const amt = u.dmg * (1 + buffSum(u, 'dmg')) * (u.boss ? w.bossMult : 1) * armorMult(w.armor || 0);
  w.hp = Math.max(0, w.hp - amt);
  emit(s, { e: 'hit', id: w.id, x: w.x, z: w.z, n: Math.round(amt), src: u.id, well: true });
}

// Razmicanje: guranje od najvise 4 suseda iz hesa.
function separation(s, e) {
  let px = 0,
    pz = 0,
    k = 0;
  const rr = e.r * 2;
  s.hash[1].query(e.x, e.z, rr, (o, d2) => {
    if (o === e || o.fly !== e.fly || o.type !== 'enemy') return false;
    const d = Math.sqrt(d2) || 0.01;
    const f = (rr + o.r - d) / (rr + o.r);
    px += ((e.x - o.x) / d) * f;
    pz += ((e.z - o.z) / d) * f;
    return ++k >= 4;
  });
  return { px, pz };
}

function reacquire(s, e) {
  // mamac (taunt) uvek privlaci paznju ako je blizu
  let best = nearest(s.hash[0], e.x, e.z, e.aggroR, o => o.taunt);
  if (!best) best = nearest(s.hash[0], e.x, e.z, e.aggroR, null);
  e.aggro = best ? best.id : null;
}

export function tickEnemy(s, e, dt) {
  e.animT += dt;
  if (e.animLock > 0) e.animLock -= dt;
  if (e.dead) {
    e.deadT += dt;
    return;
  }
  tickStatuses(s, e, dt);
  if (e.dead) return;
  if (e.atkT > 0) e.atkT -= dt;
  const d = e.def;
  if (d.invulnerableWhile || e.immuneKey) tickBossArmor(s, e);
  if (e.boss || d.phases) tickBossPhases(s, e, dt, cast);
  // nepokretan pratilac (totem, kotao): ne hoda i ne napada, samo stoji dok ga ne razbiju
  if (d.behavior === 'still') {
    if (e.animLock <= 0) setAnim(e, 'idle');
    return;
  } // faze po zivotu ili vremenu (bosovi, retko i druga)
  if (e.dead) return;
  if (e.stun) {
    if (e.animLock <= 0) setAnim(e, 'idle');
    return;
  }
  // zamah pred odlozen udar (delay sa `hold`): stoji, ne napada i ne baca drugo dok udar ne padne
  if (e.holdT > 0) {
    e.holdT -= dt;
    if (e.animLock <= 0 && e.anim !== 'cast') setAnim(e, 'cast');
    return;
  }
  // magije cudovista: kad je protivnik u dometu (ili uvek, za lecenje i prizivanje)
  if (e.abilities.length && !e.silence)
    for (let i = 0; i < e.abilities.length; i++) {
      const ab = e.abilities[i];
      if (!abilityOn(e, ab)) continue; // magija druge faze bosa (cd ceka)
      if ((e.cds[i] -= dt) > 0) continue;
      const near = ab.when === 'always' || nearest(s.hash[0], e.x, e.z, ab.range ?? 6, null);
      if (!near) {
        e.cds[i] = 0.5;
        continue;
      }
      const r = cast(s, e, ab, null);
      e.cds[i] = r.ok ? ab.cd * e.cdMult : 0.5;
      if (e.dead) return;
    }

  let moved = false;
  if (e.behavior === 'flee') moved = flee(s, e, dt);
  else {
    if ((s.tick + e.id) % 6 === 0 || (e.aggro && !s.byId.get(e.aggro))) reacquire(s, e);
    let t = e.aggro ? s.byId.get(e.aggro) : null;
    if (t && (t.dead || t.area !== s.area || dist2(e, t) > (e.aggroR * 1.8) ** 2)) {
      t = null;
      e.aggro = null;
    }
    let dx = 0,
      dz = 0;
    if (t) {
      if (inReach(e, t, e.range)) {
        if (e.atkT <= 0) hitTarget(s, e, t);
      } else {
        dx = t.x - e.x;
        dz = t.z - e.z;
      }
    } else if (s.area === 'main' && s.well) {
      const w = s.well,
        b = s.outposts?.length || s.houses?.length ? seekBuilding(s, e) : null;
      if (b) {
        // zgrada uz stazu (predstraza, kuca sela): prilazi; udarac zadaje castle.afterEnemyMove kad je u dometu
        dx = b.x - e.x;
        dz = b.z - e.z;
      } else if (inReach(e, w, e.range)) {
        if (e.atkT <= 0) hitWell(s, e);
      } else if (e.fly && !e.td) {
        dx = w.x - e.x;
        dz = w.z - e.z;
      } else {
        // cudoviste sa svojom rutom (TD talas) pita kuku za smer; ostali idu flow field-om bunara
        const v = (e.td && s.hooks.steer?.(s, e)) || s.nav.dirToWell(s.field, e.x, e.z);
        dx = v.x;
        dz = v.z;
        // stop: stoji i rusi kulu koja zatvara put (td-path.js)
        if (!v.stop && dx === 0 && dz === 0) {
          dx = w.x - e.x;
          dz = w.z - e.z;
        }
      }
    }
    if (dx !== 0 || dz !== 0) {
      const l = Math.hypot(dx, dz);
      const sep = separation(s, e);
      moved = step(s, e, dx / l + sep.px * 0.8, dz / l + sep.pz * 0.8, dt);
    }
  }
  if (e.animLock <= 0) setAnim(e, moved ? 'walk' : 'idle');
}

// Ptica (i slicni): bezi od najblizeg junaka, inace luta po areni.
function flee(s, e, dt) {
  const h = nearest(s.hash[0], e.x, e.z, 7, null);
  let dx, dz;
  if (h) {
    dx = e.x - h.x;
    dz = e.z - h.z;
  } else {
    e.wanderT -= dt;
    if (e.wanderT <= 0 || !e.wander) {
      const ar = s.areaRect || [0, 0, s.w, s.h];
      e.wander = { x: ar[0] + 1 + s.rng.next() * (ar[2] - 2), z: ar[1] + 1 + s.rng.next() * (ar[3] - 2) };
      e.wanderT = 3;
    }
    dx = e.wander.x - e.x;
    dz = e.wander.z - e.z;
    if (dx * dx + dz * dz < 0.5) return false;
  }
  const moved = step(s, e, dx, dz, dt);
  if (!moved && h) {
    // stisnut uz zid: beg u stranu
    const sx = -dz,
      sz = dx;
    return step(s, e, sx, sz, dt);
  }
  return moved;
}

export function tickSummon(s, m, dt) {
  m.animT += dt;
  if (m.animLock > 0) m.animLock -= dt;
  if (m.dead) {
    m.deadT += dt;
    return;
  }
  tickStatuses(s, m, dt);
  if (m.dead) return;
  if ((m.life -= dt) <= 0) {
    kill(s, m, null);
    return;
  }
  if (m.atkT > 0) m.atkT -= dt;
  let moved = false;
  if (m.dmg > 0 && !m.stun) {
    const t = nearest(s.hash[1], m.x, m.z, m.range + m.r + (m.speed > 0 ? 5 : 0), null);
    if (t) {
      if (inReach(m, t, m.range)) {
        if (m.atkT <= 0) hitTarget(s, m, t);
      } else moved = step(s, m, t.x - m.x, t.z - m.z, dt);
    } else {
      const lead = m.home || m.owner; // prizvani TD kule cuvaju kulu, ostali prate junaka
      if (lead && !lead.dead && m.speed > 0 && dist2(m, lead) > 9) moved = step(s, m, lead.x - m.x, lead.z - m.z, dt);
    }
  }
  if (m.animLock <= 0) setAnim(m, moved ? 'walk' : 'idle');
}

export function tickStructure(s, st, dt) {
  st.animT += dt;
  if (st.animLock > 0) st.animLock -= dt;
  if (st.dead) {
    st.deadT += dt;
    return;
  }
  tickStatuses(s, st, dt);
  if (!(st.dmg > 0) || st.range <= 0) return;
  if (st.atkT > 0) {
    st.atkT -= dt;
    return;
  }
  const t = nearest(s.hash[0], st.x, st.z, st.range, o => o.type === 'hero');
  if (!t) return;
  st.atkT = st.atkCd;
  setAnim(st, 'attack', 0.4);
  fireProjectile(s, st, t, st.dmg, { kind: 'led', speed: 12, onHit: st.status });
}

// Bunar se brani sam (podatak moda: well.dmg/range/atkCd); steta ne raste, pa jake horde ipak probiju.
export function tickWell(s, dt) {
  const w = s.well;
  if (!(w.dmg > 0) || s.area !== 'main') return;
  if ((w.atkT -= dt) > 0) return;
  const t = nearest(s.hash[1], w.x, w.z, w.range, o => o.type === 'enemy');
  if (!t) return;
  w.atkT = w.atkCd;
  fireProjectile(s, w, t, w.dmg, { kind: 'kap', speed: 16 });
}
