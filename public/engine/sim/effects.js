// Opsti efekti magija. Magija iz podataka je samo niz efekata; ovde nema nijednog konkretnog junaka.
// ctx: { caster, side, level, power, mult, rmult, tags, origin, dir, point, target, area }
// - origin: odakle magija krece (junak), point: tacka cilja, dir: jedinicni smer, target: izabrana jedinica
// - power: Mudrost (snaga magija), mult/rmult: pojacanja preobrazaja (snaga / poluprecnik)
import {
  addStatus,
  hasStatus,
  removeStatus,
  damage,
  heal,
  kill,
  emit,
  dist2,
  rebuild,
  refreshFlags,
  setAnim,
} from './units.js';
import { spawnSummon, spawnEnemy } from './spawn.js';
import { wallGeom, blockByWalls } from './walls.js';
import { MECHS, startMech } from './boss-mech.js';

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
  'leap',
  'wall',
  'aura',
  'missile',
  'delay',
  'revive',
  // biblioteka mehanika bosova (boss-mech.js)
  ...MECHS,
];
// efekti koji nose svoje pod-efekte (`effects`): validator ih proverava rekurzivno
export const NESTED = ['zone', 'barrage', 'aura', 'missile', 'delay', 'leap', 'dash', 'wall'];
export const SHAPES = ['circle', 'line', 'cone', 'self', 'allies', 'target'];
// oblici upozorenja odlozenog udara (delay.shape); event `telegraph` ih nosi da ih crtaju veliki ekran i telefon
export const TELEGRAPH_SHAPES = ['circle', 'cone', 'line'];

// Broj iz podataka: obican broj ili { base, perLevel } po nivou junaka.
export function num(v, level = 1) {
  if (typeof v === 'number') return v;
  if (v && typeof v === 'object') return (v.base || 0) + (v.perLevel || 0) * (level - 1);
  return 0;
}

const alive = u => !u.dead;

// Jedinice u obliku efekta. foe = protivnicka strana od bacaca. Najavljen udarac (s.tele, kombo.js) preskace junaka
// koji je na vreme parirao ili izmakao.
export function select(s, ctx, eff, foe) {
  const out = pick(s, ctx, eff, foe);
  if (!s.tele || !foe || !s.hooks.teleSkip) return out;
  return out.filter(u => !s.hooks.teleSkip(s, s.tele, u));
}

function pick(s, ctx, eff, foe) {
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
  // magija bosa: prvi smrtonosni udarac te magije je lekcija (junak ostaje na 1 zivota)
  const lesson = ctx.caster?.boss && ctx.ability && t.type === 'hero' ? ctx.ability : undefined;
  const dealt = damage(s, ctx.caster, t, amount * mult, { combo: rules ? rules[0].idx + 1 : 0, lesson });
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
  const ox = u.x,
    oz = u.z,
    p = s.nav.move(u.x, u.z, dx, dz, u.r || 0.4);
  u.x = p.x;
  u.z = p.z;
  blockByWalls(s, u, ox, oz);
}

// Prva prohodna tacka na duzi od cilja nazad ka (sx, sz) (cilj u steni => sleti malo blize). Trazi i prostor za
// telo jedinice (r): tacka tik uz stenu bi je zaglavila, jer kretanje sa poluprecnikom ne bi moglo nikud.
function landSpot(s, sx, sz, tx, tz, r = 0.5) {
  const free = (x, z) =>
    x > r &&
    z > r &&
    x < s.w - r &&
    z < s.h - r &&
    s.nav.walkable(x, z) &&
    s.nav.walkable(x + r, z) &&
    s.nav.walkable(x - r, z) &&
    s.nav.walkable(x, z + r) &&
    s.nav.walkable(x, z - r);
  for (let k = 0; k <= 10; k++) {
    const x = tx + (sx - tx) * (k / 10),
      z = tz + (sz - tz) * (k / 10);
    if (free(x, z)) return { x, z };
  }
  return { x: sx, z: sz };
}

