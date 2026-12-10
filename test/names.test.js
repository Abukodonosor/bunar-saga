// Nadimci (pravila preuzeta iz Adventure Pack-a): ciscenje, duzina, ruzne reci, jedinstvena imena.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, isValidName, uniqueNames, NAME_MAX } from '../public/logic/names.js';

test('cleanName: bez HTML-a i znakova, do NAME_MAX, ruzno ime postaje prazno', () => {
  assert.equal(cleanName('<b>Ana</b>'), 'bAnab');
  assert.equal(cleanName('  Đorđe   Ćirić  '), 'Đorđe Ćirić');
  assert.equal(cleanName('x'.repeat(30)).length, NAME_MAX);
  assert.equal(cleanName('f u c k'), '');
  assert.equal(cleanName(null), '');
  assert.equal(isValidName('Ana'), true);
  assert.equal(isValidName('<b>'), false);
  assert.equal(isValidName(5), false);
});

test('uniqueNames: isti dobijaju broj, prazni ostaju prazni', () => {
  assert.deepEqual(uniqueNames(['Ana', 'ana', '', 'Bo', 'Ana']), ['Ana', 'ana 2', '', 'Bo', 'Ana 3']);
});
