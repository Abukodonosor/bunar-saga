// Partija: spaja mrezu, cudovista, kule i talase. CISTO i deterministicki (fiksni dt + seed).
// Domacin je autoritet: svaka komanda igraca se proverava ovde (faza, zelje, pravilo puta), bez obzira odakle dolazi.
// Faze: 'build' (odbrojavanje do talasa) -> 'wave' -> 'build' ... -> 'won' | 'lost'. Gradi se i tokom talasa.
import { loadMap } from './maps.js';
import { flowField, cellsOf, xy, place, remove, canPlace, cellAt, GATE, WELL, TOWER } from './grid.js';
import { spawnMob, stepMob, occupiedCells, MOB_TYPES } from './mobs.js';
import { updateBosses } from './bosses.js';
import { POWERS, usePower } from './powers.js';
import { CHARS } from './chars.js';
import { ZONES } from './zones.js';
import { TOWER_TYPES, createTower, updateTowers, updateShots } from './towers.js';
import { waveSchedule, hpMultiplier, waveBonus } from './waves.js';
import { createRng } from './rng.js';

export const RULES = {
  buildTime: 25, // s odbrojavanja pre svakog talasa
  firstBuildTime: 40, // prvi put vise vremena za lavirint
  wishes: 70,
  wishesPerPlayer: 25, // zelje su zajednicke: svaki igrac posle prvog donosi jos ovoliko na pocetku
  clean: 100,
  sellRate: 0.7, // kula prodata u istoj fazi gradnje u kojoj je sagradjena vraca 100%
};

// players: [{ id, name, ch, color }]. Kursor svakog igraca pocinje oko bunara. zone: id iz ZONES (mapa, talasi).
export function createGame({ zone = 'dolina', players = [], seed = 1, waves, rules = RULES } = {}) {
  const z = ZONES[zone];
  if (!z) throw new Error(`Nepoznata zona: ${zone}`);
  waves ??= z.waves;
  const map = loadMap(z.map),
    g = map.grid;
  const wells = cellsOf(g, WELL).map(i => xy(g, i));
  const well = {
    x: wells.reduce((s, c) => s + c.x + 0.5, 0) / wells.length,
    z: wells.reduce((s, c) => s + c.y + 0.5, 0) / wells.length,
  };
  const state = {
    zone: z.id,
    map,
    grid: g,
    field: flowField(g),
    gates: cellsOf(g, GATE),
    well,
    rules,
    wavesDef: waves,
    waves: waves.length,
    wave: 0, // broj zapocetih talasa
    phase: 'build',
    timer: rules.firstBuildTime,
    wishes: rules.wishes + rules.wishesPerPlayer * Math.max(0, players.length - 1),
    clean: rules.clean,
    cleanMax: rules.clean,
    mobs: [],
    towers: [],
    shots: [],
    queue: [],
    waveTime: 0,
    time: 0,
    nextId: 1,
    events: [],
    rng: createRng(seed),
    players: new Map(),
    stats: { kills: 0, leaks: 0, built: 0 },
  };
  players.forEach(p => addPlayer(state, p));
  return state;
}

// Kursori igraca oko bunara (8 mesta), pa redom dalje.
const SPOTS = [
  [-3, 0],
  [3, 0],
  [0, -3],
  [0, 3],
  [-3, -3],
  [3, 3],
  [3, -3],
  [-3, 3],
];
export function addPlayer(state, { id, name = '', ch = 0, color = 0 }) {
  const n = state.players.size,
    [dx, dy] = SPOTS[n % SPOTS.length];
  const x = Math.max(0, Math.min(state.grid.w - 1, Math.floor(state.well.x) + dx)),
    y = Math.max(0, Math.min(state.grid.h - 1, Math.floor(state.well.z) + dy));
  const p = { id, name, ch, color, x, y, powerAt: 0 };
  state.players.set(id, p);
  return p;
}
export const removePlayer = (state, id) => state.players.delete(id);

const emit = (state, ev) => state.events.push({ t: state.time, ...ev });
// Dogadjaji od poslednjeg poziva (render ih prikazuje kao efekte, host salje poruke telefonima).
export function takeEvents(state) {
  const ev = state.events;
  state.events = [];
  return ev;
}

const towerAt = (state, x, y) => state.towers.find(t => t.x === x && t.y === y);
export const sellValue = (state, t) =>
  Math.floor(
    TOWER_TYPES[t.type].cost * (state.phase === 'build' && t.builtWave === state.wave ? 1 : state.rules.sellRate),
  );

// Sta igrac moze na svom kursoru (za telefon i HUD): { towerId: bool }, i vrednost prodaje ili 0.
export function cursorInfo(state, id) {
  const p = state.players.get(id);
  if (!p) return null;
  const playing = state.phase === 'build' || state.phase === 'wave';
  const free = playing && canPlace(state.grid, p.x, p.y, { occupied: occupiedCells(state.mobs) }).ok;
  const can = {};
  for (const [tid, type] of Object.entries(TOWER_TYPES)) can[tid] = free && state.wishes >= type.cost;
  const t = towerAt(state, p.x, p.y);
  const power = powerOf(p);
  return {
    x: p.x,
    y: p.y,
    can,
    sell: playing && t ? sellValue(state, t) : 0,
    tower: t?.type ?? null,
    power: { id: power, ready: playing && state.time >= p.powerAt, cd: Math.max(0, Math.ceil(p.powerAt - state.time)) },
  };
}

// Moc igraca zavisi od njegovog cuvara.
const powerOf = p => CHARS[p.ch]?.id ?? CHARS[0].id;

