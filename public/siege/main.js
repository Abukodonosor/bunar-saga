// Veliki ekran hero siege-a: soba i QR (lobby, izbor junaka na telefonu), pa partija na "Dolini osam staza".
// Domacin je autoritet: poruke telefona prolaze parsePhoneMsg -> route -> simulacija. Racunar moze i sam da igra
// (WASD + mis, T u lobiju). Sve sto se crta samo CITA stanje simulacije.
import contentIndex from '../content/index.js';
import { createRegistry } from '../engine/content/registry.js';
import { createNav } from '../engine/world/nav.js';
import { createSiege, siegeInput, siegeCommand, siegeTick, takeEvents, viewFor } from '../engine/sim/siege.js';
import { parsePhoneMsg, newerSeq } from '../engine/net/protocol.js';
import { createDesktop, bindDesktop } from '../engine/input/desktop.js';
import { createRenderer, hex } from '../render/gl.js';
import * as sprite from '../render/sprites.js';
import { createVoxelRenderer } from '../engine/voxel/render.js';
import { createTerrain } from '../engine/render/terrain.js';
import { createCamera, updateCamera, pickGround } from '../engine/render/camera.js';
import { hostRoom } from '../net/rooms.js';
import { fetchJoinUrl } from '../net/qrlink.js';
import { createEffects } from '../host/effects.js';
import { createAudio } from '../audio/audio.js';
import { PLAYER_COLORS } from '../logic/chars.js';
import { createSiegeDraw } from './draw.js';
import { toPhoneView } from './phone-view.js';
import { route } from './route.js';
import { tx } from './lang.js';

const $ = id => document.getElementById(id);
const content = createRegistry(contentIndex);
const map = content.map('dolina-osam');
const nav = createNav(map);
const HEROES = content.heroes.filter(h => !h.draft);
const HOST = 'host';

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
const terrain = createTerrain(r, map, {
  drawProp: (rr, p, y, t) => {
    const md = content.model(p.model);
    if (md) vox.add(md, p.x, y, p.z, p.rot ?? 0, 'idle', t);
  },
});
const sdraw = createSiegeDraw(r, vox, content, sprite);
const audio = createAudio();
let effects = createEffects();
// sira slika nego podrazumevano: igraci treba da vide talas koji dolazi, ne samo svog junaka
const cam = createCamera({ bounds: map.play, x: map.well.x, z: map.well.z, minView: [30, 20] });

// tekstovi stranice
for (const [id, key] of [
  ['t-title', 'title'],
  ['t-join', 'join'],
  ['t-code', 'code'],
  ['t-players', 'players'],
  ['t-host', 'hostPlays'],
  ['t-again', 'again'],
  ['h-well-label', 'well'],
])
  $(id).textContent = tx(key);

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
    $('room-code').textContent = code;
    $('h-room').textContent = `${tx('code')}: ${code}`;
    const url = await fetchJoinUrl({ room: code, path: '/phone/' });
    $('qr').src = `/qr?u=${encodeURIComponent(url)}`;
    $('join-url').textContent = url;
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
  const rt = route(m);
  if (!rt) return;
  if (rt.lobby) {
    const l = rt.lobby;
    if (l.k === 'pick' && mode === 'lobby' && HEROES.some(h => h.id === l.hero)) ((p.hero = l.hero), (p.ready = false));
    if (l.k === 'ready' && mode === 'lobby') p.ready = l.v;
    if (l.k === 'hello' && l.name) p.name = l.name;
    if (l.k === 'hello') lastSeq.delete(id);
    lobbyChanged();
    return sendView(id, true);
  }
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
let lastViews = 0,
  stage = '',
  bannerText = '';
