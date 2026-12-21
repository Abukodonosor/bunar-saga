// Prototip realisticnog Peruna (docs/REALISTICNI-MODELI.md): isti zglobovi kao voxel model i vajano lice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import idx from '../public/content/index.js';
import { headPoint, faceDisp } from '../public/render/three/hero/sculpt.js';

test('Perun prototip: svaki deo voxel modela ima zglob istog imena (animacije rade bez izmene)', () => {
  const perun = idx.models.find(m => m.id === 'perun');
  const src = readFileSync(new URL('../public/render/three/hero/perun.js', import.meta.url), 'utf8');
  const kit = readFileSync(new URL('../public/render/three/hero/kit.js', import.meta.url), 'utf8');
  const named = new Set([...`${src}\n${kit}`.matchAll(/joint\(\s*(?:THREE|T),\s*'([A-Za-z]+)'/g)].map(m => m[1]));
  const missing = perun.parts.map(p => p.name).filter(n => !named.has(n));
  assert.deepEqual(missing, []);
  const index = readFileSync(new URL('../public/render/three/hero/index.js', import.meta.url), 'utf8');
  assert.match(index, /BUILDERS\.perun = buildPerun/, 'samo Perun koristi prototip');
});

test('vajana glava: nos izlazi, duplje su uvucene, vilica je sira od obicne kugle', () => {
  const r = 0.12,
    o = { r, sx: 1, sy: 1, sz: 1 },
    len = p => Math.hypot(...p);
  assert.ok(len(headPoint(0, -0.13, 1, o)) > r * 1.15, 'vrh nosa');
  assert.ok(len(headPoint(0.33, 0.15, 0.93, o)) < r, 'duplja oka');
  assert.ok(faceDisp(0.62, -0.55, 0.45) > 0.03, 'cetvrtasta vilica');
  assert.deepEqual(headPoint(0.2, 0.1, 0.9, o), headPoint(0.2, 0.1, 0.9, o), 'deterministicno');
});
