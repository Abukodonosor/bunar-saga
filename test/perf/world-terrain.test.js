import test from 'node:test';
import assert from 'node:assert/strict';
import map from '../../public/content/maps/dolina-osam.js';
import {
  buildTerrain,
  prepareTerrain,
  buildChunk,
  cellMat,
  MAT,
  CHUNK,
  FAR_CHUNK,
} from '../../public/engine/render/terrain.js';
import { terrainTheme } from '../../public/engine/render/terrain-themes.js';

test('voxel teren: bliski i grubi komadi pokrivaju mapu, instance su ispravni brojevi', () => {
  const t0 = performance.now();
  const T = buildTerrain(map);
  const ms = performance.now() - t0;
  assert.equal(T.chunks.length, Math.ceil(map.size[0] / CHUNK) * Math.ceil(map.size[1] / CHUNK));
  assert.equal(T.far.length, Math.ceil(map.size[0] / FAR_CHUNK) * Math.ceil(map.size[1] / FAR_CHUNK));
  let near = 0,
    far = 0,
    water = 0,
    trees = 0,
    decor = 0;
  for (const c of [...T.chunks, ...T.far]) {
    assert.equal(c.data.length, c.n * 14);
    for (let i = 0; i < c.data.length; i++) assert.ok(Number.isFinite(c.data[i]), 'NaN u instancama');
  }
  for (const c of T.chunks) ((near += c.n), (water += c.water.length), (trees += c.trees.length));
  for (const c of T.chunks) decor += c.decor.length;
  for (const c of T.far) far += c.n;
  console.log(
    `voxel teren: blizu ${near} kocki (${T.chunks.length} komada), daleko ${far} kocki (${T.far.length}), ` +
      `${water} polja vode, ${trees} drveca, ${decor} ukrasa, gradnja svega ${ms.toFixed(0)} ms`,
  );
  // grubi sloj mora biti bar 2.5x laksi od punog (ceo pogled na mapu)
  assert.ok(far * 2.5 < near, `grubi ${far} vs blizu ${near}`);
  assert.ok(far < 90000, `grubi sloj ${far}`);
  assert.ok(water > 1000 && trees > 3000);
  assert.equal(T.wells.length, 1);
  assert.ok(ms < 8000, `gradnja ${ms.toFixed(0)} ms`);
});

test('voxel teren: priprema je brza, jedan bliski komad je jeftin (lenja gradnja po frejmu)', () => {
  let t0 = performance.now();
  const P = prepareTerrain(map);
  const prep = performance.now() - t0;
  t0 = performance.now();
  let n = 0;
  for (let k = 0; k < 20; k++) n += buildChunk(P, 3 + (k % 5), 14 + Math.floor(k / 5)).n;
  const per = (performance.now() - t0) / 20;
  console.log(
    `teren: priprema ${prep.toFixed(0)} ms, bliski komad ${per.toFixed(2)} ms (${(n / 20).toFixed(0)} kocki)`,
  );
  assert.ok(prep < 1500);
  assert.ok(per < 40, `komad ${per.toFixed(1)} ms`);
});

test('voxel teren: drvece ide iz liste oblasti, uz staze nize vrste', () => {
  const T = buildTerrain(map);
  const ids = new Set();
  for (const c of T.chunks) for (const t of c.trees) ids.add(t.model);
  const all = new Set(map.regions.flatMap(r => [...(r.trees ?? []), ...(r.edgeTrees ?? [])]));
  for (const id of ids) assert.ok(all.has(id), id);
  assert.ok(ids.size >= 6);
});

test('teme terena: sve teme mape postoje i imaju boje koje teren koristi', () => {
  const keys = ['grassA', 'grassB', 'path', 'pathDark', 'cobble', 'stone', 'stoneDark', 'soil', 'soilDark', 'cliff'];
  keys.push('rockDark', 'bed', 'water', 'waterDeep', 'foam', 'trunk', 'leaf', 'leaf2', 'wall', 'wallTop', 'wheat');
  for (const a of [...map.regions, ...map.arenas, ...map.rooms]) {
    const th = terrainTheme(a.theme);
    assert.equal(th.id, a.theme);
    for (const k of keys) assert.ok(Array.isArray(th[k]) && th[k].length === 3, `${a.theme}.${k}`);
    assert.ok(Array.isArray(th.look.sun) && th.look.sun.length === 3, `${a.theme}.look`);
  }
});

test('voxel teren: svaka kocka ima materijal 0-10, svi materijali tla se pojavljuju, prelazi su rasuti', () => {
  const P = prepareTerrain(map);
  const seen = new Set();
  for (let k = 0; k < 60; k++) {
    const c = buildChunk(P, k % 14, 4 + Math.floor(k / 14) * 4);
    assert.equal(c.mats.length, c.n);
    for (const m of c.mats) (assert.ok(m >= 0 && m <= 10), seen.add(m));
  }
  for (const m of [MAT.dirt, MAT.stone, MAT.snow, MAT.mud, MAT.grass, MAT.cobble]) assert.ok(seen.has(m), `mat ${m}`);
  // trava uz put u dvoristu zamka: deo polja je zemlja (meki prelaz), ali ne sva
  const grassCode = 0; // '.' (kodovi: ',' 1, 'c' 13, 'k' 17)
  let dirt = 0,
    grass = 0;
  for (let z = 258; z < 318; z++)
    for (let x = 10; x < 222; x++) {
      const i = z * P.w + x;
      if (P.kind[i] !== grassCode) continue;
      const nearRoad = [i - 1, i + 1, i - P.w, i + P.w].some(j => [1, 13, 17].includes(P.kind[j]));
      if (!nearRoad) continue;
      const m = cellMat(P, x, z, i, P.top(i));
      if (m === MAT.dirt) dirt++;
      else if (m === MAT.grass) grass++;
    }
  const share = dirt / (dirt + grass);
  assert.ok(dirt + grass > 100 && share > 0.2 && share < 0.85, `zemlja uz put ${dirt}/${dirt + grass}`);
});

test('svetla: props mape sa svetlom (baklje, zarovi, vatre, bunar) imaju boju i domet', () => {
  const lit = map.props.filter(p => p.light);
  assert.ok(lit.length > 50);
  for (const m of ['baklja', 'zar', 'lomaca', 'well', 'fenjer'])
    assert.ok(
      lit.some(p => p.model === m),
      m,
    );
  for (const p of lit) assert.ok(/^#[0-9a-f]{6}$/.test(p.light.color) && p.light.r > 0);
});
