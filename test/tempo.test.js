// Tempo (engine/sim/tempo.js): jedna konstanta ubrzava celu simulaciju u oba moda, a korak ostaje isti.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TEMPO, realSec } from '../public/engine/sim/tempo.js';
import { DT, STEP, siegeTick, siegeCommand, viewFor } from '../public/engine/sim/siege.js';
import { makeSiege, dummy } from './helpers/world.js';

test('tempo je 1,25 i sekunda sata je TEMPO sekundi igre', () => {
  assert.equal(TEMPO, 1.25);
  const s = makeSiege({ quiet: true });
  for (let i = 0; i < 600; i++) siegeTick(s, 1 / 60); // 10 s pravog vremena pri 60 fps
  assert.ok(Math.abs(s.t - 10 * TEMPO) <= 2 * DT, `s.t ${s.t}`);
  assert.ok(Math.abs(realSec(s.t) - 10) <= 2 * DT);
});

test('siegeTick(s, STEP) je tacno jedan korak, i posle mnogo koraka', () => {
  const s = makeSiege({ quiet: true });
  for (let i = 0; i < 3000; i++) assert.equal(siegeTick(s, STEP), 1);
  assert.equal(s.tick, 3000);
});

test('spor frejm (0,25 s) se nadoknadi ceo: tempo ne gubi vreme na 4 fps', () => {
  const s = makeSiege({ quiet: true });
  for (let i = 0; i < 40; i++) siegeTick(s, 0.25);
  assert.ok(Math.abs(s.t - 10 * TEMPO) <= 2 * DT, `s.t ${s.t}`);
});

test('hodanje i hladjenje magije: pogled pokazuje prave sekunde', () => {
  const s = makeSiege({ heroes: ['marko'], quiet: true });
  const h = s.players.p1;
  dummy(s, h.x + 1, h.z);
  assert.ok(siegeCommand(s, 'p1', { kind: 'cast', slot: 0 }).ok);
  const a = viewFor(s, 'p1').hero.abilities[0];
  assert.ok(Math.abs(a.cdMax - h.cds[0] / TEMPO) <= 0.06, `${a.cdMax} / ${h.cds[0]}`);
  const before = a.cd;
  for (let i = 0; i < 60; i++) siegeTick(s, 1 / 60); // 1 s sata
  const after = viewFor(s, 'p1').hero.abilities[0].cd;
  assert.ok(Math.abs(before - after - 1) <= 0.11, `za sekundu sata palo ${before - after}`);
});
