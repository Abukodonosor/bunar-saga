// Partija: komande, faze, ekonomija, pravilo puta, pobeda/poraz, determinizam.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, command, tick, takeEvents, cursorInfo, RULES, isTower } from '../public/logic/game.js';
import { TOWER_TYPES } from '../public/logic/towers.js';
import { goTo, playOut } from './bot.js';

const solo = (opts = {}) => createGame({ players: [{ id: 'a', name: 'Ana' }], ...opts });

test('pocetak: faza gradnje, pocetne zelje i cistoca, kursor oko bunara', () => {
  const s = solo();
  assert.equal(s.phase, 'build');
  assert.equal(s.wishes, RULES.wishes);
  assert.equal(s.clean, RULES.clean);
  assert.equal(s.timer, RULES.firstBuildTime);
  const p = s.players.get('a');
  assert.ok(Math.abs(p.x + 0.5 - s.well.x) <= 4 && Math.abs(p.y + 0.5 - s.well.z) <= 4);
});

test('move: jedno polje, ne izlazi iz mape; los ulaz ne baca gresku', () => {
  const s = solo(),
    p = s.players.get('a');
  goTo(s, 'a', 0, 0);
  command(s, 'a', { k: 'move', dx: -1, dy: 0 });
  assert.deepEqual([p.x, p.y], [0, 0]);
  command(s, 'a', { k: 'move', dx: 5, dy: 0 });
  assert.deepEqual([p.x, p.y], [1, 0], 'samo jedan korak');
  assert.equal(command(s, 'nema', { k: 'move', dx: 1 }).reason, 'player');
  assert.equal(command(s, 'a', null).reason, 'player');
  assert.equal(command(s, 'a', { k: 'xyz' }).reason, 'unknown');
  assert.equal(command(s, 'a', { k: 'build', tower: 'top' }).reason, 'type');
});

test('build/sell: trosi zelje, menja put, prodaja u istoj fazi vraca sve, kasnije 70%', () => {
  const s = solo();
  goTo(s, 'a', 4, 8); // na putu leve kapije
  const before = s.field.dist[8 * s.grid.w];
  assert.equal(command(s, 'a', { k: 'build', tower: 'sling' }).ok, true);
  assert.equal(s.wishes, RULES.wishes - TOWER_TYPES.sling.cost);
  assert.ok(s.field.dist[8 * s.grid.w] > before, 'put je duzi');
  assert.equal(cursorInfo(s, 'a').sell, TOWER_TYPES.sling.cost);
  assert.equal(command(s, 'a', { k: 'sell' }).ok, true);
  assert.equal(s.wishes, RULES.wishes);
  assert.equal(isTower(s, 4, 8), false);
  assert.equal(command(s, 'a', { k: 'sell' }).reason, 'empty');
  command(s, 'a', { k: 'build', tower: 'catapult' });
  command(s, 'a', { k: 'go' });
  assert.equal(cursorInfo(s, 'a').sell, Math.floor(TOWER_TYPES.catapult.cost * RULES.sellRate));
});

test('kula sagradjena tokom talasa ne vraca 100% u sledecoj fazi gradnje (regresija)', () => {
  const s = solo();
  command(s, 'a', { k: 'go' });
  goTo(s, 'a', 4, 6);
  assert.equal(command(s, 'a', { k: 'build', tower: 'catapult' }).ok, true);
  for (let k = 0; k < 60 * 120 && s.phase === 'wave'; k++) {
    tick(s, 1 / 60);
    for (const m of s.mobs) m.hp = 0;
  }
  assert.equal(s.phase, 'build');
  assert.equal(cursorInfo(s, 'a').sell, Math.floor(TOWER_TYPES.catapult.cost * RULES.sellRate));
});

test('build: nema dovoljno zelja; zauzeto; kapija; zatvaranje puta', () => {
  const s = solo();
  s.wishes = 5;
  assert.equal(command(s, 'a', { k: 'build', tower: 'sling' }).reason, 'wishes');
  s.wishes = 999;
  goTo(s, 'a', 11, 0);
  assert.equal(command(s, 'a', { k: 'build', tower: 'sling' }).reason, 'reserved');
  // ogradi gornju kapiju (11,0): levo i desno su slobodni, ispod (11,1) - treca kula zatvara
  goTo(s, 'a', 10, 0);
  assert.equal(command(s, 'a', { k: 'build', tower: 'sling' }).ok, true);
  assert.equal(command(s, 'a', { k: 'build', tower: 'sling' }).reason, 'occupied');
  goTo(s, 'a', 12, 0);
  assert.equal(command(s, 'a', { k: 'build', tower: 'sling' }).ok, true);
  goTo(s, 'a', 11, 1);
  assert.equal(command(s, 'a', { k: 'build', tower: 'sling' }).reason, 'blocks');
  assert.equal(cursorInfo(s, 'a').can.sling, false);
});

