// Opsti efekti magija. Magija iz podataka je samo niz efekata; ovde nema nijednog konkretnog junaka.
// ctx: { caster, side, level, power, mult, rmult, tags, origin, dir, point, target, area }
// - origin: odakle magija krece (junak), point: tacka cilja, dir: jedinicni smer, target: izabrana jedinica
// - power: Mudrost (snaga magija), mult/rmult: pojacanja preobrazaja (snaga / poluprecnik)
import { addStatus, hasStatus, removeStatus, damage, heal, kill, emit, dist2, rebuild } from './units.js';
import { spawnSummon, spawnEnemy } from './spawn.js';

export const EFFECT_TYPES = [
  'damage',
  'status',
  'heal',
  'shield',
  'buff',
  'dash',
  'blink',
  'pull',
  'knock',
  'chain',
  'summon',
  'zone',
  'barrage',
  'execute',
  'drain',
];
export const SHAPES = ['circle', 'line', 'cone', 'self', 'allies', 'target'];

// Broj iz podataka: obican broj ili { base, perLevel } po nivou junaka.
export function num(v, level = 1) {
  if (typeof v === 'number') return v;
  if (v && typeof v === 'object') return (v.base || 0) + (v.perLevel || 0) * (level - 1);
  return 0;
}

const alive = u => !u.dead;

// Jedinice u obliku efekta. foe = protivnicka strana od bacaca.
export function select(s, ctx, eff, foe) {
  if (s.dirty) rebuild(s); // posle guranja/skoka hes mora da zna nove polozaje
  const hash = s.hash[foe ? 1 - ctx.side : ctx.side];
  const shape = eff.shape || (foe ? 'circle' : 'self');
  const out = [];
  const L = ctx.level,
    o = ctx.origin;
  switch (shape) {
    case 'self':
      if (!foe && alive(ctx.caster)) out.push(ctx.caster);
      return out;
    case 'target': {
      const t = ctx.target;
      if (t && !t.dead && (t.side === ctx.side) !== foe) out.push(t);
      return out;
    }
    case 'circle': {
      const c = eff.at === 'self' ? o : ctx.point || o;
      hash.query(c.x, c.z, num(eff.radius ?? 2, L) * ctx.rmult, e => {
        out.push(e);
      });
      return out;
    }
    case 'allies': {
      const r = eff.radius === undefined ? 60 : num(eff.radius, L) * ctx.rmult;
      hash.query(o.x, o.z, r, e => {
        out.push(e);
      });
      return out;
    }
    case 'line': {
      const len = num(eff.length ?? 6, L) * ctx.rmult,
        w = num(eff.width ?? 1.2, L) * ctx.rmult,
        d = ctx.dir;
      hash.query(o.x + (d.x * len) / 2, o.z + (d.z * len) / 2, len / 2 + w, e => {
        const px = e.x - o.x,
          pz = e.z - o.z,
          along = px * d.x + pz * d.z,
          side = Math.abs(px * d.z - pz * d.x);
        if (along >= -0.5 && along <= len + (e.r || 0) && side <= w / 2 + (e.r || 0)) out.push(e);
      });
      return out;
    }
    case 'cone': {
      const r = num(eff.radius ?? 3, L) * ctx.rmult,
        cos = Math.cos((((eff.angle ?? 90) / 2) * Math.PI) / 180),
        d = ctx.dir;
      hash.query(o.x, o.z, r, (e, d2) => {
        if (d2 < 0.36) return out.push(e) && false; // tik uz bacaca uvek pogadja
        const len = Math.sqrt(d2);
        if (((e.x - o.x) * d.x + (e.z - o.z) * d.z) / len >= cos) out.push(e);
      });
      return out;
    }
  }
  return out;
}

// Kombinacije: status na meti + oznaka (tag) magije => bonus. Vraca { mult, rules } za pogodak.
function comboFor(s, ctx, t) {
  let mult = 1,
    rules = null;
  if (ctx.noCombo || !ctx.tags.length || !t.statuses.length) return { mult, rules };
  for (const r of s.combos)
    if (ctx.tags.includes(r.tag) && hasStatus(t, r.status)) {
      mult *= r.bonus.mult || 1;
      (rules ||= []).push(r);
    }
  return { mult, rules };
}

function hit(s, ctx, t, amount) {
  const { mult, rules } = comboFor(s, ctx, t);
  const dealt = damage(s, ctx.caster, t, amount * mult, { combo: rules ? rules[0].idx + 1 : 0 });
  if (rules)
    for (const r of rules) {
      emit(s, { e: 'combo', id: t.id, x: t.x, z: t.z, status: r.status, tag: r.tag });
      if (r.bonus.effect) run(s, { ...ctx, target: t, point: { x: t.x, z: t.z }, noCombo: true }, r.bonus.effect);
      if (r.bonus.consume) removeStatus(s, t, r.status);
    }
  return { dealt, rules };
}

