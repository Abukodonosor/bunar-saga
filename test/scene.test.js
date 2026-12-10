// Crtanje scene bez WebGL-a: lazni renderer proverava svaki poziv (poznat oblik, konacni brojevi, boje 0-1).
// Hvata greske tipa "boja na mestu ugla" i NaN pozicije, i da crtanje podnosi nepotpune podatke (bosovi faze 2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { MESHES } from '../public/render/meshes.js';
import * as scene from '../public/render/scene.js';
import { THEMES, THEME_IDS } from '../public/render/themes.js';
import { createEffects } from '../public/host/effects.js';
import { createGame, command, tick, takeEvents } from '../public/logic/game.js';
import { MAPS } from '../public/logic/maps.js';
import { fromAscii, flowField } from '../public/logic/grid.js';

const sprite = { WHITE: [0, 0, 1, 1], charRect: i => [i * 16, 0, 16, 20] };
const COLORS = ['#f2c14e', '#4aa3df'];

function strictRenderer() {
  const calls = { shape: 0, glass: 0, blob: 0, ring: 0, sprite: 0 };
  const num = (v, what) => assert.ok(Number.isFinite(v), `${what}: ${v}`);
  const color = (c, what) => {
    assert.ok(Array.isArray(c) && c.length >= 3, `${what}: boja ${JSON.stringify(c)}`);
    for (let i = 0; i < 3; i++) assert.ok(c[i] >= 0 && c[i] <= 1.0001, `${what}: boja ${c}`);
  };
  return {
    calls,
    setLook(l) {
      color(l.sky, 'look.sky');
    },
    shape(name, x, y, z, sx, sy, sz, rot, c, a = 1, rx = 0, rz = 0, glow = 0) {
      assert.ok(MESHES[name], `nepoznat oblik ${name}`);
      [x, y, z, sx, sy, sz, rot, a, rx, rz, glow].forEach((v, i) => num(v, `${name} arg ${i}`));
      assert.ok(sx >= 0 && sy >= 0 && sz >= 0, `${name}: negativna velicina`);
      color(c, name);
      calls.shape++;
      if (a < 0.999) calls.glass++;
    },
    blob(x, z, r, alpha = 0.35, y = 0, c = [0, 0, 0]) {
      [x, z, r, alpha, y].forEach((v, i) => num(v, `blob ${i}`));
      color(c, 'blob');
      calls.blob++;
    },
    ring(x, z, r, c, alpha = 0.8, y = 0) {
      [x, z, r, alpha, y].forEach((v, i) => num(v, `ring ${i}`));
      color(c, 'ring');
      calls.ring++;
    },
    sprite(x, y, z, w, h, rect, tint = [1, 1, 1, 1]) {
      [x, y, z, w, h, ...rect, ...tint].forEach((v, i) => num(v, `sprite ${i}`));
      calls.sprite++;
    },
  };
}

// Mapa sa svim vrstama stene (voda, drvo, litica) za crtanje po temi.
const rows = MAPS.dolina.rows.map((row, y) =>
  [...row]
    .map((c, x) => (c !== '.' ? c : y === 3 && x < 4 ? '~' : y === 13 && x > 18 ? 't' : y === 1 && x < 4 ? '^' : c))
    .join(''),
);
const grid = fromAscii(rows.map(r => r.replace(/[~t^]/g, '#')));

test('teren: svaka tema crta sva polja i dekor ispravnim pozivima; bez opcija radi kao ranije', () => {
  const path = scene.pathCells(grid, flowField(grid));
  for (const id of THEME_IDS) {
    const r = strictRenderer();
    scene.drawTerrain(r, grid, path, { theme: THEMES[id], rows, t: 2.5 });
    scene.drawGates(r, grid, THEMES[id], 2.5);
    const w = scene.drawWell(r, grid, 0.3, 2.5, THEMES[id]);
    assert.ok(Number.isFinite(w.x) && Number.isFinite(w.z));
    assert.ok(r.calls.shape > grid.w * grid.h, id);
  }
  const r = strictRenderer();
  scene.drawTerrain(r, grid, new Set());
  scene.drawGates(r, grid);
  scene.drawWell(r, grid);
  scene.drawWell(r, grid, -1, 0); // cistoca van opsega se ogranici
});

