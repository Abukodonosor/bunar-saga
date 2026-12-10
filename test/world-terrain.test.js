import test from 'node:test';
import assert from 'node:assert/strict';
import map from '../public/content/maps/dolina-osam.js';
import { buildTerrain, CHUNK } from '../public/engine/render/terrain.js';
import { terrainTheme } from '../public/engine/render/terrain-themes.js';

test('voxel teren: komadi pokrivaju mapu, instance su ispravni brojevi', () => {
  const t0 = performance.now();
  const T = buildTerrain(map);
  const ms = performance.now() - t0;
  assert.equal(T.chunks.length, Math.ceil(map.size[0] / CHUNK) * Math.ceil(map.size[1] / CHUNK));
  let total = 0,
    water = 0;
  for (const c of T.chunks) {
    assert.equal(c.data.length, c.n * 14);
    for (let i = 0; i < c.data.length; i++) assert.ok(Number.isFinite(c.data[i]), 'NaN u instancama');
    total += c.n;
    water += c.water.length;
  }
  console.log(`voxel teren: ${total} staticnih kocki, ${water} polja vode, gradnja ${ms.toFixed(0)} ms`);
  assert.ok(total > 20000 && total < 120000, `${total}`);
  assert.ok(water > 200);
  assert.equal(T.wells.length, 1);
  assert.ok(ms < 3000);
});

test('teme terena: sve teme mape postoje i imaju boje koje teren koristi', () => {
  const keys = ['grassA', 'grassB', 'path', 'stone', 'soil', 'soilDark', 'cliff', 'rockDark', 'bed', 'water'];
  keys.push('waterDeep', 'trunk', 'leaf', 'leaf2', 'roof', 'wall', 'beam', 'plank', 'wheat');
  for (const a of [...map.regions, ...map.arenas]) {
    const th = terrainTheme(a.theme);
    assert.equal(th.id, a.theme);
    for (const k of keys) assert.ok(Array.isArray(th[k]) && th[k].length === 3, `${a.theme}.${k}`);
  }
});
