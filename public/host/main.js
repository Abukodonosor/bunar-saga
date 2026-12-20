// Veliki ekran: lobby (soba, QR) -> hub (livada, izbor cuvara i zone) -> partija u zoni -> hub ...
// Domacin je autoritet: poruke telefona prolaze kroz parsePhoneMsg, pa kroz pravila (game.command / hub.hubMove).
// Fiksni korak logike (1/60 s, najvise 5 koraka po frejmu).
import { createRenderer } from '../render/three/renderer.js';
import { hex } from '../render/common.js';
import { fitCamera } from '../render/mat4.js';
import * as scene from '../render/scene.js';
import * as sprite from '../render/sprites.js';
import { drawHub, hubGrid } from '../render/hub.js';
import { themeOf } from '../render/themes.js';
import { createGame, command, tick, takeEvents, cursorInfo, addPlayer } from '../logic/game.js';
import { loadMap } from '../logic/maps.js';
import { TOWER_TYPES } from '../logic/towers.js';
import { ZONES } from '../logic/zones.js';
import { PLAYER_COLORS, CHARS } from '../logic/chars.js';
import { parsePhoneMsg } from '../logic/net.js';
import * as L from '../logic/lobby.js';
import * as H from '../logic/hub.js';
import { PROGRESS_KEY, parseProgress, isUnlocked, markCleared } from '../logic/campaign.js';
import { t, applyDom, onLang } from '../logic/i18n.js';
import { hostRoom } from '../net/rooms.js';
import { fetchJoinUrl } from '../net/qrlink.js';
import { createEffects } from './effects.js';
import { createHud } from './hud.js';
import { createAudio } from '../audio/audio.js';
import { charImg, seatName } from './ui.js';

const STEP = 1 / 60;
const $ = id => document.getElementById(id);
let r;
try {
  r = createRenderer($('view'));
} catch (e) {
  $('error').textContent = `Grafika ne moze da se pokrene: ${e.message}`;
  $('error').hidden = false;
  throw e;
}
r.setAtlas(sprite.buildAtlas());
applyDom();

const audio = createAudio(),
  hud = createHud(),
  lobby = L.createLobby(),
  lobbyMap = loadMap('dolina'),
  hubMapGrid = hubGrid(H.HUB_ROWS),
  hubRenderRows = H.HUB_ROWS.map((row, y) => [...row].map((c, x) => (c === '#' && (x + y) % 3 ? 't' : c)).join(''));
let mode = 'lobby',
  game = null,
  hub = null,
  effects = createEffects(),
  progress = loadProgress(),
  roomCode = null,
  path = null,
  pathField = null,
  autoStart = null;

function loadProgress() {
  try {
    return parseProgress(localStorage.getItem(PROGRESS_KEY));
  } catch {
    return parseProgress(null);
  }
}
function saveProgress() {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    /* bez pamcenja: napredak traje dok je stranica otvorena */
  }
}
const now = () => performance.now() / 1000;
const zoneName = id => t(`zone.${id}`);

