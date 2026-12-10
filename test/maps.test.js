// Mape i seed RNG.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, loadMap } from '../public/logic/maps.js';
import { validateGrid, cellsOf, xy, WELL, GATE } from '../public/logic/grid.js';
import { createRng } from '../public/logic/rng.js';

test('svaka mapa je ispravna (bunar, kapije na ivici, svaka ima put)', () => {
  for (const id of Object.keys(MAPS))
    if (MAPS[id].kind !== 'arena') assert.deepEqual(validateGrid(loadMap(id).grid), [], id);
  assert.throws(() => loadMap('nema'), /Nepoznata mapa/);
});

test('Dolina bunara: bunar 3x3 tacno u sredini, 4 kapije', () => {
  const g = loadMap('dolina').grid;
  const wells = cellsOf(g, WELL).map(i => xy(g, i));
  assert.equal(wells.length, 9);
  const cx = wells.reduce((s, c) => s + c.x, 0) / 9,
    cy = wells.reduce((s, c) => s + c.y, 0) / 9;
  assert.equal(cx, (g.w - 1) / 2);
  assert.equal(cy, (g.h - 1) / 2);
  assert.equal(cellsOf(g, GATE).length, 4);
});

test('rng: isti seed isti niz, drugi seed drugi niz, vrednosti u [0,1)', () => {
  const a = createRng(42),
    b = createRng(42),
    c = createRng(43);
  const sa = Array.from({ length: 50 }, a.next),
    sb = Array.from({ length: 50 }, b.next),
    sc = Array.from({ length: 50 }, c.next);
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  assert.ok(sa.every(v => v >= 0 && v < 1));
  assert.ok(Array.from({ length: 200 }, () => a.int(3)).every(v => v === 0 || v === 1 || v === 2));
});
