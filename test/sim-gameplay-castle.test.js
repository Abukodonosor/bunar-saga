// Zamak (ENGINE 7.10, PLAN 12): kapije zaustavljaju neprijatelje i padaju, junaci prolaze, popravka i podizanje,
// nase kule gadjaju, imaju zivot, popravljaju se i unapredjuju.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siegeCommand, siegeInput, viewFor } from '../public/engine/sim/siege.js';
import { hitDefense, ENEMY_MASK } from '../public/engine/sim/castle.js';
import { damage } from '../public/engine/sim/units.js';
import { makeSiege, place, run, spawn, content } from './helpers/world.js';

const gate = (s, i = 0) => s.gates[i];
const noTowers = s => s.towers.forEach(t => ((t.broken = true), (t.hp = 0))); // da kule ne ubijaju test jedinice

test('kapije i kule nastaju iz mape; ziva kapija je blok za neprijatelje u nav-u', () => {
  const s = makeSiege({ v3: true, quiet: true });
  assert.equal(s.gates.length, 2);
  assert.equal(s.towers.length, 4);
  const g = gate(s);
  assert.equal(g.kind, 'gate');
  assert.equal(g.hp, g.maxHp);
  assert.equal(s.nav.blocks.get(g.id).mask, ENEMY_MASK);
  assert.equal(s.towers[0].level, 1);
  assert.equal(s.towers[0].model, 'kula-odbrana-1');
});

test('neprijatelj stane pred zivu kapiju i rusi je; srusena kapija ga pusta do bunara', () => {
  const s = makeSiege({ v3: true, quiet: true });
  noTowers(s);
  s.well.dmg = 0;
  place(s.players.p1, 80, 50); // junak daleko (u areni), da ga neprijatelj ne juri
  const g = gate(s);
  const e = spawn(s, 'oklopni-div', g.x, g.z - 4);
  e.hp = e.maxHp = 1e7;
  const evs = run(s, 6);
  assert.ok(e.z < g.z, 'nije prosao kroz kapiju');
  assert.ok(g.hp < g.maxHp, 'kapija prima udarce');
  assert.ok(evs.some(x => x.e === 'gate' && x.phase === 'hit' && x.id === g.id));
  // srusi kapiju
  hitDefense(s, g, 1e9, e);
  assert.equal(g.broken, true);
  assert.ok(!s.nav.blocks.has(g.id), 'blok skinut');
  const w0 = s.well.hp;
  run(s, 30);
  assert.ok(e.z > g.z + 3, 'prosao kroz srusenu kapiju');
  assert.ok(s.well.hp < w0, 'stigao do bunara');
});

test('junaci prolaze kroz zivu kapiju', () => {
  const s = makeSiege({ v3: true, quiet: true });
  const g = gate(s);
  const h = place(s.players.p1, g.x, g.z + 4);
  siegeInput(s, 'p1', { mx: 0, my: -1 });
  run(s, 3);
  assert.ok(h.z < g.z - 2, `junak je izasao kroz kapiju (z=${h.z})`);
  assert.equal(g.broken, false);
});

test('popravka: zlato, zivot raste postepeno, prekida je steta; bez stete nema popravke', () => {
  const s = makeSiege({ v3: true, quiet: true });
  const g = gate(s);
  const h = place(s.players.p1, g.x, g.z + 2);
  assert.equal(siegeCommand(s, 'p1', { kind: 'repair', gate: g.id }).reason, 'fullHp');
  g.hp = g.maxHp * 0.2;
  const v = viewFor(s, 'p1').gates.find(x => x.id === g.id);
  assert.equal(v.near, true);
  assert.equal(v.repairCost, 120);
  h.gold = 50;
  assert.equal(siegeCommand(s, 'p1', { kind: 'repair', gate: g.id }).reason, 'noGold');
  h.gold = 500;
  place(h, g.x, g.z + 10);
  assert.equal(siegeCommand(s, 'p1', { kind: 'repair', gate: g.id }).reason, 'farFromDefense');
  place(h, g.x, g.z + 2);
  assert.equal(siegeCommand(s, 'p1', { kind: 'repair', gate: g.id }).ok, true);
  assert.equal(h.gold, 380);
  run(s, 2);
  const mid = g.hp;
  assert.ok(mid > g.maxHp * 0.25 && mid < g.maxHp * 0.6, 'postepeno');
  const evs = run(s, 2.2);
  assert.ok(evs.some(x => x.e === 'gate' && x.phase === 'repaired'));
  assert.ok(Math.abs(g.hp / g.maxHp - 0.8) < 0.02, `${g.hp / g.maxHp}`);
  // prekid stetom
  g.hp = g.maxHp * 0.2;
  siegeCommand(s, 'p1', { kind: 'repair', gate: g.id });
  run(s, 1);
  damage(s, null, h, 30);
  const evs2 = run(s, 0.1);
  assert.ok(evs2.some(x => x.e === 'gate' && x.phase === 'cancel'));
  const after = g.hp;
  run(s, 2);
  assert.equal(g.hp, after, 'prekinuto: vise ne raste');
});

