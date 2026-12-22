// Veliki ekran hero siege-a: soba i QR (lobby, izbor junaka na telefonu), pa partija na mapi izabranog moda
// ("Hero Siege" na "Dolini osam staza", "Odbrana kulama" na "Hodnicima osam zastava"; lobi: dugme Mod, Y).
// Domacin je autoritet: poruke telefona prolaze parsePhoneMsg -> route -> simulacija. Racunar bira u lobiju
// "Igram" (WASD + mis) ili "Samo gledam" (gledalac: slobodna kamera, pracenje junaka, brzina). Botovi (engine
// sim/bot.js) igraju Auto play partiju, popunjavaju prazna mesta i preuzimaju junaka igraca koji upali Auto.
// Sve sto se crta samo CITA stanje simulacije.
import contentIndex from '../content/index.js';
import { createRegistry } from '../engine/content/registry.js';
import { createNav } from '../engine/world/nav.js';
import { createSiege, siegeInput, siegeCommand, siegeTick, takeEvents, viewFor, step } from '../engine/sim/siege.js';
import { spawnEnemy } from '../engine/sim/spawn.js';
import { jumpToBoss } from '../engine/sim/director.js';
import { giveXp, xpToNext } from '../engine/sim/heroes.js';
import { parsePhoneMsg, newerSeq } from '../engine/net/protocol.js';
import {
  createDesktop,
  bindDesktop,
  createWatch,
  cycleFollow,
  gameKey,
  edgePan,
  stepSpeed,
} from '../engine/input/desktop.js';
import { createBots, botsThink, joinMidMatch, pickBotHeroes, THINK_EVERY } from '../engine/sim/bot.js';
import { createRenderer } from '../render/three/renderer.js';
import { createVoxelRenderer } from '../render/three/voxel.js';
import { bindGfxSettings } from './gfx-settings.js';
import * as sprite from '../render/sprites.js';
import { createTerrain } from '../engine/render/terrain.js';
import { buildingStateOf } from '../engine/sim/buildings.js';
import { pickGround } from '../engine/render/camera.js';
import { hostRoom } from '../net/rooms.js';
import { fetchJoinUrl } from '../net/qrlink.js';
import { takeRoomSetup, cleanRoom, keepRoom } from '../net/room-setup.js';
import { loadNick, saveNick } from '../net/nick.js';
import { cleanNick, freeNick } from '../logic/names.js';
import { createAudio } from '../audio/audio.js';
import { combatIntensity, musicThemeFor } from '../audio/intensity.js';
import { mountAudioSliders } from '../audio/ui.js';
import { PLAYER_COLORS } from '../logic/chars.js';
import { createSiegeDraw } from './draw.js';
import { toPhoneView } from './phone-view.js';
import { route, takesControl } from './route.js';
import { createSnapshotter } from './snapshots.js';
import { createDirector } from './camera-director.js';
import { createMinimap } from './minimap.js';
import { createFx } from './fx.js';
import { createHud } from './hud.js';
import { createLobbyScene } from './lobby-scene.js';
import { pickView, abilityIcon } from './pick-view.js';
import { treeView, levelMark, autoTalents } from '../engine/sim/talents.js';
import { tickUpgrades } from '../engine/sim/upgrades.js';
import { createSoundButtons } from './sound-buttons.js';
import { createModelStyleButton } from './model-style-button.js';
import { createNameTags } from '../engine/ui/name-tags.js';
import { createTicker } from '../engine/ui/ticker.js';
import { tx } from './lang.js';
import { createAutoQuality, createFrameStats } from '../engine/render/autoquality.js';
import { PLAYER_CHOICES } from '../render/choices.js';

const $ = id => document.getElementById(id);
// ---------------- ucitavanje: merenje faza (konzola i window.__loadTimes) i natpis na ekranu za ucitavanje
const loadT = { modules: Math.round(performance.now()) }; // od otvaranja stranice do pokretanja main.js (moduli + modeli)
const loadMark = (name, t0) => (loadT[name] = Math.round(performance.now() - t0));
const loadText = txt => {
  const el = document.getElementById('loading-text');
  if (el) el.textContent = txt;
};
let loadStart = performance.now();
const content = createRegistry(contentIndex);
// Lobi uvek stoji na mapi opsade; partija koristi mapu svog moda (`mode.map`). Svaka mapa ima svoj svet (teren,
// navigacija, kamera, mini-mapa) koji se pravi jednom, kad zatreba, i cuva (worldFor); `map`, `nav`, `terrain`,
// `director`, `cam` i `minimap` su uvek svet koji se sada crta (useWorld).
const LOBBY_MAP = 'dolina-osam';
const lobbyMap = content.map(LOBBY_MAP),
  lobbyNav = createNav(lobbyMap);
let map = lobbyMap,
  nav = lobbyNav;
const mapOfMode = id => content.mode(id)?.map ?? LOBBY_MAP;
const HEROES = content.heroes.filter(h => !h.draft);
const HOST = 'host';
// prikaz B na telefonu: domacin salje sazete snimke okoline junaka (vidi docs/KONTROLE.md, odeljak 8)
const snaps = createSnapshotter({ content });
const phoneMode = new Map();
const phoneZoom = new Map(); // id -> koliko siroko gleda telefon u prikazu B
// „Napravi igru" sa pocetne strane: mod, tezina i podesavanja sobe (i posle osvezavanja stranice)
const setup = takeRoomSetup();
let roomCfg = setup.room;
if (setup.create)
  try {
    localStorage.setItem('tda.mode', setup.create.mode);
    localStorage.setItem('tda.level', String(setup.create.level));
    localStorage.setItem('tda.hostPlays', setup.pad ? '0' : '1');
  } catch {
    // bez pamcenja: mod i tezina se biraju u lobiju
  }
