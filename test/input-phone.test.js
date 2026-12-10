// Telefon: ciste pomocne funkcije (tekst statova, kupovina, mini-mapa) i prevodi sr/en.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  statLines,
  shopBlock,
  invFull,
  cdFrac,
  fmtSec,
  mapRect,
  qToPx,
  tapToWorld,
  nearestIndex,
} from '../public/phone/logic.js';
import { parseView, parsePhoneMsg } from '../public/engine/net/protocol.js';
import { mockView } from '../public/dev/pad-mock.js';
import sr from '../public/engine/input/lang-sr.js';
import en from '../public/engine/input/lang-en.js';

const t = k => sr[k] ?? k;

test('sr i en imaju iste kljuceve, bez praznih tekstova', () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(sr).sort());
  for (const d of [sr, en]) assert.ok(Object.values(d).every(v => typeof v === 'string' && v.length));
});

test('statLines: citljiv tekst, nepoznat stat ostaje sa kljucem', () => {
  assert.deepEqual(
    statLines(
      [
        { k: 'dmg', v: 12 },
        { k: 'armor', v: -2 },
        { k: 'novoNesto', v: 3 },
      ],
      t,
    ),
    ['+12 napad', '-2 oklop', '+3 novoNesto'],
  );
  assert.deepEqual(statLines(undefined, t), []);
});

test('shopBlock: daleko, nema zlata, puna torba (knjige i napici i dalje mogu)', () => {
  const v = parseView(mockView('full'));
  const byId = id => v.shop.items.find(i => i.id === id);
  assert.ok(invFull(v.inv));
  assert.equal(shopBlock(byId('mac'), v), 'full');
  assert.equal(shopBlock(byId('knjiga-snage'), v), null, 'knjiga ne zauzima mesto');
  assert.equal(shopBlock(byId('napitak'), v), null, 'napitak se slaze u postojece mesto');
  const play = parseView(mockView('play'));
  assert.equal(shopBlock(play.shop.items[0], play), 'far');
  const shop = parseView(mockView('shop'));
  assert.equal(
    shopBlock(
      shop.shop.items.find(i => i.id === 'knjiga-brzine'),
      shop,
    ),
    'poor',
  );
  assert.equal(
    shopBlock(
      shop.shop.items.find(i => i.id === 'mac'),
      shop,
    ),
    null,
  );
  assert.equal(shopBlock({ id: 'x', cost: 1, can: false }, shop), 'poor', 'domacin kaze ne');
});

test('cdFrac i fmtSec', () => {
  assert.equal(cdFrac({ cd: 3, cdMax: 12 }), 0.25);
  assert.equal(cdFrac({ cd: 0, cdMax: 0 }), 0);
  assert.equal(fmtSec(7.42), '7.5');
  assert.equal(fmtSec(12.1), '13');
});

test('mini-mapa: tap -> tacka u svetu koja prolazi parser domacina', () => {
  const r = mapRect(200, 150, 96, 96); // kvadratna mapa u sirem platnu: centrirana
  assert.deepEqual(r, { x0: 25, y0: 0, dw: 150, dh: 150 });
  assert.equal(tapToWorld(10, 10, r, 96, 96), null, 'van mape');
  const p = tapToWorld(100, 75, r, 96, 96);
  assert.deepEqual(p, { x: 48, z: 48 });
  assert.ok(parsePhoneMsg({ k: 'target', tap: p }, { bounds: { w: 96, h: 96 } }));
  assert.deepEqual(qToPx(255, 0, r), [175, 0]);
  assert.equal(nearestIndex([10, 10, 100, 100, 50, 50], 60, 55), 2);
  assert.equal(nearestIndex([10, 10], 200, 200, 40), -1);
  assert.equal(nearestIndex([], 0, 0), -1);
});
