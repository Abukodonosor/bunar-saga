// Auto (junak igra sam): telefon salje { k: 'auto', v }, domacin javlja stanje u view.auto.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePhoneMsg, parseView } from '../public/engine/net/protocol.js';

test('auto poruka: samo pravi boolean, nov objekat bez visak polja', () => {
  assert.deepEqual(parsePhoneMsg({ k: 'auto', v: true, x: 1 }), { k: 'auto', v: true });
  assert.deepEqual(parsePhoneMsg({ k: 'auto', v: false }), { k: 'auto', v: false });
  for (const v of [1, 0, 'true', null, undefined, [true], {}]) assert.equal(parsePhoneMsg({ k: 'auto', v }), null);
});

test('view.auto: true samo kad domacin tako kaze; bez polja (stari domacin) je false', () => {
  assert.equal(parseView({ k: 'view', auto: true }).auto, true);
  assert.equal(parseView({ k: 'view' }).auto, false);
  for (const auto of [1, 'true', {}, null]) assert.equal(parseView({ k: 'view', auto }).auto, false);
});
