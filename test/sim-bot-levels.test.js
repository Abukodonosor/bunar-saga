// Balans visih tezina (1 proveravaju sim-bot-1/4/8 i sim-td-bot): na tezini 3 botovi i dalje pobede u oba moda, a na
// 10 sam bot ne moze, pa tezine zaista znace nesto. Siri spisak merenja: tools/bot-balance.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { botMatch } from './helpers/match.js';
import { createNav } from '../public/engine/world/nav.js';
import { createSiege } from '../public/engine/sim/siege.js';
import { playMatch } from '../public/engine/sim/bot.js';
import { content } from './helpers/world.js';

for (const n of [1, 4])
  test(`opsada, tezina 3, igraca ${n}: botovi pobede i partija nije beskonacna`, () => {
    const r = botMatch(n, { difficulty: 3 });
    assert.equal(r.over, 'won');
    assert.ok(r.min >= 16 && r.min <= 30, `${r.min.toFixed(1)} min`);
  });

test('opsada, tezina 10: sam bot izgubi', () => {
  assert.equal(botMatch(1, { difficulty: 10 }).over, 'lost');
});

test('TD: tezina 3 se dobija, 10 ne', () => {
  const map = content.map('td-hodnici');
  const play = difficulty => {
    const s = createSiege({
      content,
      nav: createNav(map),
      map,
      mode: 'td',
      difficulty,
      players: [{ id: 'p1', heroId: 'marko', color: '#ffffff', slot: 0 }],
      seed: 3,
    });
    return playMatch(s, { maxMin: 40, recall: true, push: true });
  };
  assert.equal(play(3).over, 'won');
  assert.equal(play(10).over, 'lost');
});
