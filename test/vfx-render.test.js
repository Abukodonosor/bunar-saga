// Ugovor renderera za dark fantasy (ENGINE 7.11): brojevi materijala, raspolozenja i kvalitet grafike.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAT, MAX_LIGHTS, SCENE_GLSL } from '../public/render/shaders.js';
import { MOODS, readGfx } from '../public/render/gl.js';

test('render: materijali imaju dogovorene brojeve i svaki ima granu u shaderu', () => {
  assert.deepEqual(MAT, {
    flat: 0,
    dirt: 1,
    stone: 2,
    snow: 3,
    mud: 4,
    grass: 5,
    cobble: 6,
    wood: 7,
    water: 8,
    ice: 9,
    metal: 10,
  });
  for (const id of [1, 2, 3, 4, 5, 6, 7, 8]) assert.match(SCENE_GLSL, new RegExp(`m == ${id}\\b`), `mat ${id}`);
  assert.ok(MAX_LIGHTS >= 8 && MAX_LIGHTS <= 16);
});

test('render: noc je tamna i ima grading, dan je neutralan', () => {
  const n = MOODS.night;
  assert.ok(n.sun.reduce((a, b) => a + b) / 3 < 1.1 && n.amb.every(v => v < 0.6), 'mesec i ambijent su priguseni');
  assert.ok(n.grade.sat < 1 && n.grade.vig > 0 && n.grade.bloom > 0);
  assert.equal(MOODS.day.grade.tone ?? 0, 0, 'stare stranice bez filmske krive');
});

test('render: izbor kvaliteta je auto osim kad je izricito low, medium ili high', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.equal(readGfx(), 'auto');
  store.set('tda.gfx', 'low');
  assert.equal(readGfx(), 'low');
  store.set('tda.gfx', 'medium');
  assert.equal(readGfx(), 'medium');
  store.set('tda.gfx', 'nesto');
  assert.equal(readGfx(), 'auto');
  delete globalThis.localStorage;
});