// ---------------- mreza
const net = hostRoom({
  onRoom: async (code, resumed, pids) => {
    // soba je istekla (ili ju je preuzeo drugi ekran) i server je dao NOVU: stari telefoni vise nisu tu
    if (roomCode && !resumed) {
      lobby.phones.clear();
      if (mode !== 'lobby') backToLobby();
      else lobbyChanged();
    }
    // povratak u istu sobu: telefoni koji su otisli dok domacina nije bilo vise ne postoje (inace bi blokirali start)
    if (resumed && pids)
      for (const pid of [...lobby.phones.keys()])
        if (!pids.includes(pid)) {
          L.leavePhone(lobby, pid);
          if (mode === 'hub') H.removeHubPlayer(hub, L.phoneId(pid));
        }
    roomCode = code;
    $('room-code').textContent = code;
    $('net-status').textContent = '';
    net.meta({ status: mode === 'lobby' ? 'waiting' : 'playing' });
    const url = await fetchJoinUrl({ room: code });
    $('qr').src = $('hub-qr').src = `/qr?u=${encodeURIComponent(url)}`;
    $('join-url').textContent = url;
    renderBars();
  },
  onJoin: pid => {
    L.joinPhone(lobby, pid);
    const seat = seatOf(pid);
    if (mode === 'hub') H.addHubPlayer(hub, { id: seat.id, name: seat.name, ch: seat.ch });
    if (mode === 'game' && !game.players.has(seat.id))
      addPlayer(game, { id: seat.id, name: seat.name, ch: seat.ch, color: freeColor() });
    greet(pid);
    lobbyChanged();
    audio.sfx('join');
  },
  onAway: pid => {
    L.setAway(lobby, pid, true);
    if (mode === 'hub') H.setHubAway(hub, L.phoneId(pid), true); // ugasen ekran ne blokira kapiju
    lobbyChanged();
  },
  onLeave: pid => {
    L.leavePhone(lobby, pid);
    if (mode === 'hub') H.removeHubPlayer(hub, L.phoneId(pid)); // u partiji kursor ostaje do kraja
    lobbyChanged();
  },
  onMessage: (pid, raw) => {
    const m = parsePhoneMsg(raw);
    if (!m || !lobby.phones.has(pid)) return;
    if (m.k === 'hello') {
      L.setAway(lobby, pid, false);
      if (mode === 'hub') H.setHubAway(hub, L.phoneId(pid), false);
      greet(pid);
      return lobbyChanged();
    }
    if (m.k === 'name' || m.k === 'char' || m.k === 'ready') {
      if (L.applyLobbyMsg(lobby, pid, m)) {
        const p = (hub ?? game)?.players.get(L.phoneId(pid));
        if (p && m.k === 'name') p.name = m.v;
        lobbyChanged();
      }
      return;
    }
    act(L.phoneId(pid), m, pid);
  },
  onReconnecting: () => ($('net-status').textContent = t('lobby.reconnecting')),
});

const seatOf = pid => L.seats(lobby).find(s => s.pid === pid);
// Boja novog igraca u partiji: prva koju niko u partiji nema (boje se ne menjaju dok partija traje).
const freeColor = () => {
  const used = new Set([...game.players.values()].map(p => p.color));
  return [...PLAYER_COLORS.keys()].find(c => !used.has(c)) ?? 0;
};
// Boja koju igrac VIDI na ekranu (u partiji je fiksna od pocetka, u lobiju/hubu je mesto u sobi).
const colorOf = (id, seat) =>
  (mode === 'game' ? game.players.get(id)?.color : hub?.players.get(id)?.color) ?? seat.color;

function greet(pid) {
  const seat = seatOf(pid);
  if (!seat) return;
  net.to(pid, { k: 'slot', n: seat.n, color: colorOf(seat.id, seat) });
  if (mode === 'lobby') {
    const p = lobby.phones.get(pid);
    net.to(pid, { k: 'lobby', ch: p.ch, name: p.name, ready: p.ready, count: lobby.phones.size });
  } else sendState(pid, true);
}
function lobbyChanged() {
  for (const s of L.seats(lobby)) if (s.pid !== null) net.to(s.pid, { k: 'slot', n: s.n, color: colorOf(s.id, s) });
  // svi spremni: start za 3 s (tajmer, ne frejm: ne zavisi od toga da li se ekran crta)
  clearTimeout(autoStart);
  autoStart = mode === 'lobby' && L.allReady(lobby) ? setTimeout(startHub, 3000) : null;
  renderLobby();
}

// Komanda igraca (telefon ili tastatura) u trenutnom rezimu.
function act(id, m, pid = null) {
  if (mode === 'hub') {
    if (m.k !== 'move') return;
    const ev = H.hubMove(hub, id, m.dx, m.dy);
    if (ev) audio.sfx(ev.e === 'char' ? 'select' : 'step');
    if (ev?.e === 'char') {
      if (pid === null) lobby.hostCh = ev.ch;
      else if (lobby.phones.has(pid)) lobby.phones.get(pid).ch = ev.ch;
    }
    if (pid !== null) dirty.add(pid);
    return;
  }
  if (mode !== 'game') return;
  if (game.phase === 'won' || game.phase === 'lost') {
    if (m.k === 'go') backToHub();
    return;
  }
  const res = command(game, id, m);
  if (!res.ok && m.k !== 'move') {
    if (pid === null) hud.toast(t(`reason.${res.reason}`), now());
    else failMsg.set(pid, { reason: res.reason, until: performance.now() + 2000 });
  }
  if (pid !== null) dirty.add(pid);
}

