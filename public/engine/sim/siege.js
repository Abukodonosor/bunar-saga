// Hero siege: stanje partije, komande igraca, fiksni korak. API za domacina (veliki ekran):
//   createSiege(opts) -> state, siegeInput, siegeCommand, siegeTick, takeEvents, viewFor (view.js).
// Sve je deterministicko: fiksni korak 1/30 s igre, seed RNG, komande se primenjuju redom kojim stignu.
import { createRng } from './rng.js';
import { TEMPO } from './tempo.js';
import { createHash, nearest } from './hash.js';
import { createHero, tickHero, cast, abilityCd } from './heroes.js';
import { tickEnemy, tickSummon, tickStructure, tickWell } from './ai.js';
import { tickProjectiles } from './projectiles.js';
import { tickZones } from './effects.js';
import { tickMechs } from './boss-mech.js';
import { komboCfg, guardCommand, komboPower, tickKombo, teleSkip, teleTaken, teleDone } from './kombo.js';
import { createDirector, tickDirector, onKill } from './director.js';
import { buy, itemCommand, fail, buildShops } from './shop.js';
import { rebuild } from './units.js';
import { startRecall, cancelRecall, tickRecall } from './recall.js';
import { initTalents, tickTalents, take, slotMod, isOpen } from './talents.js';
import { initUpgrades, tickUpgrades, choose } from './upgrades.js';
import { initCamps, tickCamps, afterCampMove } from './camps.js';
import { tickPerch } from './perch.js';
import { initCastle, tickCastle, afterEnemyMove, tickJob, repair, upgradeTower } from './castle.js';
import { initBuildings, tickBuildings } from './buildings.js';
import {
  buildTower,
  sellTower,
  upgradeTd,
  repairTd,
  pickTower,
  showPath,
  selectTower,
  siegeStep,
  isTdTower,
  tickTdTowers,
  chargeTowers,
  tdLeak,
} from './td.js';

export const DT = 1 / 30; // korak u sekundama igre
export const STEP = DT / TEMPO; // koliko pravog vremena traje jedan korak (siegeTick(s, STEP) = tacno jedan korak)
const MAX_STEPS = Math.ceil(0.25 / STEP) + 1; // frejm od 0,25 s + ostatak; duzi zastoj domacina se ne nadoknadjuje beskonacno

const MOD_KEYS = [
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
  'vote', // vreme za izbor zelje
];

// Tezina i modifikatori se mnoze u jedan skup mnozilaca (s.mods).
export function buildMods(mode, level, modifiers) {
  const mods = {};
  for (const k of MOD_KEYS) mods[k] = 1;
  const apply = m => {
    for (const k in m || {}) if (k in mods) mods[k] *= m[k];
  };
  apply(level?.mods);
  for (const id of modifiers || []) apply(mode.modifiers?.find(m => m.id === id)?.mult);
  return mods;
}

