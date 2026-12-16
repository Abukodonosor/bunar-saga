// Sledeci ulaz (kapija) u TD-u: strana sveta, tekst najave, izbor iz stanja usklađen sa spawnom, dogadjaj otvaranja
// (bljesak i zvuk) i oznake za mini-mapu (veliki ekran i telefon).
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTd, run } from './helpers/td.js';
import { viewFor, takeEvents } from '../public/engine/sim/siege.js';
import { nextGates } from '../public/engine/sim/td.js';
import { mapMarkers } from '../public/engine/sim/view.js';
import { sideOf, sideShort, gateText } from '../public/logic/sides.js';
import { sfxForEvent } from '../public/audio/sfx.js';

test('strana sveta: sever je gore (manje z), osam strana', () => {
  const c = 50;
  const at = (dx, dz) => sideOf(c + dx, c + dz, c, c);
  assert.deepEqual(
    [at(0, -10), at(10, -10), at(10, 0), at(10, 10), at(0, 10), at(-10, 10), at(-10, 0), at(-10, -10)],
    [0, 1, 2, 3, 4, 5, 6, 7],
  );
  assert.deepEqual(
    [0, 2, 4, 6].map(i => sideShort(i)),
    ['S', 'I', 'J', 'Z'],
  );
  assert.deepEqual(
    [0, 2, 4, 6].map(i => sideShort(i, 'en')),
    ['N', 'E', 'S', 'W'],
  );
});

test('tekst najave: jedna ili vise kapija, sa odbrojavanjem ili posle talasa', () => {
  assert.equal(gateText('sr', 3, [0], 19.2), 'Talas 3: otvara se SEVERNA kapija za 20 s');
  assert.equal(gateText('sr', 7, [0, 4]), 'Talas 7: otvaraju se SEVERNA i JUŽNA kapije');
  assert.equal(gateText('sr', 1, [0, 4, 2], 44), 'Talas 1: otvaraju se SEVERNA, JUŽNA i ISTOČNA kapije za 44 s');
  assert.equal(gateText('en', 3, [6], 5), 'Wave 3: the WEST gate opens in 5 s');
  assert.equal(gateText('en', 7, [2, 4]), 'Wave 7: the EAST and SOUTH gates open');
});

test('sledeci ulaz iz stanja: isti kao staze koje zaista pocnu da salju cudovista, uz bljesak i zvuk', () => {
  const s = makeTd({ n: 4, seed: 3 });
  let nx = nextGates(s);
  assert.equal(nx.n, 1);
  assert.ok(nx.t > 0, 'odbrojavanje pred prvim talasom');
  const first = nx.lanes.map(l => l.id).sort();
  assert.deepEqual(
    first,
    s.td.lanes
      .filter(L => L.from === 1)
      .map(L => L.lane.id)
      .sort(),
  );
  // talas 1 pocinje: otvaraju se tacno te staze
  s.td.t = 0;
  const ev = run(s, 0.2);
  const opened = ev
    .filter(e => e.kind === 'gate')
    .map(e => e.lane)
    .sort();
  assert.deepEqual(opened, first);
  assert.equal(sfxForEvent({ e: 'gate' }), 'wave', 'rog kao za talas');
  assert.ok(s.td.lanes.filter(L => first.includes(L.lane.id)).every(L => L.queue.length > 0 || L.from === 1));
  // za vreme talasa: sledeci je najblizi kasniji, bez odbrojavanja
  nx = nextGates(s);
  const later = s.td.lanes.filter(L => L.from > 1);
  assert.equal(nx.n, Math.min(...later.map(L => L.from)));
  assert.equal(nx.t, null);
  assert.ok(nx.lanes.every(l => s.td.lanes.find(L => L.lane.id === l.id).from === nx.n));
  // pogled i mini-mapa: svi otvoreni i sledeci, sledeci oznaceni, sa stranom
  const mk = mapMarkers(s);
  assert.ok(mk.tdIn.filter(p => p.next).length === nx.lanes.length);
  assert.ok(mk.tdIn.every(p => Number.isInteger(p.side)));
  const ins = viewFor(s, 'p1').minimap.ins;
  assert.equal(ins.filter(p => p[2] >= 8).length, nx.lanes.length, 'telefon: sledeci imaju oznaku');
  assert.deepEqual(viewFor(s, 'p1').td.next, nx);
});

test('kad su svi ulazi otvoreni nema najave; isto seme daje isti redosled', () => {
  const s = makeTd({ n: 1 });
  s.td.wave = Math.max(...s.td.lanes.map(L => L.from));
  assert.equal(nextGates(s), null);
  const a = makeTd({ n: 8, seed: 5 }),
    b = makeTd({ n: 8, seed: 5 });
  assert.deepEqual(nextGates(a), nextGates(b));
  takeEvents(a);
});
