// Borba: automatsko ciljanje, desna palica, zakljucana meta (i otkljucavanje kad padne), komande bez bacanja gresaka.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siegeInput, siegeCommand } from '../public/engine/sim/siege.js';
import { makeSiege, run, place, dummy } from './helpers/world.js';

// Perun gadja izdaleka i nema cleave, pa se jasno vidi koga je pogodio.
function setup() {
  const s = makeSiege({ heroes: ['perun'], quiet: true });
  const h = place(s.players.p1, 32, 20);
  const near = dummy(s, 32, 16); // gore, 4 polja
  const far = dummy(s, 32, 25.5); // dole, 5.5 polja
  return { s, h, near, far };
}
const hurt = e => e.maxHp - e.hp;

test('automatski napad gadja najblizeg neprijatelja u dometu', () => {
  const { s, near, far } = setup();
  run(s, 2);
  assert.ok(hurt(near) > 0);
  assert.equal(hurt(far), 0);
});

test('desna palica: napad u smeru nisana (najblizi u kupi), ne najblizi uopste', () => {
  const { s, near, far } = setup();
  siegeInput(s, 'p1', { mx: 0, my: 0, ax: 0, ay: 1 });
  run(s, 2);
  assert.ok(hurt(far) > 0);
  assert.equal(hurt(near), 0);
});

test('zakljucana meta se napada dok ne padne, pa se vraca automatsko ciljanje', () => {
  const { s, h, near, far } = setup();
  assert.deepEqual(siegeCommand(s, 'p1', { kind: 'target', id: far.id }), { ok: true });
  run(s, 2);
  assert.ok(hurt(far) > 0);
  assert.equal(hurt(near), 0);
  assert.equal(h.target, far.id);
  far.hp = 1; // sledeci pogodak je obara
  run(s, 2);
  assert.ok(far.dead);
  assert.equal(h.target, null, 'meta se otkljucava kad padne');
  run(s, 2);
  assert.ok(hurt(near) > 0, 'automatsko ciljanje se vratilo');
});

test('desna palica preuzima: zakljucana meta se otkljucava', () => {
  const { s, h, far } = setup();
  siegeCommand(s, 'p1', { kind: 'target', id: far.id });
  siegeInput(s, 'p1', { mx: 0, my: 0, ax: 1, ay: 0 });
  run(s, 0.1);
  assert.equal(h.target, null);
});

test('zakljucana meta van dometa: junak bez leve palice prilazi i napada', () => {
  const { s, h } = setup();
  const away = dummy(s, 32, 30);
  siegeCommand(s, 'p1', { kind: 'target', id: away.id });
  const z0 = h.z;
  run(s, 3);
  assert.ok(h.z > z0 + 1, 'krenuo ka meti');
  assert.ok(hurt(away) > 0);
});

test('targetAt: tap na mini-mapi zakljucava najblizeg neprijatelja tacki', () => {
  const { s, h, far } = setup();
  run(s, 0.1);
  const r = siegeCommand(s, 'p1', { kind: 'targetAt', x: 33, z: 26 });
  assert.equal(r.ok, true);
  assert.equal(h.target, far.id);
  assert.equal(siegeCommand(s, 'p1', { kind: 'targetAt', x: 5, z: 50 }).reason, 'noTarget');
  assert.equal(siegeCommand(s, 'p1', { kind: 'target', id: null }).ok, true);
  assert.equal(h.target, null);
});

test('kretanje levom palicom dok junak napada', () => {
  const { s, h, near } = setup();
  siegeInput(s, 'p1', { mx: 0.3, my: 0 });
  const x0 = h.x;
  run(s, 1.5);
  assert.ok(h.x > x0 + 0.5, 'pomerio se');
  assert.ok(hurt(near) > 0, 'i napadao');
  assert.equal(h.anim === 'walk' || h.anim === 'attack', true);
});

test('nisan bez neprijatelja: strela leti pravo (projektil bez mete)', () => {
  const s = makeSiege({ heroes: ['perun'], quiet: true });
  place(s.players.p1, 32, 20);
  siegeInput(s, 'p1', { mx: 0, my: 0, ax: 1, ay: 0 });
  run(s, 0.1);
  assert.equal(s.projectiles.length, 1);
  assert.equal(s.projectiles[0].target, null);
});

test('melee junak (Marko) cepa: udarac pogadja i susede mete', () => {
  const s = makeSiege({ heroes: ['marko'], quiet: true });
  place(s.players.p1, 32, 20);
  const a = dummy(s, 32, 21.3),
    b = dummy(s, 32.8, 22);
  run(s, 1.2);
  assert.ok(hurt(a) > 0 && hurt(b) > 0);
});

test('lose komande vracaju { ok: false, reason } i nikad ne bacaju gresku', () => {
  const s = makeSiege({ heroes: ['perun'], quiet: true });
  const bad = [
    null,
    undefined,
    42,
    'cast',
    {},
    { kind: 'cast' },
    { kind: 'cast', slot: 9 },
    { kind: 'cast', slot: '1' },
    { kind: 'target', id: 99999 },
    { kind: 'targetAt', x: 'a', z: 1 },
    { kind: 'buy', item: 'nema-toga' },
    { kind: 'buy', item: { toString: 1 } },
    { kind: 'item', slot: 7, act: 'use' },
    { kind: 'item', slot: 0, act: 'jedi' },
    { kind: 'vote', option: 2 },
    { kind: 'ples' },
  ];
  for (const c of bad) {
    const r = siegeCommand(s, 'p1', c);
    assert.equal(r.ok, false, JSON.stringify(c));
    assert.equal(typeof r.reason, 'string');
  }
  assert.equal(siegeCommand(s, 'nepoznat', { kind: 'cast', slot: 0 }).reason, 'noPlayer');
  assert.equal(siegeInput(s, 'p1', { mx: NaN, my: Infinity, ax: 'x' }).ok, true);
  assert.deepEqual(s.players.p1.input, { mx: 0, my: 0, ax: undefined, ay: undefined });
  assert.equal(siegeInput(s, 'p1', null).ok, false);
});