const hud = createHud({
  content,
  hostId: HOST,
  map,
  send: m => onMessage(HOST, m),
  onLobby: a => lobbyAction(a),
  onWatch: a => watchAction(a),
  toScreen: (x, y, z) => worldToScreen(x, y, z),
});

// Three.js engine (docs/THREE-REALISTIC.md)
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
// mreze modela prave se postepeno (najvise ~6 ms po frejmu), pa ni prvi frejm lobija ni prvi talas novih cudovista
// ne zastaju; model bez gotove mreze se taj frejm ne crta
vox.setMeshBudget(6);
// kvacice u odeljku Grafika (senke, bloom, trava...): menjaju sliku odmah i pamte se na uredjaju
if (PLAYER_CHOICES.graphics) bindGfxSettings({ r }); // kvacice su sakrivene (render/choices.js)
loadMark('setup', loadStart);
loadStart = performance.now();
const lobbyScene = createLobbyScene({ r, vox, content, nav: lobbyNav, map: lobbyMap, hostId: HOST });
const drawProp = (rr, p, y, t) => {
  const md = content.model(p.model);
  if (md) vox.add(md, p.x, y, p.z, p.rot ?? 0, 'idle', t);
};
// stanje predstraza i kuca sela iz tekuce partije (teren bira model ruševine, vatru i dim); van partije sve je celo
let bsFor = null,
  bsFn = null;
const bstate = id => {
  if (!s) return 0;
  if (bsFor !== s) ((bsFor = s), (bsFn = buildingStateOf(s)));
  return bsFn(id);
};
const worlds = new Map(); // id mape -> { map, nav, terrain, director, cam, minimap }
function worldFor(id) {
  let w = worlds.get(id);
  if (w) return w;
  const m = id === LOBBY_MAP ? lobbyMap : content.map(id);
  // mod bez kapija zamka (TD): teren ih ne crta (inace bi stajale zatvorene na putu cudovista)
  const noGates = content.modes.some(md => (md.map ?? LOBBY_MAP) === id && md.castle?.gates === false);
  w = { map: m, nav: id === LOBBY_MAP ? lobbyNav : createNav(m) };
  w.terrain = createTerrain(r, m, { drawProp, castleStructures: !noGates, buildingState: bstate });
  w.director = createDirector({ map: m });
  w.cam = w.director.cam;
  w.minimap = createMinimap({ map: m, content });
  worlds.set(id, w);
  return w;
}
let terrain, director, cam, minimap;
function useWorld(id) {
  ({ map, nav, terrain, director, cam, minimap } = worldFor(id));
  hud.setMap(map);
}
const sdraw = createSiegeDraw(r, vox, content, sprite);
const audio = createAudio();
const soundBtns = createSoundButtons(document, audio);
// stil modela i usred partije (V je tamo predmet u torbi): dugme uz zvuk i F4
const styleBtn = !PLAYER_CHOICES.modelStyle
  ? null
  : createModelStyleButton(document, soundBtns.box, {
      get: () => hud.models,
      cycle: () => hud.cycleModels(),
      label: st => `${tx('modelStyle')}: ${tx(`style.${st}`)}`,
    });
if ($('settings')) mountAudioSliders($('settings'), audio);
const fx = createFx({ audio });
useWorld(LOBBY_MAP);
loadMark('world', loadStart); // teren, lobi, crtanje, kamera
loadText('Pripremam junake…');
// Ekran za ucitavanje nestaje kad je nacrtan frejm u kom su svi modeli gotovi (ili posle 8 s, da nikad ne ostane).
let loading = { frames: 0, t0: performance.now() };
function loadFrame() {
  if (!loading) return;
  loading.frames++;
  const waiting = vox.pending;
  if (waiting) loadText(`Pripremam modele… (${waiting})`);
  if (waiting && performance.now() - loading.t0 < 8000) return;
  loadT.models = Math.round(performance.now() - loading.t0);
  loadT.frames = loading.frames;
  loadT.total = Math.round(performance.now());
  loading = null;
  document.getElementById('loading')?.classList.add('done');
  setTimeout(() => document.getElementById('loading')?.remove(), 600);
  window.__loadTimes = loadT;
  // izabran mod sa drugom mapom (zapamcen od ranije): njen svet se pravi posle ucitavanja, ne pri startu partije
  setTimeout(() => worldFor(mapOfMode(hud.gameMode)), 500);
  console.info(
    `[ucitavanje] ukupno ${loadT.total} ms: moduli ${loadT.modules}, sadrzaj+grafika ${loadT.setup}, ` +
      `svet ${loadT.world}, modeli ${loadT.models} (${loadT.frames} frejmova)`,
  );
}

// ---------------- podesavanja racunara (pamte se): igram / samo gledam, broj botova, popuna botovima
const pref = (k, d) => {
  try {
    return localStorage.getItem(k) ?? d;
  } catch {
    return d;
  }
};
const keep = (k, v) => {
  try {
    localStorage.setItem(k, String(v));
  } catch {
    // pamcenje nije obavezno
  }
};
let hostPlays = pref('tda.hostPlays', '0') === '1',
  botCount = Math.max(1, Math.min(8, +pref('tda.bots', '4') || 4)),
  fillBots = pref('tda.fill', '0') === '1';

// ---------------- igraci u sobi (pid telefona -> igrac); racunar je 'host' kad igra; botovi 'bot1'.. (pid null)
const players = new Map(); // id -> { id, pid, name, hero, ready, color, bot?, auto? }
const auto = new Set(); // id-jevi junaka koje sada vodi bot (botovi, Auto igraca, racunar koji gleda)
let botBrains = [],
  thinkAt = 0, // s.tick poslednjeg razmisljanja botova
  speed = 1,
  paused = false;