const amountOf = (ctx, eff) =>
  num(eff.amount, ctx.level) * ctx.power * ctx.mult + (eff.atk || 0) * (ctx.caster.dmg || 0) * ctx.mult;

function moveUnit(s, u, dx, dz) {
  s.dirty = true;
  if (u.fly || u.type === 'structure') {
    if (u.type === 'structure') return;
    u.x = Math.min(s.w - 0.5, Math.max(0.5, u.x + dx));
    u.z = Math.min(s.h - 0.5, Math.max(0.5, u.z + dz));
    return;
  }
  const p = s.nav.move(u.x, u.z, dx, dz, u.r || 0.4);
  u.x = p.x;
  u.z = p.z;
}

const immovable = u => u.boss || u.type === 'structure' || u.heavy;

function center(ctx, eff) {
  return eff.to === 'point' && ctx.point ? ctx.point : ctx.origin;
}

const RUN = {
  damage(s, ctx, eff) {
    const a = amountOf(ctx, eff);
    for (const t of select(s, ctx, eff, true)) hit(s, ctx, t, a);
  },
  status(s, ctx, eff) {
    const dur = num(eff.dur ?? 1, ctx.level);
    const v = eff.value === undefined ? 0 : num(eff.value, ctx.level) * (eff.scale === false ? 1 : ctx.power);
    for (const t of select(s, ctx, eff, !eff.ally)) addStatus(s, t, eff.status, dur, v, ctx.caster);
  },
  heal(s, ctx, eff) {
    const a = amountOf(ctx, eff);
    for (const t of select(s, ctx, eff, false)) heal(s, ctx.caster, t, a + (eff.pct || 0) * t.maxHp);
    if (eff.well && ctx.side === 0 && s.well) {
      const w = s.well,
        before = w.hp;
      w.hp = Math.min(w.maxHp, w.hp + a * (eff.well === true ? 1 : eff.well) * (s.mods.heal ?? 1));
      if (w.hp > before) emit(s, { e: 'heal', id: w.id, x: w.x, z: w.z, n: Math.round(w.hp - before), well: true });
    }
  },
  shield(s, ctx, eff) {
    const a = amountOf(ctx, eff),
      dur = num(eff.dur ?? 4, ctx.level);
    for (const t of select(s, ctx, eff, false)) {
      t.shield = Math.max(t.shield || 0, a);
      t.shieldT = dur;
    }
  },
  buff(s, ctx, eff) {
    const v = num(eff.value, ctx.level) * ctx.mult,
      dur = num(eff.dur ?? 4, ctx.level);
    for (const t of select(s, ctx, eff, false)) {
      const cur = t.buffs.find(b => b.stat === eff.stat && b.src === ctx.ability);
      if (cur) {
        cur.v = Math.max(cur.v, v);
        cur.t = Math.max(cur.t, dur);
      } else t.buffs.push({ stat: eff.stat, v, t: dur, src: ctx.ability });
    }
  },
  dash(s, ctx, eff) {
    const u = ctx.caster;
    if (u.root || u.stun) return;
    const total = num(eff.dist ?? 5, ctx.level) * ctx.rmult,
      from = { x: u.x, z: u.z };
    for (let d = 0; d < total - 1e-6; d += 0.25) {
      const st = Math.min(0.25, total - d);
      moveUnit(s, u, ctx.dir.x * st, ctx.dir.z * st);
    }
    ctx.origin = { x: u.x, z: u.z };
    ctx.point = ctx.origin;
    s.dirty = true;
    emit(s, { e: 'pulse', kind: 'dash', id: u.id, x: from.x, z: from.z, tx: u.x, tz: u.z });
  },
  blink(s, ctx, eff) {
    const u = ctx.caster;
    if (u.root || u.stun) return;
    const max = num(eff.dist ?? 6, ctx.level) * ctx.rmult;
    let tx, tz;
    if (eff.behind && ctx.target && !ctx.target.dead) {
      const t = ctx.target,
        l = Math.hypot(t.x - u.x, t.z - u.z) || 1;
      tx = t.x + ((t.x - u.x) / l) * ((t.r || 0.4) + 0.8);
      tz = t.z + ((t.z - u.z) / l) * ((t.r || 0.4) + 0.8);
    } else {
      const p = ctx.point && ctx.point !== ctx.origin ? ctx.point : null;
      const l = p ? Math.min(max, Math.hypot(p.x - u.x, p.z - u.z)) : max;
      tx = u.x + ctx.dir.x * l;
      tz = u.z + ctx.dir.z * l;
    }
    // ako je cilj u steni, vrati se ka bacacu dok ne nadje zemlju
    const sx = u.x,
      sz = u.z;
    for (let k = 0; k <= 10; k++) {
      const x = tx + (sx - tx) * (k / 10),
        z = tz + (sz - tz) * (k / 10);
      if (x > 0 && z > 0 && x < s.w && z < s.h && s.nav.walkable(x, z)) {
        u.x = x;
        u.z = z;
        break;
      }
    }
    ctx.origin = { x: u.x, z: u.z };
    ctx.point = ctx.origin;
    s.dirty = true;
    emit(s, { e: 'pulse', kind: 'blink', id: u.id, x: sx, z: sz, tx: u.x, tz: u.z });
  },
  pull(s, ctx, eff) {
    const c = center(ctx, eff),
      dist = num(eff.dist ?? 4, ctx.level) * ctx.rmult;
    for (const t of select(s, ctx, eff, true)) {
      if (immovable(t)) continue;
      const dx = c.x - t.x,
        dz = c.z - t.z,
        l = Math.hypot(dx, dz);
      const m = Math.min(dist, Math.max(0, l - 1));
      if (m > 0) moveUnit(s, t, (dx / l) * m, (dz / l) * m);
      if (eff.status) addStatus(s, t, eff.status, num(eff.dur ?? 2, ctx.level), 0, ctx.caster);
    }
  },
  knock(s, ctx, eff) {
    const c = center(ctx, eff),
      dist = num(eff.dist ?? 2, ctx.level) * ctx.rmult;
    for (const t of select(s, ctx, eff, true)) {
      if (immovable(t)) continue;
      let dx = t.x - c.x,
        dz = t.z - c.z,
        l = Math.hypot(dx, dz);
      if (l < 1e-3) {
        dx = ctx.dir.x;
        dz = ctx.dir.z;
        l = 1;
      }
      moveUnit(s, t, (dx / l) * dist, (dz / l) * dist);
      if (eff.status) addStatus(s, t, eff.status, num(eff.dur ?? 1, ctx.level), 0, ctx.caster);
    }
  },
  chain(s, ctx, eff) {
    const foes = s.hash[1 - ctx.side];
    let range = num(eff.range ?? 4, ctx.level) * ctx.rmult,
      jumps = num(eff.jumps ?? 3, ctx.level);
    const maxJumps = jumps * 3,
      falloff = eff.falloff ?? 0.85,
      a = amountOf(ctx, eff),
      from = ctx.point || ctx.origin,
      done = new Set();
    let cur = ctx.target && !ctx.target.dead && ctx.target.side !== ctx.side ? ctx.target : null;
    if (!cur) cur = nearestIn(foes, from.x, from.z, range, done);
    const pts = [[round1(ctx.origin.x), round1(ctx.origin.z)]];
    for (let i = 0; cur && i <= jumps; i++) {
      done.add(cur);
      pts.push([round1(cur.x), round1(cur.z)]);
      const { rules } = hit(s, ctx, cur, a * falloff ** i);
      if (rules)
        for (const r of rules) {
          if (r.bonus.jumps) jumps = Math.min(maxJumps, jumps + r.bonus.jumps);
          if (r.bonus.range) range *= r.bonus.range;
        }
      if (eff.status) addStatus(s, cur, eff.status, num(eff.dur ?? 3, ctx.level), 0, ctx.caster);
      cur = nearestIn(foes, cur.x, cur.z, range, done);
    }
    if (pts.length > 1) emit(s, { e: 'chain', id: ctx.caster.id, pts, tags: ctx.tags });
  },
  summon(s, ctx, eff) {
    const n = Math.max(1, Math.round(num(eff.count ?? 1, ctx.level))),
      c = eff.at === 'point' && ctx.point ? ctx.point : ctx.origin;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + s.rng.next() * 0.5,
        rr = n > 1 ? 1.2 : 0.8;
      const x = c.x + Math.cos(ang) * rr,
        z = c.z + Math.sin(ang) * rr;
      const p = s.nav.walkable(x, z) ? { x, z } : { x: c.x, z: c.z };
      if (eff.monster) spawnEnemy(s, eff.monster, p.x, p.z, { area: ctx.area, aggroR: 30, summoned: true });
      else if (eff.unit) spawnSummon(s, ctx, eff.unit, p.x, p.z);
    }
  },
  zone(s, ctx, eff) {
    const c = eff.at === 'self' ? ctx.origin : ctx.point || ctx.origin;
    addZone(s, ctx, eff, c, {
      r: num(eff.radius ?? 3, ctx.level) * ctx.rmult,
      t: num(eff.dur ?? 5, ctx.level),
      tick: eff.tick ?? 0.5,
    });
  },
  barrage(s, ctx, eff) {
    const c = eff.at === 'self' ? ctx.origin : ctx.point || ctx.origin;
    const count = Math.round(num(eff.count ?? 8, ctx.level)),
      every = eff.interval ?? 0.2;
    addZone(s, ctx, eff, c, {
      r: num(eff.spread ?? 4, ctx.level) * ctx.rmult,
      t: count * every + 0.01,
      tick: every,
      strikes: count,
      strikeR: num(eff.radius ?? 1.5, ctx.level) * ctx.rmult,
    });
  },
  execute(s, ctx, eff) {
    const thr = num(eff.threshold ?? 0, ctx.level) * ctx.power;
    for (const t of select(s, ctx, { shape: 'target', ...eff }, true)) {
      if (!t.boss && t.type !== 'structure' && t.hp <= thr + (eff.pct || 0) * t.maxHp) {
        emit(s, { e: 'pulse', kind: 'execute', id: t.id, x: t.x, z: t.z });
        kill(s, t, ctx.caster);
        ctx.executed = (ctx.executed || 0) + 1;
      } else if (eff.amount !== undefined) hit(s, ctx, t, amountOf(ctx, eff));
    }
  },
  drain(s, ctx, eff) {
    const u = ctx.caster,
      cost = Math.max(0, Math.min(u.hp - 1, u.hp * (eff.cost ?? 0.1)));
    u.hp -= cost;
    const a = cost * (eff.ratio ?? 2) * ctx.power * ctx.mult + amountOf(ctx, eff);
    emit(s, { e: 'pulse', kind: 'drain', id: u.id, x: u.x, z: u.z, n: Math.round(cost) });
    for (const t of select(s, ctx, eff, true)) hit(s, ctx, t, a);
  },
};

