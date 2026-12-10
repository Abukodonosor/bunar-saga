// Veliki ekran: lobby (soba, QR, cuvari oko bunara) i partija. Domacin je autoritet: poruke telefona prolaze kroz
// parsePhoneMsg, pa kroz game.command koji proverava sva pravila. Fiksni korak logike (1/60 s, najvise 5 po frejmu).
import { createRenderer } from '../render/gl.js';
import { fitCamera } from '../render/mat4.js';
import * as scene from '../render/scene.js';
import * as sprite from '../render/sprites.js';
import { createGame, command, tick, takeEvents, cursorInfo, addPlayer } from '../logic/game.js';
import { loadMap } from '../logic/maps.js';
import { TOWER_TYPES } from '../logic/towers.js';
import { PLAYER_COLORS, CHARS, SPRITE_W, SPRITE_H, guardianPixels } from '../logic/chars.js';
import { parsePhoneMsg } from '../logic/net.js';
import * as L from '../logic/lobby.js';
import { t, applyDom, onLang } from '../logic/i18n.js';
import { hostRoom } from '../net/rooms.js';
import { fetchJoinUrl } from '../net/qrlink.js';
import { createEffects } from './effects.js';
import { createHud } from './hud.js';

const STEP = 1 / 60;
const $ = id => document.getElementById(id);
const canvas = $('view');
let r;
try {
  r = createRenderer(canvas);
} catch (e) {
  $('error').textContent = `Grafika ne moze da se pokrene: ${e.message}`;
  $('error').hidden = false;
  throw e;
}
r.setAtlas(sprite.buildAtlas());
applyDom();

const hud = createHud(),
  effects = createEffects(),
  lobby = L.createLobby(),
  lobbyMap = loadMap('dolina');
let mode = 'lobby',
  game = null,
  path = null,
  pathField = null,
  autoStart = null;

// ---------------- mreza
const net = hostRoom({
  onRoom: async code => {
    $('room-code').textContent = code;
    const url = await fetchJoinUrl({ room: code });
    $('qr').src = `/qr?u=${encodeURIComponent(url)}`;
    $('join-url').textContent = url;
    $('net-status').textContent = '';
    if (mode === 'game') net.meta({ status: 'playing' });
  },
  onJoin: pid => {
    L.joinPhone(lobby, pid);
    if (mode === 'game' && !game.players.has(L.phoneId(pid))) {
      const seat = L.seats(lobby).find(s => s.pid === pid);
      addPlayer(game, { id: seat.id, name: seat.name, ch: seat.ch, color: seat.color });
    }
    greet(pid);
    lobbyChanged();
  },
  onAway: pid => (L.setAway(lobby, pid, true), lobbyChanged()),
  onLeave: pid => {
    L.leavePhone(lobby, pid);
    // u partiji kursor ostaje do kraja (kule su vec tu); u lobiju mesto nestaje
    lobbyChanged();
  },
  onMessage: (pid, raw) => {
    const m = parsePhoneMsg(raw);
    if (!m) return;
    if (m.k === 'hello') return (L.setAway(lobby, pid, false), greet(pid), lobbyChanged());
    if (mode === 'lobby') {
      if (L.applyLobbyMsg(lobby, pid, m)) lobbyChanged();
      return;
    }
    const id = L.phoneId(pid);
    if (m.k === 'name' || m.k === 'char' || m.k === 'ready') return;
    const res = command(game, id, m);
    if (!res.ok && m.k !== 'move') failMsg.set(pid, { reason: res.reason, until: performance.now() + 2000 });
    dirty.add(pid);
  },
  onReconnecting: () => ($('net-status').textContent = t('lobby.reconnecting')),
  onClose: () => ($('net-status').textContent = t('lobby.reconnecting')),
});

// Posle ulaska/povratka telefon dobija svoje mesto i trenutno stanje.
function greet(pid) {
  const seat = L.seats(lobby).find(s => s.pid === pid);
  if (!seat) return;
  net.to(pid, { k: 'slot', n: seat.n, color: seat.color });
  if (mode === 'lobby') {
    const p = lobby.phones.get(pid);
    net.to(pid, { k: 'lobby', ch: p.ch, name: p.name, ready: p.ready, count: lobby.phones.size });
  } else sendState(pid, true);
}
function lobbyChanged() {
  for (const s of L.seats(lobby)) if (s.pid !== null) net.to(s.pid, { k: 'slot', n: s.n, color: s.color });
  // svi spremni: start za 3 s (tajmer, ne frejm: ne zavisi od toga da li se ekran crta)
  clearTimeout(autoStart);
  autoStart = mode === 'lobby' && L.allReady(lobby) ? setTimeout(startGame, 3000) : null;
  renderLobby();
}

