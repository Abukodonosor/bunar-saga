// Cudovista: kretanje po flow field-u, novi put posle gradnje, letaci, usporavanje.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fromAscii, flowField, idx, place, canPlace, WELL } from '../public/logic/grid.js';
import { spawnMob, stepMob, occupiedCells, remaining, slow, MOB_TYPES } from '../public/logic/mobs.js';

const run = (g, mob, { dt = 1 / 60, max = 6000, field = flowField(g), each } = {}) => {
  const seen = [mob.at];
  for (let k = 0; k < max; k++) {
    const arrived = stepMob(g, field, mob, dt, k * dt);
    if (!seen.includes(mob.at)) seen.push(mob.at);
    if (arrived) return { steps: k + 1, seen };
    each?.(k);
  }
  return { steps: -1, seen };
};

test('zemaljsko cudoviste ide najkracim putem i stigne za ocekivano vreme', () => {
  const g = fromAscii(['G....W']);
  const mob = spawnMob(g, 'mud', 0);
  const { steps, seen } = run(g, mob);
  assert.deepEqual(seen, [0, 1, 2, 3, 4, 5]);
  const expected = 5 / MOB_TYPES.mud.speed / (1 / 60);
  assert.ok(Math.abs(steps - expected) <= 2, `${steps} ~ ${expected}`);
});

test('pozicija se menja glatko (nikad vise od brzina*dt) i ne prolazi kroz stene', () => {
  const g = fromAscii(['G.#..', '..#..', '.....', '#####', 'WWWWW']);
  const g2 = fromAscii(['G.#..', '..#..', '....W']);
  for (const grid of [g, g2]) {
    const mob = spawnMob(grid, 'quick', 0);
    let px = mob.x,
      pz = mob.z;
    const field = flowField(grid);
    for (let k = 0; k < 2000; k++) {
      if (stepMob(grid, field, mob, 1 / 60, 0)) break;
      assert.ok(Math.hypot(mob.x - px, mob.z - pz) <= MOB_TYPES.quick.speed / 60 + 1e-9);
      assert.notEqual(grid.cells[idx(grid, Math.floor(mob.x), Math.floor(mob.z))], 1, 'u steni');
      px = mob.x;
      pz = mob.z;
    }
  }
});

test('posle gradnje kule cudoviste bira novi put, bez prolaska kroz kulu', () => {
  const g = fromAscii(['G.....', '......', '.....W']);
  let field = flowField(g);
  const mob = spawnMob(g, 'mud', 0);
  // pusti ga jedno polje, pa zagradi put ispred njega (dozvoljeno samo van at/to)
  for (let k = 0; k < 60; k++) stepMob(g, field, mob, 1 / 60, 0);
  const occ = occupiedCells([mob]);
  let built = 0;
  for (const [x, y] of [
    [2, 0],
    [2, 1],
    [3, 1],
  ])
    if (place(g, x, y, { occupied: occ }).ok) built++;
  assert.ok(built >= 2);
  field = flowField(g);
  const { steps } = run(g, mob, { field });
  assert.ok(steps > 0, 'stiglo je');
  assert.equal(g.cells[mob.at], WELL);
});

test('ne gradi se na polju ka kom cudoviste ide', () => {
  const g = fromAscii(['G....W']);
  const field = flowField(g),
    mob = spawnMob(g, 'mud', 0);
  stepMob(g, field, mob, 0.1, 0);
  assert.equal(mob.at, 0);
  assert.equal(mob.to, 1);
  assert.equal(canPlace(g, 1, 0, { occupied: occupiedCells([mob]) }).reason, 'mob');
});

test('letac ide pravo do bunara i ignorise kule; nije u occupied', () => {
  const g = fromAscii(['G#####', '######', '#####W']);
  const well = { x: 5.5, z: 2.5 };
  const mob = spawnMob(g, 'soot', 0, { well });
  assert.deepEqual(occupiedCells([mob]), []);
  let k = 0;
  while (!stepMob(g, flowField(g), mob, 1 / 60, 0) && k < 5000) k++;
  const straight = (Math.hypot(5, 2) - 0.6) / MOB_TYPES.soot.speed / (1 / 60);
  assert.ok(Math.abs(k - straight) < 3, `${k} ~ ${straight}`);
});

test('usporavanje: sporije dok traje, jace pobedjuje, posle isteka normalno', () => {
  const g = fromAscii(['G.........W']);
  const mob = spawnMob(g, 'mud', 0),
    f = flowField(g);
  slow(mob, 0.5, 2, 0);
  slow(mob, 0.8, 3, 1); // slabije: faktor ostaje 0.5, ali traje duze
  assert.equal(mob.slowFactor, 0.5);
  assert.equal(mob.slowUntil, 3);
  stepMob(g, f, mob, 1, 0);
  assert.ok(Math.abs(mob.x - 0.5 - 0.6) < 1e-9, 'pola brzine');
  stepMob(g, f, mob, 1, 5);
  assert.ok(Math.abs(mob.x - 0.5 - 1.8) < 1e-9, 'puna brzina');
  slow(mob, 0.7, 7, 6);
  assert.equal(mob.slowFactor, 0.7, 'posle isteka novo usporavanje vazi samo');
});

test('remaining: blize bunaru = manje', () => {
  const g = fromAscii(['G....W']),
    f = flowField(g);
  const a = spawnMob(g, 'mud', 0),
    b = spawnMob(g, 'mud', 0);
  stepMob(g, f, b, 1.5, 0);
  assert.ok(remaining(b, f) < remaining(a, f));
  assert.throws(() => spawnMob(g, 'zmaj', 0), /Nepoznato/);
});