test('modeli: kule, cudovista i bosovi, i sa nepotpunim podacima', () => {
  const r = strictRenderer();
  const state = {
    well: { x: 11.5, z: 8.5 },
    grid,
    players: new Map([[1, { id: 1, color: 1, x: 3, y: 3, ch: 0 }]]),
    towers: [
      { id: 1, type: 'sling', x: 2, y: 2, aim: 1, fired: 0.95, owner: 1 },
      { id: 2, type: 'catapult', x: 4, y: 2, aim: -1, fired: 0.5, owner: 9 },
      { id: 3, type: 'frost', x: 6, y: 2, fired: 0.9, rootedUntil: 2 },
      { id: 4, type: 'novo', x: 8, y: 2 },
    ],
    mobs: [
      { id: 1, type: 'mud', x: 3, z: 5, hp: 10, maxHp: 30, slowUntil: 5, at: 5 * 23 + 3, to: 5 * 23 + 4 },
      { id: 2, type: 'quick', x: 4, z: 5, hp: 18, maxHp: 18 },
      { id: 3, type: 'armor', x: 5, z: 5, hp: 1, maxHp: 130 },
      { id: 4, type: 'soot', x: 6, z: 5, fly: true, hp: 5, maxHp: 24 },
      { id: 5, type: 'queen', boss: true, x: 7, z: 5, hp: 900, maxHp: 900 },
      { id: 6, type: 'stump', boss: true, x: 8, z: 5, hp: 0, maxHp: 1100 },
      { id: 7, type: 'eagle', boss: true, fly: true, x: 9, z: 5, hp: 100, maxHp: 700, shieldUntil: 5 },
      { type: 'eagle', boss: true, x: 10, z: 5 },
      { type: 'nepoznat', x: 11, z: 5 },
      { type: 'mud' },
    ],
    shots: [
      { x: 3, z: 3, h: 0.4, kind: 'catapult' },
      { x: 4, z: 3, kind: 'sling', tx: 5, tz: 3 },
    ],
  };
  for (const t of [0, 0.97, 1, 1.3, 4.2]) {
    scene.drawTowers(r, state, t, COLORS);
    scene.drawMobs(r, state, t, sprite);
    scene.drawShots(r, state);
  }
  scene.drawMobs(r, { mobs: [{ type: 'queen', boss: true, x: 1, z: 1, hp: 5, maxHp: 10 }] }, 1, sprite);
  scene.drawTowers(r, { towers: [{ type: 'sling', x: 1, y: 1 }] }, 1, COLORS);
  assert.ok(r.calls.sprite >= 4, 'trake zivota');
  assert.ok(r.calls.glass > 0, 'stit i trag su providni');
});

test('efekti: prava partija i dogadjaji faze 2 crtaju se bez gresaka, bazen cestica ne raste', () => {
  const r = strictRenderer(),
    fx = createEffects({ max: 300 }),
    game = createGame({ players: [{ id: 1, ch: 0, color: 0 }] });
  const size = fx.particles.data.length;
  // kule oko kursora (pocinje levo od bunara) da bi bilo pucanja, pogodaka i pobedjenih cudovista
  command(game, 1, { k: 'build', tower: 'frost' });
  command(game, 1, { k: 'move', dx: 0, dy: -1 });
  command(game, 1, { k: 'build', tower: 'catapult' });
  command(game, 1, { k: 'move', dx: 0, dy: 2 });
  command(game, 1, { k: 'build', tower: 'sling' });
  command(game, 1, { k: 'go' });
  let events = 0;
  for (let i = 0; i < 60 * 40; i++) {
    tick(game, 1 / 60);
    for (const ev of takeEvents(game)) (fx.add(ev, game.time), events++);
    if (i % 6 === 0) fx.draw(r, game.time);
  }
  assert.ok(events > 5, `dogadjaja: ${events}`);
  const extra = [
    { e: 'boss', type: 'queen', x: 11, z: 0.5 },
    { e: 'boss', type: 'eagle' },
    { e: 'bossSkill', boss: 'queen', x: 5, z: 5 },
    { e: 'bossSkill', boss: 'stump', x: 5, z: 5 },
    { e: 'bossSkill', boss: 'eagle', x: 5, z: 5 },
    { e: 'bossSkill', boss: 'eagle' },
    { e: 'power', id: 'jez', x: 4, z: 4 },
    { e: 'power', id: 'roda', x: 4, z: 4 },
    { e: 'power', id: 'lija', x: 4, z: 4 },
    { e: 'power', id: 'meda', x: 4, z: 4 },
    { e: 'power', id: 'nepoznata', x: 4, z: 4 },
    { e: 'kill', x: 3, z: 3, type: 'eagle', fly: true },
    { e: 'build', x: 2, y: 2 },
    { e: 'sell', x: 2, y: 2 },
  ];
  for (let k = 0; k < 20; k++) for (const ev of extra) fx.add(ev, game.time);
  for (let i = 0; i < 90; i++) fx.draw(r, game.time + i / 60);
  assert.equal(fx.particles.data.length, size);
  // vreme unazad (nova partija): sve se brise, nista ne puca
  fx.draw(r, 0);
  fx.draw(r, 0.1);
});
