// Veliki ekran: partija (logika iz logic/game.js) + crtanje + tastatura domacina.
// Fiksni korak logike (1/60 s, najvise 5 koraka po frejmu): igra je ista na brzom i sporom ekranu.
import { createRenderer } from '../render/gl.js';
import { fitCamera } from '../render/mat4.js';
import * as scene from '../render/scene.js';
import * as sprite from '../render/sprites.js';
import { createGame, command, tick, takeEvents } from '../logic/game.js';
import { TOWER_TYPES } from '../logic/towers.js';
import { PLAYER_COLORS } from '../logic/chars.js';
import { createEffects } from './effects.js';
import { createHud } from './hud.js';
import { t, applyDom } from '../logic/i18n.js';

const STEP = 1 / 60;
const canvas = document.getElementById('view');
let r;
try {
  r = createRenderer(canvas);
} catch (e) {
  const box = document.getElementById('error');
  box.textContent = `Grafika ne moze da se pokrene: ${e.message}`;
  box.hidden = false;
  throw e;
}
r.setAtlas(sprite.buildAtlas());
applyDom();
const hud = createHud();
hud.show(true);

const HOST = 'host';
const effects = createEffects(),
  newGame = () => createGame({ players: [{ id: HOST, name: '', ch: 0, color: 0 }] });
let game = newGame(),
  path = null,
  pathField = null;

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
  if (e.code === 'Enter' && (game.phase === 'won' || game.phase === 'lost')) return (game = newGame());
  const cmd = KEYS[e.code];
  if (!cmd) return;
  e.preventDefault();
  const res = command(game, HOST, cmd);
  if (!res.ok && cmd.k !== 'move') hud.toast(t(`reason.${res.reason}`), performance.now() / 1000);
});

// domet kule ispod kursora (da igrac vidi sta pokriva)
const rangeOf = p => {
  const tw = game.towers.find(t => t.x === p.x && t.y === p.y);
  return tw ? TOWER_TYPES[tw.type].range : 0;
};

let last = performance.now(),
  acc = 0;
function frame(ms) {
  acc += Math.min(0.25, (ms - last) / 1000);
  last = ms;
  for (let n = 0; acc >= STEP && n < 5; n++, acc -= STEP) tick(game, STEP);
  if (acc > STEP) acc = 0; // posle pauze taba ne sustizemo
  for (const ev of takeEvents(game)) {
    effects.add(ev, game.time);
    if (ev.e === 'wave') hud.toast(t('msg.wave', { n: ev.wave }), ms / 1000);
    if (ev.e === 'cleared') hud.toast(t('msg.cleared', { bonus: ev.bonus }), ms / 1000);
  }
  hud.update(game, ms / 1000, { localId: HOST, names: new Map([[HOST, t('lobby.host')]]) });

  const gt = game.time,
    cam = fitCamera({ w: game.grid.w, h: game.grid.h, aspect: r.resize() });
  if (pathField !== game.field) {
    pathField = game.field;
    path = scene.pathCells(game.grid, game.field);
  }
  r.begin();
  scene.drawTerrain(r, game.grid, path);
  scene.drawGates(r, game.grid);
  scene.drawWell(r, game.grid, game.clean / game.cleanMax, ms / 1000);
  scene.drawTowers(r, game, gt, PLAYER_COLORS);
  scene.drawMobs(r, game, gt, sprite);
  scene.drawShots(r, game);
  scene.drawCursors(r, game, ms / 1000, PLAYER_COLORS, sprite, rangeOf);
  effects.draw(r, game.time);
  r.draw(cam);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// za dim-test i rucnu proveru iz konzole
window.__td = {
  get game() {
    return game;
  },
  command: (c, id = HOST) => command(game, id, c),
};
