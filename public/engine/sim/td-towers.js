// Kule TD moda u borbi (docs/TD-REDIZAJN.md): statistika po nivou i grani, gadjanje, aure, lecenje, prizivanje, zarada,
// veze sa junacima (blizina, omiljene vrste, punjenje magijom), dvostruki stit bosova i rusenje kula.
// Gradnja, prodaja i talasi su u td.js. Sve vrste efekata su opste; imena i brojke dolaze iz moda (`mode.td`).
import { emit, setAnim, damage, addStatus, heal, hasStatus, buffSum, creditOf } from './units.js';
import { nearest } from './hash.js';
import { fireProjectile } from './projectiles.js';
import { spawnSummon } from './spawn.js';
import { giveGold, giveXp } from './heroes.js';

// udarci pa podrska; validator (content/schema.js) ne pusta druge
export const TD_EFFECTS = ['single', 'multi', 'chain', 'splash', 'trap', 'wall', 'aura', 'heal', 'summon', 'income'];
const SUPPORT = new Set(['wall', 'aura', 'heal', 'summon', 'income']);
const r1 = v => Math.round(v * 10) / 10;
const cfg = s => s.mode.td || {};
const bonds = s => cfg(s).bonds || {};
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

// ---------------------------------------------------------------------------------------------------------------
// nivoi i grane

export const maxLevel = def => def.levels.length + (def.branches?.[0]?.levels.length ?? 0);

// red tabele za nivo L (od 1) i granu (0 | 1 | null); null = nema tog nivoa
export function levelRow(def, L, branch) {
  if (L <= def.levels.length) return def.levels[L - 1] ?? null;
  return def.branches?.[branch]?.levels[L - def.levels.length - 1] ?? null;
}
// sledeci nivo trazi izbor grane
export const needsBranch = t => t.branch === null && !!t.def.branches && t.level === t.def.levels.length;

const isFav = (s, h, id) => !!h && (cfg(s).favorites?.[h.heroId] || []).includes(id);
// cena za ovog junaka: omiljene vrste su jeftinije
export const priceFor = (s, h, def, cost) =>
  Math.round(cost * (1 - (isFav(s, h, def.id) ? (bonds(s).fav?.cost ?? 0) : 0)));

export function setLevel(s, t, L) {
  const def = t.def,
    role = def.roles?.[t.owner?.def.role],
    row = levelRow(def, L, t.branch);
  // Junakov kip: ponasanje po klasi junaka, dodatak raste istim korakom kao steta
  const grow = def.roles ? row.dmg / def.levels[0].dmg : 1;
  const st = { ...row };
  for (const [k, v] of Object.entries(role?.add ?? {})) st[k] = ['dot', 'heal', 'well'].includes(k) ? v * grow : v;
  t.level = L;
  t.st = st;
  t.ef = def.branches?.[t.branch]?.effect ?? role?.effect ?? def.effect;
  t.range = st.range;
  t.atkCd = st.atkCd;
  t.dmg = st.dmg;
  t.model = `${def.model}-${Math.min(3, L)}`;
  const grown = cfg(s).build?.hp ?? [1],
    max = (def.hp ?? 400) * grown[Math.min(grown.length, L) - 1] * (st.life ?? 1);
  t.hp = t.broken ? 0 : Math.min(max, (t.hp ?? 0) + max - (t.maxHp ?? 0));
  t.maxHp = max;
}

// ---------------------------------------------------------------------------------------------------------------
// veze: snaga kule = 1 + blizina + omiljena + aura + punjenje

export function refreshBonds(s) {
  const T = s.td,
    B = bonds(s),
    live = s.heroes.filter(h => !h.dead && h.area === 'main'),
    R2 = (B.near?.r ?? 8) ** 2,
    fav = B.fav?.power ?? 0;
  for (const t of T.towers) {
    t.near = live.some(h => d2(h, t) <= R2);
    t.fav = isFav(s, t.owner, t.def.id) ? fav : 0;
    t.aura = t.haste = 0;
  }
  const heroes = new Map(live.map(h => [h, { dmg: 0, atkSpeed: 0 }]));
  for (const a of T.towers) {
    if (a.broken || !(a.st.aura || a.st.speed || a.st.heroDmg || a.st.heroSpeed)) continue;
    const r2 = a.range * a.range;
    // aure iste vrste se ne sabiraju: vazi najjaca
    for (const t of T.towers)
      if (t !== a && d2(a, t) <= r2) {
        t.aura = Math.max(t.aura, a.st.aura ?? 0);
        t.haste = Math.max(t.haste, a.st.speed ?? 0);
      }
    for (const [h, v] of heroes)
      if (d2(a, h) <= r2) {
        v.dmg = Math.max(v.dmg, a.st.heroDmg ?? 0);
        v.atkSpeed = Math.max(v.atkSpeed, a.st.heroSpeed ?? 0);
      }
  }
  for (const [h, v] of heroes)
    for (const stat of ['dmg', 'atkSpeed']) {
      const cur = h.buffs.find(b => b.td && b.stat === stat);
      if (cur) ((cur.v = v[stat]), (cur.t = 1));
      else if (v[stat]) h.buffs.push({ stat, v: v[stat], t: 1, td: true });
    }
}

