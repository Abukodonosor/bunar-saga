// Reditelj partije: faze iz moda (staze -> ledene kule -> finalni talas -> arene bosova), talasi, kasarne,
// dogadjaji (teleport u arenu, glavno bojiste miruje), timske zelje, nagrade, pobeda i poraz.
// Vrste faza i dogadjaja su opsti mehanizmi; sve brojke i id-jevi dolaze iz podataka moda.
import { emit, setAnim } from './units.js';
import { spawnEnemy, spawnStructure } from './spawn.js';
import { giveXp, giveGold, heroDied, recalc } from './heroes.js';
import { giveItem } from './shop.js';
import { onHeroKill } from './upgrades.js';
import { initTdPhase, tickTdPhase } from './td.js';
import { bossDown } from './bosses.js';
import { surgeOf, squadFor, roomLeft, nextChampion, surgeSize, superEvery, flankLanes } from './surge.js';

export const PHASE_KINDS = ['lanes', 'towers', 'final', 'arenas', 'maze'];
export const EVENT_KINDS = ['survive', 'farm', 'guardian', 'hunt'];

export function createDirector(s) {
  const n = s.heroes.length,
    lc = s.mode.lanes || { min: 2, max: 8 };
  // perPlayer: koliko staza po igracu (0.5 = dva junaka po stazi: jedan brani, drugi napada); podrazumevano 1
  const open = Math.min(lc.max ?? 8, s.map.lanes.length, Math.max(lc.min ?? 2, Math.ceil(n * (lc.perPlayer ?? 1))));
  const lanes = [...s.map.lanes].sort((a, b) => a.order - b.order).slice(0, open);
  s.dir = {
    phase: -1,
    phaseT: 0,
    wave: 0,
    waveT: 0,
    lanes: lanes.map(l => ({ lane: l, barracks: null, tower: null })),
    final: null,
    arenas: null,
    event: null,
    done: [],
    wishT: s.mode.wishes ? s.mode.wishes.first : Infinity,
    calmT: Infinity,
  };
  nextPhase(s);
}

const phaseDef = s => s.mode.phases[s.dir.phase];

function nextPhase(s) {
  const d = s.dir;
  d.phase++;
  d.phaseT = 0;
  const ph = phaseDef(s);
  if (!ph) return;
  emit(s, { e: 'phase', phase: ph.id, kind: ph.kind, text: ph.text });
  if (ph.kind === 'lanes') {
    d.waveT = ph.waves.first ?? 5;
    for (const L of d.lanes) {
      const b = L.lane.barracks;
      L.barracks = spawnStructure(s, 'barracks', b.x, b.z, ph.barracks, { lane: L.lane.id });
    }
  } else if (ph.kind === 'towers') {
    for (const L of d.lanes) {
      const p = L.lane.iceTower || L.lane.barracks;
      L.tower = spawnStructure(s, 'iceTower', p.x, p.z, ph.tower, { lane: L.lane.id });
    }
  } else if (ph.kind === 'final') {
    d.final = { left: ph.batches ?? 1, t: 0, bossDone: false };
  } else if (ph.kind === 'arenas') {
    d.arenas = { idx: 0, state: 'pause', t: ph.pause ?? 10, boss: [] };
  } else if (ph.kind === 'maze') initTdPhase(s, ph);
}

// Rast talasa: isti za staze, finalni talas i farmu (sve postaje jace kako vreme odmice).
export function waveScale(s, w = s.dir.wave) {
  const g = findPhase(s, 'lanes')?.waves.growth || {};
  return {
    hp: 1 + (g.hp || 0) * w,
    dmg: 1 + (g.dmg || 0) * w,
    gold: 1 + (g.gold || 0) * w,
    xp: 1 + (g.xp || 0) * w,
    count: 1 + (g.count || 0) * w,
  };
}