test('faze: odbrojavanje pokrece talas, go ranije, talas se zavrsi bonusom, pa opet gradnja', () => {
  const s = solo();
  for (let k = 0; k < (RULES.firstBuildTime + 0.1) * 60; k++) tick(s, 1 / 60);
  assert.equal(s.phase, 'wave');
  assert.equal(s.wave, 1);
  const s2 = solo();
  assert.equal(command(s2, 'a', { k: 'go' }).ok, true);
  assert.equal(s2.phase, 'wave');
  assert.equal(command(s2, 'a', { k: 'go' }).reason, 'phase');
  // ubij sve cim se pojave: talas se zavrsava, dolazi bonus
  const w0 = s2.wishes;
  for (let k = 0; k < 60 * 60 && s2.phase === 'wave'; k++) {
    tick(s2, 1 / 60);
    for (const m of s2.mobs) m.hp = 0;
  }
  assert.equal(s2.phase, 'build');
  assert.equal(s2.timer, RULES.buildTime);
  const ev = takeEvents(s2);
  assert.ok(ev.some(e => e.e === 'cleared'));
  assert.ok(ev.some(e => e.e === 'kill'));
  assert.ok(s2.wishes > w0);
  assert.deepEqual(takeEvents(s2), [], 'dogadjaji se uzimaju jednom');
});

test('gradnja tokom talasa je dozvoljena, ali ne na polju cudovista', () => {
  const s = solo();
  command(s, 'a', { k: 'go' });
  for (let k = 0; k < 120; k++) tick(s, 1 / 60);
  const m = s.mobs.find(x => !x.fly);
  const { x, y } = { x: m.at % s.grid.w, y: Math.floor(m.at / s.grid.w) };
  goTo(s, 'a', x, y);
  assert.equal(command(s, 'a', { k: 'build', tower: 'sling' }).reason, 'mob');
});

test('bez kula se gubi; zemaljska cudovista nikad ne stoje u kuli', () => {
  const s = playOut(solo(), { bot: false });
  assert.equal(s.phase, 'lost');
  assert.ok(s.stats.leaks > 0);
});

test('bot sa jednostavnom strategijom pobedjuje svih 10 talasa', () => {
  const s = playOut(solo({ seed: 7 }));
  assert.equal(s.phase, 'won', `izgubio u talasu ${s.wave}, cistoca ${s.clean}, kule ${s.towers.length}`);
  assert.ok(s.clean > 0);
});

test('bot pobedjuje i sa 2 i 4 igraca (zajednicke zelje rastu sa brojem igraca)', () => {
  for (const n of [2, 4]) {
    const players = Array.from({ length: n }, (_, i) => ({ id: i ? `p${i}` : 'a' }));
    const s = playOut(createGame({ players }));
    assert.equal(s.phase, 'won', `${n} igraca: izgubio u talasu ${s.wave}`);
    assert.equal(s.wishes >= 0, true);
  }
});

test('determinizam: isti ulaz daje isto stanje', () => {
  const sum = s => ({ phase: s.phase, wave: s.wave, clean: s.clean, wishes: s.wishes, stats: s.stats, t: s.time });
  assert.deepEqual(sum(playOut(solo({ seed: 3 }))), sum(playOut(solo({ seed: 3 }))));
});

test('poraz zaustavlja igru; komande posle kraja ne prolaze (osim kretanja)', () => {
  const s = solo();
  s.clean = 1;
  command(s, 'a', { k: 'go' });
  for (let k = 0; k < 60 * 120 && s.phase === 'wave'; k++) tick(s, 1 / 60);
  assert.equal(s.phase, 'lost');
  assert.equal(command(s, 'a', { k: 'build', tower: 'sling' }).reason, 'phase');
  const t = s.time;
  tick(s, 1);
  assert.equal(s.time, t);
});