export const powerOf = (s, t) =>
  1 +
  (t.near ? (bonds(s).near?.power ?? 0) : 0) +
  (t.fav || 0) +
  (t.aura || 0) +
  (t.chargeT > 0 ? (bonds(s).charge?.power ?? 0) : 0);

// Junak je bacio magiju: kule u blizini koje pune njene oznake su neko vreme jace i odmah pucaju. '*' = kip svog junaka.
export function chargeTowers(s, h, ab) {
  const C = bonds(s).charge,
    tags = ab?.tags || [];
  if (!C || !s.td || s.area !== 'main') return 0;
  let n = 0;
  for (const t of s.td.towers) {
    const want = t.def.charge || [];
    if (t.broken || d2(t, h) > C.r * C.r) continue;
    if (!(want.includes('*') ? t.owner === h : want.some(x => tags.includes(x)))) continue;
    t.chargeT = C.t;
    t.atkT = Math.min(t.atkT, 0.1);
    n++;
    emit(s, { e: 'maze', kind: 'charge', id: t.id, tower: t.kind, hero: h.id, x: t.x, z: t.z });
  }
  return n;
}

// ---------------------------------------------------------------------------------------------------------------
// dvostruki stit: bos i super-cudoviste primaju punu stetu samo dok ih udaraju i junak i kula (s.hooks.guard iz damage)

export function guardHook(s, src, u) {
  const G = cfg(s).guard || {},
    hold = G.t ?? 4;
  const tower = src?.type === 'tower' || !!src?.home;
  if (!tower && creditOf(src)?.type !== 'hero') return 1; // bunar i ostalo
  u.guard[tower ? 'tower' : 'hero'] = s.t;
  const other = u.guard[tower ? 'hero' : 'tower'];
  return s.t - other <= hold ? 1 : tower ? (G.tower ?? 1) : (G.hero ?? 1);
}
export const guardOpen = (s, u) =>
  !!u.guard && s.t - u.guard.hero <= (cfg(s).guard?.t ?? 4) && s.t - u.guard.tower <= (cfg(s).guard?.t ?? 4);

// ---------------------------------------------------------------------------------------------------------------
// udarci

const foe = t => o => o.type === 'enemy' && !o.dead && (t.def.air !== false || !o.fly);
const against = (t, o) => (o.fly ? (t.st.air ?? 1) : 1) * (o.boss || o.guard ? (t.st.boss ?? 1) : 1);
const baseDmg = (s, t) => (t.dmg + (t.def.heroShare && t.owner ? t.def.heroShare * t.owner.dmg : 0)) * powerOf(s, t);

// status kule na metu; kod dot statusa vrednost je steta u sekundi (raste sa snagom kule)
function afflict(s, t, o) {
  const { status, also } = t.ef;
  if (o.dead) return;
  if (status) addStatus(s, o, status, t.st.dur ?? 2, t.st.dot ? t.st.dot * powerOf(s, t) : (t.st.value ?? 0), t);
  if (also && !o.dead) addStatus(s, o, also, t.st.dur ?? 2, 0, t);
}

// Meta: najbliza; `strong` = najvise zivota; `fresh` = bez statusa kule (inace najbliza)
function pickTarget(s, t) {
  const ok = foe(t),
    mode = t.ef.target;
  if (mode === 'strong') {
    let best = null;
    s.hash[1].query(t.x, t.z, t.range, o => {
      if (ok(o) && (!best || o.hp > best.hp || (o.hp === best.hp && o.id < best.id))) best = o;
      return false;
    });
    return best;
  }
  if (mode === 'fresh') {
    const n = nearest(s.hash[1], t.x, t.z, t.range, o => ok(o) && !hasStatus(o, t.ef.status));
    if (n) return n;
  }
  return nearest(s.hash[1], t.x, t.z, t.range, ok);
}

