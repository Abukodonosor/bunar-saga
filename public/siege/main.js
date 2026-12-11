// Veliki ekran hero siege-a: soba i QR (lobby, izbor junaka na telefonu), pa partija na "Dolini osam staza".
// Domacin je autoritet: poruke telefona prolaze parsePhoneMsg -> route -> simulacija. Racunar moze i sam da igra
// (WASD + mis, T u lobiju). Sve sto se crta samo CITA stanje simulacije.
import contentIndex from '../content/index.js';
import { createRegistry } from '../engine/content/registry.js';
import { createNav } from '../engine/world/nav.js';
import { createSiege, siegeInput, siegeCommand, siegeTick, takeEvents, viewFor, step } from '../engine/sim/siege.js';
import { spawnEnemy } from '../engine/sim/spawn.js';
import { parsePhoneMsg, newerSeq } from '../engine/net/protocol.js';
import { createDesktop, bindDesktop } from '../engine/input/desktop.js';
import { createRenderer } from '../render/gl.js';
import * as sprite from '../render/sprites.js';
import { createVoxelRenderer } from '../engine/voxel/render.js';
import { createTerrain } from '../engine/render/terrain.js';
import { pickGround } from '../engine/render/camera.js';
import { hostRoom } from '../net/rooms.js';
import { fetchJoinUrl } from '../net/qrlink.js';
import { createAudio } from '../audio/audio.js';
import { combatIntensity, musicThemeFor } from '../audio/intensity.js';
import { mountAudioSliders } from '../audio/ui.js';
import { PLAYER_COLORS } from '../logic/chars.js';
import { createSiegeDraw } from './draw.js';
import { toPhoneView } from './phone-view.js';
import { route } from './route.js';
import { createSnapshotter } from './snapshots.js';
import { createDirector } from './camera-director.js';
import { createMinimap } from './minimap.js';
import { createFx } from './fx.js';
import { createHud } from './hud.js';
import { createLobbyScene } from './lobby-scene.js';
import { pickView } from './pick-view.js';
import { createSoundButtons } from './sound-buttons.js';

const $ = id => document.getElementById(id);
const content = createRegistry(contentIndex);
const map = content.map('dolina-osam');
const nav = createNav(map);
const HEROES = content.heroes.filter(h => !h.draft);
const HOST = 'host';
// prikaz B na telefonu: domacin salje sazete snimke okoline junaka (vidi docs/KONTROLE.md, odeljak 8)
const snaps = createSnapshotter({ content });
const phoneMode = new Map();
const hud = createHud({ content, hostId: HOST, map, send: m => onMessage(HOST, m) });

let r;
try {
  r = createRenderer($('view'));
} catch (e) {
  $('error').textContent = `Grafika ne moze da se pokrene: ${e.message}`;
  $('error').hidden = false;
  throw e;
}
r.setPost({ outline: 1 });
r.setAtlas(sprite.buildAtlas());
const vox = createVoxelRenderer(r);
const lobbyScene = createLobbyScene({ r, vox, content, nav, map, hostId: HOST });
const terrain = createTerrain(r, map, {
  drawProp: (rr, p, y, t) => {
    const md = content.model(p.model);
    if (md) vox.add(md, p.x, y, p.z, p.rot ?? 0, 'idle', t);
  },
});
const sdraw = createSiegeDraw(r, vox, content, sprite);
const audio = createAudio();
const soundBtns = createSoundButtons(document, audio);
if ($('settings')) mountAudioSliders($('settings'), audio);
const fx = createFx({ audio });
const director = createDirector({ map }),
  cam = director.cam;
const minimap = createMinimap({ map, content });

// ---------------- igraci u sobi (pid telefona -> igrac); racunar je 'host' kad igra
const players = new Map(); // id -> { id, pid, name, hero, ready, color }
let hostPlays = false,
  s = null,
  mode = 'lobby',
  roomCode = null,
  autoStart = null;
const colorFor = () => {
  const used = new Set([...players.values()].map(p => p.color));
  return PLAYER_COLORS.find(c => !used.has(c)) ?? PLAYER_COLORS[players.size % PLAYER_COLORS.length];
};
const idOf = pid => `p${pid}`;
function addPlayer(id, pid) {
  if (!players.has(id))
    players.set(id, {
      id,
      pid,
      name: '',
      hero: HEROES[players.size % HEROES.length].id,
      ready: false,
      color: colorFor(),
    });
  return players.get(id);
}

const net = hostRoom({
  onRoom: async code => {
    roomCode = code;
    hud.room(code);
    hud.joinUrl(await fetchJoinUrl({ room: code, path: '/phone/' }));
  },
  onJoin: pid => {
    addPlayer(idOf(pid), pid);
    if (mode === 'game') joinMidGame(idOf(pid));
    audio.sfx('join');
    lobbyChanged();
  },
  onLeave: pid => {
    if (mode === 'lobby') players.delete(idOf(pid)); // u partiji junak ostaje (njegov napredak je deo tima)
    lobbyChanged();
  },
  onAway: () => lobbyChanged(),
  onMessage: (pid, raw) => onMessage(idOf(pid), raw),
});