// Bosovi rastu kao talasi, ali samo delom (`bossGrowth` iz moda): tim koji je duze farmovao dobija jaceg bosa,
// a da sporiji tim (npr. sam igrac) ne zavrsi u beskonacnoj borbi.
export function bossScale(s) {
  const sc = waveScale(s),
    k = s.mode.bossGrowth ?? 1;
  return { hp: 1 + (sc.hp - 1) * k, dmg: 1 + (sc.dmg - 1) * k };
}

const findPhase = (s, kind) => s.mode.phases.find(p => p.kind === kind);

function spotNear(s, p, spread) {
  for (let k = 0; k < 8; k++) {
    const x = p.x + (s.rng.next() * 2 - 1) * spread,
      z = p.z + (s.rng.next() * 2 - 1) * spread;
    if (s.nav.walkable(x, z)) return { x, z };
  }
  return { x: p.x, z: p.z };
}

// opts.size: velicina grupe (dodatne cete visih tezina); opts.max: najvise cudovista u grupi
function spawnGroup(s, units, at, { size = 1, max = Infinity, scale, ...opts }, spread = 1.5) {
  const sc = scale || waveScale(s);
  // manje junaka nego staza (npr. sam igrac na 2 staze): talasi su manji, po pravilu iz moda
  // perPlayer < 1: na stazi se ocekuje vise junaka (1 / perPlayer), pa je sam junak na stazi "manje junaka nego
  // staza" i dobija manje talase (on i brani i napada, u timu to rade dvojica)
  const per = s.mode.lanes?.perPlayer ?? 1;
  const share = Math.min(1, (s.heroes.length * per) / s.dir.lanes.length) ** (s.mode.playerScale?.laneShare ?? 0);
  for (const [kind, c] of units) {
    // dodatna grupa (size != 1) sme da ostane bez neke vrste; obican talas uvek ima bar po jedno
    const n = Math.max(size === 1 ? 1 : 0, Math.round(c * sc.count * share * size * (s.mods.count || 1)));
    for (let i = 0; i < n && max > 0; i++, max--) {
      const p = spotNear(s, at, spread);
      spawnEnemy(s, kind, p.x, p.z, { scale: sc, champion: !opts.elite && nextChampion(s), ...opts });
    }
  }
}

function spawnWave(s, ph) {
  const d = s.dir,
    w = ph.waves;
  const tier = [...w.tiers].reverse().find(t => d.wave >= t.from) || w.tiers[0];
  const S = surgeOf(s);
  const sup = w.superEvery && (d.wave + 1) % superEvery(s, w.superEvery) === 0;
  for (const [i, L] of d.lanes.entries()) {
    if (!L.barracks || L.barracks.dead) continue;
    const sp = L.lane.spawn;
    spawnGroup(s, tier.units, sp, { lane: L.lane.id }, w.spread ?? 1.5);
    if (sup && w.super) {
      const sc = waveScale(s);
      spawnGroup(
        s,
        [[w.super, 1]],
        sp,
        { lane: L.lane.id, elite: true, scale: { ...sc, hp: sc.hp * (S?.superHp ?? 1) } },
        0.5,
      );
    }
    const q = S && squadFor(s, d.wave, i);
    if (q) spawnGroup(s, q.units, sp, { lane: L.lane.id, size: S.squad * surgeSize(s), max: roomLeft(s) }, 2);
  }
  // horda sa strane: ide pravo na kapije i bunar (slabo je zanimaju junaci), pa ne moze samo da se farmira
  const flank = S ? flankLanes(s, d.wave) : [];
  for (const [i, lane] of flank.entries()) {
    const q = squadFor(s, d.wave, i + 1);
    if (q)
      spawnGroup(
        s,
        q.units,
        lane.spawn,
        { lane: lane.id, size: S.flank * surgeSize(s), max: roomLeft(s), aggroR: 2 },
        2,
      );
  }
  d.wave++;
  emit(s, {
    e: 'wave',
    n: d.wave,
    lanes: d.lanes.filter(L => L.barracks && !L.barracks.dead).length,
    super: !!sup,
    flank: flank.length,
  });
}

const allDead = list => list.every(u => !u || u.dead);
// logori farme ne cuvaju fazu (stoje kod kuce i obnavljaju se), pa se ne racunaju
const mainEnemiesLeft = s => s.enemies.some(e => !e.dead && e.area === 'main' && !e.camp);

