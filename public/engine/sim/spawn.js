// Pravljenje jedinica iz podataka. Brojke dolaze iz sadrzaja i moda (tezina, modifikatori), nikad iz koda.
import { num } from './effects.js';
import { emit } from './units.js';
import { bossEnter, tickBossArmor } from './bosses.js';
import { championScale } from './surge.js';

const base = (s, extra) => ({
  id: s.nextId++,
  face: 0,
  anim: 'idle',
  animT: 0,
  animLock: 0,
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
  atkT: 0,
  ...extra,
});

// opts: { area, scale: { hp, dmg, gold, xp }, lane, final, aggroR, elite, summoned, event, camp,
//         champion: elitno cudoviste visih tezina (mnozioci iz moda) }
export function spawnEnemy(s, kind, x, z, opts = {}) {
  const d = s.content.unit(kind);
  if (!d) return null;
  const m = s.mods,
    sc = opts.champion ? championScale(s, opts.scale || {}) : opts.scale || {};
  const boss = !!d.boss;
  const hpMult = (sc.hp || 1) * (boss ? (m.bossHp || 1) * s.bossScale : m.hp || 1);
  const hp = Math.max(1, d.hp * hpMult);
  // visa tezina: svi bosovi dobijaju jos magija (posle svojih, pa `phases[].cast` i dalje gadja iste)
  const extra = boss ? s.level?.boss?.abilities : null;
  const abilities = extra?.length ? [...(d.abilities || []), ...extra] : d.abilities || [];
  const e = base(s, {
    type: 'enemy',
    side: 1,
    kind,
    def: d,
    model: d.model || kind,
    x,
    z,
    r: d.radius ?? (boss ? 0.9 : 0.4),
    hp,
    maxHp: hp,
    dmg: d.dmg * (sc.dmg || 1) * (m.dmg || 1),
    armor: d.armor || 0,
    speed: d.speed * (m.speed || 1),
    range: d.range,
    atkCd: d.atkCd,
    gold: (d.gold || 0) * (sc.gold || 1) * (m.gold || 1),
    xp: (d.xp || 0) * (sc.xp || 1) * (m.xp || 1),
    fly: !!d.fly,
    boss,
    elite: !!(d.elite || opts.elite || opts.champion),
    champion: !!opts.champion,
    abilities,
    cdMult: boss ? (s.level?.boss?.cd ?? 1) : 1,
    heavy: !!d.heavy,
    immune: !!d.invulnerable,
    behavior: d.behavior || 'fight',
    aggroR: opts.aggroR ?? d.aggro ?? 4.5,
    aggro: null,
    area: opts.area || 'main',
    lane: opts.lane ?? -1,
    final: !!opts.final,
    event: opts.event || null,
    camp: opts.camp || null, // logor farme (camps.js): ne ide ka bunaru
    cds: abilities.map(a => a.cd * 0.5),
    rage: 0, // predjene faze bosa (bosses.js)
    age: 0,
    holdT: 0, // zamah pred odlozen udar (delay.hold)
    dmgBy: boss || d.drops ? {} : null,
    wanderT: 0,
    deadT: 0,
  });
  s.enemies.push(e);
  s.byId.set(e.id, e);
  if (boss) {
    emit(s, { e: 'spawn', id: e.id, kind, x, z, boss: true });
    bossEnter(s, e);
  }
  // pratioci bosa (npr. ptica u kojoj je snaga bosa) su podatak bosa
  for (const mn of d.minions || [])
    for (let i = 0; i < (mn.count || 1); i++) {
      const p = minionSpot(s, e, mn);
      spawnEnemy(s, mn.unit, p.x, p.z, { area: e.area, aggroR: opts.aggroR, scale: opts.scale, event: opts.event });
    }
  // oklop vazi od prvog trenutka (junaci u istom koraku ne smeju da ga rane pre prvog tika bosa)
  if (d.invulnerableWhile) tickBossArmor(s, e);
  return e;
}

function minionSpot(s, boss, mn) {
  const ar = s.areaRect;
  for (let k = 0; k < 20; k++) {
    let x, z;
    if (mn.at === 'random' && ar) {
      x = ar[0] + 1 + s.rng.next() * (ar[2] - 2);
      z = ar[1] + 1 + s.rng.next() * (ar[3] - 2);
    } else {
      const a = s.rng.next() * Math.PI * 2;
      x = boss.x + Math.cos(a) * 2;
      z = boss.z + Math.sin(a) * 2;
    }
    if (s.nav.walkable(x, z)) return { x, z };
  }
  return { x: boss.x, z: boss.z };
}

// Prizvani saveznik (decoy, kalem, mravi). u = podatak iz magije, brojke skaliraju sa nivoom i Mudroscu.
export function spawnSummon(s, ctx, u, x, z) {
  const L = ctx.level,
    owner = ctx.caster.type === 'hero' ? ctx.caster : ctx.caster.owner || null;
  const hp = Math.max(1, num(u.hp ?? 100, L) * ctx.power * ctx.mult);
  const m = base(s, {
    type: 'summon',
    side: ctx.side,
    kind: u.model,
    model: u.model,
    owner,
    x,
    z,
    r: u.radius ?? 0.35,
    hp,
    maxHp: hp,
    dmg: num(u.dmg ?? 0, L) * ctx.power * ctx.mult,
    armor: u.armor || 0,
    speed: u.speed ?? 4,
    range: u.range ?? 1.2,
    atkCd: u.atkCd ?? 1,
    attack: u.attack || 'melee',
    projectile: u.projectile || null,
    onHit: u.onHit || null,
    tags: ctx.tags,
    taunt: !!u.taunt,
    life: num(u.dur ?? 10, L),
    area: ctx.area,
    level: L,
  });
  s.summons.push(m);
  s.byId.set(m.id, m);
  return m;
}

// Zgrada zla (kasarna, ledena kula). d = podatak iz moda.
export function spawnStructure(s, kind, x, z, d, extra = {}) {
  const hp = d.hp * (s.mods.structureHp || 1) * (extra.hpScale || 1);
  const st = base(s, {
    type: 'structure',
    side: 1,
    kind,
    model: d.model || kind,
    x,
    z,
    r: d.radius ?? 1,
    hp,
    maxHp: hp,
    armor: d.armor || 0,
    dmg: (d.dmg || 0) * (s.mods.dmg || 1),
    range: d.range || 0,
    atkCd: d.atkCd || 1,
    status: d.status || null,
    area: 'main',
    lane: extra.lane ?? -1,
    reward: d.reward || null,
  });
  s.structures.push(st);
  s.byId.set(st.id, st);
  emit(s, { e: 'spawn', id: st.id, kind, x, z });
  return st;
}