// Pod-efekti bez oblika dobijaju podrazumevani oblik roditelja (krug doskoka, putanja jurisa, duz zida...).
const shaped = (list, def) => (list || []).map(e => (e.shape ? e : { ...e, ...def }));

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
    if (u.dead || u.root || u.stun) return; // odlozen juris (delay) ne pomera palog bacaca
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
    // juris: pod-efekti pogadjaju sve na predjenom putu (zid ili stena skracuju put, pa i pogodak)
    if (eff.effects) {
      const len = Math.hypot(u.x - from.x, u.z - from.z) + 0.6;
      const w = num(eff.width ?? 1.6, ctx.level) * ctx.rmult;
      runEffects(s, { ...ctx, origin: from, rmult: 1 }, shaped(eff.effects, { shape: 'line', length: len, width: w }));
    }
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
      sz = u.z,
      p = landSpot(s, sx, sz, tx, tz);
    u.x = p.x;
    u.z = p.z;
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
  // skok u luku: junak je `air` s u vazduhu (ne hoda, ne napada), pa pri doskoku pod-efekti deluju oko tacke
  leap(s, ctx, eff) {
    const u = ctx.caster;
    if (u.dead || u.root || u.stun || u.leap) return;
    const max = num(eff.dist ?? 6, ctx.level) * ctx.rmult;
    const p = ctx.point && ctx.point !== ctx.origin ? ctx.point : null;
    const l = p ? Math.min(max, Math.hypot(p.x - u.x, p.z - u.z)) : max;
    const to = landSpot(s, u.x, u.z, u.x + ctx.dir.x * l, u.z + ctx.dir.z * l);
    const r = num(eff.radius ?? 2.5, ctx.level) * ctx.rmult;
    const air = eff.air ?? 0.45;
    emit(s, {
      e: 'leap',
      phase: 'start',
      id: u.id,
      x: round1(u.x),
      z: round1(u.z),
      tx: round1(to.x),
      tz: round1(to.z),
      t: air,
      r: round1(r),
    });
    u.face = Math.atan2(to.z - u.z, to.x - u.x);
    u.leap = {
      fx: u.x,
      fz: u.z,
      tx: to.x,
      tz: to.z,
      t: 0,
      dur: air,
      r,
      effects: shaped(eff.effects, { shape: 'circle', radius: r }),
      ctx: { ...ctx, rmult: 1, target: null },
    };
    if (u.type !== 'hero' || air <= 0) landLeap(s, u); // samo junak ima tik leta; ostali doskacu odmah
  },
  // zid: duz poprecno na smer magije (orient: 'along' = u smeru), centar u tacki magije; dok traje ne prolazi
  // niko sa suprotne strane; pod-efekti deluju na neprijatelje uz zid svakih `tick` s (trnje, led...)
  wall(s, ctx, eff) {
    const L = ctx.level,
      c = eff.at === 'self' ? ctx.origin : ctx.point || ctx.origin,
      d = ctx.dir;
    const len = num(eff.length ?? 5, L) * ctx.rmult,
      width = num(eff.width ?? 0.8, L),
      dur = num(eff.dur ?? 4, L);
    const g =
      eff.orient === 'along' ? wallGeom(c.x, c.z, d.x, d.z, len, width) : wallGeom(c.x, c.z, -d.z, d.x, len, width);
    const w = {
      id: s.nextId++,
      kind: eff.model || ctx.ability || 'wall',
      side: ctx.side,
      area: ctx.area,
      ...g,
      t: dur,
      dur,
      tick: eff.tick ?? 0.5,
      tickT: 0,
      effects: shaped(eff.effects, { shape: 'line', length: len, width: width + 0.8 }),
      ctx: { ...ctx, rmult: 1, target: null, origin: { x: g.ax, z: g.az }, dir: { x: g.ux, z: g.uz }, point: c },
    };
    (s.walls ||= []).push(w);
    emit(s, {
      e: 'wall',
      phase: 'up',
      id: w.id,
      kind: w.kind,
      side: w.side,
      x: round1(g.x),
      z: round1(g.z),
      ax: round1(g.ax),
      az: round1(g.az),
      bx: round1(g.bx),
      bz: round1(g.bz),
      w: width,
      t: dur,
    });
  },
  // aura: krug koji prati bacaca `dur` s; pod-efekti svakih `tick` s (lecenje/buff/stit deluju na saveznike u
  // krugu, steta/status na neprijatelje). Ista aura istog bacaca se ne sabira, nego obnavlja.
  aura(s, ctx, eff) {
    const kind = eff.model || ctx.ability || 'aura';
    for (let i = s.zones.length - 1; i >= 0; i--) {
      const z = s.zones[i];
      if (z.aura && z.kind === kind && z.ctx.caster === ctx.caster) s.zones.splice(i, 1);
    }
    const zn = addZone(s, ctx, { ...eff, follow: true }, ctx.origin, {
      r: num(eff.radius ?? 4, ctx.level) * ctx.rmult,
      t: num(eff.dur ?? 6, ctx.level),
      tick: eff.tick ?? 0.5,
      aura: true,
    });
    emit(s, {
      e: 'aura',
      phase: 'start',
      id: zn.id,
      hero: ctx.caster.id,
      kind: zn.kind,
      x: round1(zn.x),
      z: round1(zn.z),
      r: round1(zn.r),
      t: zn.t,
    });
  },
  // projektil magije (skillshot): leti u smeru nisana `speed` j/s do `range`, pogadja prvog (ili jos `pierce`);
  // pod-efekti bez oblika deluju na pogodjenog (`target`); origin je bacac, pa pull vuce ka njemu
  missile(s, ctx, eff) {
    const L = ctx.level,
      o = ctx.origin;
    const zn = {
      id: s.nextId++,
      kind: eff.model || ctx.ability || 'missile',
      side: ctx.side,
      missile: true,
      x: o.x,
      z: o.z,
      dx: ctx.dir.x,
      dz: ctx.dir.z,
      r: (num(eff.width ?? 1, L) * ctx.rmult) / 2,
      speed: eff.speed ?? 18,
      left: num(eff.range ?? 8, L) * ctx.rmult,
      pierce: eff.pierce === true ? Infinity : num(eff.pierce ?? 0, L),
      hits: 0,
      hit: new Set(),
      t: 1,
      area: ctx.area,
      effects: shaped(eff.effects, { shape: 'target' }),
      ctx: { ...ctx, point: null, target: null },
    };
    s.zones.push(zn);
    emit(s, {
      e: 'missile',
      phase: 'fire',
      id: zn.id,
      src: ctx.caster.id,
      kind: zn.kind,
      x: round1(o.x),
      z: round1(o.z),
      dx: zn.dx,
      dz: zn.dz,
      speed: zn.speed,
      range: round1(zn.left),
      w: round1(zn.r * 2),
    });
  },
  // odlozen udar: na tlu se odmah vidi upozorenje (telegraph), pod-efekti deluju posle `t` s. Oblik upozorenja je
  // `shape` (circle | cone | line) i pod-efekti bez oblika dobijaju bas taj oblik (sta se vidi, to i pogadja); kupa i
  // linija krecu iz tacke bacanja u smeru magije. `hold: true` = bacac (cudoviste) stoji dok udar ne padne.
  delay(s, ctx, eff) {
    const L = ctx.level,
      c = eff.at === 'self' ? ctx.origin : ctx.point || ctx.origin,
      t = num(eff.t ?? 0.6, L);
    const shape = TELEGRAPH_SHAPES.includes(eff.shape) ? eff.shape : 'circle';
    const r = num(eff.radius ?? 2, L) * ctx.rmult;
    const tg = { shape, dx: round2(ctx.dir.x), dz: round2(ctx.dir.z) };
    let def = { shape: 'circle', radius: r };
    if (shape === 'cone') {
      tg.angle = eff.angle ?? 90;
      def = { shape: 'cone', radius: r, angle: tg.angle };
    } else if (shape === 'line') {
      tg.len = round1(num(eff.length ?? 6, L) * ctx.rmult);
      tg.w = round1(num(eff.width ?? 1.2, L) * ctx.rmult);
      def = { shape: 'line', length: tg.len, width: tg.w };
    }
    const zn = addZone(s, ctx, { ...eff, effects: shaped(eff.effects, def) }, c, {
      r: shape === 'line' ? tg.len : r,
      t: t + 0.1,
      tick: t,
      first: t,
    });
    zn.tg = tg;
    const u = ctx.caster;
    if (eff.hold && u.type === 'enemy' && !u.dead) u.holdT = Math.max(u.holdT || 0, t);
    emit(s, {
      e: 'telegraph',
      id: zn.id,
      hero: u.id,
      src: u.id,
      boss: !!u.boss,
      kind: zn.kind,
      x: round1(c.x),
      z: round1(c.z),
      r: round1(r),
      t,
      ...tg,
    });
  },
  // mehanike bosova (alert, spread, stack, orbs, safe): boss-mech.js
  ...Object.fromEntries(MECHS.map(k => [k, (s, ctx, eff) => startMech(s, ctx, eff)])),
  // vraca pale saveznike (junake) pored bacaca sa `pct` zivota; `radius` = samo oni koji su pali u blizini
  revive(s, ctx, eff) {
    const r = eff.radius === undefined ? Infinity : num(eff.radius, ctx.level) * ctx.rmult,
      o = ctx.origin;
    let k = 0;
    for (const h of s.heroes) {
      if (!h.dead || h.side !== ctx.side || h.area !== ctx.area || dist2(h, o) > r * r) continue;
      const a = k++ * 2.4 + 0.3,
        p = landSpot(s, o.x, o.z, o.x + Math.cos(a) * 1.2, o.z + Math.sin(a) * 1.2);
      h.dead = false;
      h.hp = Math.max(1, h.maxHp * (eff.pct ?? 0.5));
      h.respawnT = 0;
      h.x = p.x;
      h.z = p.z;
      h.leap = null;
      h.statuses.length = 0;
      h.buffs.length = 0;
      refreshFlags(s, h);
      setAnim(h, 'idle');
      s.dirty = true;
      emit(s, { e: 'respawn', id: h.id, x: h.x, z: h.z, revive: true, by: ctx.caster.id });
    }
  },
};

