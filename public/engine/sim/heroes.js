// Junaci: statovi iz podataka (nivo, knjige, predmeti, preobrazaj, timske zelje), kretanje, ciljanje, napad.
// Pravila ciljanja: desna palica (aim) > zakljucana meta > najblizi neprijatelj u dometu.
import { setAnim, emit, damage, dist2, buffSum, tickStatuses, heal } from './units.js';
import { num, runEffects, tickLeap } from './effects.js';
import { nearest } from './hash.js';
import { fireProjectile } from './projectiles.js';
import { abilityFor, defaultShape, bestCluster } from './abilities.js';
import { cleaveOf, classOf, PROJECTILE_DEFAULT } from './classes.js';
import { passiveTrigger, tickPassive } from './passives.js';
import { blockByWalls } from './walls.js';
import { transform } from './talents.js';
import { initKombo, komboHit } from './kombo.js';

const SLOTS = 6;
export const AIM_DEAD = 0.25; // desna palica ispod ovoga = pustena

export function createHero(s, p, def, x, z) {
  const h = {
    id: s.nextId++,
    type: 'hero',
    side: 0,
    pid: p.id,
    heroId: def.id,
    def,
    cls: classOf(def), // 'melee' | 'ranged' (oznaka na izboru junaka i u pogledu)
    name: def.name,
    model: def.model,
    color: p.color || '#ffffff',
    x,
    z,
    r: 0.45,
    face: 0,
    anim: 'idle',
    animT: 0,
    animLock: 0,
    level: 1,
    xp: 0,
    gold: s.mode.economy.startGold ?? 0,
    hp: 1,
    maxHp: 1,
    statuses: [],
    buffs: [],
    shield: 0,
    shieldT: 0,
    stun: false,
    root: false,
    silence: false,
    slow: 0,
    miss: 0,
    vuln: 0,
    armorMod: 0,
    dead: false,
    respawnT: 0,
    deadT: 0,
    transformed: false,
    books: {},
    inv: new Array(SLOTS).fill(null),
    cds: [0, 0, 0, 0],
    atkT: 0,
    target: null, // zakljucana meta (id)
    atk: null, // trenutna meta napada (id), za render
    input: { mx: 0, my: 0, ax: undefined, ay: undefined },
    dmgDone: 0,
    kills: 0,
    area: 'main',
    leap: null, // skok u toku (efekat leap)
    air: 0,
  };
  s.hooks.passive ||= passiveTrigger; // units.js okida 'damaged' i 'kill' bez uvoza (nema kruznog uvoza)
  initKombo(s, h);
  recalc(s, h);
  h.hp = h.maxHp;
  return h;
}

// Svi izvedeni statovi na jednom mestu; zove se kad se promeni nivo, inventar, knjiga, preobrazaj ili zelja.
export function recalc(s, h) {
  const d = h.def,
    L = h.level,
    g = d.grow || {},
    b = d.base;
  const add = { hp: 0, dmg: 0, armor: 0, speed: 0, atkSpeed: 0, power: 0, regen: 0, range: 0, cdr: 0, lifesteal: 0 };
  const take = (stats, n = 1) => {
    if (stats) for (const k in stats) if (k in add) add[k] += stats[k] * n;
  };
  for (const it of h.inv) if (it) take(s.content.item(it.id)?.stats, 1);
  for (const id in h.books) take(s.content.item(id)?.stats, h.books[id]);
  for (const st of h.bonus || []) take(st); // trajna poboljsanja izabrana na nivou (upgrades.js)
  const T = h.transformed && d.transform ? d.transform.mult || {} : {};
  const tm = s.team;
  const frac = h.maxHp > 0 ? h.hp / h.maxHp : 1;
  h.maxHp = (b.hp + (g.hp || 0) * (L - 1) + add.hp) * (T.hp || 1) * (1 + (tm.hp || 0));
  h.dmg = (b.dmg + (g.dmg || 0) * (L - 1) + add.dmg) * (T.dmg || 1) * (1 + (tm.dmg || 0));
  h.armor = (b.armor || 0) + (g.armor || 0) * (L - 1) + add.armor + (T.armor || 0) + (tm.armor || 0);
  h.speed = (b.speed + add.speed) * (T.speed || 1) * (1 + (tm.speed || 0));
  h.atkSpeed = add.atkSpeed + (g.atkSpeed || 0) * (L - 1) + (T.atkSpeed || 0) + (tm.atkSpeed || 0);
  h.atkCd = b.atkCd / (1 + h.atkSpeed);
  h.range = b.range + add.range;
  h.power = (1 + add.power + (tm.power || 0)) * (T.power || 1);
  h.regen = ((b.regen || 0) + (g.regen || 0) * (L - 1) + add.regen) * (1 + (tm.regen || 0));
  h.cdr = Math.min(0.5, add.cdr + (tm.cdr || 0));
  h.lifesteal = add.lifesteal + (tm.lifesteal || 0);
  if (!h.dead) h.hp = Math.max(1, Math.min(h.maxHp, frac * h.maxHp));
}

