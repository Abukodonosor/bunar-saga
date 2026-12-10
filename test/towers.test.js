// Kule: domet, ciljanje "prvog", cooldown, splash samo po zemlji, ledeni izvor usporava.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fromAscii, flowField } from '../public/logic/grid.js';
import { spawnMob, stepMob } from '../public/logic/mobs.js';
import { createTower, pickTarget, updateTowers, updateShots, TOWER_TYPES } from '../public/logic/towers.js';

const world = rows => {
  const g = fromAscii(rows);
  return { g, field: flowField(g), towers: [], mobs: [], shots: [], time: 0, nextId: 100 };
};
const mobAt = (s, type, x, y, id) => {
  const m = spawnMob(s.g, type, y * s.g.w + x, { id, well: { x: 9.5, z: 0.5 } });
  s.mobs.push(m);
  return m;
};
const sim = (s, seconds, dt = 1 / 60) => {
  for (let k = 0; k < seconds / dt; k++) {
    s.time += dt;
    updateTowers(s, dt);
    updateShots(s, dt);
  }
};

test('pickTarget: samo u dometu; bira onog najblizeg bunaru', () => {
  const s = world(['G.........W', '...........']);
  const t = createTower('sling', 4, 1);
  const far = mobAt(s, 'mud', 0, 0, 1),
    a = mobAt(s, 'mud', 3, 0, 2),
    b = mobAt(s, 'mud', 6, 0, 3);
  assert.equal(pickTarget(t, [far], s.field), null, 'van dometa');
  assert.equal(pickTarget(t, [a, b, far], s.field), b);
});

test('pracka: steta po pogotku, cooldown ogranicava brzinu, gadja i letace', () => {
  const s = world(['G.........W', '...........']);
  s.towers.push(createTower('sling', 4, 1, 1));
  const m = mobAt(s, 'armor', 5, 0, 1);
  m.hp = 1000;
  sim(s, 2.0);
  const type = TOWER_TYPES.sling,
    lost = 1000 - m.hp;
  assert.equal(lost % type.dmg, 0, 'cela steta po pogotku');
  assert.ok(
    lost / type.dmg >= Math.floor(2.0 / type.cooldown) - 1 && lost / type.dmg <= Math.ceil(2.0 / type.cooldown),
  );
  const s2 = world(['G.........W', '...........']);
  s2.towers.push(createTower('sling', 4, 1, 1));
  const f = mobAt(s2, 'soot', 4, 0, 1);
  sim(s2, 0.5);
  assert.ok(f.hp < f.maxHp, 'letac pogodjen');
});

test('kamenomet: splash pogadja sve zemaljske u krugu, letace ne, i ne gadja letace', () => {
  const s = world(['G.........W', '...........', '...........']);
  s.towers.push(createTower('catapult', 5, 2, 1));
  const a = mobAt(s, 'armor', 5, 0, 1),
    b = mobAt(s, 'armor', 6, 0, 2),
    fly = mobAt(s, 'soot', 5, 0, 3);
  fly.x = a.x;
  fly.z = a.z;
  sim(s, 0.8);
  assert.ok(a.hp < a.maxHp && b.hp < b.maxHp, 'oba zemaljska pogodjena');
  assert.equal(fly.hp, fly.maxHp, 'letac netaknut');
  const s2 = world(['G.........W', '...........']);
  s2.towers.push(createTower('catapult', 5, 1, 1));
  mobAt(s2, 'soot', 5, 0, 1);
  sim(s2, 2);
  assert.equal(s2.shots.length, 0);
  assert.equal(s2.mobs[0].hp, s2.mobs[0].maxHp);
});

test('ledeni izvor: puls usporava sve u dometu, i zemaljske i letace', () => {
  const s = world(['G.........W', '...........']);
  s.towers.push(createTower('frost', 4, 1, 1));
  const a = mobAt(s, 'mud', 4, 0, 1),
    f = mobAt(s, 'soot', 5, 0, 2),
    out = mobAt(s, 'mud', 0, 0, 3);
  sim(s, 0.1);
  for (const m of [a, f]) {
    assert.equal(m.slowFactor, TOWER_TYPES.frost.slow);
    assert.equal(m.hp, m.maxHp - TOWER_TYPES.frost.dmg);
  }
  assert.equal(out.slowUntil, 0);
  // usporen ide sporije
  const fast = spawnMob(s.g, 'mud', 0),
    slowed = spawnMob(s.g, 'mud', 0);
  slowed.slowUntil = 99;
  slowed.slowFactor = 0.5;
  for (let k = 0; k < 60; k++) (stepMob(s.g, s.field, fast, 1 / 60, 0), stepMob(s.g, s.field, slowed, 1 / 60, 0));
  assert.ok(slowed.x < fast.x);
});

test('projektil bez mete pada na poslednje mesto i ne pravi gresku', () => {
  const s = world(['G.........W', '...........']);
  s.towers.push(createTower('sling', 4, 1, 1));
  const m = mobAt(s, 'mud', 6, 0, 1);
  updateTowers(s, 1 / 60);
  assert.equal(s.shots.length, 1);
  s.mobs.length = 0; // meta nestala
  sim(s, 1);
  assert.equal(s.shots.length, 0);
  assert.equal(m.hp, m.maxHp);
});