// ---------------- stanje telefonima: samo kad se promeni, najvise 5 puta u sekundi
const lastSent = new Map(),
  failMsg = new Map(),
  dirty = new Set();
let lastStateSend = 0;
function phoneState(pid) {
  const info = cursorInfo(game, L.phoneId(pid)),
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
    msg: fail && fail.until > performance.now() ? fail.reason : '',
  };
}
function sendState(pid, force = false) {
  const s = JSON.stringify(phoneState(pid));
  if (!force && lastSent.get(pid) === s) return;
  lastSent.set(pid, s);
  net.to(pid, JSON.parse(s));
}
function sendStates(now) {
  if (now - lastStateSend < 200 && !dirty.size) return;
  lastStateSend = now;
  for (const pid of lobby.phones.keys()) sendState(pid);
  dirty.clear();
}

// ---------------- lobby
function startGame() {
  if (!L.canStart(lobby)) return;
  const seats = L.seats(lobby);
  game = createGame({ players: seats.map(s => ({ id: s.id, name: s.name, ch: s.ch, color: s.color })) });
  mode = 'game';
  clearTimeout(autoStart);
  autoStart = null;
  lastSent.clear();
  net.meta({ status: 'playing' });
  $('lobby').hidden = true;
  hud.show(true);
  for (const pid of lobby.phones.keys()) sendState(pid, true);
}
function backToLobby() {
  mode = 'lobby';
  game = null;
  L.resetReady(lobby);
  net.meta({ status: 'waiting' });
  hud.show(false);
  $('lobby').hidden = false;
  for (const pid of lobby.phones.keys()) greet(pid);
  lobbyChanged();
}
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const charCanvas = new Map();
function charImg(ch) {
  if (!charCanvas.has(ch)) {
    const c = document.createElement('canvas');
    c.width = SPRITE_W;
    c.height = SPRITE_H;
    sprite.paintPixels(c.getContext('2d'), guardianPixels(ch));
    charCanvas.set(ch, c.toDataURL());
  }
  return charCanvas.get(ch);
}
function renderLobby() {
  const seats = L.seats(lobby);
  $('lobby-list').innerHTML = seats.length
    ? seats
        .map(s => {
          const name = s.pid === null ? t('lobby.host') : s.name || `${t('char.' + CHARS[s.ch].id)} ${s.n}`,
            st = s.pid === null ? '' : s.away ? t('lobby.away') : s.ready ? t('lobby.ready') : t('lobby.notReady');
          return `<div class="seat" style="border-color:${PLAYER_COLORS[s.color]}"><img src="${charImg(s.ch)}" width="32" height="40" style="image-rendering:pixelated"><span>${esc(name)}</span><span class="st ${s.ready && s.pid !== null ? 'ok' : ''}">${esc(st)}</span></div>`;
        })
        .join('')
    : `<p class="hint">${esc(t('lobby.empty'))}</p>`;
  $('lobby-hint').textContent = L.canStart(lobby)
    ? lobby.phones.size
      ? t('lobby.waitReady')
      : t('lobby.start')
    : t('lobby.empty');
}
onLang(() => (applyDom(), renderLobby()));

// ---------------- tastatura
const KEYS = {
  ArrowLeft: { k: 'move', dx: -1, dy: 0 },
  ArrowRight: { k: 'move', dx: 1, dy: 0 },
  ArrowUp: { k: 'move', dx: 0, dy: -1 },
  ArrowDown: { k: 'move', dx: 0, dy: 1 },
  Digit1: { k: 'build', tower: 'sling' },
  Digit2: { k: 'build', tower: 'catapult' },
  Digit3: { k: 'build', tower: 'frost' },
  KeyX: { k: 'sell' },
  Enter: { k: 'go' },
};
addEventListener('keydown', e => {
  if (mode === 'lobby') {
    if (e.code === 'Enter') startGame();
    else if (e.code === 'KeyT') ((lobby.hostPlays = !lobby.hostPlays), lobbyChanged());
    else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      lobby.hostCh = (lobby.hostCh + (e.code === 'ArrowLeft' ? CHARS.length - 1 : 1)) % CHARS.length;
      lobbyChanged();
    }
    return;
  }
  if (game.phase === 'won' || game.phase === 'lost') {
    if (e.code === 'Enter') backToLobby();
    return;
  }
  const cmd = KEYS[e.code];
  if (!cmd || !game.players.has(L.HOST_ID)) return;
  e.preventDefault();
  const res = command(game, L.HOST_ID, cmd);
  if (!res.ok && cmd.k !== 'move') hud.toast(t(`reason.${res.reason}`), performance.now() / 1000);
});

