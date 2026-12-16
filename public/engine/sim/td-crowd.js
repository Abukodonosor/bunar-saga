// Lutalice (TD mod, docs/TD-REDIZAJN.md odeljak 2.0): cudoviste napusta koridor SAMO kad je u njemu guzva, i tada ide
// slobodnim najkracim putem (bez koridora, td-route.js) do sledece kontrolne tacke i dalje po ruti. CISTO i
// deterministicki (s.rng, stalan redosled s.enemies).
// - Guzva: ispred njega (do CROWD.r polja, u smeru kretanja) bar CROWD.n cudovista koja idu sporije od CROWD.slow
//   svoje pune brzine, ili ono samo stoji duze od CROWD.wait s.
// - Sansa po sekundi raste sa guzvom (najvise CROWD.maxP); najvise CROWD.cap zivih cudovista talasa je lutalica u
//   istom trenutku. Bosovi, super-cudovista, letaci i vrste sa `stray: false` nikad.
import { emit } from './units.js';

export const CROWD = Object.freeze({ r: 5, n: 8, slow: 0.5, wait: 2, maxP: 0.25, perMob: 0.04, cap: 0.15, every: 0.5 });

const can = e => !e.dead && e.td && !e.fly && !e.boss && !e.super && e.def?.stray !== false && e.area === 'main';

// Zove se svakog koraka; radi na svakih CROWD.every s igre. Vraca broj novih lutalica (za testove).
export function crowdTick(s, dt) {
  const T = s.td;
  T.crowdT = (T.crowdT ?? 0) + dt;
  if (T.crowdT < CROWD.every) return 0;
  const step = T.crowdT;
  T.crowdT = 0;
  const mobs = s.enemies.filter(e => !e.dead && e.td && !e.fly && e.area === 'main');
  // brzina od proslog merenja (deo pune brzine) i koliko dugo stoji
  for (const e of mobs) {
    const st = e.td,
      moved = st.mx === undefined ? Infinity : Math.hypot(e.x - st.mx, e.z - st.mz);
    st.mx = e.x;
    st.mz = e.z;
    st.pace = Number.isFinite(moved) ? Math.min(1, moved / Math.max(0.01, (e.speed || 1) * step)) : 1;
    st.waitT = st.pace < 0.2 && !st.hit ? (st.waitT ?? 0) + step : 0;
  }
  let room = Math.floor(CROWD.cap * mobs.length) - mobs.filter(e => e.td.stray).length;
  let fresh = 0;
  for (const e of mobs) {
    if (room <= 0) break;
    if (e.td.stray || !can(e) || !e.td.path) continue;
    const dx = e.td.dx ?? 0,
      dz = e.td.dz ?? 0;
    let n = 0;
    for (const o of mobs) {
      if (o === e) continue;
      const ox = o.x - e.x,
        oz = o.z - e.z;
      if (ox * ox + oz * oz > CROWD.r * CROWD.r || ox * dx + oz * dz <= 0) continue;
      if (o.td.pace < CROWD.slow) n++;
    }
    const level = Math.max(n - CROWD.n + 1, e.td.waitT > CROWD.wait ? 1 : 0);
    if (level <= 0) continue;
    const p = Math.min(CROWD.maxP, CROWD.perMob * level) * step;
    if (s.rng.next() >= p) continue;
    e.td.stray = true;
    e.td.path = null; // slobodan put od sledeceg koraka
    room--;
    fresh++;
    // jedna najava po talasu
    T.strayWave ??= new Set();
    if (!T.strayWave.has(e.td.wave)) {
      T.strayWave.add(e.td.wave);
      emit(s, {
        e: 'maze',
        kind: 'strays',
        wave: e.td.wave,
        lane: T.lanes[e.td.lane]?.lane.id ?? null,
        x: e.x,
        z: e.z,
      });
    }
  }
  return fresh;
}

export const strayCount = s => s.enemies.filter(e => !e.dead && e.td?.stray).length;