export function createSiege({
  content,
  nav,
  map,
  mode,
  players = [],
  difficulty = 1, // broj tezine (content/levels)
  modifiers = [],
  seed = 1,
  talents = true, // false = magije i preobrazaj po nivoima, kao da mod nema stablo (testovi pojedinih magija)
  kombo = false, // parry, izmicanje i kombo (docs/KOMBO.md): pravilo partije, bira ga domacin u lobiju; podrazumevano ne
} = {}) {
  if (!content || !nav) throw new Error('createSiege: nedostaje content ili nav');
  if (typeof map === 'string') map = content.map(map);
  if (typeof mode === 'string') mode = content.mode(mode);
  if (!map || !mode) throw new Error('createSiege: nepoznata mapa ili mod');
  const [w, h] = map.size;
  const n = Math.max(1, players.length);
  const ps = mode.playerScale || {};
  const level = content.level(difficulty);
  const mods = buildMods(mode, level, modifiers);
  mods.hp *= 1 + (level?.surge?.playerHp || 0) * (n - 1);
  mods.structureHp *= 1 + (ps.structureHp || 0) * (n - 1);
  const s = {
    content,
    nav,
    map,
    mode,
    level,
    difficulty: level?.n ?? 1,
    modifiers: (modifiers || []).filter(id => mode.modifiers?.some(m => m.id === id)),
    w,
    h,
    field: nav.flowToWell(),
    rng: createRng(seed),
    t: 0,
    tick: 0,
    acc: 0,
    nextId: 1,
    heroes: [],
    enemies: [],
    structures: [],
    summons: [],
    projectiles: [],
    zones: [],
    events: [],
    players: {},
    byId: new Map(),
    hash: [createHash(w, h), createHash(w, h)],
    area: 'main',
    areaRect: null,
    areaEntry: null,
    kills: 0,
    over: null,
    vote: null,
    team: {},
    wishes: [],
    lastWish: null, // izabrana zelja, za prikaz posle glasanja
    mods,
    bossScale: 1 + (ps.bossHp || 0) * (n - 1),
    // slowCap: mod u kom se razlicita usporenja sabiraju, do te granice (TD); bez nje vazi najjace
    rules: { statuses: Object.fromEntries((mode.statuses || []).map(x => [x.id, x])), slowCap: mode.slowCap ?? null },
    combos: [],
    noRespawn: false,
    talents,
    hooks: { onKill },
    kombo: komboCfg(mode, kombo === true), // jedino mesto gde se cita prekidac; null = iskljuceno (kombo.js)
    tele: null, // najavljen udarac koji upravo pada (effects.js)
  };
  if (s.kombo) Object.assign(s.hooks, { teleSkip, teleTaken, teleDone });
  // kombinacije: iz moda + one koje junaci donose sa sobom (novi junak ne trazi izmenu moda)
  const combos = [...(mode.combos || [])];
  for (const p of players) for (const c of content.hero(p.heroId)?.combos || []) combos.push(c);
  s.combos = combos.map((c, idx) => ({ ...c, idx }));
  const wh = mode.well.hp * mods.well;
  s.well = {
    id: s.nextId++,
    type: 'well',
    kind: 'well',
    side: 0,
    x: map.well.x,
    z: map.well.z,
    r: mode.well.r ?? 1.5,
    hp: wh,
    maxHp: wh,
    regen: mode.well.regen || 0,
    dmg: mode.well.dmg || 0,
    armor: mode.well.armor || 0,
    bossMult: mode.well.bossMult ?? 1, // boss udara bunar jace nego horda
    range: mode.well.range || 0,
    atkCd: mode.well.atkCd || 1,
    atkT: 0,
    area: 'main',
    statuses: [],
    buffs: [],
  };
  s.respawnPoint = () => {
    const c = s.area === 'main' ? s.well : s.areaEntry || s.well;
    const a = s.rng.next() * Math.PI * 2,
      r = s.area === 'main' ? s.well.r + 1.2 : 0.8;
    return { x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r };
  };
  const fallback = content.heroes.find(x => !x.draft) || content.heroes[0];
  // Pocetak: krug oko Bunara, ili pocetne tacke iz mape (`heroStarts`) redom. Pocetak ne daje nikakvo pravo ni
  // ogranicenje gradnje: svi grade svuda (engine/world/td.js).
  const starts = (map.heroStarts ?? []).filter(q => Number.isFinite(q?.x) && Number.isFinite(q?.z));
  players.forEach((p, i) => {
    const def = content.hero(p.heroId) || fallback;
    const a = (i / n) * Math.PI * 2,
      st = starts.length ? starts[i % starts.length] : null,
      again = st ? Math.floor(i / starts.length) : 0; // vise igraca na istoj tacki: malo razmaknuti
    const hero = st
      ? createHero(s, p, def, st.x + again * 1.2, st.z + again * 0.6)
      : createHero(s, p, def, s.well.x + Math.cos(a) * (s.well.r + 1.2), s.well.z + Math.sin(a) * (s.well.r + 1.2));
    // mesto igraca u sobi (boja kartice); nema veze sa mapom ni gradnjom
    hero.slot = Number.isInteger(p.slot) ? p.slot : i;
    s.heroes.push(hero);
    s.players[p.id] = hero;
  });
  s.shops = buildShops(s);
  initUpgrades(s, seed);
  for (const h of s.heroes) initTalents(s, h);
  initCastle(s);
  createDirector(s);
  initBuildings(s); // posle reditelja: selo daje efekat samo na otvorenoj stazi
  initCamps(s, seed);
  rebuild(s);
  return s;
}