function tickPhase(s, dt) {
  const d = s.dir,
    ph = phaseDef(s);
  if (!ph) return;
  d.phaseT += dt;
  if (ph.kind === 'lanes') {
    if (s.area === 'main' && (d.waveT -= dt) <= 0) {
      d.waveT += (ph.waves.interval ?? 20) * (s.mods.interval || 1);
      spawnWave(s, ph);
    }
    if (allDead(d.lanes.map(L => L.barracks))) nextPhase(s);
  } else if (ph.kind === 'towers') {
    if (allDead(d.lanes.map(L => L.tower))) nextPhase(s);
  } else if (ph.kind === 'final') {
    const f = d.final;
    if (s.area !== 'main') return;
    if (f.left > 0 && (f.t -= dt) <= 0) {
      f.t = ph.every ?? 10;
      f.left--;
      for (const L of d.lanes) spawnGroup(s, ph.units, L.lane.spawn, { final: true, lane: L.lane.id }, 2);
      if (!f.bossDone && ph.boss) {
        f.bossDone = true;
        const sp = d.lanes[0].lane.spawn;
        for (let i = 0; i < bossCount(s); i++)
          spawnEnemy(s, ph.boss, sp.x + i, sp.z, { final: true, aggroR: 8, scale: bossScale(s) });
      }
      emit(s, { e: 'wave', n: d.wave, final: true, left: f.left });
    }
    if (f.left === 0 && !mainEnemiesLeft(s)) nextPhase(s);
  } else if (ph.kind === 'arenas') tickArenas(s, ph, dt);
  else if (ph.kind === 'maze' && tickTdPhase(s, ph, dt)) win(s);
}

const bossCount = s => Math.max(1, Math.round(s.mods.bossCount || 1));

// Proba bosa (dev prečica `?boss=<id>` na velikom ekranu): odmah faza arena sa tim bosom za ~3 s, talasi na
// `wave` (sila bosa kao u pravoj partiji). Junake podize pozivalac (heroes.js). Vraca false za nepoznatog bosa.
export function jumpToBoss(s, kind, { wave = 40 } = {}) {
  const i = s.mode.phases.findIndex(p => p.kind === 'arenas' && p.bosses?.includes(kind));
  if (i < 0) return false;
  s.dir.phase = i - 1;
  nextPhase(s);
  s.dir.wave = Math.max(s.dir.wave ?? 0, wave);
  const a = s.dir.arenas;
  a.idx = s.mode.phases[i].bosses.indexOf(kind);
  a.state = 'pause';
  a.t = 3;
  return true;
}

// --- arene ---------------------------------------------------------------------------------------------

function arenaFor(s, id, idx) {
  const as = s.map.arenas;
  return (id && as.find(a => a.id === id)) || as[idx % as.length];
}

// Soba za dogadjaj (map.rooms, mreza malih arena ispod baze): po id-u, pa po vrsti dogadjaja, pa bilo koja slobodna;
// mapa bez soba koristi arene. Soba bez entry/bossSpawn dobija ih iz pravougaonika (ulaz levo, boss desno).
export function roomFor(s, ev) {
  const rooms = s.map.rooms || [];
  const r =
    (ev.arena && rooms.find(x => x.id === ev.arena)) ||
    rooms.find(x => x.kind === ev.kind) ||
    rooms.find(x => !x.kind || x.kind === 'any') ||
    rooms[0];
  if (!r) return arenaFor(s, ev.arena, 0);
  const [x, z, w, h] = r.rect;
  return {
    ...r,
    entry: r.entry || { x: x + Math.min(2.5, w / 4), z: z + h / 2 },
    bossSpawn: r.bossSpawn || { x: x + w - Math.min(3, w / 4), z: z + h / 2 },
  };
}