function chainHook(t) {
  const ef = t.ef;
  return (s, p, first, dealt) => {
    const pts = [
      [r1(t.x), r1(t.z)],
      [r1(first.x), r1(first.z)],
    ];
    const hit = new Set([first.id]),
      ok = foe(t);
    let cur = first,
      amt = p.dmg;
    for (let j = 0; j < (t.st.jumps ?? 0); j++) {
      amt *= ef.falloff ?? 0.75;
      const nx = nearest(s.hash[1], cur.x, cur.z, ef.reach ?? 3.5, o => ok(o) && !hit.has(o.id));
      if (!nx) break;
      hit.add(nx.id);
      damage(s, t, nx, amt);
      pts.push([r1(nx.x), r1(nx.z)]);
      cur = nx;
    }
    if (dealt >= 0) emit(s, { e: 'chain', id: t.id, pts, tags: ef.tags || ['lightning'] });
  };
}

function splashHook(t) {
  return (s, p, first) => {
    const R = t.st.radius ?? 1.5,
      ok = foe(t);
    s.hash[1].query(first.x, first.z, R, o => {
      if (o === first || !ok(o)) return false;
      damage(s, t, o, p.base * against(t, o));
      afflict(s, t, o);
      return false;
    });
    afflict(s, t, first);
    emit(s, { e: 'boom', kind: t.def.id, x: r1(first.x), z: r1(first.z), r: R });
  };
}
const statusHook = t => (s, p, first) => afflict(s, t, first);

function shoot(s, t, target) {
  const type = t.ef.type,
    base = baseDmg(s, t),
    opts = { kind: t.def.projectile || 'strela', speed: type === 'single' && t.ef.target === 'strong' ? 26 : 18 };
  opts.hook = type === 'chain' ? chainHook(t) : type === 'splash' ? splashHook(t) : t.ef.status ? statusHook(t) : null;
  const fire = o => {
    fireProjectile(s, t, o, base * against(t, o), opts);
    s.projectiles[s.projectiles.length - 1].base = base;
  };
  fire(target);
  if (type !== 'multi') return;
  const used = new Set([target.id]),
    ok = foe(t);
  for (let k = 1; k < (t.st.targets ?? 1); k++) {
    const o = nearest(s.hash[1], t.x, t.z, t.range, x => ok(x) && !used.has(x.id));
    if (!o) break;
    used.add(o.id);
    fire(o);
  }
}

function trap(s, t) {
  const ok = foe(t),
    dmg = baseDmg(s, t);
  let n = 0;
  s.hash[1].query(t.x, t.z, t.range, o => {
    if (!ok(o)) return false;
    damage(s, t, o, dmg * against(t, o));
    afflict(s, t, o);
    n++;
    return false;
  });
  return n > 0;
}

// ---------------------------------------------------------------------------------------------------------------
// podrska: vraca true kad je kula nesto uradila (animacija)

function support(s, t) {
  const st = t.st,
    pw = powerOf(s, t);
  switch (t.ef.type) {
    case 'heal': {
      let any = false;
      t.shieldT = (t.shieldT ?? 0) - t.atkCd;
      const shield = st.shield && t.shieldT <= 0;
      if (shield) t.shieldT = 6;
      for (const h of s.heroes) {
        if (h.dead || h.area !== 'main' || d2(h, t) > t.range * t.range) continue;
        if (heal(s, t, h, st.heal * pw) > 0) any = true;
        if (shield) ((h.shield = Math.max(h.shield || 0, st.shield * pw)), (h.shieldT = 6), (any = true));
      }
      if (st.well && s.well.hp > 0) s.well.hp = Math.min(s.well.maxHp, s.well.hp + st.well * pw * (s.mods.heal ?? 1));
      return any;
    }
    case 'summon': {
      t.pets = (t.pets || []).filter(m => !m.dead);
      if (s.td.state === 'build' || t.pets.length >= st.max) return false;
      const a = s.rng.next() * Math.PI * 2;
      const u = {
        model: t.ef.model,
        hp: st.hp,
        dmg: st.dmg,
        dur: 1e6,
        speed: st.speed,
        range: 1.2,
        atkCd: 0.9,
        taunt: t.ef.taunt,
      };
      const ctx = { caster: t, side: 0, level: 1, power: pw, mult: 1, tags: [], area: 'main' };
      const m = spawnSummon(s, ctx, u, t.x + Math.cos(a) * 1.8, t.z + Math.sin(a) * 1.8);
      m.home = t; // vraca se kuli, ne prati junaka
      t.pets.push(m);
      return true;
    }
    case 'income': {
      if (s.td.state === 'build') return false;
      for (const h of s.heroes) {
        const share = h === t.owner ? 1 : 0.25;
        giveGold(s, h, st.gold * share);
        if (st.xp) giveXp(s, h, st.xp * share);
      }
      emit(s, { e: 'maze', kind: 'income', id: t.id, x: t.x, z: t.z, gold: st.gold });
      return true;
    }
  }
  return false; // aura radi kroz refreshBonds
}

