// Protokol hero siege: ispravne poruke prolaze ociscene, lose (i zlonamerne) su null, view uvek ima pun oblik.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parsePhoneMsg,
  parseView,
  q05,
  quantStick,
  quantAim,
  quantPoint,
  unquantPoint,
  packPoints,
  newerSeq,
  safeId,
  QMAX,
  LIMITS,
} from '../public/engine/net/protocol.js';
import { mockView, MOCK_STATES } from '../public/dev/pad-mock.js';

const B = { bounds: { w: 96, h: 96 } };

test('q05 i quantStick: koraci od 0,05, duzina najvise 1, bez -0', () => {
  assert.equal(q05(0.123), 0.1);
  assert.equal(q05(0.126), 0.15);
  assert.equal(q05(-0.01), 0);
  assert.ok(!Object.is(q05(-0.01), -0));
  assert.equal(q05(7), 1);
  assert.equal(q05(NaN), 0);
  assert.equal(q05('0.5'), 0);
  assert.deepEqual(quantStick(3, 4), [0.6, 0.8]);
  assert.deepEqual(quantStick(Math.SQRT1_2, Math.SQRT1_2), [0.7, 0.7]);
  assert.deepEqual(quantStick(Infinity, 0), [0, 0]);
  assert.deepEqual(quantAim(0.01, 0), null);
  assert.deepEqual(quantAim(0, -5), [0, -1]);
});

test('mini-mapa: kvantizacija tacaka i nazad', () => {
  assert.deepEqual(quantPoint(48, 0, 96, 96), [128, 0]);
  assert.deepEqual(quantPoint(-5, 500, 96, 96), [0, QMAX]);
  const [x, z] = unquantPoint(128, 255, 96, 96);
  assert.ok(Math.abs(x - 48) < 0.5 && z === 96);
  assert.deepEqual(packPoints([{ x: 0, z: 96 }, { x: NaN, z: 1 }, null, { x: 96, z: 0 }], 96, 96), [0, 255, 255, 0]);
  assert.equal(
    packPoints(
      Array.from({ length: 5000 }, () => ({ x: 1, z: 1 })),
      96,
      96,
    ).length,
    LIMITS.points * 2,
  );
});

test('in: ocisceno, kvantizovano, desna palica opciona', () => {
  assert.deepEqual(parsePhoneMsg({ k: 'in', mx: 0.33, my: -0.71, seq: 7 }), { k: 'in', mx: 0.35, my: -0.7, seq: 7 });
  assert.deepEqual(parsePhoneMsg({ k: 'in', mx: 0, my: 0, ax: 3, ay: 0, seq: 1 }), {
    k: 'in',
    mx: 0,
    my: 0,
    seq: 1,
    ax: 1,
    ay: 0,
  });
  assert.deepEqual(parsePhoneMsg({ k: 'in', mx: 50, my: 0 }), { k: 'in', mx: 1, my: 0, seq: 0 }, 'duzina 1');
  const noAim = parsePhoneMsg({ k: 'in', mx: 0, my: 0, ax: NaN, ay: 1, seq: -1 });
  assert.deepEqual(noAim, { k: 'in', mx: 0, my: 0, seq: 0 });
  assert.equal(parsePhoneMsg({ k: 'in', mx: '1', my: 0 }), null);
  assert.equal(parsePhoneMsg({ k: 'in', mx: NaN, my: 0 }), null);
  assert.equal(parsePhoneMsg({ k: 'in' }), null);
});

test('newerSeq: novije prolazi, staro ne, osvezen telefon (od 0) prolazi', () => {
  assert.ok(newerSeq(5, null));
  assert.ok(newerSeq(6, 5));
  assert.ok(!newerSeq(5, 5));
  assert.ok(!newerSeq(4, 5));
  assert.ok(newerSeq(1, 50000));
});