function viewOf(id) {
  const p = players.get(id),
    slot = [...players.keys()].indexOf(id) + 1;
  if (mode === 'lobby' || !s?.players[id])
    return {
      k: 'view',
      phase: mode === 'lobby' ? 'pick' : 'wait',
      slot,
      color: p.color,
      heroes: HEROES.map(h => ({ id: h.id, name: h.name, role: h.role ?? '', color: p.color })),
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
    stageText: stage,
    msgText: f && f.until > performance.now() ? f.reason : bannerText,
  });
}
function sendView(id, force = false) {
  const p = players.get(id);
  if (!p || p.pid === null || p.pid === undefined) return;
  const v = viewOf(id),
    str = JSON.stringify(v);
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
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
function lobbyChanged() {
  if (hostPlays) addPlayer(HOST, null);
  else if (mode === 'lobby') players.delete(HOST);
  const list = [...players.values()];
  $('lobby-list').innerHTML = list.length
    ? list
        .map(p => {
          const hero = content.hero(p.hero)?.name ?? p.hero,
            name = p.id === HOST ? tx('keyboard') : p.name || hero,
            st = p.id === HOST || p.ready ? tx('ready') : tx('picking');
          return `<div class="seat" style="border-color:${p.color}"><span>${esc(name)}</span><span>${esc(hero)}</span><span class="st ${st === tx('ready') ? 'ok' : ''}">${esc(st)}</span></div>`;
        })
        .join('')
    : `<p class="hint">${esc(tx('empty'))}</p>`;
  const phones = list.filter(p => p.id !== HOST);
  $('lobby-hint').textContent = !list.length ? tx('empty') : phones.length ? tx('waitReady') : tx('start');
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
    players: list.map(p => ({ id: p.id, heroId: p.hero, color: p.color })),
    seed: Math.floor(Math.random() * 1e9),
  });
  effects = createEffects(); // efekti stare partije ne smeju da procure u novu (vreme partije krece od 0)
  mode = 'game';
  net.meta({ status: 'playing' });
  $('lobby').hidden = true;
  $('hud').hidden = false;
  $('end').hidden = true;
  audio.music('dolina');
  for (const id of players.keys()) sendView(id, true);
}
function backToLobby() {
  mode = 'lobby';
  s = null;
  for (const p of players.values()) p.ready = false;
  net.meta({ status: 'waiting' });
  $('lobby').hidden = false;
  $('hud').hidden = true;
  $('end').hidden = true;
  audio.music('lobby');
  lobbyChanged();
}

// ---------------- racunar kao igrac (WASD + mis, klik zakljucava metu)
const desktop = createDesktop({
  send: m => onMessage(HOST, m),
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
    return g ? { tap: { x: g.x, z: g.z } } : null;
  },
});
bindDesktop($('view'), desktop);

addEventListener('pointerdown', () => audio.unlock());
addEventListener('keydown', e => {
  audio.unlock();
  if (e.code === 'KeyM') return audio.setMuted(!audio.muted);
  if (mode === 'lobby') {
    if (e.code === 'Enter') startGame();
    if (e.code === 'KeyT') ((hostPlays = !hostPlays), lobbyChanged());
    return;
  }
  if (s?.over && e.code === 'Enter') backToLobby();
});

// ---------------- dogadjaji simulacije -> efekti, zvuk, natpisi
let bannerUntil = 0;
function banner(text, ms, secs = 2.5) {
  bannerText = text;
  $('banner').textContent = text;
  $('banner').hidden = false;
  bannerUntil = ms + secs * 1000;
}
function onEvent(ev, ms) {
  const fx = { ...ev };
  // simulacija i stari efekti/zvuk se razlikuju u imenima i poljima: ovde se usklade
  if (ev.e === 'pulse' || ev.e === 'boom') fx.r = ev.r ?? 1.6;
  if (ev.e === 'kill') fx.type = ev.kind;
  if (ev.e === 'heal') ((fx.e = 'pulse'), (fx.r = 0.9));
  if (ev.e === 'levelup' || ev.e === 'transform') ((fx.e = 'power'), (fx.id = 'roda'));
  if (ev.e === 'spawn' && ev.boss) ((fx.e = 'boss'), (fx.type = ev.kind));
  if (ev.e === 'chain') for (const p of ev.pts ?? []) effects.add({ e: 'hit', x: p.x ?? p[0], z: p.z ?? p[1] }, s.t);
  effects.add(fx, s.t);
  audio.event(fx);
  if (ev.e === 'phase') stage = tx(ev.text);
  if (ev.e === 'wave' && ev.final) banner(tx('phase.final'), ms);
  if (ev.e === 'teleport') banner(ev.to === 'main' ? tx('back') : tx('teleport'), ms);
  if (ev.e === 'spawn' && ev.boss) banner(`${tx('boss')}: ${content.unit(ev.kind)?.name ?? ev.kind}`, ms, 3);
  if (ev.e === 'transform') banner(`${s.byId?.get(ev.id)?.name ?? ''}: ${tx('transform')}`, ms);
  if (ev.e === 'event') {
    if (ev.kind === 'vote') banner(tx('vote'), ms, 4);
    else if (ev.kind === 'wish') banner(tx('wish'), ms);
    else if (ev.destroyed) banner(`${ev.kind === 'iceTower' ? tx('phase.towers') : 'Kasarna'}: ${tx('destroyed')}`, ms);
    else if (ev.start && ev.text) banner(tx(ev.text), ms, 3.5);
  }
}