const round1 = v => Math.round(v * 10) / 10;

function nearestIn(hash, x, z, r, skip) {
  let best = null,
    bd = Infinity;
  hash.query(x, z, r, (e, d2) => {
    if (!skip.has(e) && (d2 < bd || (d2 === bd && e.id < best.id))) {
      bd = d2;
      best = e;
    }
  });
  return best;
}

function addZone(s, ctx, eff, c, o) {
  // pod-efekti bez oblika pokrivaju ceo krug zone
  const r = o.strikes ? o.strikeR : o.r;
  const effects = (eff.effects || []).map(e => (e.shape ? e : { ...e, shape: 'circle', radius: r }));
  s.zones.push({
    id: s.nextId++,
    kind: eff.model || (ctx.ability ? ctx.ability : 'zone'),
    side: ctx.side,
    x: c.x,
    z: c.z,
    r: o.r,
    t: o.t,
    dur: o.t,
    tick: o.tick,
    tickT: o.strikes ? 0 : Math.min(0.1, o.tick),
    strikes: o.strikes || 0,
    barrage: !!o.strikes,
    follow: !!eff.follow,
    area: ctx.area,
    effects,
    ctx: { ...ctx, rmult: 1, point: null, target: null },
  });
}

// Jedan efekat (koristi se i za kombinacije i predmete).
export function run(s, ctx, eff) {
  const fn = RUN[eff.type];
  if (fn) fn(s, ctx, eff);
}

