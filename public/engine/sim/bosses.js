// Bosovi: najava, faze, oklop i pad. Opsti mehanizam; sve brojke, imena i magije su podaci bosa (content/bosses).
// Faza: { below?: udeo zivota, after?: s od pojave, name?, title?, mult?: { dmg, speed, atkCd }, armor?, cast?: indeks
// ili niz indeksa magija koje boss baci odmah }. Magija bosa sme da ima
// `from` / `until` (indeks faze): radi samo od faze `from` do pre faze `until` (npr. odsecena glava zmaja).
// Dogadjaji `{ e: 'boss', kind: 'enter' | 'phase' | 'armor' | 'down', ... }` crtaju najavu, natpise i traku zivota.
import { emit } from './units.js';
import { spawnEnemy } from './spawn.js';
import { hintOnce, scaled, inArena } from './boss-mech.js';

// Da li magija bosa radi u tekucoj fazi (e.rage = broj predjenih faza; 0 = pocetna).
export const abilityOn = (e, ab) => (ab.from ?? 0) <= e.rage && e.rage < (ab.until ?? Infinity);

const phaseCount = d => (d.phases?.length || 0) + 1;

// Pojava bosa: najava (ime i titula) za veliki ekran i telefon.
export function bossEnter(s, e) {
  const d = e.def;
  emit(s, {
    e: 'boss',
    kind: 'enter',
    id: e.id,
    boss: e.kind,
    name: d.name,
    title: d.title || '',
    of: phaseCount(d),
    x: e.x,
    z: e.z,
  });
  // kratko objasnjenje glavne cake bosa pri ulasku (veliki ekran i telefon)
  hintOnce(s, e, 'enter', d.hint);
}

function due(e, ph) {
  if (ph.below !== undefined && e.hp <= ph.below * e.maxHp) return true;
  return ph.after !== undefined && e.age >= ph.after;
}

// Prelazak faza (po zivotu ili po vremenu); vise faza odjednom ide redom (jak udarac preskoci prag).
export function tickBossPhases(s, e, dt, cast) {
  const d = e.def;
  e.age = (e.age || 0) + dt;
  if (!d.phases) return;
  while (e.rage < d.phases.length && due(e, d.phases[e.rage])) {
    const ph = d.phases[e.rage++],
      m = ph.mult || {};
    e.dmg *= m.dmg || 1;
    e.speed *= m.speed || 1;
    e.atkCd *= m.atkCd || 1;
    if (ph.armor) e.armor += ph.armor;
    emit(s, { e: 'pulse', kind: 'rage', id: e.id, x: e.x, z: e.z, n: e.rage });
    emit(s, {
      e: 'boss',
      kind: 'phase',
      id: e.id,
      boss: e.kind,
      n: e.rage,
      of: phaseCount(d),
      name: ph.name || '',
      title: ph.title || '',
      x: e.x,
      z: e.z,
    });
    // magije koje tek sad pocinju da rade ne cekaju ceo cd
    e.abilities.forEach((ab, i) => {
      if ((ab.from ?? 0) === e.rage) e.cds[i] = Math.min(e.cds[i], 1.5);
    });
    // pratioci faze (npr. kotlovi, nova ptica): broj raste sa brojem junaka i tezinom; dok su zivi boss je
    // neranjiv ako faza ima `immuneWhile`
    // (samo u areni ili sobi: na stazi, npr. u Odbrani kulama, bos nema pratioce faze ni neranjivost)
    for (const mn of inArena(e) ? (ph.spawn ?? []) : []) {
      const n = scaled(mn.count ?? 1, s.heroes.filter(h => !h.dead && h.area === e.area).length, s.difficulty ?? 1);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + 0.4,
          r = mn.r ?? 6;
        let x = e.x + Math.cos(a) * r,
          z = e.z + Math.sin(a) * r;
        if (!s.nav.walkable(x, z)) ((x = e.x), (z = e.z));
        spawnEnemy(s, mn.unit, x, z, { area: e.area, aggroR: 0 });
      }
    }
    if (ph.immuneWhile && inArena(e)) e.immuneKey = ph.immuneWhile;
    hintOnce(s, e, `phase-${e.rage}`, ph.hint);
    const list = ph.cast === undefined ? [] : Array.isArray(ph.cast) ? ph.cast : [ph.cast];
    for (const i of list) {
      const ab = e.abilities[i];
      if (ab && !e.dead) cast(s, e, ab, null);
    }
  }
}

// Oklop dok je pratilac ziv (invulnerableWhile): promena se javlja (pulse za efekte, boss za natpise).
export function tickBossArmor(s, e) {
  const k = e.immuneKey ?? e.def.invulnerableWhile?.alive;
  if (!k) return;
  const was = e.immune;
  e.immune = s.enemies.some(o => !o.dead && o.kind === k && o.area === e.area);
  if (was === e.immune) return;
  if (was && !e.immune) emit(s, { e: 'pulse', kind: 'vulnerable', id: e.id, x: e.x, z: e.z });
  emit(s, { e: 'boss', kind: 'armor', id: e.id, boss: e.kind, on: e.immune, key: k, x: e.x, z: e.z });
}

// Pad bosa: nagrada (zlato i iskustvo svakom junaku, predmet onom ko je naneo najvise stete).
export function bossDown(s, u, killer, item, best) {
  emit(s, {
    e: 'boss',
    kind: 'down',
    id: u.id,
    boss: u.kind,
    name: u.def.name,
    gold: Math.round(u.gold),
    xp: Math.round(u.xp),
    item: item || null,
    to: best ? best.id : 0,
    by: killer ? killer.id : 0,
    x: u.x,
    z: u.z,
  });
}

// Pogled: zivi bosovi u oblasti igraca (traka na velikom ekranu i telefonu), najvise `max`.
export function bossesView(s, max = 4) {
  const out = [];
  for (const e of s.enemies) {
    if (!e.boss || e.dead || (e.area ?? 'main') !== s.area) continue;
    const d = e.def,
      ph = e.rage > 0 ? d.phases[e.rage - 1] : null;
    out.push({
      id: e.id,
      kind: e.kind,
      name: d.name,
      title: d.title || '',
      hp: Math.ceil(e.hp),
      maxHp: Math.ceil(e.maxHp),
      phase: e.rage,
      of: phaseCount(d),
      phaseName: ph?.name || '',
      immune: !!e.immune,
      // TD dvostruki stit: 'shut' = trenutno ga ne udaraju i junak i kula (td-towers.js)
      guard: e.guard ? (s.hooks.guardOpen?.(s, e) ? 'open' : 'shut') : null,
      key: d.invulnerableWhile?.alive || null,
      // mehanike bosa: najava koja traje (kljuc natpisa i sekunde) i kratko objasnjenje cake
      alert:
        e.alert && s.t < e.alert.until ? { text: e.alert.text, t: Math.round((e.alert.until - s.t) * 10) / 10 } : null,
      hint: e.hint && s.t < e.hint.until ? e.hint.text : '',
    });
    if (out.length >= max) break;
  }
  return out;
}