// ---------------- stanje telefonima: samo kad se promeni, najvise 5 puta u sekundi
const lastSent = new Map(),
  failMsg = new Map(),
  dirty = new Set();
let lastStateSend = 0;
function phoneState(pid) {
  const id = L.phoneId(pid);
  if (mode === 'hub') {
    const p = hub.players.get(id),
      zone = p ? H.zoneAt(hub, p.x, p.y) : null,
      cd = hub.countdown;
    return {
      k: 'state',
      phase: 'hub',
      ch: p?.ch ?? 0,
      zone,
      locked: !!zone && !isUnlocked(progress, zone),
      count: cd && !cd.locked && cd.zone === zone ? Math.ceil(cd.t) : 0,
    };
  }
  const info = cursorInfo(game, id),
    fail = failMsg.get(pid);
  return {
    k: 'state',
    phase: game.phase,
    wishes: game.wishes,
    clean: Math.round((100 * game.clean) / game.cleanMax),
    wave: game.wave,
    waves: game.waves,
    timer: Math.ceil(Math.max(0, game.timer)),
    can: info?.can ?? {},
    sell: info?.sell ?? 0,
    tower: info?.tower ?? null,
    power: info?.power ?? null,
    ch: game.players.get(id)?.ch ?? 0,
    zone: game.zone,
    msg: fail && fail.until > performance.now() ? fail.reason : '',
  };
}
function sendState(pid, force = false) {
  if (mode === 'lobby') return;
  const s = JSON.stringify(phoneState(pid));
  if (!force && lastSent.get(pid) === s) return;
  lastSent.set(pid, s);
  net.to(pid, JSON.parse(s));
}
function sendStates(ms) {
  if (ms - lastStateSend < 200 && !dirty.size) return;
  lastStateSend = ms;
  for (const pid of lobby.phones.keys()) sendState(pid);
  dirty.clear();
}

// ---------------- prelazi izmedju rezima
function showMode() {
  audio.music(mode === 'game' ? game.zone : mode);
  $('lobby').hidden = mode !== 'lobby';
  $('hubbar').hidden = mode !== 'hub';
  hud.show(mode === 'game');
  renderBars();
}
function startHub() {
  if (!L.canStart(lobby)) return;
  clearTimeout(autoStart);
  autoStart = null;
  hub = H.createHub();
  // tastatura se ne ceka na kapiji dok se domacin ne pomeri (grupa samo sa telefonima moze sama da krene)
  for (const s of L.seats(lobby))
    H.addHubPlayer(hub, { id: s.id, name: s.name, ch: s.ch, away: s.pid === null || s.away });
  mode = 'hub';
  game = null;
  net.meta({ status: 'playing' });
  lastSent.clear();
  showMode();
  for (const pid of lobby.phones.keys()) greet(pid);
}
function startZone(zone) {
  const players = [...hub.players.values()].map(p => ({ id: p.id, name: p.name, ch: p.ch, color: p.color }));
  game = createGame({ zone, players, seed: Math.floor(Math.random() * 1e9) });
  effects = createEffects(); // efekti stare partije (vreme partije krece od 0) ne smeju da procure u novu
  mode = 'game';
  lastSent.clear();
  showMode();
  for (const pid of lobby.phones.keys()) greet(pid);
}
function backToHub() {
  const keep = hub;
  if (!L.canStart(lobby)) return backToLobby(); // niko vise ne igra
  startHub();
  // isti igraci stoje tamo gde su bili (osim novih), ali jedno polje ispod kapije, da zona ne krene sama
  if (keep)
    for (const [id, p] of keep.players)
      if (hub.players.has(id)) Object.assign(hub.players.get(id), { x: p.x, y: p.y, color: p.color, away: p.away });
  H.stepOffGates(hub);
}
// Pobeda se pamti odmah (ne tek na povratku): zatvoren tab ili istekla soba ne smeju da izbrisu napredak.
function zoneWon(zone) {
  if (!ZONES[zone]?.boss) return;
  progress = markCleared(progress, zone);
  saveProgress();
}
function backToLobby() {
  mode = 'lobby';
  game = hub = null;
  L.resetReady(lobby);
  net.meta({ status: 'waiting' });
  showMode();
  for (const pid of lobby.phones.keys()) greet(pid);
  lobbyChanged();
}