let s = null,
  mode = 'lobby',
  roomCode = null,
  autoStart = null;
const colorFor = () => {
  const used = new Set([...players.values()].map(p => p.color));
  return PLAYER_COLORS.find(c => !used.has(c)) ?? PLAYER_COLORS[players.size % PLAYER_COLORS.length];
};
const idOf = pid => `p${pid}`;
const slotOf = color => {
  const i = PLAYER_COLORS.indexOf(color);
  return i < 0 ? undefined : i;
};
const namesOf = except => [...players.values()].filter(p => p.id !== except).map(p => p.name);
function addPlayer(id, pid) {
  if (!players.has(id))
    players.set(id, {
      id,
      pid,
      name: id === HOST ? freeNick(loadNick(), namesOf(id)) : '',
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
    setRoom({});
    if (setup.pad) openPad(code);
    hud.joinUrl(await fetchJoinUrl({ room: code, path: '/phone/' }));
  },
  onJoin: pid => {
    addPlayer(idOf(pid), pid);
    if (mode === 'game') joinMidGame(idOf(pid));
    audio.sfx('join');
    lobbyChanged();
  },
  onLeave: pid => {
    const id = idOf(pid);
    // u partiji junak ostaje (njegov napredak je deo tima): vodi ga bot dok ga ne preuzme neko ko udje
    if (mode === 'lobby') players.delete(id);
    else if (players.has(id)) ((players.get(id).gone = true), setAuto(id, true));
    if (!s?.players[id]) players.delete(id);
    lobbyChanged();
  },
  onAway: () => lobbyChanged(),
  onMessage: (pid, raw) => onMessage(idOf(pid), raw),
});

// Ulazak usred partije: igrac prvo bira junaka (isti ekran kao u lobiju), a na „Spreman" ulazi u igru: kao nov junak
// sa prosecnim nivoom tima, ili preuzima junaka nekoga ko je otisao kad ih je vec osam.
const MAX_HEROES = 8;
const orphan = () => [...players.values()].find(p => p.gone && s?.players[p.id]);
const canEnter = id =>
  mode === 'game' && s && !s.over && !s.players[id] && (s.heroes.length < MAX_HEROES || !!orphan());
function joinMidGame(id) {
  sendView(id, true);
}
function enterMatch(id) {
  const p = players.get(id);
  if (!p || !canEnter(id)) return;
  if (s.heroes.length < MAX_HEROES) joinMidMatch(s, { id, heroId: p.hero, color: p.color, slot: slotOf(p.color) });
  else {
    const old = orphan(),
      h = s.players[old.id];
    s.players[id] = h;
    h.pid = id;
    delete s.players[old.id];
    if (s.vote) delete s.vote.votes[old.id];
    Object.assign(p, { hero: h.heroId, color: h.color });
    auto.delete(old.id);
    players.delete(old.id);
  }
  resetBots();
}

const lastSeq = new Map();
function onMessage(id, raw) {
  const p = players.get(id);
  if (!p) return;
  // `auto` se cita i pre nego sto ga parser telefona zna (samo bool, nista drugo se ne prenosi)
  const m =
    raw?.k === 'auto'
      ? { k: 'auto', v: raw.v === true }
      : parsePhoneMsg(raw, { bounds: { w: map.size[0], h: map.size[1] } });
  if (m?.k === 'mode') {
    phoneMode.set(id, m.v);
    snaps.reset(id);
    return;
  }
  if (m?.k === 'zoom') return void phoneZoom.set(id, m.v);
  const rt = route(m);
  if (!rt) return;
  if (rt.auto !== undefined) return setAuto(id, rt.auto);
  // igrac je dodirnuo kontrole: bot mu vraca junaka (Auto se gasi)
  if (mode === 'game' && auto.has(id) && !p.bot && takesControl(rt) && !(id === HOST && !hostPlays)) {
    setAuto(id, false);
    siegeInput(s, id, { mx: 0, my: 0 });
  }
  if (rt.lobby) {
    const l = rt.lobby;
    const choosing = mode === 'lobby' || canEnter(id);
    if (l.k === 'pick' && choosing && HEROES.some(h => h.id === l.hero)) ((p.hero = l.hero), (p.ready = false));
    if (l.k === 'ready' && choosing) p.ready = l.v;
    if (l.k === 'ready' && l.v) enterMatch(id);
    // dva ista nadimka u sobi: drugi dobija broj (Ana 2); ponovni ulazak zadrzava svoj
    if (l.k === 'hello' && cleanNick(l.name)) p.name = freeNick(cleanNick(l.name), namesOf(id));
    if (l.k === 'hello') (lastSeq.delete(id), (p.pickInfo = false), (p.treeOf = null));
    lobbyChanged();
    return sendView(id, true);
  }
  if (mode === 'lobby' && rt.input) return lobbyScene.input(id, rt.input);
  if (mode !== 'game' || !s?.players[id]) return;
  if (rt.input) {
    if (!newerSeq(rt.seq, lastSeq.get(id))) return;
    lastSeq.set(id, rt.seq);
    if (auto.has(id)) return; // nulti `in` (pusten palac, ponovno slanje) ne zaustavlja junaka koga vodi bot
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
      phase: mode === 'lobby' || canEnter(id) ? 'pick' : 'wait',
      slot,
      color: p.color,
      ...pickView(HEROES, players, id, { full }),
      pick: p.hero,
      ready: p.ready,
      auto: !!p.auto,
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
    auto: auto.has(id),
    tree: full ? treeOf(s.players[id]) : null,
    team: s.heroes.map(h => [h.id, nameOf(h.pid), h.color, h.level, markOf(h)]),
    nameOf: pid => nameOf(pid) || s.players[pid]?.name,
  });
}
const nameOf = pid => players.get(pid)?.name ?? '';
const markOf = h => levelMark(h, { auto: auto.has(h.pid) });
// tekst talent stabla junaka, sa ikonicom svake magije
const treeOf = h =>
  treeView(h)?.map(n => (n.type === 'unlock' ? { ...n, ...abilityIcon(h.def.abilities[n.slot]) } : n)) ?? null;