export const dropPets = t => {
  for (const m of t.pets || []) m.life = 0;
  t.pets = [];
};

// ---------------------------------------------------------------------------------------------------------------
// rusenje: obicna cudovista ruse samo kulu koja im zatvara put (td-path.js); bos i super usput udaraju i kulu pored koje
// prolaze, osim dok se bore sa junakom, a svaki njihov udarac zahvati i susedne kule

function smash(s, dt) {
  for (const e of s.enemies) {
    if (!e.td || e.dead || e.stun || !(e.boss || e.guard)) continue;
    if ((e.smashT = (e.smashT ?? 0) - dt) > 0) continue;
    if (e.aggro && s.byId.get(e.aggro)?.type === 'hero') continue;
    const reach = (e.r || 0.5) + Math.min(e.range, 2) + 1;
    let best = null,
      bd = reach * reach;
    for (const t of s.td.towers) {
      if (t.broken || t.def.trap) continue;
      const dx = Math.max(0, Math.abs(t.x - e.x) - t.r),
        dz = Math.max(0, Math.abs(t.z - e.z) - t.r),
        d = dx * dx + dz * dz;
      if (d <= bd) ((bd = d), (best = t));
    }
    if (!best) {
      e.smashT = 0.3;
      continue;
    }
    e.smashT = e.atkCd / (1 + buffSum(e, 'atkSpeed'));
    setAnim(e, 'attack', 0.4);
    hurtTower(s, best, e.dmg, e);
  }
}

// Udarac cudovista u kulu: `build.siege` je koliko ukupno slabije udaraju kule nego junake, `smash` koliko jace bosovi.
export function hurtTower(s, t, amount, src = null) {
  const B = cfg(s).build || {},
    big = !!(src?.boss || src?.guard);
  const hit = (q, n) => {
    if (q.broken) return;
    q.hp -= n;
    q.hurtT = s.t;
    emit(s, { e: 'hit', id: q.id, x: q.x, z: q.z, n: Math.round(n), src: src?.id ?? 0, tower: true });
    if (q.hp <= 0) {
      q.hp = 0;
      q.broken = true; // rusevina: ne radi i ne zatvara put dok se ne obnovi
      dropPets(q);
      emit(s, { e: 'maze', kind: 'broken', id: q.id, tower: q.kind, x: q.x, z: q.z });
    }
    s.hooks.tower?.(s, q);
  };
  const n = src ? amount * (B.siege ?? 1) * (big ? (B.smash ?? 1) : 1) : amount;
  hit(t, n);
  if (big) for (const q of s.td.towers) if (q !== t && !q.def.trap && d2(q, t) <= 9) hit(q, n * 0.5);
}

// ---------------------------------------------------------------------------------------------------------------

export function tickTdTowers(s, dt) {
  const T = s.td;
  if (!T || s.area !== 'main') return;
  if (s.tick % 10 === 0) refreshBonds(s);
  smash(s, dt);
  for (const t of T.towers) {
    t.animT += dt;
    if (t.chargeT > 0) t.chargeT -= dt;
    if (t.broken) continue;
    if (t.animLock > 0 && (t.animLock -= dt) <= 0) setAnim(t, 'idle');
    if (t.atkT > 0 && (t.atkT -= dt) > 0) continue;
    if (SUPPORT.has(t.ef.type)) {
      t.atkT = t.atkCd;
      if (support(s, t)) setAnim(t, 'attack', 0.35);
      continue;
    }
    const cd = t.atkCd / (1 + (t.haste || 0));
    if (t.ef.type === 'trap') {
      if (trap(s, t)) ((t.atkT = cd), setAnim(t, 'attack', 0.35));
      else t.atkT = 0.1;
      continue;
    }
    const tg = pickTarget(s, t);
    if (!tg) {
      t.atkT = 0.07; // prazan domet: ne trazi metu u svakom koraku
      continue;
    }
    t.atkT = cd;
    t.face = Math.atan2(tg.z - t.z, tg.x - t.x);
    setAnim(t, 'attack', 0.35);
    shoot(s, t, tg);
  }
}
