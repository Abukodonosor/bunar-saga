// Talasi: raspored, kapije, rast tezine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WAVES, waveSchedule, hpMultiplier, waveBonus } from '../public/logic/waves.js';
import { MOB_TYPES } from '../public/logic/mobs.js';

test('najmanje 8 talasa, samo poznata cudovista, ispravne grupe', () => {
  assert.ok(WAVES.length >= 8);
  for (const w of WAVES)
    for (const g of w) {
      assert.ok(MOB_TYPES[g.type], g.type);
      assert.ok(g.count > 0 && g.gap > 0 && g.delay >= 0);
      assert.ok(g.gate === 'all' || Number.isInteger(g.gate));
    }
});

test('waveSchedule: all = po jedan niz na svaku kapiju, sortirano, deterministicki', () => {
  const s = waveSchedule([{ type: 'mud', count: 3, gap: 1, delay: 2, gate: 'all' }], 4);
  assert.equal(s.length, 12);
  assert.deepEqual(
    s.slice(0, 4).map(x => x.gate),
    [0, 1, 2, 3],
  );
  assert.deepEqual([...new Set(s.map(x => x.time))], [2, 3, 4]);
  assert.deepEqual(waveSchedule(WAVES[5], 4), waveSchedule(WAVES[5], 4));
  for (const w of WAVES) {
    const t = waveSchedule(w, 3).map(x => x.time);
    assert.deepEqual(
      t,
      [...t].sort((a, b) => a - b),
    );
  }
});

test('waveSchedule: kapija po modulu radi i na mapi sa 2 kapije', () => {
  const s = waveSchedule([{ type: 'mud', count: 1, gap: 1, delay: 0, gate: 3 }], 2);
  assert.equal(s[0].gate, 1);
});

test('tezina raste sa talasom i brojem igraca', () => {
  assert.equal(hpMultiplier(0, 1), 1);
  assert.ok(hpMultiplier(5, 1) > hpMultiplier(4, 1));
  assert.ok(hpMultiplier(0, 4) > hpMultiplier(0, 2));
  assert.equal(hpMultiplier(0, 0), 1, 'bez igraca kao jedan');
  assert.ok(waveBonus(3) > waveBonus(0));
});
