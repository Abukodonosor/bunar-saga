// Nove poruke telefona (buy sa kulom, recall, choose, repair, upgrade), njihov put do simulacije (route) i nova
// polja pogleda (shops, quick, recall, choice, gates, towers, job) kroz phone-view i telefonov parser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePhoneMsg, parseView } from '../public/engine/net/protocol.js';
import { route } from '../public/siege/route.js';
import { parseViewExt } from '../public/phone/view-ext.js';
import { toPhoneView } from '../public/siege/phone-view.js';
import { siegeCommand, viewFor } from '../public/engine/sim/siege.js';
import { giveXp, xpToNext } from '../public/engine/sim/heroes.js';
import { makeSiege, place, run, content } from './helpers/world.js';

const P = d => parsePhoneMsg(d, { bounds: { w: 100, h: 74 } });

test('parsePhoneMsg: buy sa kulom, recall, choose, repair, upgrade', () => {
  assert.deepEqual(P({ k: 'buy', item: 'mac', shop: 'prodavnica-oruzje' }), {
    k: 'buy',
    item: 'mac',
    shop: 'prodavnica-oruzje',
  });
  assert.deepEqual(P({ k: 'buy', item: 'mac' }), { k: 'buy', item: 'mac' });
  assert.deepEqual(P({ k: 'buy', item: 'mac', shop: null }), { k: 'buy', item: 'mac' });
  assert.deepEqual(P({ k: 'recall', x: 5, evil: 1 }), { k: 'recall' });
  assert.deepEqual(P({ k: 'choose', option: 2 }), { k: 'choose', option: 2 });
  assert.deepEqual(P({ k: 'choose', option: 'ostrica' }), { k: 'choose', option: 'ostrica' });
  assert.deepEqual(P({ k: 'repair', gate: 'kapija-zapad' }), { k: 'repair', gate: 'kapija-zapad' });
  assert.deepEqual(P({ k: 'repair', tower: 'kula-1' }), { k: 'repair', tower: 'kula-1' });
  assert.deepEqual(P({ k: 'upgrade', tower: 'kula-1' }), { k: 'upgrade', tower: 'kula-1' });
});

test('parsePhoneMsg: zlonamerni oblici se odbacuju', () => {
  for (const bad of [
    { k: 'buy', item: 'mac', shop: '__proto__' },
    { k: 'buy', item: 'mac', shop: 'x'.repeat(40) },
    { k: 'buy', item: 'mac', shop: { id: 1 } },
    { k: 'buy', item: 'mac', shop: '../etc' },
    { k: 'choose', option: -1 },
    { k: 'choose', option: 4 },
    { k: 'choose', option: 1.5 },
    { k: 'choose', option: 'constructor' },
    { k: 'choose' },
    { k: 'repair' },
    { k: 'repair', gate: 'a', tower: 'b' }, // tacno jedno
    { k: 'repair', gate: 'toString' },
    { k: 'repair', tower: ['kula-1'] },
    { k: 'upgrade' },
    { k: 'upgrade', gate: 'kapija-zapad' },
    { k: 'upgrade', tower: 'hasOwnProperty' },
  ])
    assert.equal(P(bad), null, JSON.stringify(bad));
  const r = P({ k: 'recall' });
  assert.notEqual(r, P({ k: 'recall' }), 'uvek nov objekat');
});

test('route: nove poruke postaju komande koje simulacija razume', () => {
  assert.deepEqual(route(P({ k: 'buy', item: 'mac', shop: 's1' })).cmd, { kind: 'buy', item: 'mac', shop: 's1' });
  assert.deepEqual(route(P({ k: 'buy', item: 'mac' })).cmd, { kind: 'buy', item: 'mac' });
  assert.deepEqual(route(P({ k: 'recall' })).cmd, { kind: 'recall' });
  assert.deepEqual(route(P({ k: 'choose', option: 1 })).cmd, { kind: 'choose', option: 1 });
  assert.deepEqual(route(P({ k: 'repair', gate: 'g' })).cmd, { kind: 'repair', gate: 'g' });
  assert.deepEqual(route(P({ k: 'repair', tower: 't' })).cmd, { kind: 'repair', tower: 't' });
  assert.deepEqual(route(P({ k: 'upgrade', tower: 't' })).cmd, { kind: 'upgrade', tower: 't' });
  const s = makeSiege({ v3: true, quiet: true });
  for (const m of [
    { k: 'buy', item: 'mac', shop: 'prodavnica-oruzje' },
    { k: 'recall' },
    { k: 'choose', option: 0 },
    { k: 'repair', gate: 'kapija-zapad' },
    { k: 'repair', tower: 'kula-1' },
    { k: 'upgrade', tower: 'kula-1' },
  ]) {
    const r = siegeCommand(s, 'p1', route(P(m)).cmd);
    assert.notEqual(r.reason, 'badCommand', m.k);
    assert.notEqual(r.reason, 'unknown', m.k);
  }
});