export const xpToNext = (s, L) => {
  const x = s.mode.economy.xp;
  return Math.round(x.base + x.perLevel * (L - 1) + (x.square || 0) * (L - 1) ** 2);
};

export function giveXp(s, h, amount) {
  const max = s.mode.economy.maxLevel ?? 30;
  if (h.level >= max) return;
  h.xp += amount * (1 + (s.team.xp || 0));
  let up = false;
  while (h.level < max && h.xp >= xpToNext(s, h.level)) {
    h.xp -= xpToNext(s, h.level);
    h.level++;
    up = true;
    emit(s, { e: 'levelup', id: h.id, level: h.level, x: h.x, z: h.z });
    if (h.tal) h.tal.points++;
    else if (h.level >= (h.def.transform?.level ?? Infinity)) transform(s, h); // bez stabla: sam od sebe
  }
  if (h.level >= max) h.xp = 0;
  if (up) {
    const before = h.maxHp;
    recalc(s, h);
    if (!h.dead) h.hp = Math.min(h.maxHp, h.hp + (h.maxHp - before)); // novi zivot je odmah pun
  }
}

export function giveGold(s, h, amount) {
  h.gold += amount * (1 + (s.team.gold || 0));
}

// --- tik ---------------------------------------------------------------------------------------------

export function heroInRange(h, e) {
  const r = h.range + (e.r || 0) + h.r;
  return dist2(h, e) <= r * r;
}

function foeById(s, id) {
  if (!id) return null;
  const e = s.byId.get(id);
  return e && !e.dead && e.side === 1 && e.area === s.area ? e : null;
}

const acquireR = h => h.range + 4;

