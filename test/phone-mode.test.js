// Prikaz telefona A/B: poruka `mode` prolazi parser samo sa 'A' ili 'B'.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePhoneMsg, VIEW_MODES } from '../public/engine/net/protocol.js';

test('mode: samo A ili B, nov objekat bez visak polja', () => {
  assert.deepEqual(VIEW_MODES, ['A', 'B']);
  assert.deepEqual(parsePhoneMsg({ k: 'mode', v: 'B', x: 1 }), { k: 'mode', v: 'B' });
  assert.deepEqual(parsePhoneMsg({ k: 'mode', v: 'A' }), { k: 'mode', v: 'A' });
  for (const v of ['b', 'C', null, 1, undefined, ['B']]) assert.equal(parsePhoneMsg({ k: 'mode', v }), null);
});