const clamp1 = v => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);

// Leva palica (mx, my) i desna (ax, ay; izostavljeno = automatski napad). my nadole = +z.
export function siegeInput(s, pid, inp = {}) {
  const h = s?.players?.[pid];
  if (!h || !inp || typeof inp !== 'object') return fail('noPlayer');
  h.input.mx = clamp1(inp.mx);
  h.input.my = clamp1(inp.my);
  const aim = Number.isFinite(inp.ax) && Number.isFinite(inp.ay);
  h.input.ax = aim ? clamp1(inp.ax) : undefined;
  h.input.ay = aim ? clamp1(inp.ay) : undefined;
  return { ok: true };
}

const foeAlive = (s, id) => {
  const e = s.byId.get(id);
  return e && !e.dead && e.side === 1 && e.area === s.area ? e : null;
};

export function siegeCommand(s, pid, cmd) {
  const h = s?.players?.[pid];
  if (!h) return fail('noPlayer');
  if (!cmd || typeof cmd !== 'object' || typeof cmd.kind !== 'string') return fail('badCommand');
  if (s.over) return fail('over');
  // magija vidi stanje posle poslednjeg koraka, ne pre njega
  if (cmd.kind === 'cast' || cmd.kind === 'item' || cmd.kind === 'targetAt') rebuild(s);
  switch (cmd.kind) {
    case 'cast': {
      const slot = cmd.slot;
      if (!Number.isInteger(slot) || slot < 0 || slot > 3) return fail('badSlot');
      const ab = h.def.abilities[slot];
      if (!ab) return fail('noAbility');
      if (!isOpen(h, slot)) return fail('locked');
      if (h.dead) return fail('dead');
      if (h.stun) return fail('stunned');
      if (h.silence) return fail('silenced');
      if (h.cds[slot] > 0) return fail('cooldown');
      // poboljsanje mesta magije (upgrades.js): jaca magija za ovo bacanje, krace hladjenje
      // kombo: brojac jaca magiju (kombo.js)
      const up = slotMod(h, slot),
        pw = h.power;
      h.power = pw * up.power * komboPower(s, h);
      const r = cast(s, h, ab, h.input);
      h.power = pw;
      if (!r.ok) return r;
      h.cds[slot] = abilityCd(h, ab) * up.cd;
      cancelRecall(s, h);
      if (s.td) chargeTowers(s, h, ab); // TD: magija puni kule iste prirode
      return { ok: true };
    }
    case 'target': {
      if (cmd.id === null || cmd.id === undefined) {
        h.target = null;
        return { ok: true };
      }
      if (!foeAlive(s, cmd.id)) return fail('noTarget');
      h.target = cmd.id;
      return { ok: true };
    }
    case 'targetAt': {
      if (!Number.isFinite(cmd.x) || !Number.isFinite(cmd.z)) return fail('badPoint');
      const r = Number.isFinite(cmd.r) ? Math.max(0.5, Math.min(20, cmd.r)) : 6;
      const e = nearest(s.hash[1], cmd.x, cmd.z, r, null);
      if (!e) return fail('noTarget');
      h.target = e.id;
      return { ok: true, id: e.id };
    }
    case 'guard': {
      // kontekstno dugme: parry, izmicanje ili zavrsni udarac (kombo.js)
      const r = guardCommand(s, h);
      if (r.ok) cancelRecall(s, h);
      return r;
    }
    case 'buy':
      return buy(s, h, cmd.item, cmd.shop);
    case 'recall':
      return startRecall(s, h);
    case 'choose':
      return choose(s, h, cmd.option);
    case 'talent':
      return take(s, h, cmd.node);
    case 'repair':
      return isTdTower(s, cmd.tower) ? repairTd(s, h, cmd.tower) : repair(s, h, cmd);
    case 'upgrade':
      // kula igraca (TD) ili kula zamka
      return isTdTower(s, cmd.tower) ? upgradeTd(s, h, cmd.tower, cmd.branch) : upgradeTower(s, h, cmd);
    case 'build':
      return buildTower(s, h, cmd);
    case 'pick':
      return pickTower(s, h, cmd.type);
    case 'path':
      return showPath(s, h, cmd.on);
    case 'select':
      return selectTower(s, h, cmd);
    case 'sell':
      return sellTower(s, h, cmd.tower);
    case 'item':
      return itemCommand(s, h, cmd.slot, cmd.act);
    case 'vote': {
      const v = s.vote;
      if (!v) return fail('noVote');
      const i = Number.isInteger(cmd.option) ? cmd.option : v.options.indexOf(cmd.option);
      if (!(i >= 0 && i < v.options.length)) return fail('badOption');
      v.votes[pid] = i;
      return { ok: true };
    }
  }
  return fail('unknown');
}