// Doskok skoka (iz tika junaka ili odmah za ostale): polozaj, dogadjaj, pod-efekti oko tacke.
function landLeap(s, u) {
  const L = u.leap;
  u.leap = null;
  u.air = 0;
  u.x = L.tx;
  u.z = L.tz;
  s.dirty = true;
  const c = { x: L.tx, z: L.tz };
  emit(s, { e: 'leap', phase: 'land', id: u.id, x: round1(c.x), z: round1(c.z), r: round1(L.r) });
  if (L.effects.length) runEffects(s, { ...L.ctx, origin: c, point: c }, L.effects);
}

// Let junaka: vraca true dok je u vazduhu (tik junaka tada ne hoda i ne napada). u.air = visina luka 0..1.
export function tickLeap(s, u, dt) {
  const L = u.leap;
  if (!L) return false;
  // neko drugi ga je pomerio usred skoka (teleport u arenu i nazad, povratak do bunara): skok se prekida
  if (u.area !== L.ctx.area || (L.lx !== undefined && (u.x !== L.lx || u.z !== L.lz))) {
    u.leap = null;
    u.air = 0;
    emit(s, { e: 'leap', phase: 'cancel', id: u.id, x: round1(u.x), z: round1(u.z) });
    return false;
  }
  L.t += dt;
  const k = Math.min(1, L.t / L.dur);
  u.x = L.lx = L.fx + (L.tx - L.fx) * k;
  u.z = L.lz = L.fz + (L.tz - L.fz) * k;
  u.air = Math.sin(k * Math.PI);
  s.dirty = true;
  if (k >= 1) landLeap(s, u);
  return true;
}

