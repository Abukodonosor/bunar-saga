// Cuvari: pixel crtezi su ispravne velicine, imaju obrub i razlikuju se medjusobno.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARS, PLAYER_COLORS, SPRITE_W, SPRITE_H, guardianPixels } from '../public/logic/chars.js';

test('svaki cuvar: SPRITE_W x SPRITE_H, stopala u donjem delu, samo boje ili null', () => {
  for (let i = 0; i < CHARS.length; i++) {
    const g = guardianPixels(i);
    assert.equal(g.length, SPRITE_H);
    assert.ok(g.every(r => r.length === SPRITE_W));
    assert.ok(g.flat().every(c => c === null || /^#[0-9a-f]{6}$/i.test(c)));
    assert.ok(g[SPRITE_H - 1].some(Boolean) || g[SPRITE_H - 2].some(Boolean), 'stopala');
    assert.ok(g.flat().filter(Boolean).length > 80, 'dovoljno piksela');
  }
});

test('cuvari se razlikuju; id-jevi jedinstveni; dovoljno boja igraca', () => {
  const pics = CHARS.map((_, i) => JSON.stringify(guardianPixels(i)));
  assert.equal(new Set(pics).size, CHARS.length);
  assert.equal(new Set(CHARS.map(c => c.id)).size, CHARS.length);
  assert.ok(PLAYER_COLORS.length >= 8);
});