// ---------------- crtanje
const rangeOf = p => {
  const tw = game.towers.find(x => x.x === p.x && x.y === p.y);
  return tw ? TOWER_TYPES[tw.type].range : 0;
};
// U lobiju cuvari stoje u krugu oko bunara (pogled "izaberi svog cuvara").
function lobbyView(ms) {
  const g = lobbyMap.grid,
    seats = L.seats(lobby),
    sec = ms / 1000;
  if (pathField !== lobbyMap) ((pathField = lobbyMap), (path = scene.pathCells(g)));
  scene.drawTerrain(r, g, path);
  scene.drawGates(r, g);
  const w = scene.drawWell(r, g, 1, sec);
  seats.forEach((s, i) => {
    const a = (i / Math.max(1, seats.length)) * Math.PI * 2 + sec * 0.15,
      x = w.x + Math.cos(a) * 3,
      z = w.z + Math.sin(a) * 2.4,
      bob = s.ready || s.pid === null ? Math.abs(Math.sin(sec * 4 + i)) * 0.25 : 0;
    r.blob(x, z, 0.45, 0.35, scene.TILE_TOP + 0.015);
    r.ring(
      x,
      z,
      0.55,
      PLAYER_COLORS[s.color].match(/\w\w/g).map(h => parseInt(h, 16) / 255),
      0.9,
      scene.TILE_TOP + 0.02,
    );
    r.sprite(x, scene.TILE_TOP + bob, z, 1.3, 1.625, sprite.charRect(s.ch));
  });
  return { w: g.w, h: g.h };
}

let last = performance.now(),
  acc = 0;
function frame(ms) {
  const dt = Math.min(0.25, (ms - last) / 1000);
  last = ms;
  r.begin();
  let size;
  if (mode === 'lobby') {
    size = lobbyView(ms);
  }
  if (mode === 'game') {
    acc += dt;
    for (let n = 0; acc >= STEP && n < 5; n++, acc -= STEP) tick(game, STEP);
    if (acc > STEP) acc = 0;
    for (const ev of takeEvents(game)) {
      effects.add(ev, game.time);
      if (ev.e === 'wave') hud.toast(t('msg.wave', { n: ev.wave }), ms / 1000);
      if (ev.e === 'cleared') hud.toast(t('msg.cleared', { bonus: ev.bonus }), ms / 1000);
    }
    const names = new Map(
      L.seats(lobby).map(s => [
        s.id,
        s.pid === null ? t('lobby.host') : s.name || `${t('char.' + CHARS[s.ch].id)} ${s.n}`,
      ]),
    );
    hud.update(game, ms / 1000, { localId: game.players.has(L.HOST_ID) ? L.HOST_ID : null, names });
    sendStates(ms);
    if (pathField !== game.field) ((pathField = game.field), (path = scene.pathCells(game.grid, game.field)));
    scene.drawTerrain(r, game.grid, path);
    scene.drawGates(r, game.grid);
    scene.drawWell(r, game.grid, game.clean / game.cleanMax, ms / 1000);
    scene.drawTowers(r, game, game.time, PLAYER_COLORS);
    scene.drawMobs(r, game, game.time, sprite);
    scene.drawShots(r, game);
    scene.drawCursors(r, game, ms / 1000, PLAYER_COLORS, sprite, rangeOf);
    effects.draw(r, game.time);
    size = { w: game.grid.w, h: game.grid.h };
  }
  r.draw(fitCamera({ ...size, aspect: r.resize() }));
  requestAnimationFrame(frame);
}
$('lobby').hidden = false;
$('net-status').textContent = t('lobby.connecting');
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
  get lobby() {
    return lobby;
  },
  start: startGame,
  command: (c, id = L.HOST_ID) => command(game, id, c),
};