test('pogled: kule-prodavnice, brza mesta, povratak, izbor, kapije i kule prolaze telefonov parser', () => {
  const s = makeSiege({ v3: true, quiet: true });
  const h = s.players.p1;
  h.gold = 3000;
  const sh = s.shops.find(x => x.kind === 'oruzje');
  place(h, sh.x, sh.z);
  siegeCommand(s, 'p1', { kind: 'buy', item: 'mac', shop: sh.id });
  const nap = s.shops.find(x => x.kind === 'napici');
  place(h, nap.x, nap.z);
  siegeCommand(s, 'p1', { kind: 'buy', item: 'napitak', shop: nap.id });
  place(h, sh.x, sh.z);
  giveXp(s, h, xpToNext(s, 1));
  run(s, 0.1);
  const g = s.gates[0];
  g.hp = g.maxHp / 2;
  const pv = toPhoneView(viewFor(s, 'p1'), { content, mapW: s.w, mapH: s.h });
  const v = parseView(JSON.parse(JSON.stringify(pv)));
  assert.equal(v.shops.length, 1);
  assert.equal(v.shops[0].id, sh.id);
  assert.equal(v.shops[0].name, 'Kovačnica');
  const rec = v.shops[0].items.find(i => i.id === 'junacki-mac');
  assert.equal(rec.name, 'Junački mač');
  assert.deepEqual(
    rec.from.map(p => [p.name, p.have]),
    [
      ['Mač', true],
      ['Prsten brzine', false],
    ],
  );
  assert.ok(rec.stats.some(st => st.k === 'dmg'));
  assert.deepEqual(v.quick, [1]);
  assert.equal(v.recall.state, 'ready');
  assert.equal(v.recall.can, true);
  assert.equal(v.choice.lvl, 2);
  assert.equal(v.choice.opts.length, 3);
  assert.equal(v.gates.length, 2);
  assert.equal(v.gates[0].hp, 0.5);
  assert.equal(v.gates[0].repair, 120);
  assert.equal(v.towers.length, 4);
  assert.equal(v.towers[0].upgrade, 400);
  assert.equal(v.towers[0].lvl, 1);
  assert.equal(v.job, null);
  // ekran telefona cita ISTU poruku: ranije je trazio druga imena polja, pa se izbor nivoa, hladjenje povratka i
  // cena popravke u pravoj igri nikad nisu videli
  siegeCommand(s, 'p1', { kind: 'recall' });
  const e = parseViewExt(toPhoneView(viewFor(s, 'p1'), { content, mapW: s.w, mapH: s.h }));
  assert.equal(e.choice.level, 2);
  assert.equal(e.choice.options.length, 3);
  assert.ok(e.recall.chan > 0 && e.recall.cdMax > 0);
  assert.equal(e.gates[0].cost, 120);
  assert.equal(e.towers[0].upgradeCost, 400);
});

test('parseView: losa nova polja daju bezbedne podrazumevane vrednosti', () => {
  const v = parseView({
    k: 'view',
    inv: [{ id: 'napitak', n: 2, use: true }],
    shops: [{ id: '__proto__' }, { id: 'ok', items: [{ id: 'mac', cost: -5, from: [{ id: 'constructor' }, 'x'] }] }],
    quick: [0, 0, 3, -1, 'x', 99],
    recall: { state: 'hack', t: 1e9 },
    choice: { opts: [] },
    gates: [{ id: 'g', hp: 7, repair: 'free' }, null],
    towers: 'nope',
    job: { id: 5 },
  });
  assert.equal(v.shops.length, 1);
  assert.equal(v.shops[0].items[0].cost, 0);
  assert.deepEqual(v.shops[0].items[0].from, []);
  assert.deepEqual(v.quick, [0], 'samo mesta gde ima predmeta, bez duplikata');
  assert.equal(v.recall.state, 'cooldown');
  assert.equal(v.recall.t, 999);
  assert.equal(v.choice, null);
  assert.deepEqual(v.gates, [
    { id: 'g', hp: 1, broken: false, lvl: 0, near: false, busy: false, repair: null, upgrade: null },
  ]);
  assert.deepEqual(v.towers, []);
  assert.equal(v.job, null);
  const empty = parseView({ k: 'view' });
  assert.deepEqual([empty.shops, empty.quick, empty.gates, empty.towers], [[], [], [], []]);
  assert.equal(empty.recall, null);
});
