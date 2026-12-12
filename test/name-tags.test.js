// Oznaka iznad junaka posle nivoa: postoji dok ima poen koji moze da se potrosi, nestaje kad se potrosi, i nema je za
// junaka koga vodi bot. Isto stanje ide na mini-mape i na telefone i racunare u tudjoj igri.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siegeCommand, viewFor } from '../public/engine/sim/siege.js';
import { mapMarkers } from '../public/engine/sim/view.js';
import { giveXp, xpToNext } from '../public/engine/sim/heroes.js';
import { levelMark } from '../public/engine/sim/talents.js';
import { createBots, botsThink } from '../public/engine/sim/bot.js';
import { levelUps } from '../public/engine/ui/name-tags.js';
import { parseView } from '../public/engine/net/protocol.js';
import { toPhoneView } from '../public/siege/phone-view.js';
import { makeSiege, content } from './helpers/world.js';

const game = () => makeSiege({ heroes: ['ravijojla', 'marko'], quiet: true, talents: true });
const up = (s, h) => giveXp(s, h, xpToNext(s, h.level));
const take = (s, node) => siegeCommand(s, 'p1', { kind: 'talent', node });

test('oznaka: broj poena, raste sa nivoom, nestaje kad se potrose; u partiji bez stabla je nema', () => {
  const s = game(),
    h = s.players.p1;
  assert.equal(levelMark(h), 1, 'i prva magija ceka izbor');
  take(s, 'magija-1');
  assert.equal(levelMark(h), 0);
  up(s, h);
  up(s, h);
  assert.ok(s.events.some(e => e.e === 'levelup' && e.level === 3));
  assert.equal(levelMark(h), 2);
  take(s, 'magija-2');
  assert.equal(levelMark(h), 1);
  take(s, 'magija-1-rang-1');
  assert.equal(levelMark(h), 0);
  assert.equal(levelMark(makeSiege({ quiet: true }).players.p1), 0);
});

test('bot i Auto trose sami: nema oznake, a posle razmisljanja nema ni poena', () => {
  const s = game(),
    h = s.players.p1;
  up(s, h);
  assert.equal(levelMark(h, { auto: true }), 0);
  botsThink(s, createBots(s, ['p1']));
  assert.equal(levelMark(h), 0);
});

test('oznaku vide svi: mini-mapa velikog ekrana i pogled drugog igraca (natpisi i zvezdica na mapi)', () => {
  const s = game();
  take(s, 'magija-1');
  siegeCommand(s, 'p2', { kind: 'talent', node: 'magija-1' });
  up(s, s.players.p1);
  assert.deepEqual(
    mapMarkers(s).heroes.map(h => h.mark),
    [1, 0],
  );
  const team = s.heroes.map(h => [h.id, h.pid === 'p1' ? 'Ana' : '', h.color, h.level, levelMark(h)]);
  const raw = toPhoneView(viewFor(s, 'p2'), { content, phase: 'play', mapW: s.w, mapH: s.h, team });
  const v = parseView(JSON.parse(JSON.stringify(raw)));
  assert.deepEqual(v.team[0], { id: s.players.p1.id, name: 'Ana', color: '#ff0000', level: 2, mark: 1 });
  assert.equal(v.team[1].mark, 0);
  assert.equal(v.map.mk.length, 2, 'jedna zvezdica na mini-mapi telefona');
  const bad = parseView({ k: 'view', team: [['x', 'A'], [5, '<b>', 'crvena', 1e9, -4], 7] }).team;
  assert.deepEqual(bad, [{ id: 5, name: 'b', color: '#ffffff', level: 99, mark: 0 }]);
});

test('„LEVEL N!" samo pri porastu: ne na pocetku, ne pri ponovnom ulasku, dva nivoa odjednom = poslednji', () => {
  const prev = new Map();
  assert.deepEqual(levelUps(prev, [{ id: 1, level: 5 }]), []);
  assert.deepEqual(
    levelUps(prev, [
      { id: 1, level: 5 },
      { id: 2, level: 3 },
    ]),
    [],
  );
  assert.deepEqual(
    levelUps(prev, [
      { id: 1, level: 7 },
      { id: 2, level: 3 },
    ]),
    [{ id: 1, level: 7 }],
  );
});

test('glasanje pokazuje ko je glasao za sta', () => {
  const s = makeSiege({ heroes: ['marko', 'perun'], quiet: true });
  s.dir.wishT = 0;
  s.acc = 0;
  s.vote = { options: s.mode.wishes.pool.slice(0, 3).map(w => w.id), votes: { p2: 1 }, skip: {}, t: 10, dur: 15 };
  const raw = toPhoneView(viewFor(s, 'p1'), { content, mapW: s.w, mapH: s.h, nameOf: id => ({ p2: 'Bora' })[id] });
  assert.deepEqual(parseView(JSON.parse(JSON.stringify(raw))).vote.by, [[], ['Bora'], []]);
});