// Komanda igraca: { k: 'move', dx, dy } | { k: 'build', tower } | { k: 'sell' } | { k: 'power' } | { k: 'go' }.
// Vraca { ok: true } ili { ok: false, reason }. Nikad ne baca gresku za los ulaz.
export function command(state, id, cmd) {
  const p = state.players.get(id);
  if (!p || !cmd) return { ok: false, reason: 'player' };
  const playing = state.phase === 'build' || state.phase === 'wave';
  if (cmd.k === 'move') {
    p.x = Math.max(0, Math.min(state.grid.w - 1, p.x + Math.sign(cmd.dx | 0)));
    p.y = Math.max(0, Math.min(state.grid.h - 1, p.y + Math.sign(cmd.dy | 0)));
    return { ok: true };
  }
  if (!playing) return { ok: false, reason: 'phase' };
  if (cmd.k === 'build') {
    const type = TOWER_TYPES[cmd.tower];
    if (!type) return { ok: false, reason: 'type' };
    if (state.wishes < type.cost) return { ok: false, reason: 'wishes' };
    const r = place(state.grid, p.x, p.y, { occupied: occupiedCells(state.mobs) });
    if (!r.ok) return r;
    const t = createTower(cmd.tower, p.x, p.y, state.nextId++);
    t.builtWave = state.phase === 'build' ? state.wave : -1; // puna cena nazad samo u istoj fazi gradnje
    t.owner = id;
    state.towers.push(t);
    state.wishes -= type.cost;
    state.field = flowField(state.grid);
    state.stats.built++;
    emit(state, { e: 'build', x: p.x, y: p.y, tower: cmd.tower, by: id });
    return { ok: true };
  }
  if (cmd.k === 'sell') {
    const t = towerAt(state, p.x, p.y);
    if (!t) return { ok: false, reason: 'empty' };
    const value = sellValue(state, t);
    remove(state.grid, t.x, t.y);
    state.towers.splice(state.towers.indexOf(t), 1);
    state.wishes += value;
    state.field = flowField(state.grid);
    emit(state, { e: 'sell', x: t.x, y: t.y, value, by: id });
    return { ok: true };
  }
  if (cmd.k === 'power') {
    if (state.time < p.powerAt) return { ok: false, reason: 'cooldown' };
    const ev = usePower(state, p, powerOf(p));
    if (!ev) return { ok: false, reason: 'unknown' };
    p.powerAt = state.time + POWERS[ev.id].cd;
    emit(state, ev);
    return { ok: true };
  }
  if (cmd.k === 'go') {
    if (state.phase !== 'build') return { ok: false, reason: 'phase' };
    startWave(state);
    return { ok: true };
  }
  return { ok: false, reason: 'unknown' };
}

export function startWave(state) {
  const def = state.wavesDef[state.wave];
  state.queue = waveSchedule(def, state.gates.length);
  state.hpMul = hpMultiplier(state.wave, state.players.size);
  state.wave++;
  state.phase = 'wave';
  state.waveTime = 0;
  emit(state, { e: 'wave', wave: state.wave });
}

export function tick(state, dt) {
  if (state.phase === 'won' || state.phase === 'lost') return;
  state.time += dt;
  if (state.phase === 'build') {
    state.timer -= dt;
    if (state.timer <= 0) startWave(state);
  }
  if (state.phase === 'wave') {
    state.waveTime += dt;
    while (state.queue.length && state.queue[0].time <= state.waveTime) {
      const s = state.queue.shift();
      // boss ima svoju (vec veliku) snagu: raste samo sa brojem igraca, ne i sa rednim brojem talasa
      const mob = spawnMob(state.grid, s.type, state.gates[s.gate], {
        id: state.nextId++,
        hpMul: MOB_TYPES[s.type].boss ? hpMultiplier(0, state.players.size) : state.hpMul,
        well: state.well,
      });
      state.mobs.push(mob);
      if (mob.boss) emit(state, { e: 'boss', type: mob.type, x: mob.x, z: mob.z });
    }
  }
  // cudovista
  for (let i = state.mobs.length - 1; i >= 0; i--) {
    const m = state.mobs[i];
    if (stepMob(state.grid, state.field, m, dt, state.time)) {
      state.mobs.splice(i, 1);
      const dirt = MOB_TYPES[m.type].dirt;
      state.clean = Math.max(0, state.clean - dirt);
      state.stats.leaks++;
      emit(state, { e: 'leak', x: m.x, z: m.z, dirt });
    }
  }
  for (const ev of updateBosses(state)) emit(state, ev);
  // kule i projektili
  for (const ev of updateTowers(state, dt)) emit(state, ev);
  for (const ev of updateShots(state, dt)) emit(state, ev);
  for (let i = state.mobs.length - 1; i >= 0; i--) {
    const m = state.mobs[i];
    if (m.hp > 0) continue;
    state.mobs.splice(i, 1);
    const reward = MOB_TYPES[m.type].reward;
    state.wishes += reward;
    state.stats.kills++;
    emit(state, { e: 'kill', x: m.x, z: m.z, type: m.type, fly: m.fly, boss: m.boss, reward });
  }
  if (state.clean <= 0) {
    state.phase = 'lost';
    emit(state, { e: 'lost', wave: state.wave });
    return;
  }
  if (state.phase === 'wave' && !state.queue.length && !state.mobs.length) {
    const bonus = waveBonus(state.wave - 1);
    state.wishes += bonus;
    state.shots.length = 0;
    if (state.wave >= state.waves) {
      state.phase = 'won';
      emit(state, { e: 'won', wave: state.wave });
    } else {
      state.phase = 'build';
      state.timer = state.rules.buildTime;
      emit(state, { e: 'cleared', wave: state.wave, bonus });
    }
  }
}

// Za testove i bota: da li je polje kula.
export const isTower = (state, x, y) => cellAt(state.grid, x, y) === TOWER;