export function tickHero(s, h, dt) {
  h.animT += dt;
  if (h.animLock > 0) h.animLock -= dt;
  if (h.dead) {
    h.deadT += dt;
    if (h.respawnT > 0 && !s.noRespawn) {
      h.respawnT -= dt;
      if (h.respawnT <= 0) respawn(s, h);
    }
    return;
  }
  tickStatuses(s, h, dt);
  if (h.dead) return;
  for (let i = 0; i < 4; i++) if (h.cds[i] > 0) h.cds[i] = Math.max(0, h.cds[i] - dt);
  for (const it of h.inv) if (it && it.cd > 0) it.cd = Math.max(0, it.cd - dt);
  if (h.regen > 0 && h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + h.regen * dt * (s.mods.heal ?? 1));
  if (h.atkT > 0) h.atkT -= dt;
  tickPassive(s, h, dt);
  if (h.dead) return;
  if (h.leap) {
    tickLeap(s, h, dt); // u vazduhu: ne hoda i ne napada
    return;
  }

  // meta: zakljucana dok ne padne, pa automatski
  const inp = h.input,
    aiming = inp.ax !== undefined && Math.hypot(inp.ax, inp.ay) > AIM_DEAD;
  // desna palica preuzima: zakljucana meta se pusta (PLAN 11)
  if (aiming) h.target = null;
  const lock = foeById(s, h.target);
  if (h.target && !lock) h.target = null;
  let mx = inp.mx,
    mz = inp.my;
  const moving = Math.hypot(mx, mz) > 0.15;
  let tgt;
  if (aiming) tgt = coneTarget(s, h, inp.ax, inp.ay);
  else if (lock) tgt = lock;
  else tgt = nearest(s.hash[1], h.x, h.z, h.range + h.r, null);

  // bez leve palice junak sam prilazi meti (zakljucanoj ili bliskoj)
  if (!moving && !aiming && !h.stun && !h.root) {
    const chase = lock || (tgt ? null : nearest(s.hash[1], h.x, h.z, acquireR(h), null));
    const c = chase && !heroInRange(h, chase) ? chase : null;
    if (c) {
      const l = Math.hypot(c.x - h.x, c.z - h.z) || 1;
      mx = (c.x - h.x) / l;
      mz = (c.z - h.z) / l;
    }
  }
  const ml = Math.hypot(mx, mz);
  let walked = false;
  if (ml > 0.15 && !h.stun && !h.root) {
    const sp = h.speed * (1 + buffSum(h, 'speed')) * (1 - h.slow) * Math.min(1, ml);
    const p = s.nav.move(h.x, h.z, (mx / ml) * sp * dt, (mz / ml) * sp * dt, h.r);
    const ox = h.x,
      oz = h.z;
    h.x = p.x;
    h.z = p.z;
    blockByWalls(s, h, ox, oz);
    walked = h.x !== ox || h.z !== oz;
    h.face = Math.atan2(mz, mx);
  }
  if (aiming) h.face = Math.atan2(inp.ay, inp.ax);

  h.atk = tgt && heroInRange(h, tgt) ? tgt.id : null;
  if (!h.stun && h.atkT <= 0) {
    if (h.atk) attack(s, h, tgt);
    else if (aiming && h.def.attack.kind === 'ranged') {
      // nema nikog u smeru: strela ipak leti pravo (vestina igraca)
      const l = Math.hypot(inp.ax, inp.ay);
      fireProjectile(s, h, null, h.dmg * (1 + buffSum(h, 'dmg')), {
        ...shotOpts(h),
        dir: { x: inp.ax / l, z: inp.ay / l },
        range: h.range + 1,
      });
      h.atkT = h.atkCd / (1 + buffSum(h, 'atkSpeed'));
      setAnim(h, 'attack', 0.3);
    }
  }
  if (h.animLock <= 0) setAnim(h, walked ? 'walk' : 'idle');
}

// Desna palica: najblizi neprijatelj u kupi od 70 stepeni u smeru nisanjenja, u dometu.
function coneTarget(s, h, ax, ay) {
  const l = Math.hypot(ax, ay),
    dx = ax / l,
    dz = ay / l,
    cos = Math.cos((35 * Math.PI) / 180);
  let best = null,
    bd = Infinity;
  s.hash[1].query(h.x, h.z, h.range + h.r, (e, d2) => {
    const len = Math.sqrt(d2) || 1;
    if (((e.x - h.x) * dx + (e.z - h.z) * dz) / len >= cos && d2 < bd) {
      bd = d2;
      best = e;
    }
  });
  return best;
}

function attack(s, h, t) {
  h.face = Math.atan2(t.z - h.z, t.x - h.x);
  h.atkT = h.atkCd / (1 + buffSum(h, 'atkSpeed'));
  setAnim(h, 'attack', Math.min(0.4, h.atkT));
  const amt = h.dmg * (1 + buffSum(h, 'dmg'));
  if (h.miss && s.rng.next() < h.miss) return;
  if (h.def.attack.kind === 'ranged') fireProjectile(s, h, t, amt, shotOpts(h));
  else {
    const dealt = damage(s, h, t, amt);
    if (h.lifesteal > 0 && dealt > 0) heal(s, h, h, dealt * h.lifesteal);
    if (dealt > 0) komboHit(s, h);
    swing(s, h, t, amt);
    passiveTrigger(s, h, 'hit', t);
  }
}

// Zamah melee junaka: svi neprijatelji u luku `arc` (stepeni) ispred njega do `r` dobijaju `pct` stete.
// Stari zapis (broj) = krug oko mete. Mete se skupe pre stete (steta moze da pokrene pasivu koja gradi hes).
function swing(s, h, t, amt) {
  const cl = cleaveOf(h.def, h.range);
  if (!cl) return;
  const hits = [];
  if (cl.legacy)
    s.hash[1].query(t.x, t.z, cl.legacy, e => {
      if (e !== t) hits.push(e);
    });
  else {
    const fx = Math.cos(h.face),
      fz = Math.sin(h.face),
      cos = Math.cos(((cl.arc / 2) * Math.PI) / 180);
    s.hash[1].query(h.x, h.z, cl.r, (e, d2) => {
      if (e === t) return;
      const len = Math.sqrt(d2);
      if (len < 0.3 || ((e.x - h.x) * fx + (e.z - h.z) * fz) / len >= cos) hits.push(e);
    });
    emit(s, { e: 'swing', id: h.id, x: h.x, z: h.z, dx: fx, dz: fz, arc: cl.arc, r: cl.r, n: hits.length + 1 });
  }
  for (const e of hits) damage(s, h, e, amt * cl.pct);
}

