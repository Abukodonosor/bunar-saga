// WC3 stil: oruzje u mirovanju i hodu ne pokriva lice junaka (vece glave bi ga inace stavile ispred lica).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import idx from '../public/content/index.js';
import { faceCover } from './helpers/face-cover.js';

const heroes = idx.models.filter(m => m.meta?.group === 'heroes');
const worst = (md, wc3) => {
  let w = 0;
  for (const a of ['idle', 'walk'])
    for (let k = 0; k < 8; k += 2)
      for (const pitch of [0, 0.7])
        for (const yaw of [-0.7, 0, 0.7])
          w = Math.max(w, faceCover(md, a, (md.anims[a].dur * k) / 8, { wc3, pitch, yaw }));
  return w;
};

test('WC3: nijedan junak ne drzi oruzje preko lica u mirovanju i hodu (pogled spreda i odozgo, do 40 stepeni)', () => {
  const bad = [];
  for (const md of heroes) {
    const w = worst(md, true);
    if (w > 0.15) bad.push(`${md.id} ${Math.round(w * 100)}%`);
  }
  assert.deepEqual(bad, [], 'lice pokriveno vise od 15%');
});

test('regresija: Markov buzdovan u mirovanju ne pokriva lice (bio je 26% u WC3)', () => {
  const marko = heroes.find(m => m.id === 'marko');
  assert.ok(worst(marko, true) <= 0.1, `${Math.round(worst(marko, true) * 100)}%`);
});
