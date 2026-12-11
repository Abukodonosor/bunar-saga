// Zamak oko bunara (docs/ENGINE.md 7.10, PLAN-HERO-SIEGE 12): kapije (map.castle.gates) i nase odbrambene kule
// (map.towers). Obe su odbrana tima: imaju zivot, neprijatelji ih napadaju, junak ih popravlja zlatom (kanalisanje),
// srusene se podizu kad u blizini nema neprijatelja; kule same gadjaju i unapredjuju se (nivoi iz `mode.castle.tower`).
// Ziva kapija ne pusta neprijatelje (ni preko nav.setBlock, ni u simulaciji: ko udje u krug kapije vraca se nazad i
// ruši je); junaci prolaze. Letaci prelecu zidine. Sve brojke: `mode.castle`, mnozioci tezine `gateHp`, `repairCost`.
import { emit, setAnim, armorMult, buffSum } from './units.js';
import { nearest } from './hash.js';
import { fireProjectile } from './projectiles.js';
import { channelBroken } from './recall.js';
import { fail } from './shop.js';
import { realSec } from './tempo.js';

const OK = { ok: true };
export const ENEMY_MASK = 1 << 1; // nav.setBlock maska: bit strane koju blok zaustavlja (1 = zlo)
const cfg = s => s.mode.castle || {};
const reachR = s => cfg(s).reach ?? 3.5;
const cost = (s, c) => Math.round((c || 0) * (s.mods.repairCost ?? 1));

function cellsOf(g) {
  const out = [];
  for (let z = Math.floor(g.z - g.r); z <= Math.floor(g.z + g.r); z++)
    for (let x = Math.floor(g.x - g.r); x <= Math.floor(g.x + g.r); x++)
      if ((x + 0.5 - g.x) ** 2 + (z + 0.5 - g.z) ** 2 <= g.r * g.r) out.push([x, z]);
  return out;
}

const block = (s, g) => s.nav.setBlock?.(g.id, cellsOf(g), ENEMY_MASK);
const unblock = (s, g) => s.nav.clearBlock?.(g.id);

function towerStats(s, L) {
  const lv = cfg(s).tower?.levels || [];
  return lv[Math.min(lv.length, Math.max(1, L)) - 1] || {};
}

function base(s, extra) {
  return {
    uid: s.nextId++,
    side: 0,
    type: 'defense',
    area: 'main',
    dead: false,
    broken: false,
    statuses: [],
    buffs: [],
    anim: 'idle',
    animT: 0,
    atkT: 0,
    hitT: 0,
    ...extra,
  };
}

export function initCastle(s) {
  s.gates = [];
  s.towers = [];
  s.defenses = [];
  const C = cfg(s),
    hpM = s.mods.gateHp ?? 1;
  // mod sme da iskljuci kapije i kule zamka (TD rezim: odbrana su kule igraca), mapa ostaje ista
  for (const g of C.gates === false ? [] : s.map.castle?.gates || []) {
    const hp = (C.gate?.hp ?? 5000) * hpM;
    const d = base(s, {
      id: g.id,
      kind: 'gate',
      model: C.gate?.model || 'gate',
      x: g.x,
      z: g.z,
      r: (g.w ?? 3) / 2,
      rot: g.rot ?? 0,
      lane: g.lane ?? null,
      hp,
      maxHp: hp,
      armor: C.gate?.armor ?? 0,
    });
    s.gates.push(d);
    block(s, d);
  }
  for (const t of C.towers === false ? [] : s.map.towers || []) {
    const st = towerStats(s, 1);
    const d = base(s, { id: t.id, kind: 'tower', wall: t.wall ?? null, x: t.x, z: t.z, r: 0.9, level: 1 });
    setLevel(s, d, 1, true);
    d.hp = d.maxHp;
    d.armor = st.armor ?? 0;
    s.towers.push(d);
  }
  s.defenses = [...s.gates, ...s.towers];
}

function setLevel(s, d, L, fresh = false) {
  const st = towerStats(s, L),
    frac = fresh ? 1 : d.hp / d.maxHp;
  d.level = L;
  d.maxHp = (st.hp ?? 2000) * (s.mods.gateHp ?? 1);
  if (!d.broken) d.hp = frac * d.maxHp;
  d.dmg = st.dmg ?? 40;
  d.range = st.range ?? 7;
  d.atkCd = st.atkCd ?? 1;
  d.armor = st.armor ?? d.armor ?? 0;
  d.model = `${cfg(s).tower?.model || 'tower'}-${L}`;
}

const findDef = (s, cmd) =>
  cmd.gate !== undefined
    ? s.gates.find(g => g.id === cmd.gate)
    : cmd.tower !== undefined
      ? s.towers.find(t => t.id === cmd.tower)
      : null;