// Projektil osnovnog napada iz podataka: brzina, izgled i opcioni rasprsak (`attack.splash: { r, pct }`).
function shotOpts(h) {
  const a = h.def.attack;
  return { speed: a.speed || PROJECTILE_DEFAULT.speed, kind: a.projectile || PROJECTILE_DEFAULT.kind, hook: shotHit };
}

function shotHit(s, p, t) {
  const h = p.src,
    sp = h.def?.attack?.splash;
  if (sp) {
    const hits = [];
    s.hash[1 - h.side].query(t.x, t.z, sp.r, e => {
      if (e !== t) hits.push(e);
    });
    for (const e of hits) damage(s, h, e, p.dmg * (sp.pct ?? 0.5));
  }
  if (h.type === 'hero') komboHit(s, h);
  passiveTrigger(s, h, 'hit', t);
}

export function respawn(s, h) {
  const p = s.respawnPoint();
  h.dead = false;
  h.hp = h.maxHp;
  h.x = p.x;
  h.z = p.z;
  h.statuses.length = 0;
  h.buffs.length = 0;
  h.shield = 0;
  h.stun = h.root = h.silence = false;
  h.slow = h.miss = h.vuln = h.armorMod = 0;
  h.target = null;
  h.leap = null;
  h.air = 0;
  setAnim(h, 'idle');
  emit(s, { e: 'respawn', id: h.id, x: h.x, z: h.z });
}

export function heroDied(s, h) {
  const r = s.mode.economy.respawn;
  h.respawnT = r.base + r.perLevel * h.level;
  h.target = null;
}

// --- magije ------------------------------------------------------------------------------------------

// Hladjenje magije za junaka: rang (cd na tom nivou), preobrazaj (mnozilac) i skracenje iz predmeta.
export function abilityCd(h, ab) {
  return abilityFor(h, ab).cd * (1 - (h.cdr || 0));
}

const AIM_CONE = Math.cos((25 * Math.PI) / 180); // nisanjena tacka se lepi za gomilu u ovoj kupi