export function teleport(s, arena) {
  s.area = arena.id;
  s.areaRect = arena.rect;
  s.areaDef = arena;
  s.areaEntry = arena.entry;
  s.heroes.forEach((h, i) => {
    const p = ring(arena.entry, i, s.heroes.length);
    h.x = p.x;
    h.z = p.z;
    h.area = arena.id;
    h.target = null;
  });
  emit(s, { e: 'teleport', to: arena.id });
}

export function returnMain(s) {
  const from = s.area;
  s.enemies = s.enemies.filter(e => e.area !== from);
  s.summons = s.summons.filter(e => e.area !== from);
  s.projectiles = s.projectiles.filter(e => e.area !== from);
  s.zones = s.zones.filter(e => e.area !== from);
  s.area = 'main';
  s.areaRect = null;
  s.areaEntry = null;
  s.areaDef = null;
  s.heroes.forEach((h, i) => {
    const p = ring(s.well, i, s.heroes.length, (s.well.r || 1.5) + 1.2);
    h.x = p.x;
    h.z = p.z;
    h.area = 'main';
    h.target = null;
  });
  emit(s, { e: 'teleport', to: 'main' });
}

function ring(c, i, n, r = 1.2) {
  if (n <= 1) return { x: c.x, z: c.z + (r > 1.2 ? r : 0) };
  const a = (i / n) * Math.PI * 2;
  return { x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r };
}

const allHeroesDead = s => s.heroes.every(h => h.dead);

function spawnBosses(s, kind, arena, opts) {
  const out = [];
  for (let i = 0; i < bossCount(s); i++)
    out.push(
      spawnEnemy(s, kind, arena.bossSpawn.x + i * 1.5, arena.bossSpawn.z, { area: arena.id, aggroR: 40, ...opts }),
    );
  return out.filter(Boolean);
}

function tickArenas(s, ph, dt) {
  const a = s.dir.arenas;
  if (a.state === 'pause') {
    if ((a.t -= dt) > 0) return;
    const arena = arenaFor(s, ph.arenas?.[a.idx], a.idx);
    if (s.area !== 'main') returnMainQuiet(s);
    teleport(s, arena);
    a.boss = spawnBosses(s, ph.bosses[a.idx], arena, { scale: bossScale(s) });
    a.state = 'fight';
    emit(s, { e: 'event', kind: 'boss', boss: ph.bosses[a.idx], n: a.idx + 1, of: ph.bosses.length });
    return;
  }
  if (allDead(a.boss)) {
    a.idx++;
    if (a.idx >= ph.bosses.length) return win(s);
    a.state = 'pause';
    a.t = ph.pause ?? 10;
    return;
  }
  if (allHeroesDead(s)) {
    // tim je pao u areni: nazad kod bunara, bunar placa cenu, boss ceka sledeci pokusaj
    const wipe = s.mode.arenaWipe || {};
    returnMain(s);
    s.well.hp = Math.max(0, s.well.hp - s.well.maxHp * (wipe.wellDamage ?? 0.25));
    emit(s, { e: 'event', kind: 'wipe' });
    a.state = 'pause';
    a.t = wipe.retry ?? 15;
    a.boss = [];
  }
}

// izlaz iz arene bez premestanja junaka kroz glavno bojiste (sledeca arena odmah)
function returnMainQuiet(s) {
  const from = s.area;
  s.enemies = s.enemies.filter(e => e.area !== from);
  s.summons = s.summons.filter(e => e.area !== from);
  s.projectiles = s.projectiles.filter(e => e.area !== from);
  s.zones = s.zones.filter(e => e.area !== from);
}

// --- dogadjaji -----------------------------------------------------------------------------------------

function calm(s) {
  const ph = phaseDef(s);
  const ok = s.mode.eventPhases || ['lanes', 'towers'];
  // izmedju dva dogadjaja tim mora da provede bar `eventGap` s na glavnom bojistu (inace bi isli jedan za drugim)
  const gap = s.dir.calmT >= (s.mode.eventGap ?? 0);
  return s.area === 'main' && !s.dir.event && ph && ok.includes(ph.kind) && !s.vote && gap;
}