const round1 = v => Math.round(v * 10) / 10;
const round2 = v => Math.round(v * 100) / 100;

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

// Oznaka mehanike bosa (marker na junaku, kugla, siguran krug): zona bez efekata koja se samo crta (i na telefonu).
// o: { model, r, t, x?, z?, follow? (id junaka koga prati; u zoni je to `stick`, jer `follow` prati bacaca) }
export function markZone(s, boss, o) {
  const f = o.follow !== undefined ? s.byId.get(o.follow) : null;
  const zn = {
    id: s.nextId++,
    kind: o.model,
    side: boss.side,
    x: f ? f.x : o.x,
    z: f ? f.z : o.z,
    r: o.r,
    t: o.t,
    dur: o.t,
    tick: 1e9,
    tickT: 1e9,
    effects: [],
    caster: boss,
    ctx: null,
    area: boss.area ?? 'main',
    stick: o.follow,
  };
  s.zones.push(zn);
  return zn;
}

function addZone(s, ctx, eff, c, o) {
  // pod-efekti bez oblika pokrivaju ceo krug zone
  const r = o.strikes ? o.strikeR : o.r;
  const effects = shaped(eff.effects, { shape: 'circle', radius: r });
  const zn = {
    id: s.nextId++,
    kind: eff.model || (ctx.ability ? ctx.ability : 'zone'),
    side: ctx.side,
    x: c.x,
    z: c.z,
    r: o.r,
    t: o.t,
    dur: o.t,
    tick: o.tick,
    tickT: o.first ?? (o.strikes ? 0 : Math.min(0.1, o.tick)),
    strikes: o.strikes || 0,
    barrage: !!o.strikes,
    follow: !!eff.follow,
    aura: !!o.aura,
    area: ctx.area,
    effects,
    ctx: { ...ctx, rmult: 1, point: null, target: null },
  };
  s.zones.push(zn);
  return zn;
}