test('target: id, otkljucavanje, tap sa mini-mape u granicama mape', () => {
  assert.deepEqual(parsePhoneMsg({ k: 'target', id: 42 }), { k: 'target', id: 42 });
  assert.deepEqual(parsePhoneMsg({ k: 'target', id: 'e17' }), { k: 'target', id: 'e17' });
  assert.deepEqual(parsePhoneMsg({ k: 'target', id: null }), { k: 'target', id: null });
  assert.deepEqual(parsePhoneMsg({ k: 'target', tap: { x: 10.123, z: 95 } }, B), {
    k: 'target',
    tap: { x: 10.12, z: 95 },
  });
  for (const bad of [
    { k: 'target', tap: { x: 10, z: 10 } }, // bez granica (opts)
    { k: 'target', tap: { x: -1, z: 10 }, b: B },
    { k: 'target', tap: { x: 97, z: 10 }, b: B },
    { k: 'target', tap: { x: NaN, z: 10 }, b: B },
    { k: 'target', tap: [1, 2], b: B },
    { k: 'target', id: -1 },
    { k: 'target', id: 1.5 },
    { k: 'target', id: '__proto__' },
    { k: 'target', id: 'x'.repeat(33) },
    { k: 'target' },
  ])
    assert.equal(parsePhoneMsg(bad, bad.b), null, JSON.stringify(bad));
});

test('cast, item, buy, vote, pick, ready, hello', () => {
  assert.deepEqual(parsePhoneMsg({ k: 'cast', slot: 3 }), { k: 'cast', slot: 3 });
  assert.deepEqual(parsePhoneMsg({ k: 'cast', slot: 0, ax: 0, ay: 2 }), { k: 'cast', slot: 0, ax: 0, ay: 1 });
  assert.deepEqual(parsePhoneMsg({ k: 'item', slot: 5, act: 'sell' }), { k: 'item', slot: 5, act: 'sell' });
  assert.deepEqual(parsePhoneMsg({ k: 'buy', item: 'knjiga-snage' }), { k: 'buy', item: 'knjiga-snage' });
  assert.deepEqual(parsePhoneMsg({ k: 'vote', option: 2 }), { k: 'vote', option: 2 });
  assert.deepEqual(parsePhoneMsg({ k: 'vote', option: 'brze-noge' }), { k: 'vote', option: 'brze-noge' });
  assert.deepEqual(parsePhoneMsg({ k: 'pick', hero: 'marko' }), { k: 'pick', hero: 'marko' });
  assert.deepEqual(parsePhoneMsg({ k: 'ready', v: 'yes' }), { k: 'ready', v: false });
  assert.deepEqual(parsePhoneMsg({ k: 'hello', name: '<b>Ana</b>' }), { k: 'hello', name: 'bAnab' });
  assert.deepEqual(parsePhoneMsg({ k: 'hello', name: 'Đorđe Čolić!' }), { k: 'hello', name: 'Đorđe Čolić' });
  assert.deepEqual(parsePhoneMsg({ k: 'hello' }), { k: 'hello', name: '' });
});

test('lose i zlonamerne poruke telefona su null', () => {
  const huge = 'a'.repeat(100000);
  for (const bad of [
    null,
    undefined,
    'cast',
    7,
    [],
    {},
    { k: 'nepoznato' },
    { k: ['cast'] },
    { k: 'cast', slot: 4 },
    { k: 'cast', slot: -1 },
    { k: 'cast', slot: '1' },
    { k: 'cast', slot: 1.5 },
    { k: 'item', slot: 6, act: 'use' },
    { k: 'item', slot: 0, act: 'drop' },
    { k: 'item', slot: 0 },
    { k: 'buy', item: huge },
    { k: 'buy', item: '' },
    { k: 'buy', item: 'constructor' },
    { k: 'buy', item: '__proto__' },
    { k: 'buy', item: 'a b' },
    { k: 'buy', item: { toString: () => 'x' } },
    { k: 'vote', option: 9 },
    { k: 'vote', option: null },
    { k: 'pick', hero: 'toString' },
    JSON.parse('{"k":"buy","__proto__":{"item":"mac"}}'),
  ])
    assert.equal(parsePhoneMsg(bad, B), null, JSON.stringify(bad)?.slice(0, 80));
});

test('parsePhoneMsg ne vraca ulazni objekat i ne prenosi visak polja', () => {
  const d = { k: 'cast', slot: 1, evil: 'x', __proto__: { polluted: true } };
  const r = parsePhoneMsg(d);
  assert.notEqual(r, d);
  assert.deepEqual(Object.keys(r), ['k', 'slot']);
  assert.equal({}.polluted, undefined);
});