const near = (s, h, d) => (h.x - d.x) ** 2 + (h.z - d.z) ** 2 <= (reachR(s) + (d.r || 0)) ** 2;

function enemiesNear(s, d, r) {
  return s.enemies.some(e => !e.dead && e.area === 'main' && !e.camp && (e.x - d.x) ** 2 + (e.z - d.z) ** 2 < r * r);
}

// Sta bi popravka sada kostala (null = nista da se popravi), za dugme na telefonu.
export function repairCost(s, d) {
  if (d.broken) return cost(s, cfg(s).rebuild?.cost ?? 250);
  if (d.hp >= d.maxHp - 0.5) return null;
  return cost(s, cfg(s).repair?.cost ?? 120);
}

export function upgradeCost(s, d) {
  if (d.kind !== 'tower' || d.broken) return null;
  const next = (cfg(s).tower?.levels || [])[d.level];
  return next ? cost(s, next.cost ?? 0) : null;
}

// repair { gate } ili { tower }: junak u blizini, zlato; popravka traje `repair.dur` s (kanalisanje, prekida ga
// steta ili palica). Srusena odbrana se podize (`rebuild`) samo kad u krugu `safeR` nema neprijatelja.
export function repair(s, h, cmd) {
  const d = findDef(s, cmd);
  if (!d) return fail('unknownDefense');
  if (h.dead) return fail('dead');
  if (s.area !== 'main') return fail('inArena');
  if (!near(s, h, d)) return fail('farFromDefense');
  if (d.repairBy) return fail('busy');
  const c = repairCost(s, d);
  if (c === null) return fail('fullHp');
  const R = d.broken ? cfg(s).rebuild || {} : cfg(s).repair || {};
  if (d.broken && enemiesNear(s, d, R.safeR ?? 7)) return fail('enemiesNear');
  if (h.gold < c) return fail('noGold');
  h.gold -= c;
  h.recall = null;
  const dur = R.dur ?? (d.broken ? 6 : 4);
  h.job = {
    def: d,
    t: dur,
    dur,
    rate: ((R.pct ?? 0.5) * d.maxHp) / dur,
    rebuild: d.broken,
    x: h.x,
    z: h.z,
    hp: h.hp + (h.shield || 0),
  };
  d.repairBy = h.id;
  if (d.broken) d.hp = 0;
  setAnim(h, 'cast', 0.4);
  emit(s, { e: d.kind, id: d.id, phase: d.broken ? 'rebuild' : 'repair', hero: h.id, x: d.x, z: d.z, t: dur });
  return OK;
}

export function upgradeTower(s, h, cmd) {
  const d = cmd.tower !== undefined ? s.towers.find(t => t.id === cmd.tower) : null;
  if (!d) return fail('unknownDefense');
  if (h.dead) return fail('dead');
  if (s.area !== 'main') return fail('inArena');
  if (!near(s, h, d)) return fail('farFromDefense');
  if (d.broken) return fail('broken');
  const c = upgradeCost(s, d);
  if (c === null) return fail('maxLevel');
  if (h.gold < c) return fail('noGold');
  h.gold -= c;
  setLevel(s, d, d.level + 1);
  emit(s, { e: 'tower', id: d.id, phase: 'upgraded', level: d.level, model: d.model, x: d.x, z: d.z });
  return OK;
}

function stopJob(s, h, done) {
  const j = h.job,
    d = j.def;
  h.job = null;
  d.repairBy = null;
  if (done && j.rebuild) {
    d.broken = false;
    d.dead = false;
    if (d.kind === 'gate') block(s, d);
  }
  if (!done && j.rebuild) d.hp = 0;
  emit(s, { e: d.kind, id: d.id, phase: done ? 'repaired' : 'cancel', hero: h.id, x: d.x, z: d.z });
}

// Posle tickHero: popravka tece dok junak stoji pored odbrane.
export function tickJob(s, h, dt) {
  const j = h.job;
  if (!j) return;
  const d = j.def;
  const unsafe = j.rebuild && enemiesNear(s, d, (cfg(s).rebuild?.safeR ?? 7) * 0.6);
  if (channelBroken(h, j) || s.area !== 'main' || (d.broken && !j.rebuild) || unsafe) return stopJob(s, h, false);
  h.x = j.x;
  h.z = j.z;
  j.hp = Math.max(j.hp, h.hp + (h.shield || 0));
  d.hp = Math.min(d.maxHp, d.hp + j.rate * dt);
  if ((j.t -= dt) <= 0) stopJob(s, h, true);
}