// Mrtvi ostaju kratko (animacija smrti), pa nestaju.
function sweep(list, keep) {
  let w = 0;
  for (let i = 0; i < list.length; i++) {
    const u = list[i];
    if (!u.dead || u.deadT < keep) list[w++] = u;
  }
  list.length = w;
}

export function step(s) {
  if (s.over) return;
  s.t += DT;
  s.tick++;
  rebuild(s);
  for (const h of s.heroes) {
    tickHero(s, h, DT);
    tickKombo(s, h, DT);
    tickRecall(s, h, DT);
    tickJob(s, h, DT);
    tickUpgrades(s, h, DT);
    tickTalents(s, h, DT);
  }
  for (const m of s.summons) if (m.area === s.area) tickSummon(s, m, DT);
  for (let i = 0; i < s.enemies.length; i++) {
    const e = s.enemies[i];
    if (e.area !== s.area) continue;
    if (e.def.perch) {
      tickPerch(s, e, DT);
      continue;
    }
    if (e.td && tdLeak(s, e)) continue; // TD: stiglo do bunara
    const px = e.x,
      pz = e.z;
    tickEnemy(s, e, DT);
    if (e.camp) afterCampMove(s, e, px, pz, DT);
    else if (s.area === 'main') afterEnemyMove(s, e, px, pz);
    if (e.td && s.area === 'main') siegeStep(s, e, px, pz, DT);
  }
  tickCastle(s, DT);
  tickBuildings(s, DT);
  tickTdTowers(s, DT);
  tickCamps(s, DT);
  if (s.area === 'main') for (const st of s.structures) tickStructure(s, st, DT);
  tickWell(s, DT);
  tickProjectiles(s, DT);
  tickZones(s, DT);
  tickMechs(s, DT); // mehanike bosova: markeri, kugle, sigurni krugovi (boss-mech.js)
  tickDirector(s, DT);
  sweep(s.enemies, 1);
  sweep(s.summons, 0.6);
  sweep(s.structures, 2);
}

// dt: pravo vreme (s); simulacija napreduje TEMPO puta brze (tempo.js).
export function siegeTick(s, dt) {
  if (!s || !(dt > 0)) return 0;
  s.acc = Math.min(s.acc + dt * TEMPO, MAX_STEPS * DT);
  let n = 0;
  while (s.acc >= DT - 1e-9) {
    s.acc -= DT;
    step(s);
    n++;
  }
  return n;
}

export function takeEvents(s) {
  const ev = s.events;
  s.events = [];
  return ev;
}

export { viewFor } from './view.js';