// Junak telefona koji udje usred partije: simulacija ga nema, pa se racuna kao posmatrac do sledece partije.
function joinMidGame(id) {
  sendView(id, true);
}

const lastSeq = new Map();
function onMessage(id, raw) {
  const p = players.get(id);
  if (!p) return;
  const m = parsePhoneMsg(raw, { bounds: { w: map.size[0], h: map.size[1] } });
  if (m?.k === 'mode') {
    phoneMode.set(id, m.v);
    snaps.reset(id);
    return;
  }
  const rt = route(m);
  if (!rt) return;
  if (rt.lobby) {
    const l = rt.lobby;
    if (l.k === 'pick' && mode === 'lobby' && HEROES.some(h => h.id === l.hero)) ((p.hero = l.hero), (p.ready = false));
    if (l.k === 'ready' && mode === 'lobby') p.ready = l.v;
    if (l.k === 'hello' && l.name) p.name = l.name;
    if (l.k === 'hello') (lastSeq.delete(id), (p.pickInfo = false));
    lobbyChanged();
    return sendView(id, true);
  }
  if (mode === 'lobby' && rt.input) return lobbyScene.input(id, rt.input);
  if (mode !== 'game' || !s?.players[id]) return;
  if (rt.input) {
    if (!newerSeq(rt.seq, lastSeq.get(id))) return;
    lastSeq.set(id, rt.seq);
    siegeInput(s, id, rt.input);
    return;
  }
  if (rt.cmd) {
    if (rt.aim) siegeInput(s, id, { ...s.players[id].input, ...rt.aim });
    const res = siegeCommand(s, id, rt.cmd);
    if (!res.ok) fails.set(id, { reason: res.reason, until: performance.now() + 1800 });
    dirty.add(id);
  }
}

// ---------------- pogledi telefonima: samo kad se promene, najvise 10 puta u sekundi
const lastView = new Map(),
  dirty = new Set(),
  fails = new Map();
let lastViews = 0;
// full: posalji i tekstove magija (heroInfo, ~17 KB) - samo jednom po ekranu izbora, vidi sendView
function viewOf(id, { full = false } = {}) {
  const p = players.get(id),
    slot = [...players.keys()].indexOf(id) + 1;
  if (mode === 'lobby' || !s?.players[id])
    return {
      k: 'view',
      phase: mode === 'lobby' ? 'pick' : 'wait',
      slot,
      color: p.color,
      ...pickView(HEROES, players, id, { full }),
      pick: p.hero,
      ready: p.ready,
      count: [...players.values()].filter(q => q.ready).length,
      total: players.size,
    };
  const f = fails.get(id);
  return toPhoneView(viewFor(s, id), {
    content,
    phase: s.over ? (s.over === 'won' ? 'won' : 'lost') : 'play',
    slot,
    color: p.color,
    mapW: s.w,
    mapH: s.h,
    stageText: hud.stage,
    msgText: f && f.until > performance.now() ? f.reason : hud.banner,
  });
}
function sendView(id, force = false) {
  const p = players.get(id);
  if (!p || p.pid === null || p.pid === undefined) return;
  // tekstovi magija idu jednom po ekranu izbora (i posle ponovnog 'hello'); telefon ih pamti po junaku
  const full = mode === 'lobby' && !p.pickInfo;
  const v = viewOf(id, { full }),
    str = JSON.stringify(v);
  if (full) p.pickInfo = true;
  if (!force && lastView.get(id) === str) return;
  lastView.set(id, str);
  net.to(p.pid, v);
}
function sendViews(ms) {
  if (ms - lastViews < 100 && !dirty.size) return;
  lastViews = ms;
  for (const id of players.keys()) sendView(id);
  dirty.clear();
}

// ---------------- lobby
function lobbyChanged() {
  if (hostPlays) addPlayer(HOST, null);
  else if (mode === 'lobby') players.delete(HOST);
  const list = [...players.values()];
  hud.lobby(list);
  const phones = list.filter(p => p.id !== HOST);
  clearTimeout(autoStart);
  autoStart = mode === 'lobby' && phones.length && phones.every(p => p.ready) ? setTimeout(startGame, 3000) : null;
  for (const id of players.keys()) sendView(id, true);
}

function startGame() {
  if (!players.size) return;
  clearTimeout(autoStart);
  const list = [...players.values()];
  s = createSiege({
    content,
    nav,
    map,
    mode: 'opsada',
    difficulty: hud.difficulty,
    players: list.map(p => ({ id: p.id, heroId: p.hero, color: p.color })),
    seed: Math.floor(Math.random() * 1e9),
  });
  fx.reset();
  mode = 'game';
  net.meta({ status: 'playing' });
  hud.show('game');
  audio.music(musicThemeFor(s));
  for (const id of players.keys()) sendView(id, true);
}
function backToLobby() {
  mode = 'lobby';
  s = null;
  for (const p of players.values()) p.ready = false;
  net.meta({ status: 'waiting' });
  hud.show('lobby');
  audio.music('lobby');
  lobbyChanged();
}