// ---------------- HTML preko scene
function renderLobby() {
  const seats = L.seats(lobby);
  $('lobby-list').innerHTML = seats.length
    ? seats
        .map(s => {
          const st = s.pid === null ? '' : s.away ? t('lobby.away') : s.ready ? t('lobby.ready') : t('lobby.notReady');
          return `<div class="seat" style="border-color:${PLAYER_COLORS[s.color]}"><img src="${charImg(s.ch)}" width="32" height="40" style="image-rendering:pixelated"><span>${esc(seatName(s))}</span><span class="st ${s.ready && s.pid !== null ? 'ok' : ''}">${esc(st)}</span></div>`;
        })
        .join('')
    : `<p class="hint">${esc(t('lobby.empty'))}</p>`;
  $('lobby-hint').textContent = !L.canStart(lobby)
    ? t('lobby.empty')
    : lobby.phones.size
      ? t('lobby.waitReady')
      : t('lobby.start');
}
function renderBars() {
  const room = roomCode ? t('hub.room', { code: roomCode }) : t('lobby.connecting');
  $('hub-room').textContent = room;
  $('hud-room').textContent = room;
  if (mode !== 'hub') return;
  const cd = hub.countdown;
  $('hub-hint').textContent = !cd
    ? t('hub.hint')
    : cd.locked
      ? t('hub.locked', { zone: zoneName(cd.zone) })
      : t('hub.count', { zone: zoneName(cd.zone), n: Math.ceil(cd.t) });
}
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
onLang(() => (applyDom(), renderLobby(), renderBars()));

// ---------------- tastatura domacina
const MOVES = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const KEYS = {
  Digit1: { k: 'build', tower: 'sling' },
  Digit2: { k: 'build', tower: 'catapult' },
  Digit3: { k: 'build', tower: 'frost' },
  KeyX: { k: 'sell' },
  KeyQ: { k: 'power' },
  Enter: { k: 'go' },
};
addEventListener('pointerdown', () => audio.unlock());
addEventListener('keydown', e => {
  audio.unlock(); // browser pusta zvuk tek posle prvog pritiska
  if (e.code === 'KeyM') return audio.setMuted(!audio.muted);
  if (mode === 'lobby') {
    if (e.code === 'Enter') startHub();
    else if (e.code === 'KeyT') ((lobby.hostPlays = !lobby.hostPlays), lobbyChanged());
    else if (MOVES[e.code]?.[0]) {
      lobby.hostCh = (lobby.hostCh + (MOVES[e.code][0] < 0 ? CHARS.length - 1 : 1)) % CHARS.length;
      lobbyChanged();
    }
    return;
  }
  if (mode === 'game' && (game.phase === 'won' || game.phase === 'lost')) {
    if (e.code === 'Enter') backToHub();
    return;
  }
  if (e.code === 'Escape' && mode === 'hub') return backToLobby();
  const mv = MOVES[e.code],
    cmd = mv ? { k: 'move', dx: mv[0], dy: mv[1] } : KEYS[e.code];
  if (!cmd || !lobby.hostPlays) return;
  e.preventDefault();
  act(L.HOST_ID, cmd);
});

