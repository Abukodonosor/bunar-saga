// Nadimci (pravila preuzeta iz Adventure Pack-a): ciscenje, duzina, ruzne reci, jedinstvena imena.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanName,
  isValidName,
  uniqueNames,
  cleanNick,
  freeNick,
  cleanRoomName,
  cleanPin,
  NAME_MAX,
} from '../public/logic/names.js';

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

test('nadimak: 2-16 znakova; zauzet u sobi dobija broj i ostaje u granici', () => {
  assert.deepEqual([cleanNick('A'), cleanNick('Bo'), cleanNick(' <i>'), cleanNick(null)], ['', 'Bo', '', '']);
  assert.equal(freeNick('Ana', ['Bora']), 'Ana');
  assert.equal(freeNick('ana', ['Ana', 'Ana 2']), 'ana 3');
  const long = 'x'.repeat(16);
  assert.equal(freeNick(long, [long]), `${'x'.repeat(14)} 2`);
  assert.equal(freeNick('', ['', '']), '');
});

test('ime sobe do 24 znaka, isti filter; PIN je 4-8 cifara', () => {
  assert.equal(cleanRoomName('  Kod <Đoke>  '), 'Kod Đoke');
  assert.equal(cleanRoomName('y'.repeat(99)).length, 24);
  assert.equal(cleanRoomName('Sranje d.o.o'), '');
  assert.deepEqual(['1234', '12345678', '123', '123456789', '12a4', 1234].map(cleanPin), [
    '1234',
    '12345678',
    null,
    null,
    null,
    null,
  ]);
});
