// Seme sadrzaja i validate(registry). Greske su citljive poruke "vrsta/id: sta ne valja"; prazan niz = sve u redu.
// Validator zna samo opste oblike (tipove efekata, oblike, vrste faza), nikad konkretan sadrzaj.
import { createRegistry, KINDS } from './registry.js';
import { EFFECT_TYPES, SHAPES, NESTED, TELEGRAPH_SHAPES } from '../sim/effects.js';
import { PHASE_KINDS, EVENT_KINDS } from '../sim/director.js';
import { TD_EFFECTS } from '../sim/td.js';
// pasive junaka (magije) i pasive poboljsanja (izbor na nivou) imaju razlicite okidace: dva imena, bez sudara
import { UPGRADE_TYPES, PASSIVE_ON as UPGRADE_PASSIVE_ON } from '../sim/upgrades.js';
import { TALENT_TYPES } from '../sim/talents.js';
import { AIM_SHAPES, RANK_FIELDS, resolveAbility, hasEffectKey } from '../sim/abilities.js';
import { CLASSES, CLASS_RULES } from '../sim/classes.js';
import { PASSIVE_ON } from '../sim/passives.js';
import { RARITIES, validateIcon } from '../ui/icons.js';

export {
  EFFECT_TYPES,
  SHAPES,
  PHASE_KINDS,
  EVENT_KINDS,
  TD_EFFECTS,
  UPGRADE_TYPES,
  UPGRADE_PASSIVE_ON,
  AIM_SHAPES,
  CLASSES,
  PASSIVE_ON,
  RARITIES,
};
export const TARGETS = ['self', 'aim', 'point', 'enemy'];
export const ATTACKS = ['melee', 'ranged'];
export const GROUPS = ['predanja', 'bogovi', 'vizionari', 'cudni'];
export const ITEM_KINDS = ['item', 'consumable', 'book', 'rare'];
export const ITEM_STATS = ['hp', 'dmg', 'armor', 'speed', 'atkSpeed', 'power', 'regen', 'range', 'cdr', 'lifesteal'];
export const BUFF_STATS = ['dmg', 'atkSpeed', 'speed', 'armor'];
export const TEAM_STATS = [...ITEM_STATS, 'gold', 'xp'];
export const STATUS_FLAGS = ['stun', 'root', 'silence', 'slow', 'dot', 'miss', 'vuln', 'armor'];
export const MOD_KEYS = [
  'hp',
  'dmg',
  'speed',
  'count',
  'gold',
  'xp',
  'well',
  'heal',
  'bossHp',
  'bossCount',
  'interval',
  'structureHp',
  'dmgTaken',
  'respawn',
  'gateHp',
  'repairCost',
  'vote',
];
export const HERO_BASE = {
  hp: [1, 1e5],
  dmg: [0, 1e4],
  armor: [-20, 200],
  speed: [0.5, 20],
  range: [0.5, 20],
  atkCd: [0.1, 5],
};
export const ID_RE = /^[a-z0-9][a-z0-9-]*$/;

const isNum = v => typeof v === 'number' && Number.isFinite(v);
const isStr = v => typeof v === 'string' && v.length > 0;
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
// broj ili { base, perLevel }
const isVal = v => isNum(v) || (isObj(v) && isNum(v.base ?? 0) && isNum(v.perLevel ?? 0));