function tickEvents(s, dt) {
  const d = s.dir;
  if (!d.event) {
    if (!calm(s)) return;
    for (const ev of s.mode.events || []) {
      if (d.done.includes(ev.id)) continue;
      if ((ev.at !== undefined && s.t >= ev.at) || (ev.kills !== undefined && s.kills >= ev.kills)) {
        startEvent(s, ev);
        break;
      }
    }
    return;
  }
  const E = d.event,
    ev = E.def;
  E.t += dt;
  if (ev.kind === 'farm') {
    if ((E.spawnT -= dt) <= 0 && E.t < ev.dur) {
      E.spawnT = ev.every ?? 1.5;
      const r = E.arena.rect;
      for (let i = 0; i < (ev.batch ?? 3); i++) {
        const kind = ev.units[s.rng.int(ev.units.length)];
        const p = spotNear(s, { x: r[0] + r[2] / 2, z: r[1] + r[3] / 2 }, Math.min(r[2], r[3]) / 2 - 1);
        spawnEnemy(s, kind, p.x, p.z, { area: E.arena.id, aggroR: 40, scale: farmScale(s, ev), event: ev.id });
      }
    }
    if (E.t >= ev.dur) endEvent(s, true);
  } else if (ev.kind === 'survive') {
    if (allHeroesDead(s)) endEvent(s, false);
    else if (E.t >= ev.dur) endEvent(s, true);
  } else if (ev.kind === 'guardian') {
    if (allDead(E.boss)) endEvent(s, true);
    else if (allHeroesDead(s)) endEvent(s, false);
  } else if (ev.kind === 'hunt') {
    if (allDead(E.boss)) endEvent(s, true);
    else if (E.t >= ev.dur || allHeroesDead(s)) endEvent(s, false);
  }
}

function farmScale(s, ev) {
  const sc = waveScale(s),
    m = ev.mult || {};
  return { hp: sc.hp, dmg: sc.dmg, gold: sc.gold * (m.gold || 1), xp: sc.xp * (m.xp || 1) };
}

function startEvent(s, ev) {
  const d = s.dir;
  d.done.push(ev.id);
  const arena = roomFor(s, ev);
  teleport(s, arena);
  const E = { def: ev, arena, t: 0, spawnT: 0.5, boss: [], kills: 0, last: null };
  d.event = E;
  if (ev.kind === 'survive' || ev.kind === 'guardian') {
    const sc = bossScale(s);
    E.boss = spawnBosses(s, ev.boss, arena, { event: ev.id, scale: { hp: sc.hp * (ev.hp || 1), dmg: sc.dmg } });
  }
  if (ev.kind === 'hunt') {
    // lov: jedinice koje beze (behavior iz podataka), razbacane po sobi
    const r = arena.rect;
    for (let i = 0; i < (ev.count ?? 1); i++) {
      const p = spotNear(s, { x: r[0] + r[2] / 2, z: r[1] + r[3] / 2 }, Math.min(r[2], r[3]) / 2 - 1);
      const u = spawnEnemy(s, ev.unit, p.x, p.z, { area: arena.id, aggroR: 40, event: ev.id, scale: waveScale(s) });
      if (u) E.boss.push(u);
    }
  }
  if (ev.kind === 'survive') s.noRespawn = true;
  emit(s, { e: 'event', kind: ev.kind, id: ev.id, start: true, dur: ev.dur || 0, text: ev.text });
}

function endEvent(s, success) {
  const E = s.dir.event,
    ev = E.def,
    rw = ev.reward || {};
  if (ev.kind === 'survive') for (const h of s.heroes) giveGold(s, h, (h.dead ? rw.dead : rw.alive) || 0);
  if (ev.kind === 'guardian' && success) {
    const best = topDamage(s, E.boss);
    for (const h of s.heroes) if (h !== best) giveGold(s, h, rw.gold || 0);
    if (best && rw.item) giveItem(s, best, rw.item);
  }
  // farma: cilj u ubistvima tima donosi nagradu svima; lov: nagrada svima, predmet onom ko je uhvatio poslednjeg
  if (ev.kind === 'farm' && ev.goal && E.kills >= ev.goal) for (const h of s.heroes) giveGold(s, h, rw.gold || 0);
  if (ev.kind === 'hunt' && success) {
    for (const h of s.heroes) giveGold(s, h, rw.gold || 0);
    const by = E.last && s.heroes.find(h => h.id === E.last);
    if (by && rw.item) giveItem(s, by, rw.item);
  }
  s.noRespawn = false;
  for (const h of s.heroes) if (h.dead) h.respawnT = Math.min(h.respawnT, 1);
  s.dir.event = null;
  s.dir.calmT = 0;
  returnMain(s);
  emit(s, { e: 'event', kind: ev.kind, id: ev.id, end: true, success, kills: E.kills });
}