// ---------------- crtanje
const rangeOf = p => {
  const tw = game.towers.find(x => x.x === p.x && x.y === p.y);
  return tw ? TOWER_TYPES[tw.type].range : 0;
};
function lobbyView(sec) {
  const g = lobbyMap.grid,
    seats = L.seats(lobby);
  if (pathField !== lobbyMap) ((pathField = lobbyMap), (path = scene.pathCells(g)));
  const theme = themeOf('dolina');
  scene.drawTerrain(r, g, path, { theme, rows: lobbyMap.rows, t: sec });
  scene.drawGates(r, g, theme, sec);
  const w = scene.drawWell(r, g, 1, sec, theme);
  seats.forEach((s, i) => {
    const a = (i / Math.max(1, seats.length)) * Math.PI * 2 + sec * 0.15,
      x = w.x + Math.cos(a) * 3,
      z = w.z + Math.sin(a) * 2.4,
      bob = s.ready || s.pid === null ? Math.abs(Math.sin(sec * 4 + i)) * 0.25 : 0;
    r.blob(x, z, 0.45, 0.35, scene.TILE_TOP + 0.015);
    r.ring(x, z, 0.55, hex(PLAYER_COLORS[s.color]), 0.9, scene.TILE_TOP + 0.02);
    r.sprite(x, scene.TILE_TOP + bob, z, 1.3, 1.625, sprite.charRect(s.ch));
  });
  return g;
}
function gameView(ms) {
  for (const ev of takeEvents(game)) {
    effects.add(ev, game.time);
    audio.event(ev);
    if (ev.e === 'won') zoneWon(game.zone);
    if (ev.e === 'wave') hud.toast(t('msg.wave', { n: ev.wave }), ms / 1000);
    if (ev.e === 'cleared') hud.toast(t('msg.cleared', { bonus: ev.bonus }), ms / 1000);
    if (ev.e === 'boss') hud.toast(t('msg.boss', { name: t(`boss.${ev.type}`) }), ms / 1000, 3);
    if (ev.e === 'power') hud.toast(t(`power.${ev.id}`), ms / 1000, 1.2);
  }
  const names = new Map(L.seats(lobby).map(s => [s.id, seatName(s)]));
  hud.update(game, ms / 1000, { localId: game.players.has(L.HOST_ID) ? L.HOST_ID : null, names });
  if (pathField !== game.field) ((pathField = game.field), (path = scene.pathCells(game.grid, game.field)));
  const theme = themeOf(ZONES[game.zone].theme),
    sec = ms / 1000;
  scene.drawTerrain(r, game.grid, path, { theme, rows: game.map.rows, t: sec });
  scene.drawGates(r, game.grid, theme, sec);
  scene.drawWell(r, game.grid, game.clean / game.cleanMax, sec, theme);
  scene.drawTowers(r, game, game.time, PLAYER_COLORS);
  scene.drawMobs(r, game, game.time, sprite);
  scene.drawShots(r, game);
  scene.drawCursors(r, game, ms / 1000, PLAYER_COLORS, sprite, rangeOf);
  effects.draw(r, game.time);
  return game.grid;
}

let last = performance.now(),
  acc = 0;
function frame(ms) {
  const dt = Math.min(0.25, (ms - last) / 1000);
  last = ms;
  r.begin();
  let g;
  if (mode === 'lobby') g = lobbyView(ms / 1000);
  else if (mode === 'hub') {
    const ev = H.updateHub(hub, dt, progress);
    if (ev?.e === 'count') audio.sfx('countdown');
    if (ev) {
      renderBars();
      for (const pid of lobby.phones.keys()) dirty.add(pid);
    }
    if (ev?.e === 'start') startZone(ev.zone);
  }
  if (mode === 'hub') {
    drawHub(r, hub, hubMapGrid, {
      t: ms / 1000,
      colors: PLAYER_COLORS,
      sprite,
      progressInfo: z => ({ unlocked: isUnlocked(progress, z), cleared: progress.cleared.includes(z) }),
      // ivica livade su drveca (za logiku huba to je '#', zid)
      terrainOpts: { theme: themeOf('hub'), rows: hubRenderRows, t: ms / 1000 },
    });
    g = hubMapGrid;
    sendStates(ms);
  } else if (mode === 'game') {
    acc += dt;
    for (let n = 0; acc >= STEP && n < 5; n++, acc -= STEP) tick(game, STEP);
    if (acc > STEP) acc = 0;
    g = gameView(ms);
    sendStates(ms);
  }
  r.draw(fitCamera({ w: g.w, h: g.h, aspect: r.resize() }));
  requestAnimationFrame(frame);
}
$('net-status').textContent = t('lobby.connecting');
showMode();
renderLobby();
requestAnimationFrame(frame);

// za dim-test i rucnu proveru iz konzole
window.__td = {
  get mode() {
    return mode;
  },
  get game() {
    return game;
  },
  get hub() {
    return hub;
  },
  get lobby() {
    return lobby;
  },
  get progress() {
    return progress;
  },
  startHub,
  startZone,
  act: (cmd, id = L.HOST_ID) => act(id, cmd),
  command: (c, id = L.HOST_ID) => command(game, id, c),
};