// Izbor smera/tacke/mete za magiju. Vraca ctx ili { reason }. Cisto: ne menja stanje (koristi se i za indikator).
// - enemy: zakljucana meta > meta u kupi nisana > najbliza
// - tacka (circle/point/wall): nisan = smer, tacka na najgusoj gomili u kupi nisana (inace pun domet);
//   bez nisana: zakljucana meta, inace najgusca gomila u dometu (auto)
// - smer (line/cone): nisan > zakljucana meta > najblizi neprijatelj > pogled junaka
export function castCtx(s, u, ab0, aim) {
  const ab = abilityFor(u, ab0);
  const shape = defaultShape(ab);
  const range = ab.range ?? ab.aim?.range ?? 8;
  const rmult = ab.radius ?? 1;
  const aimR = ab.aim?.r !== undefined ? num(ab.aim.r, u.level || 1) * rmult : undefined;
  const placed = ab.target === 'point';
  if (u.leap) return { reason: 'airborne' };
  const foes = s.hash[1 - u.side];
  let target = null;
  if (u.type === 'hero') {
    const lock = foeById(s, u.target);
    if (lock && dist2(u, lock) <= (range + lock.r) ** 2) target = lock;
  } else if (u.aggro) target = s.byId.get(u.aggro) || null;
  const aimOn = aim && aim.ax !== undefined && Math.hypot(aim.ax, aim.ay) > AIM_DEAD;
  if (!target && !aimOn && !placed) target = nearest(foes, u.x, u.z, range, null);
  if (aimOn && !target && ab.target === 'enemy') target = coneTargetFor(s, u, aim, range);
  if (ab.target === 'enemy' && !target) return { reason: 'noTarget' };
  let dir;
  if (aimOn) {
    const l = Math.hypot(aim.ax, aim.ay);
    dir = { x: aim.ax / l, z: aim.ay / l };
  } else if (target && Math.hypot(target.x - u.x, target.z - u.z) > 1e-3) {
    const l = Math.hypot(target.x - u.x, target.z - u.z);
    dir = { x: (target.x - u.x) / l, z: (target.z - u.z) / l };
  } else dir = { x: Math.cos(u.face), z: Math.sin(u.face) }; // meta tik uz bacaca: smer gledanja (ne nula)
  const origin = { x: u.x, z: u.z };
  let point = origin;
  if (ab.target === 'enemy') point = { x: target.x, z: target.z };
  else if (placed) {
    const r = aimR ?? 2;
    if (aimOn) {
      const c = bestCluster(foes, u.x, u.z, range, r, { x: dir.x, z: dir.z, cos: AIM_CONE });
      point = c ? { x: c.x, z: c.z } : { x: u.x + dir.x * range, z: u.z + dir.z * range };
    } else {
      const c = target || bestCluster(foes, u.x, u.z, range, r);
      if (c) {
        point = { x: c.x, z: c.z };
        const l = Math.hypot(c.x - u.x, c.z - u.z);
        if (l > 1e-3) dir = { x: (c.x - u.x) / l, z: (c.z - u.z) / l };
      } else point = { x: u.x + dir.x * range * 0.7, z: u.z + dir.z * range * 0.7 };
    }
  }
  return {
    caster: u,
    side: u.side,
    level: u.level || 1,
    power: u.power || 1,
    mult: ab.mult ?? 1,
    rmult,
    tags: ab.tags || [],
    ability: ab.id,
    origin,
    point,
    dir,
    target,
    area: u.area,
    effects: ab.effects,
    rank: ab.rank || 0,
    shape,
    range,
    aimR,
  };
}

function coneTargetFor(s, u, aim, range) {
  const h = { ...u, range: range - u.r };
  return coneTarget(s, h, aim.ax, aim.ay);
}

// Indikator nisana za render: oblik i tacka kakvi bi bili da se magija baci sada (ista logika kao cast).
// Vraca null za praznu magiju; { ok: false, reason } kad nema mete; inace oblik iz `aim` + izracunate tacke.
export function aimPreview(s, h, slot) {
  const ab0 = h.def.abilities[slot];
  if (!ab0) return null;
  const ctx = castCtx(s, h, ab0, h.input);
  const ab = abilityFor(h, ab0);
  const aim = ab.aim || {};
  const base = { slot, shape: defaultShape(ab), range: ab.range ?? aim.range ?? 8, rank: ab.rank || 0 };
  for (const k of ['width', 'length', 'arc'])
    if (aim[k] !== undefined) base[k] = num(aim[k], h.level) * (ab.radius ?? 1);
  if (ctx.reason) return { ...base, ok: false, reason: ctx.reason };
  return {
    ...base,
    ok: true,
    r: ctx.aimR,
    x: ctx.origin.x,
    z: ctx.origin.z,
    tx: ctx.point.x,
    tz: ctx.point.z,
    dx: ctx.dir.x,
    dz: ctx.dir.z,
    target: ctx.target ? ctx.target.id : 0,
  };
}

export function cast(s, u, ab, aim) {
  const ctx = castCtx(s, u, ab, aim);
  if (ctx.reason) return ctx;
  u.face = Math.atan2(ctx.dir.z, ctx.dir.x);
  setAnim(u, 'cast', 0.45);
  const slot = u.type === 'hero' ? u.def.abilities.indexOf(ab) : -1;
  const ev = {
    e: 'cast',
    id: u.id,
    hero: u.type === 'hero' ? u.heroId : u.kind,
    ability: ab.id,
    slot,
    ult: slot === 3,
    rank: ctx.rank,
    shape: ctx.shape,
    level: u.level || 1,
    rmult: ctx.rmult,
    target: ctx.target ? ctx.target.id : 0,
    x: u.x,
    z: u.z,
    tx: ctx.point.x,
    tz: ctx.point.z,
    dx: ctx.dir.x,
    dz: ctx.dir.z,
  };
  if (ctx.aimR !== undefined) ev.r = ctx.aimR;
  emit(s, ev);
  runEffects(s, ctx, ctx.effects);
  return { ok: true };
}

export { num };