// junaci po naneotoj steti bosu, najveca prva
function byDamage(s, u) {
  const of = h => u.dmgBy?.[h.id] || 0;
  return [...s.heroes].sort((a, b) => of(b) - of(a));
}

function topDamage(s, bosses) {
  const tot = {};
  for (const b of bosses) for (const id in b.dmgBy || {}) tot[id] = (tot[id] || 0) + b.dmgBy[id];
  let best = null;
  for (const h of s.heroes) if (!best || (tot[h.id] || 0) > (tot[best.id] || 0)) best = h;
  return best;
}

const WISH_SHOW = 8; // koliko (s igre) pogled posle glasanja pokazuje izabranu zelju

// --- zelje -----------------------------------------------------------------------------------------------

// Glasanje tece uporedo sa igrom (simulacija nikad ne staje). Zatvara se cim su svi glasali, ili kad istekne vreme:
// tada pobedjuje najglasanija zelja, a bez glasova (ili kad je nereseno) nasumicna. Junaci koje vodi bot se ne cekaju
// (`skip`, upisuje ih bot.js), ali igrac cijeg junaka vodi Auto i dalje sme da glasa.
export const voters = s => s.heroes.filter(h => !s.vote.skip[h.pid] || h.pid in s.vote.votes);
const allVoted = s => {
  const list = voters(s);
  return list.length > 0 && list.every(h => h.pid in s.vote.votes);
};

function tickWishes(s, dt) {
  const W = s.mode.wishes;
  if (!W) return;
  if (s.vote) {
    if ((s.vote.t -= dt) <= 0 || allVoted(s)) closeVote(s);
    return;
  }
  if ((s.dir.wishT -= dt) > 0) return;
  s.dir.wishT = W.every;
  const pool = W.pool.map(w => w.id),
    options = [];
  while (options.length < Math.min(W.offer ?? 3, pool.length)) {
    const id = pool.splice(s.rng.int(pool.length), 1)[0];
    options.push(id);
  }
  const time = (W.vote ?? 15) * (s.mods.vote ?? 1);
  s.vote = { options, votes: {}, skip: {}, t: time, dur: time };
  emit(s, { e: 'event', kind: 'vote', options });
}

export function closeVote(s) {
  const v = s.vote,
    count = v.options.map(() => 0);
  for (const pid in v.votes) count[v.votes[pid]]++;
  const max = Math.max(...count);
  const tied = v.options.map((_, i) => i).filter(i => count[i] === max);
  const win = tied[s.rng.int(tied.length)];
  s.vote = null;
  applyWish(s, v.options[win], { votes: max, tied: tied.length > 1 });
}

// info: { votes: koliko glasova je dobila, tied: odlucila je sreca }
export function applyWish(s, id, { votes = 0, tied = false } = {}) {
  const w = s.mode.wishes.pool.find(x => x.id === id);
  if (!w) return;
  for (const k in w.stats || {}) s.team[k] = (s.team[k] || 0) + w.stats[k];
  if (w.well) {
    s.well.maxHp += w.well.maxHp || 0;
    s.well.hp = Math.min(s.well.maxHp, s.well.hp + (w.well.heal || 0) + (w.well.maxHp || 0));
  }
  s.wishes.push(id);
  for (const h of s.heroes) recalc(s, h);
  s.lastWish = { id, votes, tied, until: s.t + WISH_SHOW };
  emit(s, { e: 'event', kind: 'wish', id, votes, tied });
}

