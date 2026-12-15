// Kolona akcija igraca za racunarom (siege/action-col.js): redosled T G E F R, gradnja samo u TD-u, brojaci i paznja
// (neiskorisceni poeni, zlata za kulu, ima sta da se kupi), otvoreno stanje, povratak na hladjenju.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTd, buildAt, spots } from './helpers/td.js';
import { viewFor } from '../public/engine/sim/siege.js';
import { actionModel, ACTION_KEYS } from '../public/siege/action-col.js';

const ids = m => m.map(r => r.id);
const row = (m, id) => m.find(r => r.id === id);

test('TD: T G E F R jedna ispod druge, sa slovom tastera i natpisom', () => {
  const s = makeTd({ n: 1, gold: 1000 });
  const m = actionModel(viewFor(s, 'p1'));
  assert.deepEqual(ids(m), ['talents', 'build', 'shop', 'inv', 'recall']);
  assert.deepEqual(
    m.map(r => r.key),
    ['T', 'G', 'E', 'F', 'R'],
  );
  assert.equal(row(m, 'build').title, 'Gradnja (G)');
  assert.equal(actionModel(viewFor(s, 'p1'), {}, 'en').find(r => r.id === 'build').title, 'Build (G)');
  assert.deepEqual(ACTION_KEYS, { talents: 'T', build: 'G', shop: 'E', inv: 'F', recall: 'R' });
});

test('gradnja: broj kula/ogranicenje, tacka samo kad ima zlata za neku kulu i traka nije otvorena', () => {
  const s = makeTd({ n: 1, gold: 1000 });
  buildAt(s, 'p1', 'strelara', spots(s)[0]);
  let v = viewFor(s, 'p1');
  let b = row(actionModel(v), 'build');
  assert.equal(b.count, `1/${v.td.cap}`);
  assert.equal(b.attn, true);
  assert.equal(row(actionModel(v, { build: true }), 'build').attn, false, 'otvorena traka: bez tacke');
  assert.equal(row(actionModel(v, { build: true }), 'build').on, true);
  s.players.p1.gold = 0;
  v = viewFor(s, 'p1');
  b = row(actionModel(v), 'build');
  assert.equal(b.attn, false, 'bez zlata nema tacke');
});

test('opsada: nema ikone gradnje (nema zabune), ostale ostaju', () => {
  const s = makeTd({ n: 1 });
  const v = { ...viewFor(s, 'p1'), td: null };
  assert.deepEqual(ids(actionModel(v)), ['talents', 'shop', 'inv', 'recall']);
  assert.deepEqual(actionModel(null), [], 'racunar ne igra: kolone nema');
});

test('talenti, prodavnica, torba i povratak: brojaci i paznja', () => {
  const s = makeTd({ n: 1, gold: 1000 });
  const v = viewFor(s, 'p1');
  const tal = { ...v, talents: { ...v.talents, points: 2, can: [0, 1] } };
  assert.deepEqual([row(actionModel(tal), 'talents').count, row(actionModel(tal), 'talents').attn], ['2', true]);
  const none = { ...v, talents: { ...v.talents, points: 0, can: [] } };
  assert.deepEqual([row(actionModel(none), 'talents').count, row(actionModel(none), 'talents').attn], ['', false]);
  // prodavnica: tacka samo blizu kule-prodavnice i kad ima sta da se kupi
  const near = { ...v, shop: { inReach: true, items: [{ canAfford: true }] } };
  assert.equal(row(actionModel(near), 'shop').attn, true);
  assert.equal(
    row(actionModel({ ...v, shop: { inReach: false, items: [{ canAfford: true }] }, shops: [] }), 'shop').attn,
    false,
  );
  assert.equal(
    row(actionModel({ ...near, shop: { inReach: true, items: [{ canAfford: false }] } }), 'shop').attn,
    false,
  );
  // torba: zauzeto / ukupno
  const inv = { ...v, inventory: [{ id: 'a' }, null, { id: 'b' }, null, null, null] };
  assert.equal(row(actionModel(inv), 'inv').count, '2/6');
  // povratak: na hladjenju ugasen, sa sekundama
  const rc = { ...v, recall: { state: 'cooldown', t: 12.3, max: 30, can: false } };
  assert.deepEqual([row(actionModel(rc), 'recall').off, row(actionModel(rc), 'recall').count], [true, '13']);
  assert.equal(row(actionModel({ ...v, recall: null }), 'recall'), undefined, 'mod bez povratka');
});