// ---------------- HUD velikog ekrana
function hud(ms) {
  if (ms > bannerUntil) ((bannerText = ''), ($('banner').hidden = true));
  const w = s.well;
  $('h-well').style.width = `${Math.round((100 * Math.max(0, w.hp)) / w.maxHp)}%`;
  const v = s.players[[...players.keys()][0]] ? viewFor(s, [...players.keys()][0]) : null;
  $('h-phase').textContent = stage || tx('obj.siege');
  const mm = Math.floor(s.t / 60),
    ss = String(Math.floor(s.t % 60)).padStart(2, '0');
  $('h-stats').textContent = `${mm}:${ss} · ${s.kills ?? v?.kills ?? 0} ${tx('kills')}`;
  $('h-players').innerHTML = [...players.values()]
    .filter(p => s.players[p.id])
    .map(p => {
      const h = s.players[p.id],
        k = Math.max(0, h.hp / h.maxHp);
      return `<div class="p" style="border-color:${p.color}">${esc(p.id === HOST ? tx('keyboard') : p.name || h.name)} · ${esc(h.name)} · ${tx('levelup')} ${h.level}<div class="bar"><div style="width:${Math.round(k * 100)}%"></div></div></div>`;
    })
    .join('');
  if (s.over) {
    $('end').hidden = false;
    $('end-title').textContent = s.over === 'won' ? tx('won') : tx('lost');
    $('end-stats').textContent = `${mm}:${ss} · ${s.kills ?? 0} ${tx('kills')}`;
  }
}

// ---------------- petlja
let last = performance.now();
function frame(ms) {
  const dt = Math.min(0.25, (ms - last) / 1000),
    t = ms / 1000;
  last = ms;
  const aspect = r.resize();
  r.begin();
  if (mode === 'game' && s) {
    if (!s.over) siegeTick(s, dt);
    for (const ev of takeEvents(s)) onEvent(ev, ms);
    const pts = s.heroes.filter(h => !h.dead && (h.area ?? 'main') === s.area).map(h => [h.x, h.z]);
    updateCamera(cam, { points: pts.length ? pts : [[s.well.x, s.well.z]], aspect, dt });
    terrain.draw(cam, t, Math.max(0, s.well.hp / s.well.maxHp));
    sdraw.draw(s, s.t, nav);
    effects.draw(r, s.t);
    hud(ms);
    sendViews(ms);
  } else {
    // lobby: kamera lagano kruzi iznad bunara
    updateCamera(cam, {
      points: [[map.well.x + Math.sin(t * 0.1) * 6, map.well.z + Math.cos(t * 0.1) * 4]],
      aspect,
      dt,
    });
    terrain.draw(cam, t, 1);
    let i = 0;
    for (const p of players.values()) {
      const md = content.model(p.hero),
        a = (i++ / Math.max(1, players.size)) * Math.PI * 2 + t * 0.2,
        x = map.well.x + Math.cos(a) * 4,
        z = map.well.z + Math.sin(a) * 3;
      if (md)
        vox.add(
          md,
          x,
          nav.height(x, z),
          z,
          Math.atan2(map.well.x - x, map.well.z - z),
          p.ready ? 'cast' : 'idle',
          t % 1.5,
        );
      r.ring(x, z, 0.7, hex(p.color), 0.9, nav.height(x, z) + 0.05);
    }
  }
  r.draw(cam);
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
  setHostPlays: v => ((hostPlays = v), lobbyChanged()),
};