test('srusena kapija se podize samo kad u blizini nema neprijatelja', () => {
  const s = makeSiege({ v3: true, quiet: true });
  noTowers(s);
  const g = gate(s);
  hitDefense(s, g, 1e9, null);
  const h = place(s.players.p1, g.x, g.z + 2);
  h.gold = 1000;
  assert.equal(viewFor(s, 'p1').gates[0].repairCost, 300);
  const e = spawn(s, 'drekavac', g.x + 3, g.z - 2);
  e.speed = 0;
  e.dmg = 0;
  assert.equal(siegeCommand(s, 'p1', { kind: 'repair', gate: g.id }).reason, 'enemiesNear');
  e.dead = true;
  run(s, 0.1);
  assert.equal(siegeCommand(s, 'p1', { kind: 'repair', gate: g.id }).ok, true);
  assert.equal(h.gold, 700);
  const evs = run(s, 6.2);
  assert.ok(evs.some(x => x.e === 'gate' && x.phase === 'repaired'));
  assert.equal(g.broken, false);
  assert.ok(s.nav.blocks.has(g.id), 'blok vracen');
  assert.ok(Math.abs(g.hp / g.maxHp - 0.5) < 0.01);
});

test('nase kule gadjaju neprijatelje, primaju udarce, unapredjuju se do 3. nivoa', () => {
  const s = makeSiege({ v3: true, quiet: true });
  const t = s.towers[0];
  const e = spawn(s, 'drekavac', t.x, t.z - 4);
  e.speed = 0;
  e.dmg = 0;
  const hp0 = e.hp;
  run(s, 2);
  assert.ok(e.dead || e.hp < hp0, 'kula puca');
  // unapredjenje
  const h = place(s.players.p1, t.x, t.z + 1.5);
  const v = viewFor(s, 'p1').towers.find(x => x.id === t.id);
  assert.equal(v.near, true);
  assert.equal(v.upgradeCost, 400);
  h.gold = 2000;
  const r1 = t.range,
    d1 = t.dmg;
  assert.equal(siegeCommand(s, 'p1', { kind: 'upgrade', tower: t.id }).ok, true);
  assert.equal(t.level, 2);
  assert.equal(t.model, 'kula-odbrana-2');
  assert.ok(t.range > r1 && t.dmg > d1);
  assert.equal(siegeCommand(s, 'p1', { kind: 'upgrade', tower: t.id }).ok, true);
  assert.equal(siegeCommand(s, 'p1', { kind: 'upgrade', tower: t.id }).reason, 'maxLevel');
  assert.equal(h.gold, 2000 - 400 - 900);
  // steta i popravka kule
  hitDefense(s, t, t.maxHp * 0.5, null);
  assert.equal(siegeCommand(s, 'p1', { kind: 'repair', tower: t.id }).ok, true);
  run(s, 4.2);
  assert.ok(t.hp > t.maxHp * 0.9);
  hitDefense(s, t, 1e9, null);
  assert.equal(t.broken, true);
  assert.equal(siegeCommand(s, 'p1', { kind: 'upgrade', tower: t.id }).reason, 'broken');
});

test('mnozioci: zivot kapija i cena popravke', () => {
  const mode = { ...content.mode('opsada'), modifiers: [{ id: 'tesko', mult: { gateHp: 0.75, repairCost: 1.5 } }] };
  const hard = makeSiege({ v3: true, quiet: true, mode, modifiers: ['tesko'] });
  const normal = makeSiege({ v3: true, quiet: true });
  assert.ok(Math.abs(hard.gates[0].maxHp - normal.gates[0].maxHp * 0.75) < 1e-6);
  hard.gates[0].hp = 1;
  const v = viewFor(hard, 'p1').gates[0];
  assert.equal(v.repairCost, Math.round(120 * 1.5));
});
const normal = makeSiege({ v3: true, quiet: true });
assert.ok(Math.abs(hard.gates[0].maxHp - normal.gates[0].maxHp * 0.75) < 1e-6);
hard.gates[0].hp = 1;
const v = viewFor(hard, 'p1').gates[0];
assert.equal(v.repairCost, Math.round(120 * 1.5));
