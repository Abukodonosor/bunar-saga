// Stanje opsade -> jacina borbe i tema za muziku (CISTE funkcije nad malim izmisljenim stanjima).
import test from 'node:test';
import assert from 'node:assert/strict';
import { combatIntensity, musicThemeFor, NEAR, WELL_R } from '../public/audio/intensity.js';

const PHASES = [{ kind: 'lanes' }, { kind: 'towers' }, { kind: 'final' }, { kind: 'arenas' }, { kind: 'farm' }];
const state = ({
  heroes = [{ x: 0, z: 0 }],
  enemies = [],
  well = { x: 50, z: 50, hp: 100, maxHp: 100 },
  ...rest
} = {}) => ({
  area: 'main',
  heroes: heroes.map(h => ({ dead: false, area: 'main', ...h })),
  enemies: enemies.map(e => ({ dead: false, area: 'main', ...e })),
  well,
  over: null,
  mode: { phases: PHASES },
  dir: { phase: 0 },
  ...rest,
});
const ring = (n, cx, cz, r) =>
  Array.from({ length: n }, (_, i) => ({ x: cx + r * Math.cos(i), z: cz + r * Math.sin(i) }));

test('jacina: prazno polje je tiho, horda oko junaka glasna, uvek u 0..1', () => {
  assert.equal(combatIntensity(null), 0);
  assert.equal(combatIntensity(state()), 0);
  const far = combatIntensity(state({ enemies: ring(10, 30, 0, 2) })),
    near = combatIntensity(state({ enemies: ring(10, 0, 0, NEAR / 2) }));
  assert.ok(far > 0 && far < 0.15, `daleko ${far}`);
  assert.ok(near > far * 3, `blizu ${near} vs daleko ${far}`);
  const huge = combatIntensity(state({ enemies: ring(2000, 0, 0, 3), well: { x: 0, z: 0, hp: 1, maxHp: 100 } }));
  assert.ok(huge <= 1 && huge > 0.8, `${huge}`);
});

test('jacina: raste monotono sa brojem protivnika blizu junaka', () => {
  let prev = -1;
  for (let n = 0; n <= 60; n += 5) {
    const i = combatIntensity(state({ enemies: ring(n, 0, 0, 4) }));
    assert.ok(i >= prev, `${n}: ${i} < ${prev}`);
    prev = i;
  }
});

test('jacina: bunar pod napadom, pali junaci i bos je podizu; mrtvi i druga oblast se ne broje', () => {
  const base = combatIntensity(state({ enemies: ring(5, 30, 30, 1) }));
  const atWell = combatIntensity(state({ enemies: ring(5, 50, 50, WELL_R / 2) }));
  assert.ok(atWell > base + 0.1, `${atWell} vs ${base}`);
  const hurt = combatIntensity(state({ well: { x: 50, z: 50, hp: 20, maxHp: 100 } }));
  assert.ok(hurt > 0.07);
  const fallen = combatIntensity(
    state({
      heroes: [
        { x: 0, z: 0 },
        { x: 0, z: 0, dead: true },
      ],
    }),
  );
  assert.ok(fallen > 0.04);
  const boss = combatIntensity(state({ enemies: [{ x: 40, z: 0, boss: true }] }));
  assert.ok(boss >= 0.3, `bos ${boss}`);
  const dead = combatIntensity(state({ enemies: ring(20, 0, 0, 2).map(e => ({ ...e, dead: true })) }));
  const other = combatIntensity(state({ enemies: ring(20, 0, 0, 2).map(e => ({ ...e, area: 'arena-1' })) }));
  assert.equal(dead, 0);
  assert.equal(other, 0);
  assert.equal(combatIntensity(state({ enemies: ring(20, 0, 0, 2), over: 'won' })), 0);
});

test('tema: predvorje, staze/farma, napad, bos, pobeda i poraz', () => {
  assert.equal(musicThemeFor(null), 'lobby');
  assert.equal(musicThemeFor(state()), 'staze');
  assert.equal(musicThemeFor(state({ dir: { phase: 4 } })), 'staze');
  assert.equal(musicThemeFor(state({ dir: { phase: 1 } })), 'napad');
  assert.equal(musicThemeFor(state({ dir: { phase: 3 } })), 'napad');
  assert.equal(musicThemeFor(state({ dir: { phase: -1 } })), 'staze');
  assert.equal(musicThemeFor(state({ enemies: [{ x: 0, z: 0, boss: true }] })), 'boss');
  assert.equal(musicThemeFor(state({ enemies: [{ x: 0, z: 0, boss: true, dead: true }] })), 'staze');
  assert.equal(musicThemeFor(state({ enemies: [{ x: 0, z: 0, boss: true, area: 'arena-2' }] })), 'staze');
  assert.equal(musicThemeFor(state({ over: 'won' })), 'pobeda');
  assert.equal(musicThemeFor(state({ over: 'lost', enemies: [{ x: 0, z: 0, boss: true }] })), 'poraz');
});