export function runEffects(s, ctx, effects) {
  for (const eff of effects) {
    if (ctx.caster.dead && eff.type !== 'zone' && eff.type !== 'barrage') break;
    run(s, ctx, eff);
  }
}

export function tickZones(s, dt) {
  const zs = s.zones;
  for (let i = zs.length - 1; i >= 0; i--) {
    const zn = zs[i];
    if (zn.area !== s.area) continue;
    if (zn.follow && !zn.ctx.caster.dead) {
      zn.x = zn.ctx.caster.x;
      zn.z = zn.ctx.caster.z;
    }
    zn.tickT -= dt;
    while (zn.tickT <= 0 && zn.t > 0) {
      zn.tickT += zn.tick;
      let c = { x: zn.x, z: zn.z };
      if (zn.barrage) {
        if (zn.strikes-- <= 0) break;
        const a = s.rng.next() * Math.PI * 2,
          rr = Math.sqrt(s.rng.next()) * zn.r;
        c = { x: zn.x + Math.cos(a) * rr, z: zn.z + Math.sin(a) * rr };
        emit(s, { e: 'boom', kind: zn.kind, x: round1(c.x), z: round1(c.z) });
      }
      const ctx = zn.ctx;
      ctx.origin = c;
      ctx.point = c;
      for (const eff of zn.effects) run(s, ctx, eff);
    }
    zn.t -= dt;
    if (zn.t <= 0) zs.splice(i, 1);
  }
}

export { dist2 };
