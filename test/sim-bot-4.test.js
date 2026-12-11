// Balans (4 igraca, 2 staze, prava mapa dolina-osam): botovi pobede za 20-30 min na normalnoj tezini, a junaci bez akcije izgube.
import test from 'node:test';
import assert from 'node:assert/strict';
import { botMatch } from './helpers/match.js';

test('4 igraca: botovi pobede za 20-30 min', () => {
  const r = botMatch(4);
  assert.equal(r.over, 'won');
  assert.ok(r.min >= 20 && r.min <= 30, `${r.min.toFixed(1)} min`);
  for (const k of ['towers', 'final', 'arenas'])
    assert.ok(
      r.timeline.some(x => x.e === 'phase' && x.kind === k),
      k,
    );
});

test('4 igraca: junaci bez akcije izgube', () => {
  const r = botMatch(4, { idle: true });
  assert.equal(r.over, 'lost');
  assert.ok(r.min < 15, `${r.min.toFixed(1)} min`);
});