function sendView(id, force = false) {
  const p = players.get(id);
  if (!p || p.pid === null || p.pid === undefined) return;
  // tekstovi magija idu jednom po ekranu izbora (i posle ponovnog 'hello'); telefon ih pamti po junaku
  // tekst talent stabla ide isto jednom, na pocetku partije
  const inGame = mode === 'game' && !!s?.players[id];
  const full = inGame ? p.treeOf !== s : (mode === 'lobby' || canEnter(id)) && !p.pickInfo;
  const v = viewOf(id, { full }),
    str = JSON.stringify(v);
  if (full && inGame) p.treeOf = s;
  else if (full) p.pickInfo = true;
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

// Domacin na uredjaju sa dodirom: ova stranica vodi igru, a preko nje stoji isti ekran koji imaju i ostali telefoni.
// Dugme „Soba" prikaze lobi (podesavanja, izbacivanje, pocetak). Dok je pokriven, svet se ne crta dvaput.
let pad = null;
function openPad(code) {
  if (pad) return;
  const frame = document.createElement('iframe');
  frame.className = 'pad-frame';
  frame.allow = 'fullscreen';
  frame.src = `/phone/?room=${code}&desk=0&view=B`; // 3D: domacin na telefonu nema drugi ekran na kom vidi igru
  const btn = document.createElement('button');
  btn.className = 'btn pad-menu';
  const label = () => (btn.textContent = frame.hidden ? tx('padBack') : `☰ ${tx('padMenu')}`);
  btn.addEventListener('click', () => ((frame.hidden = !frame.hidden), label()));
  label();
  document.body.append(frame, btn);
  pad = { frame, show: v => ((frame.hidden = !v), label()) };
}
const covered = () => !!pad && !pad.frame.hidden;

// Podesavanja sobe (ime, javna/privatna, PIN, zakljucana, najvise igraca) i podaci za listu otvorenih igara.
function setRoom(patch) {
  roomCfg = cleanRoom({ ...roomCfg, ...patch });
  keepRoom(roomCfg, setup.pad);
  net.meta({ ...roomCfg, mode: hud.gameMode, level: hud.difficulty, seat: hostPlays });
  hud.roomInfo(roomCfg);
}
const remotes = () => [...players.values()].filter(p => p.pid !== null && p.pid !== undefined);

// ---------------- lobby
const humans = () => [...players.values()].filter(p => !p.bot);
// koliko botova ulazi u partiju: Auto play = izabrani broj (uz ljude, najvise 8 junaka); popuna = do izabranog broja
const botsFor = autoPlay =>
  Math.max(0, Math.min(8 - humans().length, autoPlay ? botCount : fillBots ? botCount - humans().length : 0));
function lobbyChanged() {
  if (hostPlays) addPlayer(HOST, null);
  else if (mode === 'lobby') players.delete(HOST);
  const list = [...players.values()];
  hud.lobby(list, { hostPlays, botCount, fillBots, bots: botsFor(false) });
  const phones = list.filter(p => p.id !== HOST);
  clearTimeout(autoStart);
  autoStart = mode === 'lobby' && phones.length && phones.every(p => p.ready) ? setTimeout(startGame, 3000) : null;
  for (const id of players.keys()) sendView(id, true);
}

// Botovi biraju junake sami (razliciti, prvo oni koje ljudi nisu uzeli; svaka partija druga postava).
function addBots(n) {
  const picks = pickBotHeroes(
    HEROES.map(h => h.id),
    new Set(humans().map(p => p.hero)),
    n,
  );
  picks.forEach((hero, i) => {
    const id = `bot${i + 1}`;
    players.set(id, { id, pid: null, name: '', hero, ready: true, color: colorFor(), bot: true });
  });
}
function resetBots() {
  botBrains = createBots(
    s,
    [...auto].filter(id => s?.players[id]),
    { recall: true, push: true },
  );
}
function setAuto(id, v) {
  const p = players.get(id);
  if (!p) return;
  p.auto = !!v;
  if (mode !== 'game' || !s?.players[id]) return lobbyChanged();
  if (v) auto.add(id);
  else if (!p.bot) auto.delete(id);
  resetBots();
  dirty.add(id);
}

// autoPlay: dugme "Auto play" (botovi biraju i igraju, racunar gleda)
function startGame({ autoPlay = false } = {}) {
  if (autoPlay && hostPlays) setHostPlays(false);
  for (const id of [...players.keys()]) if (players.get(id).bot) players.delete(id);
  addBots(botsFor(autoPlay));
  if (!players.size) return;
  clearTimeout(autoStart);
  const list = [...players.values()];
  const modeId = content.mode(hud.gameMode) ? hud.gameMode : 'opsada';
  useWorld(mapOfMode(modeId));
  s = createSiege({
    content,
    nav,
    map,
    mode: modeId,
    difficulty: hud.difficulty,
    kombo: hud.kombo, // parry i kombo: izbor domacina iz lobija vazi za celu partiju (telefoni ga vide kroz pogled)
    // slot = mesto boje u sobi (TD: staza cija je boja ista pripada ovom igracu)
    players: list.map(p => ({ id: p.id, heroId: p.hero, color: p.color, slot: slotOf(p.color) })),
    seed: Math.floor(Math.random() * 1e9),
  });
  fx.reset();
  auto.clear();
  for (const p of list) if (p.bot || p.auto) auto.add(p.id);
  resetBots();
  thinkAt = -THINK_EVERY;
  pad?.show(true);
  speed = 1;
  paused = false;
  director.setMode('auto');
  mode = 'game';
  net.meta({ status: 'playing' });
  hud.show('game');
  audio.music(musicThemeFor(s));
  for (const id of players.keys()) sendView(id, true);
  // proba bosa: /siege/?boss=babaroga (ili bascelik, humbaba...): odmah arena, junaci nivo 25 i 3000 zlata
  const want = new URLSearchParams(location.search).get('boss');
  if (want && jumpToBoss(s, want))
    for (const h of s.heroes) {
      for (let k = 0; k < 200 && h.level < 25; k++) giveXp(s, h, xpToNext(s, h.level) + 1);
      autoTalents(s, h); // poeni talenata potroseni (inace prozor prve magije prekriva borbu)
      // ponude poboljsanja za predjene nivoe: odmah prva opcija (inace prozor izbora prekriva borbu)
      tickUpgrades(s, h, 0);
      const pid = Object.keys(s.players).find(k => s.players[k] === h);
      for (let k = 0; k < 40 && h.choices?.length; k++) siegeCommand(s, pid, { kind: 'choose', option: 0 });
      h.hp = h.maxHp;
      h.gold += 3000;
    }
}
function backToLobby() {
  mode = 'lobby';
  s = null;
  useWorld(LOBBY_MAP);
  auto.clear();
  botBrains = [];
  for (const [id, p] of [...players]) if (p.bot || p.gone) players.delete(id);
  for (const p of players.values()) p.ready = false;
  net.meta({ status: 'waiting' });
  hud.show('lobby');
  audio.music('lobby');
  lobbyChanged();
}

// ---------------- racunar: igram / samo gledam (i usred partije: T ili dugme)
// Prelaz na "gledam": junaka racunara preuzima bot (ne stoji AFK). Prelaz na "igram": vraca se svom junaku, ili
// ulazi kao nov junak kod bunara sa prosecnim nivoom i zlatom tima (joinMidMatch).
function setHostPlays(v) {
  if (v && !hostPlays && remotes().length >= roomCfg.max) return; // soba je puna: domacin gleda
  hostPlays = !!v;
  keep('tda.hostPlays', hostPlays ? 1 : 0);
  if (mode === 'game' && s && !s.over) {
    if (hostPlays) {
      const p = addPlayer(HOST, null);
      if (!s.players[HOST]) joinMidMatch(s, { id: HOST, heroId: p.hero, color: p.color });
      auto.delete(HOST);
      p.auto = false;
      siegeInput(s, HOST, { mx: 0, my: 0 });
      director.setMode('auto');
    } else if (s.players[HOST]) auto.add(HOST);
    resetBots();
  }
  setRoom({});
  lobbyChanged();
}
const hostActive = () => (mode === 'lobby' ? hostPlays : hostPlays && !!s?.players[HOST]);
// telefoni u partiji: brzina se tada ne menja (njima bi igra pobegla); pauza sme
const phonesInMatch = () => [...players.values()].some(p => p.pid !== null && p.pid !== undefined && s?.players[p.id]);
const canWarp = () => mode === 'game' && !phonesInMatch();
// redosled junaka za pracenje: kao kartice (red igraca u sobi)
const followIds = () => [...players.keys()].filter(id => s?.players[id]);

function lobbyAction(a) {
  if (mode !== 'lobby' && a.k !== 'host') return;
  if (a.k === 'host') return setHostPlays(a.v);
  if (a.k === 'bots') ((botCount = Math.max(1, Math.min(8, botCount + a.d))), keep('tda.bots', botCount));
  if (a.k === 'fill') ((fillBots = !fillBots), keep('tda.fill', fillBots ? 1 : 0));
  if (a.k === 'autoplay') return startGame({ autoPlay: true });
  // izabran mod: svet njegove mape se pravi odmah (u lobiju), da start partije ne zastane
  if (a.k === 'mode') setTimeout(() => worldFor(mapOfMode(a.v)), 0);
  if (a.k === 'mode' || a.k === 'level') setRoom({}); // lista otvorenih igara pokazuje izabrano
  if (a.k === 'room') setRoom(a.v);
  if (a.k === 'kick') {
    const p = players.get(a.id);
    if (p && p.pid !== null) net.kick(p.pid);
  }
  if (a.k === 'nick' && saveNick(a.v)) {
    const p = players.get(HOST);
    if (p) p.name = freeNick(loadNick(), namesOf(HOST));
  }
  if (a.k === 'start') return startGame();
  lobbyChanged();
}
function watchAction(a) {
  if (mode !== 'game' || !s) return;
  if (a.k === 'speed' && canWarp()) speed = a.v;
  if (a.k === 'slower' && canWarp()) speed = stepSpeed(speed, -1);
  if (a.k === 'faster' && canWarp()) speed = stepSpeed(speed, 1);
  if (a.k === 'pause') paused = !paused;
  if (a.k === 'auto') director.setMode('auto');
  if (a.k === 'free') director.setMode('free');
  if (a.k === 'follow') director.setMode('follow', a.id ?? cycleFollow(followIds(), director.followId, 1));
  if (a.k === 'next') director.setMode('follow', cycleFollow(followIds(), director.followId, a.dir));
  if (a.k === 'slot' && followIds()[a.i]) director.setMode('follow', followIds()[a.i]);
  if (a.k === 'host') setHostPlays(!hostPlays);
  if (a.k === 'autoMe' && s.players[HOST] && hostPlays) setAuto(HOST, !auto.has(HOST));
}

// ---------------- racunar kao igrac (WASD + mis, klik zakljucava metu)
// tacka sveta (y = visina iznad tla) -> pikseli prozora, ili null pre prve kamere / iza kamere
function worldToScreen(x, y, z) {
  if (!cam?.vp) return null;
  const v = cam.vp,
    wy = nav.height(x, z) + y;
  const w = v[3] * x + v[7] * wy + v[11] * z + v[15];
  if (w <= 0) return null;
  const nx = (v[0] * x + v[4] * wy + v[8] * z + v[12]) / w,
    ny = (v[1] * x + v[5] * wy + v[9] * z + v[13]) / w,
    c = $('view');
  return { x: ((nx + 1) / 2) * c.clientWidth, y: ((1 - ny) / 2) * c.clientHeight };
}
// TD kula pod kursorom: telo kule na ekranu (do 40 px od sredine, kula je visoka) ili polje tla ispod kursora
function towerAt(sx, sy, g) {
  const T = s.td;
  let best = null,
    bd = 40 * 40;
  for (const t of T.towers) {
    const p = worldToScreen(t.x, 1.4, t.z);
    const d = p ? (p.x - sx) ** 2 + (p.y - sy) ** 2 : Infinity;
    if (d < bd) ((bd = d), (best = t));
  }
  if (best) return best;
  const cx = Math.floor(g.x),
    cz = Math.floor(g.z);
  return cx >= 0 && cz >= 0 && cx < T.grid.w && cz < T.grid.h ? (T.cell.get(cz * T.grid.w + cx) ?? null) : null;
}
// tacka tla ispod piksela prozora
function groundAt(x, y) {
  const b = $('view').getBoundingClientRect();
  return pickGround(cam, ((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2, nav.height);
}
const desktop = createDesktop({
  send: m => onMessage(HOST, m),
  active: hostActive,
  canUse: i => hud.canUse(i),
  onPanel: p => hud.panel(p),
  onKey: code => hud.tdKey(code),
  heroScreen: () => {
    const h = s?.players[HOST];
    return h ? worldToScreen(h.x, 1, h.z) : null;
  },
  pick: (sx, sy) => {
    const c = $('view'),
      g = pickGround(cam, (sx / c.clientWidth) * 2 - 1, 1 - (sy / c.clientHeight) * 2, nav.height);
    // TD: klik na kulu ili zid (kad traka gradnje nije otvorena) otvara panel uz nju; klik pored zatvara panel
    if (g && !hud.buildOpen && s?.td) {
      const t = towerAt(sx, sy, g);
      if (t) return (onMessage(HOST, { k: 'tdSel', tower: t.id }), null);
      if (s.players[HOST]?.tdSel) onMessage(HOST, { k: 'tdSel', tower: null });
    }
    if (g && hud.groundClick(g)) return null;
    return g ? { tap: { x: g.x, z: g.z } } : null;
  },
});
bindDesktop($('view'), desktop);
$('end-again').addEventListener('click', () => s?.over && backToLobby());

// ---------------- gledalac: tastatura (WASD kamera, Tab/1-8 pracenje, Space auto) i mis (prevlacenje, ivica)
const watch = createWatch();
const spectating = () => mode === 'game' && !!s && !hostActive();
let mouse = null,
  dragFrom = null;
const canvas = $('view');
canvas.addEventListener('mousedown', e => {
  if (spectating() && e.button === 0) dragFrom = { x: e.clientX, y: e.clientY };
});
addEventListener('mouseup', () => (dragFrom = null));
canvas.addEventListener('mousemove', e => {
  mouse = { x: e.clientX, y: e.clientY };
  if (!dragFrom || !spectating()) return;
  director.drag(e.clientX - dragFrom.x, e.clientY - dragFrom.y, canvas.clientWidth);
  dragFrom = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('mouseleave', () => ((mouse = null), (dragFrom = null)));
addEventListener('blur', () => watch.blur());
addEventListener('keyup', e => watch.keyUp(e.code));

addEventListener('pointerdown', () => audio.unlock());
addEventListener('keydown', e => {
  audio.unlock();
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) return;
  const g = gameKey(e.code);
  if (g === 'mute') return audio.setMuted(!audio.muted);
  if (soundBtns.key(e.code)) return;
  if (styleBtn?.key(e.code)) return e.preventDefault();
  if (mode === 'lobby') {
    if (e.repeat) return;
    if (e.code === 'Enter') startGame();
    if (g === 'toggleHost') setHostPlays(!hostPlays);
    if (e.code === 'KeyB') startGame({ autoPlay: true });
    if (e.code === 'BracketLeft') lobbyAction({ k: 'bots', d: -1 });
    if (e.code === 'BracketRight') lobbyAction({ k: 'bots', d: 1 });
    if (e.code === 'KeyU') lobbyAction({ k: 'fill' });
    return;
  }
  if (s?.over && (e.code === 'Enter' || e.code === 'NumpadEnter')) return backToLobby();
  if (g) {
    e.preventDefault();
    if (!e.repeat) watchAction({ k: g === 'toggleHost' ? 'host' : g });
    return;
  }
  if (e.code === 'F2') {
    e.preventDefault();
    if (!e.repeat) watchAction({ k: 'autoMe' });
    return;
  }
  if (!spectating()) return;
  const r = watch.keyDown(e.code, { shift: e.shiftKey });
  if (r.handled) e.preventDefault();
  // zum (+/-) vec radi kamera (camera-director), ovde se ne duplira
  if (r.act && r.act.k !== 'zoom') watchAction(r.act);
});

// Korak simulacije sa botovima: botovi misle svakih THINK_EVERY koraka (isto kao u testovima), brzina 1x/2x/4x
// pokrece simulaciju vise puta po frejmu. Na velikoj mapi bot pravi najvise 2 nova puta po razmisljanju.
function simulate(dt) {
  if (paused || s.over) return;
  for (let k = 0; k < speed && !s.over; k++) {
    if (botBrains.length && s.tick - thinkAt >= THINK_EVERY) {
      thinkAt = s.tick;
      botsThink(s, botBrains, { fieldBudget: 2 });
    }
    siegeTick(s, dt);
  }
}

// ---------------- petlja
// ---------------- merenje i automatski kvalitet (cilj 60 fps): F3 prikazuje fps, percentile frejma i nivo grafike;
// window.__perf() vraca isto (za alat za merenje). Izbor 'auto' (podrazumevano) menja nivo po vremenu frejma.
// merni prekidaci (alat tools/perf-check.cjs): sta od scene ne crtati, da se vidi gde ide vreme GPU-a
const dbg = (window.__dbg = { noTerrain: false, noUnits: false, noPost: false });
let dbgPost = false;
const frameStats = createFrameStats(),
  cpuStats = createFrameStats(), // JS vreme frejma (simulacija + botovi + priprema crtanja), bez cekanja GPU-a
  autoQ = createAutoQuality({ fps: 60, start: r.gfx });
let lastDraw = { drawCalls: 0, instances: 0 },
  perfEl = null,
  perfT = 0;
function perfInfo() {
  const v = lastDraw;
  const c = cpuStats.get();
  return {
    ...frameStats.get(),
    cpu: c.avg,
    cpuP90: c.p90,
    gfx: r.gfx,
    gfxPref: r.gfxPref,
    draws: v.drawCalls,
    instances: v.instances,
    enemies: s ? s.enemies.filter(e => !e.dead).length : 0,
    w: r.gl.drawingBufferWidth,
    h: r.gl.drawingBufferHeight,
  };
}
window.__perf = perfInfo;
function perfFrame(frameMs, ms) {
  frameStats.add(frameMs);
  if (r.gfxPref === 'auto' && !loading) {
    const lv = autoQ.feed(frameMs);
    if (lv) (r.setGfx(lv), console.info(`[grafika] automatski nivo: ${lv}`));
  }
  if (!perfEl || ms - perfT < 250) return;
  perfT = ms;
  const p = perfInfo();
  perfEl.textContent =
    `${p.fps} fps  p90 ${p.p90} ms  p99 ${p.p99} ms\n` +
    `CPU ${p.cpu} ms (p90 ${p.cpuP90})  grafika ${p.gfx}${p.gfxPref === 'auto' ? ' (auto)' : ''}  ${p.w}x${p.h}\n` +
    `poziva ${p.draws}  instanci ${p.instances}  cudovista ${p.enemies}`;
}
addEventListener('keydown', e => {
  if (e.code !== 'F3') return;
  e.preventDefault();
  if (perfEl) return (perfEl.remove(), (perfEl = null));
  perfEl = document.createElement('pre');
  perfEl.className = 'perf';
  document.body.appendChild(perfEl);
});

// ---------------- igraci na drugim uredjajima: pogled (10x/s) i snimak sveta za prikaz B (12x/s)
function broadcast(ms) {
  sendViews(ms);
  for (const [id, v] of phoneMode) {
    const p = players.get(id);
    if (v !== 'B' || p?.pid === null || p?.pid === undefined) continue;
    const snap = snaps.forPlayer(s, id, ms, phoneZoom.get(id));
    if (snap) net.to(p.pid, snap);
  }
}

// Tab domacina u pozadini: crtanje stoji, ali igra ide dalje dok ima drugih igraca (inace bi svima stala).
let hiddenAt = 0;
const ticker = createTicker(() => {
  const ms = performance.now(),
    dt = Math.min(0.25, (ms - hiddenAt) / 1000);
  hiddenAt = ms;
  if (mode !== 'game' || !s || !phonesInMatch()) return;
  simulate(dt);
  for (const ev of takeEvents(s)) hud.event(ev, s, ms);
  broadcast(ms);
});
document.addEventListener('visibilitychange', () => {
  hiddenAt = performance.now();
  if (document.hidden) ticker.start();
  else (ticker.stop(), (last = performance.now()));
});

// ---------------- natpisi iznad junaka: nadimak, oznaka nepotrosenih poena, „LEVEL N!"
const tagBox = document.createElement('div');
tagBox.className = 'ntags';
$('view').after(tagBox);
const tags = createNameTags(tagBox, {
  // zvezda iznad junaka igraca za racunarom: isti izbor kao taster T (talenti i magije)
  onPick: id => s?.players?.[HOST]?.id === id && hud.panel('talents'),
  text: {
    level: n => tx('levelPop', { n }),
    pick: n => (n > 1 ? `★ ${n} · ${tx('pickTalent')}` : `★ ${tx('pickTalent')}`),
  },
});
const HEAD = 2.7; // iznad modela i trake zivota
function project(x, y, z) {
  const v = cam.vp;
  if (!v) return null;
  const w = v[3] * x + v[7] * y + v[11] * z + v[15];
  if (w <= 0) return null;
  const c = $('view'),
    nx = (v[0] * x + v[4] * y + v[8] * z + v[12]) / w,
    ny = (v[1] * x + v[5] * y + v[9] * z + v[13]) / w;
  if (Math.abs(nx) > 1.05 || Math.abs(ny) > 1.05) return null;
  return { x: ((nx + 1) / 2) * c.clientWidth, y: ((1 - ny) / 2) * c.clientHeight };
}
function drawTags() {
  tags.update(
    s.heroes.map(h => ({
      id: h.id,
      name: nameOf(h.pid),
      color: h.color,
      level: h.level,
      mark: h.dead ? 0 : markOf(h),
      pickable: h.pid === HOST,
      pos: h.area === s.area ? project(h.x, nav.height(h.x, h.z) + HEAD, h.z) : null,
    })),
  );
}

let last = performance.now(),
  styleShown = ''; // stil i jezik koje dugme stila sada pokazuje
function frame(ms) {
  // sledeci frejm se trazi odmah: greska u jednom frejmu (npr. u efektu) ne sme da zaustavi celu igru
  requestAnimationFrame(frame);
  const dt = Math.min(0.25, (ms - last) / 1000),
    t = ms / 1000;
  perfFrame(ms - last, ms);
  last = ms;
  const cpu0 = performance.now(); // ms iz rAF-a je pocetak frejma (pre cekanja), CPU merimo od stvarnog pocetka
  const aspect = r.resize();
  vox.setModelStyle(hud.models); // podesavanja i V u lobiju, dugme i F4 i u partiji: vazi odmah
  const styleNow = hud.models + tx('modelStyle');
  if (styleNow !== styleShown) ((styleShown = styleNow), styleBtn?.sync());
  let view = cam;
  r.begin();
  if (mode === 'game' && s) {
    simulate(dt);
    broadcast(ms);
    if (spectating()) {
      const [px, py] = watch.pan();
      if (px || py) director.pan(px, py, dt);
      else if (director.mode === 'free' && mouse && !dragFrom) {
        const [ex, ey] = edgePan(mouse.x, mouse.y, innerWidth, innerHeight);
        director.pan(ex, ey, dt, 0.6);
      }
    }
    for (const ev of takeEvents(s)) (fx.event(ev, s), hud.event(ev, s, ms));
    // tema po fazi (staze / napad / boss / pobeda / poraz; ista tema = nista) i jacina borbe za slojeve muzike
    audio.music(musicThemeFor(s));
    audio.setIntensity(combatIntensity(s));
    if (s.over && covered()) pad.show(false); // kraj partije: domacin vidi rezultat i dugme za novu
    if (covered()) return loadFrame();
    director.game(s, dt, aspect);
    hud.placeSel(); // panel izabrane TD kule prati kulu dok se kamera pomera
    hud.placeGates(); // strelica ka sledecem ulazu kad je izvan kadra
    if (!dbg.noTerrain) terrain.draw(cam, t, Math.max(0, s.well.hp / s.well.maxHp));
    if (!dbg.noUnits) {
      // TD: sa otvorenom trakom kula mesto prati misa, inace je ispred junaka
      const g = hud.buildOpen && mouse ? groundAt(mouse.x, mouse.y) : null;
      sdraw.draw(s, s.t, nav, g ? { hero: s.players[HOST], x: g.x, z: g.z } : null);
    }
    fx.draw(r, s);
    const sh = fx.takeShake();
    if (sh) director.shake(sh.amp, sh.dur);
    hud.update(s, ms, players, {
      hostActive: hostActive(),
      spectating: spectating(),
      auto,
      speed,
      paused,
      canWarp: canWarp(),
      cam: director.mode,
      follow: director.followId,
    });
    minimap.draw(s, cam);
    drawTags();
  } else {
    tags.clear();
    view = lobbyScene.draw(t, players, aspect);
    for (const { id, hero } of lobbyScene.step(dt, players)) {
      const p = players.get(id);
      if (p && HEROES.some(h => h.id === hero)) ((p.hero = hero), (p.ready = false), lobbyChanged());
    }
    terrain.draw(view, t, 1);
    r.dress?.('meadow', { map: lobbyMap, nav: lobbyNav }); // samo Three: trava, magla i svici oko Bunara
  }
  lastDraw = vox.stats(); // pre r.draw: posle crtanja su liste instanci prazne
  if (dbg.noPost !== dbgPost) {
    dbgPost = dbg.noPost;
    r.setPost(dbgPost ? null : { outline: 1 });
  }
  r.draw(view);
  cpuStats.add(performance.now() - cpu0);
  loadFrame();
}
lobbyChanged();
audio.music('lobby');
requestAnimationFrame(frame);

// za dim-test i rucnu proveru
window.__siege = {
  renderer: 'three',
  gfxInfo: () => r.info?.() ?? null,
  // renderer (alati za merenje i slike: tools/three-shots.cjs)
  get renderer3() {
    return r.three ? r : null;
  },
  get mode() {
    return mode;
  },
  // izabran mod igre (lobi) i mapa sveta koji se crta
  get gameMode() {
    return hud.gameMode;
  },
  get mapId() {
    return map.id;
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
  // PIN sobe za sopstveni ekran u ovom prozoru (phone.js, ownPin)
  get roomPin() {
    return roomCfg.pin;
  },
  start: startGame,
  autoPlay: () => startGame({ autoPlay: true }),
  watch: watchAction,
  lobbyAction,
  setAuto,
  get auto() {
    return auto;
  },
  get speed() {
    return speed;
  },
  get paused() {
    return paused;
  },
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
  // tacka sveta -> pikseli prozora (provera panela TD kule pravim klikom, tools/td-sel-check.cjs)
  toScreen: (x, y, z) => worldToScreen(x, y, z),
  // premotaj simulaciju (npr. do kasnije faze) bez crtanja; botovi igraju i tokom premotavanja
  advance: seconds => {
    for (let k = 0; s && !s.over && k < seconds * 30; k++) {
      if (botBrains.length && s.tick - thinkAt >= THINK_EVERY) ((thinkAt = s.tick), botsThink(s, botBrains));
      step(s);
    }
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
  setHostPlays,
};
