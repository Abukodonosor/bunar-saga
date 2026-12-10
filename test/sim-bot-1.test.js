// Balans (1 igrac, 2 staze): botovi (napadaju, kupuju knjige, bacaju magije) pobede za ~20-30 min na normalnoj
// tezini, a junak koji ne radi nista izgubi (bunar padne). Brojke za trajanje su u modu, ne u engine-u.
import test from 'node:test';
import assert from 'node:assert/strict';
import { botMatch } from './helpers/match.js';

test('1 igrac: bot pobedi za 20-30 min', () => {
  const r = botMatch(1);
  assert.equal(r.over, 'won');
  assert.ok(r.min >= 20 && r.min <= 30, `${r.min.toFixed(1)} min`);
  for (const k of ['towers', 'final', 'arenas'])
    assert.ok(
      r.timeline.some(x => x.e === 'phase' && x.kind === k),
      k,
    );
});

test('1 igrac: junak bez akcije izgubi', () => {
  const r = botMatch(1, { idle: true });
  assert.equal(r.over, 'lost');
  assert.ok(r.min < 15, `${r.min.toFixed(1)} min`);
});