// Steta od neprijatelja (odbrana nije u hesevima, pa je ne pogadjaju magije tima).
export function hitDefense(s, d, amount, src) {
  if (d.broken || !(amount > 0)) return 0;
  const amt = Math.min(d.hp, amount * armorMult(d.armor || 0));
  d.hp -= amt;
  if (d.hitT <= 0) {
    d.hitT = 0.5; // dogadjaj najvise dva puta u sekundi po odbrani
    emit(s, { e: d.kind, id: d.id, phase: 'hit', hp: Math.round((d.hp / d.maxHp) * 100) / 100, src: src?.id ?? 0 });
  }
  if (d.hp <= 0.001) {
    d.hp = 0;
    d.broken = true;
    d.dead = true;
    if (d.kind === 'gate') unblock(s, d);
    for (const h of s.heroes) if (h.job && h.job.def === d && !h.job.rebuild) stopJob(s, h, false);
    emit(s, { e: d.kind, id: d.id, phase: 'broken', x: d.x, z: d.z });
  }
  return amt;
}

function attackDefense(s, e, d) {
  e.atkT = e.atkCd / (1 + buffSum(e, 'atkSpeed'));
  e.face = Math.atan2(d.z - e.z, d.x - e.x);
  setAnim(e, 'attack', Math.min(0.5, e.atkT));
  hitDefense(s, d, e.dmg * (1 + buffSum(e, 'dmg')) * (e.boss ? (s.well.bossMult ?? 1) : 1), e);
}

function nearestDefense(s, e, r) {
  let best = null,
    bd = Infinity;
  for (const d of s.defenses) {
    if (d.broken) continue;
    const rr = r + d.r,
      d2 = (d.x - e.x) ** 2 + (d.z - e.z) ** 2;
    if (d2 <= rr * rr && d2 < bd) ((bd = d2), (best = d));
  }
  return best;
}

// Posle tickEnemy na glavnom bojistu: ziva kapija ne pusta, a neprijatelj bez junaka za metu rusi odbranu pred sobom.
export function afterEnemyMove(s, e, px, pz) {
  if (e.dead || e.fly || e.area !== 'main' || !s.defenses.length) return;
  let blocked = null;
  for (const g of s.gates) {
    if (g.broken) continue;
    const rr = (g.r + e.r) ** 2;
    if ((e.x - g.x) ** 2 + (e.z - g.z) ** 2 < rr && (px - g.x) ** 2 + (pz - g.z) ** 2 >= rr - 1e-6) {
      e.x = px;
      e.z = pz;
      blocked = g;
      break;
    }
  }
  if (e.aggro && !blocked) return;
  const t = blocked || nearestDefense(s, e, e.range + e.r + 0.2);
  if (!t) return;
  e.x = px;
  e.z = pz;
  if (e.atkT <= 0 && !e.stun) attackDefense(s, e, t);
  else if (e.animLock <= 0) setAnim(e, 'idle');
}

// Odbrana: kule gadjaju najblizeg neprijatelja, brojaci dogadjaja.
export function tickCastle(s, dt) {
  if (!s.defenses.length) return;
  for (const d of s.defenses) {
    d.animT += dt;
    if (d.hitT > 0) d.hitT -= dt;
  }
  if (s.area !== 'main') return;
  const T = cfg(s).tower || {};
  for (const d of s.towers) {
    if (d.broken) continue;
    if ((d.atkT -= dt) > 0) continue;
    const t = nearest(s.hash[1], d.x, d.z, d.range, o => o.type === 'enemy');
    if (!t) continue;
    d.atkT = d.atkCd;
    setAnim(d, 'attack', 0.3);
    fireProjectile(s, d, t, d.dmg, { kind: T.projectile || 'strela', speed: 16 });
  }
}

export function defensesView(s, h) {
  const one = d => ({
    id: d.id,
    kind: d.kind,
    hp: Math.round((d.hp / d.maxHp) * 100) / 100,
    broken: d.broken,
    level: d.level ?? 0,
    near: !h.dead && s.area === 'main' && near(s, h, d),
    repairing: !!d.repairBy,
    repairCost: repairCost(s, d),
    upgradeCost: upgradeCost(s, d),
  });
  return { gates: s.gates.map(one), towers: s.towers.map(one) };
}

export function jobView(s, h) {
  const j = h.job;
  return j
    ? { id: j.def.id, kind: j.def.kind, t: Math.round(realSec(j.t) * 10) / 10, dur: realSec(j.dur), rebuild: j.rebuild }
    : null;
}

export const minimapDefenses = (s, q) => ({
  gates: s.gates.map(g => [...q(g.x, g.z), g.broken ? 0 : 1]),
  towers: s.towers.map(t => [...q(t.x, t.z), t.broken ? 0 : t.level]),
});