export function validate(input) {
  const reg = input && typeof input.get === 'function' ? input : createRegistry(input || {});
  const errors = [];
  const err = (where, msg) => errors.push(`${where}: ${msg}`);
  const num = (where, name, v, lo, hi, optional = false) => {
    if (v === undefined && optional) return;
    if (!isNum(v) || v < lo || v > hi) err(where, `${name} mora biti broj u [${lo}, ${hi}] (sada ${v})`);
  };

  // jedinstveni id-jevi u svakoj vrsti, i cudovista + bosovi zajedno (dele prostor imena)
  for (const k of KINDS) {
    const seen = new Set();
    for (const x of reg[k]) {
      if (!isStr(x.id) || !ID_RE.test(x.id)) err(k, `los id ${JSON.stringify(x.id)}`);
      else if (seen.has(x.id)) err(`${k}/${x.id}`, 'id nije jedinstven');
      seen.add(x.id);
    }
  }
  for (const b of reg.bosses) if (reg.monster(b.id)) err(`bosses/${b.id}`, 'isti id postoji i medju cudovistima');

  const statusIds = new Set();
  for (const m of reg.modes) for (const st of m.statuses || []) statusIds.add(st.id);

  // TD rezim (docs/ENGINE.md 8): kule (vrste, nivoi, efekti), talasi i pravila gradnje
  function tdMode(w, T, unitRef, units) {
    const B = T.build || {};
    num(w, 'td.build.size', B.size ?? 2, 1, 4);
    num(w, 'td.build.reach', B.reach ?? 3.5, 1, 10);
    for (const k of ['max', 'walls'])
      if (B[k])
        (num(w, `td.build.${k}.base`, B[k].base, 0, 500), num(w, `td.build.${k}.perPlayer`, B[k].perPlayer, 0, 100));
    num(w, 'td.build.refund', B.refund ?? 0.7, 0, 1);
    if (T.lanes?.open) {
      for (const [i, r] of T.lanes.open.entries())
        if (!isNum(r.wave) || !Array.isArray(r.n) || r.n.length !== 8 || !r.n.every(v => v >= 1 && v <= 8))
          err(w, `td.lanes.open[${i}]: { wave, n: [8 brojeva 1-8] }`);
    } else num(w, 'td.lanes.min', T.lanes?.min ?? 2, 1, 8);
    num(w, 'td.leak.dmg', T.leak?.dmg ?? 60, 0, 1e6);
    const ids = new Set();
    if (!Array.isArray(T.towers) || !T.towers.length) err(w, 'td.towers je neprazan niz');
    else if (T.towers.length > 20) err(w, 'td.towers: najvise 20 vrsta (telefon)');
    // red tabele: zajednicke brojke i ono sto njegov efekat trazi
    const row = (rw, L, eff) => {
      num(rw, 'cost', L.cost, 0, 1e5);
      num(rw, 'dmg', L.dmg, 0, 1e5);
      num(rw, 'range', L.range, 1, 20);
      num(rw, 'atkCd', L.atkCd, 0.1, 20);
      if (eff?.type === 'chain') num(rw, 'jumps', L.jumps, 1, 12);
      if (eff?.type === 'splash') num(rw, 'radius', L.radius, 0.5, 6);
      if (eff?.type === 'multi') num(rw, 'targets', L.targets, 2, 10);
      if (eff?.type === 'heal') num(rw, 'heal', L.heal, 0, 1e4);
      if (eff?.type === 'income') num(rw, 'gold', L.gold, 0, 1e4);
      if (eff?.type === 'summon') (num(rw, 'hp', L.hp, 1, 1e6), num(rw, 'max', L.max, 1, 8));
      if (eff?.type === 'aura' && !(L.aura > 0 || L.speed > 0)) err(rw, 'aura treba aura ili speed');
    };
    const effect = (ew, e) => {
      if (!TD_EFFECTS.includes(e?.type)) err(ew, `effect.type mora biti ${TD_EFFECTS.join('|')}`);
      for (const k of ['status', 'also']) if (e?.[k] && !statusIds.has(e[k])) err(ew, `nepoznat status ${e[k]}`);
      if (e?.target && !['strong', 'fresh'].includes(e.target)) err(ew, `nepoznat target ${e.target}`);
    };
    for (const t of T.towers || []) {
      const tw = `${w} kula ${t.id}`;
      if (!isStr(t.id) || !ID_RE.test(t.id) || ids.has(t.id)) err(tw, 'los ili ponovljen id');
      ids.add(t.id);
      if (!isStr(t.name) || !isStr(t.model) || !isStr(t.desc)) err(tw, 'treba name, desc i model');
      if (!['lavirint', 'napad', 'magija', 'podrska'].includes(t.cat)) err(tw, `nepoznata kategorija ${t.cat}`);
      effect(tw, t.effect);
      if (!Array.isArray(t.levels) || !t.levels.length || t.levels.length > 5) err(tw, 'levels: 1-5 nivoa');
      for (const [i, L] of (t.levels || []).entries()) row(`${tw} nivo ${i + 1}`, L, t.roles ? null : t.effect);
      for (const [r, v] of Object.entries(t.roles || {})) effect(`${tw} klasa ${r}`, v.effect);
      if (t.branches && t.branches.length !== 2) err(tw, 'branches: tacno dve grane');
      if (t.wall && t.levels?.[0]?.cost > 30) err(tw, 'zid mora biti jeftin (do 30)');
      for (const b of t.branches || []) {
        if (!ID_RE.test(b.id ?? '') || !isStr(b.name) || !isStr(b.desc)) err(tw, 'grana treba id, name i desc');
        effect(`${tw}/${b.id}`, b.effect);
        for (const [i, L] of (b.levels || []).entries()) row(`${tw}/${b.id} nivo ${i + 3}`, L, b.effect);
      }
    }
    for (const [h, list] of Object.entries(T.favorites || {})) {
      if (!reg.hero(h)) err(w, `favorites: nepoznat junak ${h}`);
      for (const id of list) if (!ids.has(id)) err(w, `favorites ${h}: nepoznata kula ${id}`);
    }
    const W = T.waves;
    if (!isObj(W) || !Array.isArray(W.tiers) || !W.tiers.length) return err(w, 'td.waves.tiers');
    num(w, 'td.waves.count', W.count, 1, 100);
    num(w, 'td.waves.first', W.first ?? 30, 0, 600);
    num(w, 'td.waves.every', W.every ?? 0.8, 0.05, 10);
    W.tiers.forEach((t, j) => units(`td tier ${j}`, t.units));
    for (const b of W.bosses || []) {
      unitRef('td boss', b.unit);
      num(w, `td boss ${b.unit} hp`, b.hp ?? 1, 0.01, 10);
    }
  }

  function effects(where, list, depth = 0) {
    if (!Array.isArray(list) || list.length === 0) return err(where, 'efekti moraju biti neprazan niz');
    list.forEach((e, i) => effect(`${where}.effects[${i}]`, e, depth));
  }
  function effect(w, e, depth) {
    if (!isObj(e)) return err(w, 'efekat nije objekat');
    if (!EFFECT_TYPES.includes(e.type)) return err(w, `nepoznat tip efekta ${JSON.stringify(e.type)}`);
    if (e.shape !== undefined && !SHAPES.includes(e.shape)) err(w, `nepoznat oblik ${JSON.stringify(e.shape)}`);
    for (const f of [
      'amount',
      'radius',
      'length',
      'width',
      'dur',
      'dist',
      'range',
      'jumps',
      'count',
      'spread',
      'threshold',
      'value',
      't',
    ])
      if (e[f] !== undefined && !isVal(e[f])) err(w, `${f} mora biti broj ili { base, perLevel }`);
    for (const f of ['atk', 'angle', 'tick', 'interval', 'cost', 'ratio', 'falloff', 'pct', 'air', 'speed'])
      if (e[f] !== undefined && !isNum(e[f])) err(w, `${f} mora biti broj`);
    if (e.key !== undefined && !isStr(e.key)) err(w, 'key mora biti rec');
    if (e.pierce !== undefined && e.pierce !== true && !isVal(e.pierce)) err(w, 'pierce je broj ili true');
    if (e.tick !== undefined) num(w, 'tick', e.tick, 0.05, 60);
    if (e.type === 'leap') num(w, 'air', e.air ?? 0.45, 0, 3);
    if (e.type === 'missile') num(w, 'speed', e.speed ?? 18, 2, 80);
    if (e.type === 'wall' && e.orient !== undefined && !['across', 'along'].includes(e.orient))
      err(w, 'wall.orient mora biti across|along');
    if (e.type === 'revive') num(w, 'pct', e.pct ?? 0.5, 0.05, 1);
    if (e.type === 'delay' && e.shape !== undefined && !TELEGRAPH_SHAPES.includes(e.shape))
      err(w, `delay.shape mora biti ${TELEGRAPH_SHAPES.join('|')}`);
    if (e.status !== undefined && !statusIds.has(e.status)) err(w, `nepoznat status ${JSON.stringify(e.status)}`);
    if (e.type === 'status' && !e.status) err(w, 'status efekat nema status');
    if (e.type === 'buff' && !BUFF_STATS.includes(e.stat)) err(w, `buff: nepoznat stat ${JSON.stringify(e.stat)}`);
    if (e.type === 'damage' && e.amount === undefined && e.atk === undefined) err(w, 'steta bez amount i atk');
    if (e.type === 'chain' && e.amount === undefined && e.atk === undefined) err(w, 'lanac bez amount i atk');
    if (e.type === 'drain') num(w, 'cost', e.cost ?? 0.1, 0.01, 0.9);
    if (e.type === 'summon') {
      if (e.monster !== undefined) {
        if (!reg.unit(e.monster)) err(w, `prizvano cudoviste ne postoji: ${e.monster}`);
      } else if (!isObj(e.unit) || !isStr(e.unit.model)) err(w, 'summon treba unit { model, ... } ili monster');
      else {
        for (const f of ['hp', 'dmg', 'dur']) if (e.unit[f] !== undefined && !isVal(e.unit[f])) err(w, `unit.${f} los`);
        if (e.unit.onHit && !statusIds.has(e.unit.onHit.status)) err(w, 'unit.onHit: nepoznat status');
      }
    }
    if (NESTED.includes(e.type)) {
      // zona/aura/projektil/odlozen udar moraju imati pod-efekte; skok, juris i zid smeju bez njih
      const must = ['zone', 'barrage', 'aura', 'missile', 'delay'].includes(e.type);
      if (!must && e.effects === undefined) return;
      if (depth > 2) return err(w, 'pod-efekti su preduboko ugnjezdeni');
      effects(w, e.effects, depth + 1);
    }
  }

  function aimData(where, a) {
    if (!isObj(a)) return err(where, 'aim mora biti objekat { shape, range, r?, width?, length?, arc? }');
    if (!AIM_SHAPES.includes(a.shape)) err(where, `aim.shape mora biti ${AIM_SHAPES.join('|')}`);
    for (const f of ['range', 'r', 'width', 'length'])
      if (a[f] !== undefined && !isVal(a[f])) err(where, `aim.${f} mora biti broj ili { base, perLevel }`);
    num(where, 'aim.arc', a.arc, 5, 360, true);
  }

  // rangovi: rastuci nivoi, poznata polja, ispravni efekti posle svakog ranga
  function ranks(where, ab) {
    if (ab.ranks === undefined) return;
    if (!Array.isArray(ab.ranks) || !ab.ranks.length) return err(where, 'ranks je neprazan niz { level, ... }');
    let prev = 0,
      cur = ab.effects || [];
    ab.ranks.forEach((r, i) => {
      const w = `${where}.ranks[${i}]`;
      if (!isObj(r)) return err(w, 'rang nije objekat');
      if (!Number.isInteger(r.level) || r.level < 1 || r.level > 30 || r.level <= prev)
        err(w, `level mora biti ceo broj 1-30, veci od prethodnog (sada ${r.level})`);
      prev = r.level;
      for (const k in r) if (!RANK_FIELDS.includes(k)) err(w, `nepoznato polje ${k}`);
      num(w, 'cd', r.cd, 0, 600, true);
      num(w, 'range', r.range, 0, 40, true);
      num(w, 'mult', r.mult, 0.1, 10, true);
      num(w, 'radius', r.radius, 0.1, 5, true);
      if (r.aim) aimData(w, { ...(ab.aim || {}), ...r.aim });
      if (r.effects) cur = r.effects;
      if (r.patch !== undefined) {
        if (!isObj(r.patch)) err(w, 'patch je { kljuc|indeks: { polja } }');
        else for (const k in r.patch) if (!hasEffectKey(cur, k)) err(w, `patch: nema efekta ${k}`);
      }
      if (r.add !== undefined && !Array.isArray(r.add)) err(w, 'add je niz efekata');
      const res = resolveAbility(ab, r.level, null);
      cur = res.effects;
      effects(w, res.effects);
    });
  }

  function ability(where, ab, opts = {}) {
    if (!isObj(ab)) return err(where, 'magija nije objekat');
    if (!isStr(ab.id)) err(where, 'magija nema id');
    if (!opts.monster && (!isStr(ab.name) || !isStr(ab.desc))) err(where, 'magija treba name i desc');
    num(where, 'cd', ab.cd, 0, 600);
    if (!TARGETS.includes(ab.target)) err(where, `target mora biti jedno od ${TARGETS.join('|')}`);
    num(where, 'range', ab.range, 0, 40, true);
    if (ab.tags !== undefined && !(Array.isArray(ab.tags) && ab.tags.every(isStr))) err(where, 'tags je niz reci');
    if (ab.aim !== undefined) aimData(where, ab.aim);
    else if (opts.full && (ab.target === 'point' || ab.target === 'aim'))
      err(where, 'magija koja se nisani treba aim { shape, range, ... } (indikator na tlu)');
    effects(where, ab.effects);
    ranks(where, ab);
  }

  function passive(where, p) {
    if (!isObj(p)) return err(where, 'passive mora biti objekat');
    if (!isStr(p.id) || !isStr(p.name) || !isStr(p.desc)) err(where, 'passive treba id, name i desc');
    if (!PASSIVE_ON.includes(p.on)) err(where, `passive.on mora biti ${PASSIVE_ON.join('|')}`);
    num(where, 'passive.every', p.every, p.on === 'tick' ? 0.1 : 1, 600, true);
    num(where, 'passive.cd', p.cd, 0, 600, true);
    num(where, 'passive.chance', p.chance, 0, 1, true);
    num(where, 'passive.below', p.below, 0, 1, true);
    num(where, 'passive.range', p.range, 0, 40, true);
    if (p.tags !== undefined && !(Array.isArray(p.tags) && p.tags.every(isStr))) err(where, 'passive.tags je niz reci');
    effects(where, p.effects);
    ranks(where, p);
  }

  // klasa: melee/ranged, mora da se slaze sa vrstom napada i da postuje granice klase
  function heroClass(w, h) {
    if (h.class === undefined) {
      if (!h.draft) err(w, `gotov junak treba class: ${CLASSES.join('|')}`);
      return;
    }
    if (!CLASSES.includes(h.class)) return err(w, `class mora biti ${CLASSES.join('|')}`);
    if (h.attack?.kind !== h.class) err(w, `class ${h.class} a attack.kind ${h.attack?.kind}`);
    const rules = CLASS_RULES[h.class];
    if (isObj(h.base)) for (const k in rules) num(w, `${h.class} base.${k}`, h.base[k] ?? 0, ...rules[k]);
  }

  function attack(w, a) {
    if (!isObj(a) || !ATTACKS.includes(a.kind)) return err(w, 'attack.kind mora biti melee|ranged');
    const c = a.cleave;
    if (c !== undefined && c !== false && !isNum(c)) {
      if (!isObj(c)) err(w, 'attack.cleave je { arc, r, pct } (ili broj u starom zapisu)');
      else {
        num(w, 'attack.cleave.arc', c.arc, 10, 360, true);
        num(w, 'attack.cleave.r', c.r, 0.5, 8, true);
        num(w, 'attack.cleave.pct', c.pct, 0, 2, true);
      }
    }
    num(w, 'attack.speed', a.speed, 4, 80, true);
    if (a.splash !== undefined) {
      if (!isObj(a.splash)) err(w, 'attack.splash je { r, pct }');
      else {
        num(w, 'attack.splash.r', a.splash.r, 0.2, 5);
        num(w, 'attack.splash.pct', a.splash.pct, 0, 2, true);
      }
    }
  }

  function combos(where, list) {
    if (list === undefined) return;
    if (!Array.isArray(list)) return err(where, 'combos mora biti niz');
    list.forEach((c, i) => {
      const w = `${where}.combos[${i}]`;
      if (!statusIds.has(c.status)) err(w, `nepoznat status ${JSON.stringify(c.status)}`);
      if (!isStr(c.tag)) err(w, 'tag mora biti rec');
      if (!isObj(c.bonus)) return err(w, 'bonus mora biti objekat');
      num(w, 'bonus.mult', c.bonus.mult, 0, 10, true);
      num(w, 'bonus.jumps', c.bonus.jumps, 0, 20, true);
      num(w, 'bonus.range', c.bonus.range, 0, 5, true);
      if (c.bonus.effect) effect(`${w}.bonus.effect`, c.bonus.effect, 2);
    });
  }

  // parry, izmicanje i kombo (docs/KOMBO.md): prozor u granicama koje igrac moze da pogodi, zavrsni udarci su efekti
  function kombo(w, k) {
    if (!isObj(k)) return err(w, 'mora biti objekat');
    num(w, 'window', k.window, 0.2, 1);
    num(w, 'late', k.late, 0, 0.3);
    num(w, 'cd', k.cd, 0.5, 20);
    num(w, 'cdOk', k.cdOk, 0.1, k.cd ?? 20);
    num(w, 'max', k.max, 1, 50);
    num(w, 'decayAfter', k.decayAfter, 0, 60);
    num(w, 'decayEvery', k.decayEvery, 0.1, 60);
    num(w, 'hitGain', k.hitGain, 0, 10);
    num(w, 'guardGain', k.guardGain, 0, 20);
    num(w, 'powerPerStack', k.powerPerStack, 0, 0.05);
    if (!isObj(k.parry) || !isObj(k.dodge)) return err(w, 'treba parry i dodge');
    num(w, 'parry.range', k.parry.range, 0.5, 6);
    num(w, 'parry.stun', k.parry.stun, 0, 4);
    num(w, 'parry.counter', k.parry.counter, 0, 10);
    num(w, 'dodge.dist', k.dodge.dist, 0, 6);
    num(w, 'dodge.iframes', k.dodge.iframes, 0.1, 1);
    if (k.heavy !== undefined) {
      num(w, 'heavy.every', k.heavy.every, 2, 20);
      num(w, 'heavy.t', k.heavy.t, 0.4, 3);
      num(w, 'heavy.mult', k.heavy.mult, 0, 5);
      num(w, 'heavy.radius', k.heavy.radius, 0.5, 4);
    }
    if (!isObj(k.finishers) || !Object.keys(k.finishers).length) return err(w, 'treba finishers { vrsta: [efekti] }');
    for (const [id, list] of Object.entries(k.finishers)) effects(`${w}.finishers.${id}`, list);
    for (const [role, id] of Object.entries(k.roles || {}))
      if (!k.finishers[id]) err(w, `roles.${role}: nema zavrsnog udarca ${id}`);
  }

  for (const h of reg.heroes) {
    const w = `heroes/${h.id}`;
    if (!isStr(h.name)) err(w, 'nema ime');
    if (!GROUPS.includes(h.group)) err(w, `druzina mora biti jedna od ${GROUPS.join('|')}`);
    if (!isStr(h.role)) err(w, 'nema ulogu');
    if (!isStr(h.model)) err(w, 'nema model');
    if (!isObj(h.base)) err(w, 'nema base');
    else for (const k in HERO_BASE) num(w, `base.${k}`, h.base[k], ...HERO_BASE[k]);
    if (h.grow !== undefined && (!isObj(h.grow) || !Object.values(h.grow).every(isNum))) err(w, 'grow su brojevi');
    attack(w, h.attack);
    heroClass(w, h);
    if (h.passive !== undefined) passive(`${w}.passive`, h.passive);
    else if (!h.draft) err(w, 'gotov junak treba passive { id, name, desc, on, effects }');
    if (!Array.isArray(h.abilities)) err(w, 'nema magije');
    else {
      if (!h.draft && h.abilities.length !== 4) err(w, `junak mora imati 4 magije (ima ${h.abilities.length})`);
      const ids = new Set();
      h.abilities.forEach((ab, i) => {
        ability(`${w}.abilities[${i}]`, ab, { full: !h.draft });
        if (ids.has(ab.id)) err(w, `magija ${ab.id} dvaput`);
        ids.add(ab.id);
      });
      if (h.passive?.id) ids.add(h.passive.id);
      const t = h.transform;
      if (!h.draft && !isObj(t)) err(w, 'nema preobrazaj');
      if (isObj(t)) {
        num(w, 'transform.level', t.level, 2, 30);
        if (!isStr(t.model)) err(w, 'transform.model nedostaje');
        if (t.mult && !Object.values(t.mult).every(isNum)) err(w, 'transform.mult su brojevi');
        for (const id in t.upgrades || {}) {
          if (!ids.has(id)) err(w, `transform.upgrades: nema magije ${id}`);
          const u = t.upgrades[id];
          if (u.effects) effects(`${w}.transform.upgrades.${id}`, u.effects);
        }
      }
    }
    combos(w, h.combos);
  }

  const unit = (k, m) => {
    const w = `${k}/${m.id}`;
    if (!isStr(m.name)) err(w, 'nema ime');
    if (!isStr(m.model)) err(w, 'nema model');
    num(w, 'hp', m.hp, 1, 1e7);
    num(w, 'dmg', m.dmg, 0, 1e5);
    num(w, 'armor', m.armor ?? 0, -20, 500);
    num(w, 'speed', m.speed, 0, 20);
    num(w, 'range', m.range, 0.3, 20);
    num(w, 'atkCd', m.atkCd, 0.1, 10);
    num(w, 'gold', m.gold ?? 0, 0, 1e5);
    num(w, 'xp', m.xp ?? 0, 0, 1e6);
    if (!Array.isArray(m.tags)) err(w, 'tags mora biti niz');
    (m.abilities || []).forEach((ab, i) => ability(`${w}.abilities[${i}]`, ab, { monster: true }));
    for (const mn of m.minions || []) if (!reg.unit(mn.unit)) err(w, `pratilac ne postoji: ${mn.unit}`);
    if (m.invulnerableWhile && !reg.unit(m.invulnerableWhile.alive))
      err(w, `invulnerableWhile.alive ne postoji: ${m.invulnerableWhile.alive}`);
    for (const d of m.drops || []) if (!reg.item(d)) err(w, `drop ne postoji: ${d}`);
    (m.phases || []).forEach((ph, i) => {
      const pw = `${w}.phases[${i}]`;
      if (ph.below === undefined && ph.after === undefined) err(pw, 'faza treba below (udeo zivota) ili after (s)');
      if (ph.below !== undefined) num(pw, 'below', ph.below, 0, 1);
      if (ph.after !== undefined) num(pw, 'after', ph.after, 0, 3600);
      if (ph.name !== undefined && !isStr(ph.name)) err(pw, 'name mora biti tekst');
      const casts = ph.cast === undefined ? [] : Array.isArray(ph.cast) ? ph.cast : [ph.cast];
      for (const c of casts) if (!m.abilities?.[c]) err(pw, `cast: nema magije ${c}`);
    });
    // magija po fazama: from/until su indeksi faza (0 = pocetna, n = posle n-tog praga)
    (m.abilities || []).forEach((ab, i) => {
      const n = (m.phases || []).length;
      for (const f of ['from', 'until'])
        if (ab[f] !== undefined && !(Number.isInteger(ab[f]) && ab[f] >= 0 && ab[f] <= n))
          err(`${w}.abilities[${i}]`, `${f} mora biti indeks faze 0..${n}`);
    });
    if (m.onHit && !statusIds.has(m.onHit.status)) err(w, 'onHit: nepoznat status');
  };
  for (const m of reg.monsters) unit('monsters', m);
  for (const b of reg.bosses) unit('bosses', b);

  for (const it of reg.items) {
    const w = `items/${it.id}`;
    if (!isStr(it.name) || !isStr(it.desc)) err(w, 'predmet treba name i desc (citljiv opis)');
    if (!ITEM_KINDS.includes(it.kind)) err(w, `kind mora biti ${ITEM_KINDS.join('|')}`);
    // retkost (boja okvira) i pixel ikonica iz content/icons (ista na telefonu i velikom ekranu)
    if (!RARITIES.includes(it.rarity)) err(w, `rarity mora biti ${RARITIES.join('|')}`);
    if (!isStr(it.icon)) err(w, 'predmet treba icon (id ikonice)');
    else if (!reg.icon(it.icon)) err(w, `ikonica ne postoji: ${it.icon}`);
    if (it.kind === 'rare') num(w, 'value', it.value, 0, 1e6);
    else num(w, 'cost', it.cost, 0, 1e6);
    for (const k in it.stats || {}) {
      if (!ITEM_STATS.includes(k)) err(w, `nepoznat stat ${k}`);
      else if (!isNum(it.stats[k])) err(w, `stat ${k} nije broj`);
    }
    if (it.permanent && it.kind !== 'book') err(w, 'trajni predmet je knjiga (kind: book)');
    if (it.stack !== undefined) num(w, 'stack', it.stack, 1, 99);
    if (it.use) {
      num(w, 'use.cd', it.use.cd ?? 0, 0, 600);
      num(w, 'use.refresh', it.use.refresh, 0, 1, true);
      if (it.use.effects !== undefined || !it.use.refresh) effects(`${w}.use`, it.use.effects);
    }
    if (it.recipe !== undefined) {
      if (!Array.isArray(it.recipe) || it.recipe.length < 2 || it.recipe.length > 4)
        err(w, 'recipe je niz od 2-4 id-ja delova');
      else
        for (const pid of it.recipe) {
          const part = reg.item(pid);
          if (!part) err(w, `recept: deo ne postoji ${pid}`);
          else if (pid === it.id) err(w, 'recept sadrzi sam sebe');
          else if (part.permanent) err(w, `recept: knjiga ${pid} ne moze biti deo`);
        }
      if (it.kind !== 'item') err(w, 'recept pravi obican predmet (kind: item)');
    }
    if (it.kind === 'consumable' && !(it.use && it.use.consume)) err(w, 'potrosni predmet treba use.consume');
  }

  for (const m of reg.modes) {
    const w = `modes/${m.id}`;
    if (!isStr(m.name)) err(w, 'nema ime');
    if (!isStr(m.objective)) err(w, 'nema objective (kljuc teksta)');
    for (const st of m.statuses || []) {
      if (!isStr(st.id)) err(w, 'status bez id');
      for (const k in st)
        if (k !== 'id' && k !== 'name' && !STATUS_FLAGS.includes(k)) err(w, `status ${st.id}: nepoznato ${k}`);
    }
    combos(w, m.combos);
    if (m.kombo !== undefined) kombo(`${w}.kombo`, m.kombo);
    if (!isObj(m.well)) err(w, 'nema well');
    else num(w, 'well.hp', m.well.hp, 1, 1e7);
    const eco = m.economy;
    if (!isObj(eco) || !isObj(eco.xp) || !isObj(eco.respawn)) err(w, 'economy { xp, respawn, ... } nedostaje');
    if (!isObj(m.shop) || !Array.isArray(m.shop.items)) err(w, 'shop.items nedostaje');
    else
      for (const id of m.shop.items) {
        const it = reg.item(id);
        if (!it) err(w, `prodavnica: nema predmeta ${id}`);
        else if (it.kind === 'rare') err(w, `prodavnica: retki predmet ${id} se ne prodaje`);
      }
    const unitRef = (where, id) => {
      if (!reg.unit(id)) err(w, `${where}: nepoznata jedinica ${id}`);
    };
    const units = (where, list) => {
      if (!Array.isArray(list) || !list.length) return err(w, `${where}: units je neprazan niz [id, broj]`);
      for (const u of list) {
        if (!Array.isArray(u) || !isNum(u[1])) err(w, `${where}: los par ${JSON.stringify(u)}`);
        else unitRef(where, u[0]);
      }
    };
    if (!Array.isArray(m.phases) || !m.phases.length) err(w, 'nema faze');
    else
      m.phases.forEach((ph, i) => {
        const pw = `faza ${ph.id || i}`;
        if (!PHASE_KINDS.includes(ph.kind)) return err(w, `${pw}: nepoznata vrsta ${ph.kind}`);
        if (!isStr(ph.text)) err(w, `${pw}: nema text (kljuc)`);
        if (ph.kind === 'lanes') {
          const wv = ph.waves;
          if (!isObj(wv) || !Array.isArray(wv.tiers) || !wv.tiers.length) return err(w, `${pw}: waves.tiers`);
          num(w, `${pw} interval`, wv.interval, 1, 600);
          wv.tiers.forEach((t, j) => units(`${pw} tier ${j}`, t.units));
          if (wv.super) unitRef(pw, wv.super);
          if (!isObj(ph.barracks)) err(w, `${pw}: nema barracks`);
          else num(w, `${pw} barracks.hp`, ph.barracks.hp, 1, 1e8);
        }
        if (ph.kind === 'towers') {
          if (!isObj(ph.tower)) err(w, `${pw}: nema tower`);
          else {
            num(w, `${pw} tower.hp`, ph.tower.hp, 1, 1e8);
            if (ph.tower.status && !statusIds.has(ph.tower.status.status)) err(w, `${pw}: nepoznat status kule`);
          }
        }
        if (ph.kind === 'final') {
          units(pw, ph.units);
          if (ph.boss) unitRef(pw, ph.boss);
        }
        if (ph.kind === 'arenas') {
          if (!Array.isArray(ph.bosses) || !ph.bosses.length) err(w, `${pw}: nema bosova`);
          else ph.bosses.forEach(b => unitRef(pw, b));
        }
      });
    const evIds = new Set();
    for (const ev of m.events || []) {
      const ew = `dogadjaj ${ev.id}`;
      if (evIds.has(ev.id)) err(w, `${ew}: id dvaput`);
      evIds.add(ev.id);
      if (!EVENT_KINDS.includes(ev.kind)) err(w, `${ew}: nepoznata vrsta ${ev.kind}`);
      if (ev.at === undefined && ev.kills === undefined) err(w, `${ew}: treba at (s) ili kills`);
      if (ev.boss) unitRef(ew, ev.boss);
      if ((ev.kind === 'survive' || ev.kind === 'guardian') && !ev.boss) err(w, `${ew}: nema bosa`);
      if (ev.kind === 'farm') {
        if (!Array.isArray(ev.units) || !ev.units.length) err(w, `${ew}: farm treba units`);
        else ev.units.forEach(u => unitRef(ew, u));
      }
      if (ev.kind !== 'guardian') num(w, `${ew} dur`, ev.dur, 1, 3600);
      if (ev.kind === 'hunt') {
        if (!reg.unit(ev.unit)) err(w, `${ew}: lov treba unit koji postoji`);
        num(w, `${ew} count`, ev.count ?? 1, 1, 20);
      }
      num(w, `${ew} goal`, ev.goal, 1, 1e5, true);
      if (ev.reward?.item && !reg.item(ev.reward.item)) err(w, `${ew}: nagrada ne postoji ${ev.reward.item}`);
    }
    if (m.wishes) {
      const ids = new Set();
      for (const wi of m.wishes.pool || []) {
        if (ids.has(wi.id)) err(w, `zelja ${wi.id} dvaput`);
        ids.add(wi.id);
        if (!isStr(wi.name) || !isStr(wi.desc)) err(w, `zelja ${wi.id}: treba name i desc`);
        for (const k in wi.stats || {}) if (!TEAM_STATS.includes(k)) err(w, `zelja ${wi.id}: nepoznat stat ${k}`);
      }
      if ((m.wishes.pool || []).length < (m.wishes.offer ?? 3)) err(w, 'premalo zelja za ponudu');
    }
    if (m.surge) {
      const S = m.surge,
        ids = new Set();
      num(w, 'surge.size', S.size ?? 1, 0.1, 20);
      num(w, 'surge.ramp', S.ramp ?? 1, 1, 100);
      num(w, 'surge.late', S.late ?? 0, 0, 2);
      num(w, 'surge.solo', S.solo ?? 1, 0, 1);
      num(w, 'surge.cap', S.cap ?? 350, 20, 2000);
      if (S.super) unitRef('surge.super', S.super);
      for (const k of ['hp', 'dmg', 'gold', 'xp']) num(w, `surge.champion.${k}`, S.champion?.[k] ?? 1, 1, 20);
      if (!Array.isArray(S.squads) || !S.squads.some(q => !q.from))
        err(w, 'surge.squads: bar jedna ceta od prvog talasa');
      for (const q of S.squads || []) {
        if (!isStr(q.id) || ids.has(q.id)) err(w, `surge ceta ${q.id}: los ili ponovljen id`);
        ids.add(q.id);
        units(`surge ceta ${q.id}`, q.units);
      }
    }
    if (m.recall) {
      num(w, 'recall.channel', m.recall.channel ?? 3, 0, 30);
      num(w, 'recall.cd', m.recall.cd ?? 30, 0, 600);
    }
    if (m.upgrades) {
      const U = m.upgrades;
      if (!Array.isArray(U.levels) || !U.levels.every(L => Number.isInteger(L) && L >= 2 && L <= 100))
        err(w, 'upgrades.levels je niz nivoa (2-100)');
      num(w, 'upgrades.offer', U.offer ?? 3, 1, 4);
      num(w, 'upgrades.auto', U.auto ?? 20, 1, 600);
    }
    if (m.farms) {
      if (!Array.isArray(m.farms.tiers) || !m.farms.tiers.length) err(w, 'farms.tiers je neprazan niz');
      else
        for (const t of m.farms.tiers) {
          num(w, 'farms.tier', t.tier, 1, 9);
          num(w, `farms tier ${t.tier} respawn`, t.respawn ?? 45, 1, 3600);
          units(`farma ${t.tier}`, t.units);
        }
    }
    if (m.castle) {
      const C = m.castle;
      num(w, 'castle.gate.hp', C.gate?.hp ?? 5000, 1, 1e8);
      const lv = C.tower?.levels;
      if (lv !== undefined && (!Array.isArray(lv) || !lv.length)) err(w, 'castle.tower.levels je neprazan niz');
      else
        (lv || []).forEach((L, i) => {
          num(w, `kula nivo ${i + 1} hp`, L.hp, 1, 1e8);
          num(w, `kula nivo ${i + 1} dmg`, L.dmg, 0, 1e6);
          num(w, `kula nivo ${i + 1} range`, L.range, 1, 30);
          num(w, `kula nivo ${i + 1} atkCd`, L.atkCd, 0.1, 10);
          if (i > 0) num(w, `kula nivo ${i + 1} cost`, L.cost, 0, 1e6);
        });
      num(w, 'castle.repair.cost', C.repair?.cost ?? 0, 0, 1e6);
      num(w, 'castle.rebuild.cost', C.rebuild?.cost ?? 0, 0, 1e6);
    }
    if (m.map !== undefined && !reg.map(m.map)) err(w, `nepoznata mapa ${m.map}`);
    if (m.phases?.some(ph => ph.kind === 'maze') && !isObj(m.td)) err(w, 'faza maze treba td { towers, waves, ... }');
    if (m.td) tdMode(w, m.td, unitRef, units);
    const modIds = new Set();
    for (const md of m.modifiers || []) {
      if (modIds.has(md.id)) err(w, `modifikator ${md.id} dvaput`);
      modIds.add(md.id);
      if (!isStr(md.name) || !isStr(md.desc)) err(w, `modifikator ${md.id}: treba name i desc`);
      for (const k in md.mult || {}) if (!MOD_KEYS.includes(k)) err(w, `modifikator ${md.id}: nepoznat mnozilac ${k}`);
    }
  }

  // tezine: 1 je referenca (bez icega), ostale redom 2, 3, ...
  reg.levels.forEach((L, i) => {
    const w = `levels/${L.id}`;
    if (L.n !== i + 1) err(w, `n mora biti ${i + 1}`);
    if (!isStr(L.name)) err(w, 'nema ime');
    for (const k in L.mods || {})
      if (!MOD_KEYS.includes(k)) err(w, `nepoznat mnozilac ${k}`);
      else num(w, `mods.${k}`, L.mods[k], 0.05, 20);
    if (i === 0 && (Object.keys(L.mods || {}).length || L.surge || L.boss || L.loot))
      err(w, 'tezina 1 je referenca: bez pojacanja');
    if (L.surge)
      for (const [k, lo, hi] of [
        ['squad', 0, 10],
        ['champion', 0, 1],
        ['superEvery', 1, 100],
        ['superHp', 1, 20],
        ['flankEvery', 1, 100],
        ['flankLanes', 0, 8],
        ['flank', 0, 10],
        ['playerHp', 0, 1],
      ])
        num(w, `surge.${k}`, L.surge[k], lo, hi);
    if (L.boss) {
      num(w, 'boss.cd', L.boss.cd, 0.2, 1);
      for (const ab of L.boss.abilities || []) {
        num(w, `${ab.id} cd`, ab.cd, 1, 600);
        effects(`${w}.${ab.id}`, ab.effects);
      }
    }
    num(w, 'loot', L.loot ?? 0, 0, 8);
  });
  // talent stabla: jedno po junaku; svaka magija ima otkljucavanje i svoje rangove, a `needs` vodi do korena
  for (const h of reg.heroes) if (!h.draft && !reg.talent(h.id)) err(`talents/${h.id}`, 'junak nema talent stablo');
  for (const t of reg.talents) {
    const w = `talents/${t.id}`,
      h = reg.hero(t.id);
    if (!h) {
      err(w, 'nema takvog junaka');
      continue;
    }
    const ids = new Set();
    for (const n of t.nodes || []) {
      const nw = `${w} ${n.id}`;
      if (!isStr(n.id) || !ID_RE.test(n.id) || ids.has(n.id)) err(nw, 'los ili ponovljen id');
      if (!TALENT_TYPES.includes(n.type)) err(nw, `type mora biti ${TALENT_TYPES.join('|')}`);
      if (!isStr(n.name) || !isStr(n.desc)) err(nw, 'treba name i desc');
      num(nw, 'branch', n.branch, 0, 4);
      num(nw, 'level', n.level ?? 1, 1, 30);
      num(nw, 'max', n.max ?? 1, 1, 9);
      for (const id of n.needs || []) if (!ids.has(id)) err(nw, `needs: ${id} mora da stoji pre njega`);
      ids.add(n.id);
      if (['unlock', 'rank', 'power'].includes(n.type) && !h.abilities[n.slot]) err(nw, `nema magije ${n.slot}`);
      if (n.type === 'rank' && !h.abilities[n.slot]?.ranks?.[n.rank - 1]) err(nw, `magija nema rang ${n.rank}`);
      if (n.type === 'passive' && !h.passive?.ranks?.[n.rank - 1]) err(nw, `pasiva nema rang ${n.rank}`);
      if (n.type === 'power') {
        num(nw, 'power', n.power, 1, 2);
        num(nw, 'cd', n.cd, 0.5, 1);
      }
      if (n.type === 'stats')
        for (const k in n.stats || {}) if (!ITEM_STATS.includes(k) || !isNum(n.stats[k])) err(nw, `los stat ${k}`);
    }
    const slots = (t.nodes || []).filter(n => n.type === 'unlock').map(n => n.slot);
    if ([...slots].sort().join() !== '0,1,2,3') err(w, 'svaka od 4 magije treba tacno jedan unlock');
    if (!(t.first >= 0 && t.first <= 2)) err(w, 'first je obicna magija 0-2');
    if (!Array.isArray(t.unlock?.levels) || t.unlock.levels.length !== 3) err(w, 'unlock.levels su 3 nivoa');
    num(w, 'unlock.ult', t.unlock?.ult, 1, 30);
  }

  if (!reg.levels.length && reg.modes.length) err('levels', 'nema nijedne tezine');

  for (const sh of reg.shops) {
    const w = `shops/${sh.id}`;
    if (!isStr(sh.name)) err(w, 'nema ime');
    if (!isStr(sh.model)) err(w, 'nema model kule');
    if (!Array.isArray(sh.items) || !sh.items.length) err(w, 'items je neprazan niz id-jeva predmeta');
    else
      for (const id of sh.items) {
        const it = reg.item(id);
        if (!it) err(w, `nema predmeta ${id}`);
        else if (it.kind === 'rare') err(w, `retki predmet ${id} se ne prodaje (samo sa bosa i iz dogadjaja)`);
      }
  }

  for (const ic of reg.icons) for (const e of validateIcon(ic)) err(`icons/${ic.id}`, e);

  for (const u of reg.upgrades) {
    const w = `upgrades/${u.id}`;
    if (!isStr(u.name) || !isStr(u.desc)) err(w, 'poboljsanje treba name i desc');
    if (!UPGRADE_TYPES.includes(u.type)) err(w, `type mora biti ${UPGRADE_TYPES.join('|')}`);
    num(w, 'max', u.max ?? 1, 1, 20);
    num(w, 'minLevel', u.minLevel ?? 1, 1, 100);
    if (u.type === 'stat') {
      if (!isObj(u.stats) || !Object.keys(u.stats).length) err(w, 'stat poboljsanje treba stats');
      else for (const k in u.stats) if (!ITEM_STATS.includes(k) || !isNum(u.stats[k])) err(w, `los stat ${k}`);
    }
    if (u.type === 'ability') {
      num(w, 'slot', u.slot, 0, 3);
      num(w, 'power', u.power ?? 1, 0.1, 5);
      num(w, 'cd', u.cd ?? 1, 0.1, 2);
    }
    if (u.type === 'passive') {
      const p = u.passive;
      if (!isObj(p) || !UPGRADE_PASSIVE_ON.includes(p.on))
        err(w, `passive.on mora biti ${UPGRADE_PASSIVE_ON.join('|')}`);
      else {
        if (p.on === 'tick') num(w, 'passive.every', p.every, 0.2, 600);
        num(w, 'passive.gold', p.gold ?? 0, 0, 1e4);
        if (p.effects !== undefined || !p.gold) effects(`${w}.passive`, p.effects);
      }
    }
  }

  // mapa: samo polja koja simulacija koristi (teren i ostalo proverava deo za mapu)
  for (const mp of reg.maps) {
    const w = `maps/${mp.id}`;
    if (!Array.isArray(mp.size) || mp.size.length !== 2) err(w, 'size [w, h]');
    if (!isObj(mp.well)) err(w, 'nema well');
    if (!Array.isArray(mp.lanes)) continue; // mapa bez staza (npr. samo arena) nije za opsadu
    for (const l of mp.lanes)
      if (!isObj(l.spawn) || !isObj(l.barracks) || !isNum(l.order)) err(w, `staza ${l.id}: spawn, barracks, order`);
    for (const a of mp.arenas || [])
      if (!Array.isArray(a.rect) || !isObj(a.entry) || !isObj(a.bossSpawn))
        err(w, `arena ${a.id}: rect, entry, bossSpawn`);
    const pt = p => isObj(p) && isNum(p.x) && isNum(p.z);
    for (const sh of mp.shops || []) {
      if (!pt(sh) || !isStr(sh.id)) err(w, `prodavnica ${sh.id}: id, x, z`);
      if (!reg.shop(sh.kind)) err(w, `prodavnica ${sh.id}: nepoznata vrsta ${sh.kind}`);
    }
    for (const p of mp.teleports || []) if (!pt(p)) err(w, `teleport ${p.id}: x, z`);
    for (const f of mp.farms || []) {
      if (!pt(f) || !isStr(f.id)) err(w, `farma ${f.id}: id, x, z`);
      num(w, `farma ${f.id} tier`, f.tier ?? 1, 1, 9);
    }
    for (const g of mp.castle?.gates || []) if (!pt(g) || !isStr(g.id)) err(w, `kapija ${g.id}: id, x, z`);
    for (const t of mp.towers || []) if (!pt(t) || !isStr(t.id)) err(w, `kula ${t.id}: id, x, z`);
    for (const r of mp.rooms || []) if (!isStr(r.id) || !Array.isArray(r.rect)) err(w, `soba ${r.id}: id, rect`);
  }
  return errors;
}