// Projektil magije: pomeraj u koracima od najvise pola jedinice (da ne preskoci metu), pogoci redom po blizini.
function tickMissile(s, zn, dt) {
  let left = zn.speed * dt;
  while (left > 1e-6 && zn.left > 0 && zn.t > 0) {
    const st = Math.min(0.5, left, zn.left);
    left -= st;
    zn.left -= st;
    zn.x += zn.dx * st;
    zn.z += zn.dz * st;
    if (s.dirty) rebuild(s);
    const got = [];
    s.hash[1 - zn.side].query(zn.x, zn.z, zn.r, (e, d2) => {
      if (!e.dead && !zn.hit.has(e.id)) got.push({ e, d2 });
    });
    got.sort((a, b) => a.d2 - b.d2 || a.e.id - b.e.id);
    for (const { e } of got) {
      if (e.dead) continue;
      zn.hit.add(e.id);
      const c = zn.ctx.caster,
        ctx = zn.ctx;
      ctx.origin = c.dead ? { x: zn.x, z: zn.z } : { x: c.x, z: c.z };
      ctx.point = { x: e.x, z: e.z };
      ctx.target = e;
      emit(s, { e: 'missile', phase: 'hit', id: zn.id, x: round1(e.x), z: round1(e.z), target: e.id });
      for (const eff of zn.effects) run(s, ctx, eff);
      if (++zn.hits > zn.pierce) {
        zn.t = 0;
        break;
      }
    }
  }
  if (zn.left <= 0 || zn.t <= 0) {
    zn.t = 0;
    emit(s, { e: 'missile', phase: 'end', id: zn.id, x: round1(zn.x), z: round1(zn.z) });
  }
}

// Zidovi: istek i pod-efekti uz zid. Zid u drugoj oblasti (arena) miruje kao i zone.
function tickWalls(s, dt) {
  const ws = s.walls;
  if (!ws || !ws.length) return;
  for (let i = ws.length - 1; i >= 0; i--) {
    const w = ws[i];
    if (w.area !== s.area) continue;
    if (w.effects.length) {
      w.tickT -= dt;
      while (w.tickT <= 0 && w.t > 0) {
        w.tickT += w.tick;
        for (const eff of w.effects) run(s, w.ctx, eff);
      }
    }
    w.t -= dt;
    if (w.t <= 0) {
      ws.splice(ws.indexOf(w), 1);
      emit(s, { e: 'wall', phase: 'down', id: w.id });
    }
  }
}

// Jedan efekat (koristi se i za kombinacije i predmete).
export function run(s, ctx, eff) {
  const fn = RUN[eff.type];
  if (fn) fn(s, ctx, eff);
}

// posle smrti bacaca ostaju samo efekti koji zive sami (zona, kisa, zid, projektil, odlozen udar)
const AFTERLIFE = new Set(['zone', 'barrage', 'wall', 'missile', 'delay']);

export function runEffects(s, ctx, effects) {
  for (const eff of effects) {
    if (ctx.caster.dead && !AFTERLIFE.has(eff.type)) break;
    run(s, ctx, eff);
  }
}

export function tickZones(s, dt) {
  tickWalls(s, dt);
  const zs = s.zones;
  for (let i = zs.length - 1; i >= 0; i--) {
    const zn = zs[i];
    if (!zn || zn.area !== s.area) continue;
    if (zn.missile) {
      tickMissile(s, zn, dt);
      if (zn.t <= 0) {
        const k = zs.indexOf(zn);
        if (k >= 0) zs.splice(k, 1);
      }
      continue;
    }
    if (zn.aura && zn.ctx.caster.dead) {
      zs.splice(i, 1);
      emit(s, { e: 'aura', phase: 'end', id: zn.id, hero: zn.ctx.caster.id });
      continue;
    }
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
      if (zn.aura)
        emit(s, { e: 'aura', phase: 'pulse', id: zn.id, hero: ctx.caster.id, x: round1(c.x), z: round1(c.z) });
      // najavljen udarac neprijatelja: kombo.js zna da bas on pada (parry, izmicanje, tolerancija kasnjenja)
      const tele = zn.tg && zn.side === 1 && s.hooks.teleDone ? zn : null;
      s.tele = tele;
      for (const eff of zn.effects) run(s, ctx, eff);
      s.tele = null;
      if (tele) s.hooks.teleDone(s, tele);
    }
    zn.t -= dt;
    if (zn.t <= 0) {
      const k = zs.indexOf(zn); // pod-efekti (prizivanje, nova aura) su mogli da pomere niz
      if (k >= 0) zs.splice(k, 1);
      if (zn.aura) emit(s, { e: 'aura', phase: 'end', id: zn.id, hero: zn.ctx.caster.id });
    }
  }
}

export { dist2 };