// --- nagrade ---------------------------------------------------------------------------------------------

export function onKill(s, u, killer) {
  const eco = s.mode.economy;
  if (u.type === 'hero') {
    heroDied(s, u);
    u.respawnT *= s.mods.respawn ?? 1; // tezina: duze cekanje
    u.recall = null;
    return;
  }
  if (u.type === 'summon') return;
  if (u.type === 'structure') {
    const rw = u.reward || {};
    for (const h of s.heroes) {
      giveGold(s, h, (rw.gold || 0) * (s.mods.gold || 1));
      giveXp(s, h, (rw.xp || 0) * (s.mods.xp || 1));
    }
    emit(s, { e: 'event', kind: u.kind, id: u.id, destroyed: true, lane: u.lane });
    return;
  }
  s.kills++;
  if (killer && killer.type === 'hero') {
    killer.kills++;
    onHeroKill(s, killer);
  }
  const E = s.dir.event;
  if (E && u.event === E.def.id) {
    E.kills++;
    if (killer && killer.type === 'hero') E.last = killer.id;
  }
  // `share: 'team'` (npr. ptica bosa): cela nagrada svakom junaku, kao za bosa
  if (u.boss || u.def.share === 'team') {
    for (const h of s.heroes) {
      giveGold(s, h, u.gold);
      giveXp(s, h, u.xp);
    }
  } else {
    for (const h of s.heroes)
      if (h === killer) giveGold(s, h, u.gold);
      else giveGold(s, h, u.gold * (eco.goldShare ?? 0.25));
    const r2 = (eco.xpRadius ?? 10) ** 2,
      near = s.heroes.filter(h => !h.dead && h.area === u.area && (h.x - u.x) ** 2 + (h.z - u.z) ** 2 <= r2);
    if (killer && killer.type === 'hero' && !near.includes(killer)) near.push(killer);
    const share = near.length > 1 ? (eco.xpShare ?? 0.7) : 1;
    for (const h of near) giveXp(s, h, u.xp * share);
    // ubistvo nase predstraze daleko od junaka: deo iskustva svima (inace predstraza "krade" iskustvo junaku
    // koji napada kasarnu, a horda stize do bunara jaca od njega)
    const ox = killer?.kind === 'outpost' ? (s.mode.buildings?.xpShare ?? 0) : 0;
    if (ox > 0) for (const h of s.heroes) if (!near.includes(h)) giveXp(s, h, u.xp * ox);
  }
  const drops = u.def.drops;
  let item = null,
    best = null;
  if (drops && drops.length) {
    best = topDamage(s, [u]);
    if (best) giveItem(s, best, (item = drops[s.rng.int(drops.length)]));
    // visa tezina: predmet dobija jos nekoliko junaka po naneotoj steti
    if (u.boss && best)
      for (const h of byDamage(s, u)
        .filter(x => x !== best)
        .slice(0, s.level?.loot || 0))
        giveItem(s, h, drops[s.rng.int(drops.length)]);
  }
  if (u.boss) bossDown(s, u, killer, item, best);
}

function win(s) {
  s.over = 'won';
  emit(s, { e: 'won', t: Math.round(s.t) });
}

export function tickDirector(s, dt) {
  if (s.over) return;
  if (s.area === 'main') s.dir.calmT += dt;
  tickPhase(s, dt);
  if (s.over) return;
  tickEvents(s, dt);
  tickWishes(s, dt);
  // poraz se proverava pre obnove bunara: srusen bunar se ne podize sam
  if (s.well.hp <= 0) {
    s.over = 'lost';
    for (const h of s.heroes) setAnim(h, h.dead ? 'death' : 'idle');
    emit(s, { e: 'lost', t: Math.round(s.t) });
    return;
  }
  if (s.well.regen && s.area === 'main') s.well.hp = Math.min(s.well.maxHp, s.well.hp + s.well.regen * dt);
}

export const phaseOf = s => phaseDef(s);