test('parseView: prazan view daje pun bezbedan oblik', () => {
  const v = parseView({ k: 'view' });
  assert.equal(v.phase, 'wait');
  assert.equal(v.inv.length, 6);
  assert.ok(v.inv.every(x => x === null));
  assert.equal(v.abil.length, 4);
  assert.deepEqual(v.map.en, []);
  assert.equal(v.map.me, null);
  assert.equal(v.target, null);
  assert.equal(v.vote, null);
  assert.equal(v.shop.near, false);
  assert.equal(v.hero.maxHp, 1);
  assert.equal(parseView(null), null);
  assert.equal(parseView({ k: 'state' }), null);
});

test('parseView: brojevi u granicama, nizovi seceni, stringovi skraceni', () => {
  const v = parseView({
    k: 'view',
    phase: 'evil',
    color: 'red;background:url(x)',
    hero: { hp: 1e12, maxHp: 100, xp: -5, xpMax: NaN, lvl: Infinity, gold: '9999', name: 'x'.repeat(500) },
    heroes: Array.from({ length: 10000 }, (_, i) => ({ id: `h${i}`, name: 'Junak' })),
    inv: [{ id: 'mac', name: 'Mač', stats: { dmg: 12, __proto__: 5, 'bad key': 3, hp: NaN }, sell: -3 }, 'x', null, 5],
    shop: { near: 'yes', items: Array.from({ length: 1000 }, () => ({ id: 'k', cost: 1e20 })) },
    map: { w: 96, h: 96, en: Array.from({ length: 1e5 }, () => 300), me: [10, -10, 99], al: 'nope' },
    abil: [{ cd: 50, cdMax: 10, lvl: 3, name: 'Grom' }],
    vote: { opts: [{ id: 'a', name: 'A' }], left: -1, mine: 5, counts: [1e9] },
    msg: 'a\u0000b'.repeat(100),
  });
  assert.equal(v.phase, 'wait');
  assert.equal(v.color, '#ffd23f');
  assert.equal(v.hero.hp, 100);
  assert.equal(v.hero.xp, 0);
  assert.equal(v.hero.lvl, 1, 'Infinity -> podrazumevano');
  assert.equal(v.hero.gold, 0);
  assert.equal(v.hero.name.length, LIMITS.name);
  assert.equal(v.heroes.length, LIMITS.heroes);
  assert.deepEqual(v.inv[0].stats, [{ k: 'dmg', v: 12 }]);
  assert.equal(v.inv[0].sell, 0);
  assert.deepEqual(v.inv.slice(1), [null, null, null, null, null]);
  assert.equal(v.shop.near, false);
  assert.equal(v.shop.items.length, LIMITS.shop);
  assert.equal(v.shop.items[0].cost, 1e7);
  assert.equal(v.map.en.length, LIMITS.points * 2);
  assert.ok(v.map.en.every(n => n === QMAX));
  assert.deepEqual(v.map.me, [10, 0]);
  assert.deepEqual(v.map.al, []);
  assert.equal(v.abil[0].cd, 10);
  assert.equal(v.abil[1].name, '');
  assert.equal(v.vote.mine, null);
  assert.equal(v.vote.left, 0);
  assert.deepEqual(v.vote.counts, [8]);
  assert.ok(!v.msg.includes('\u0000') && v.msg.length <= LIMITS.msg);
});

test('parseView: napitak mora da pokazuje na pun slot', () => {
  assert.equal(parseView({ k: 'view', potion: 2 }).potion, null);
  assert.equal(parseView({ k: 'view', potion: 0, inv: [{ id: 'napitak', use: true, n: 3 }] }).potion, 0);
});

test('safeId: kratak ASCII bez imena iz prototipa', () => {
  assert.equal(safeId('marko-kraljevic'), 'marko-kraljevic');
  assert.equal(safeId('hasOwnProperty'), null);
  assert.equal(safeId('a/b'), null);
  assert.equal(safeId(5), null);
});

test('mock view-ovi za dev stranicu prolaze parser bez gubitka', () => {
  for (const s of MOCK_STATES) {
    const raw = mockView(s);
    const v = parseView(raw);
    assert.ok(v, s);
    assert.equal(v.phase, raw.phase, s);
    assert.equal(v.inv.filter(Boolean).length, (raw.inv ?? []).filter(Boolean).length, s);
    assert.equal(v.map.en.length, (raw.map?.en ?? []).length, s);
  }
});