// ---------------- racunar kao igrac (WASD + mis, klik zakljucava metu)
const desktop = createDesktop({
  send: m => onMessage(HOST, m),
  potionSlot: () => hud.potionSlot(),
  onPanel: p => hud.panel(p),
  heroScreen: () => {
    const h = s?.players[HOST];
    if (!h || !cam.vp) return null;
    const v = cam.vp,
      x = h.x,
      y = nav.height(h.x, h.z) + 1,
      z = h.z;
    const w = v[3] * x + v[7] * y + v[11] * z + v[15],
      nx = (v[0] * x + v[4] * y + v[8] * z + v[12]) / w,
      ny = (v[1] * x + v[5] * y + v[9] * z + v[13]) / w;
    const c = $('view');
    return { x: ((nx + 1) / 2) * c.clientWidth, y: ((1 - ny) / 2) * c.clientHeight };
  },
  pick: (sx, sy) => {
    const c = $('view'),
      g = pickGround(cam, (sx / c.clientWidth) * 2 - 1, 1 - (sy / c.clientHeight) * 2, nav.height);
    if (g && hud.groundClick(g)) return null;
    return g ? { tap: { x: g.x, z: g.z } } : null;
  },
});
bindDesktop($('view'), desktop);

addEventListener('pointerdown', () => audio.unlock());
addEventListener('keydown', e => {
  audio.unlock();
  if (e.code === 'KeyM') return audio.setMuted(!audio.muted);
  if (soundBtns.key(e.code)) return;
  if (mode === 'lobby') {
    if (e.code === 'Enter') startGame();
    if (e.code === 'KeyT') ((hostPlays = !hostPlays), lobbyChanged());
    return;
  }
  if (s?.over && e.code === 'Enter') backToLobby();
});

// ---------------- petlja
let last = performance.now();
function frame(ms) {
  const dt = Math.min(0.25, (ms - last) / 1000),
    t = ms / 1000;
  last = ms;
  const aspect = r.resize();
  let view = cam;
  r.begin();
  if (mode === 'game' && s) {
    if (!s.over) siegeTick(s, dt);
    for (const ev of takeEvents(s)) (fx.event(ev, s), hud.event(ev, s, ms));
    // tema po fazi (staze / napad / boss / pobeda / poraz; ista tema = nista) i jacina borbe za slojeve muzike
    audio.music(musicThemeFor(s));
    audio.setIntensity(combatIntensity(s));
    director.game(s, dt, aspect);
    terrain.draw(cam, t, Math.max(0, s.well.hp / s.well.maxHp));
    sdraw.draw(s, s.t, nav);
    fx.draw(r, s);
    const sh = fx.takeShake();
    if (sh) director.shake(sh.amp, sh.dur);
    hud.update(s, ms, players);
    minimap.draw(s, cam);
    sendViews(ms);
    for (const [id, v] of phoneMode) {
      const p = players.get(id);
      if (v !== 'B' || p?.pid === null || p?.pid === undefined) continue;
      const snap = snaps.forPlayer(s, id, ms);
      if (snap) net.to(p.pid, snap);
    }
  } else {
    view = lobbyScene.draw(t, players, aspect);
    for (const { id, hero } of lobbyScene.step(dt, players)) {
      const p = players.get(id);
      if (p && HEROES.some(h => h.id === hero)) ((p.hero = hero), (p.ready = false), lobbyChanged());
    }
    terrain.draw(view, t, 1);
  }
  r.draw(view);
  requestAnimationFrame(frame);
}
lobbyChanged();
audio.music('lobby');
requestAnimationFrame(frame);

// za dim-test i rucnu proveru
window.__siege = {
  get mode() {
    return mode;
  },
  get state() {
    return s;
  },
  get players() {
    return players;
  },
  get code() {
    return roomCode;
  },
  start: startGame,
  stats: () => vox.stats(),
  view: id => viewOf(id),
  snapshotter: snaps,
  // kuke za proveru (screenshotovi borbe, merenja): agenti i alati ih koriste umesto menjanja main.js
  get director() {
    return director;
  },
  get content() {
    return content;
  },
  input: (id, inp) => s && siegeInput(s, id, inp),
  cmd: (id, c) => (s ? siegeCommand(s, id, c) : { ok: false }),
  // premotaj simulaciju (npr. do kasnije faze) bez crtanja
  advance: seconds => {
    for (let k = 0; s && !s.over && k < seconds * 30; k++) step(s);
    if (s) takeEvents(s);
  },
  // n neprijatelja vrste `kind` oko tacke (za merenje hordi i efekata)
  spawn: (kind, x, z, n = 1, spread = 4) => {
    for (let i = 0; s && i < n; i++) {
      const a = (i / n) * Math.PI * 2 * 7.3;
      spawnEnemy(
        s,
        kind,
        x + Math.cos(a) * spread * Math.sqrt((i + 1) / n),
        z + Math.sin(a) * spread * Math.sqrt((i + 1) / n),
        { area: s.area },
      );
    }
    return s?.enemies.length ?? 0;
  },
  setHostPlays: v => ((hostPlays = v), lobbyChanged()),
};
