// Lobby: ulazak telefona, izbor cuvara, spremnost, mesta i boje, povratak.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createLobby,
  joinPhone,
  leavePhone,
  setAway,
  applyLobbyMsg,
  seats,
  canStart,
  allReady,
  resetReady,
  HOST_ID,
} from '../public/logic/lobby.js';

test('telefoni dobijaju razlicite slobodne cuvare; domacin zauzima svog', () => {
  const L = createLobby();
  const a = joinPhone(L, 0),
    b = joinPhone(L, 1);
  assert.notEqual(a.ch, L.hostCh);
  assert.notEqual(a.ch, b.ch);
  assert.equal(joinPhone(L, 0), a, 'povratak istog pid-a = isto mesto');
});

test('applyLobbyMsg: ime, cuvar (ponistava spremnost), spremnost; nepoznat telefon nista', () => {
  const L = createLobby();
  joinPhone(L, 0);
  assert.equal(applyLobbyMsg(L, 0, { k: 'name', v: 'Ana' }), true);
  assert.equal(applyLobbyMsg(L, 0, { k: 'name', v: 'Ana' }), false);
  applyLobbyMsg(L, 0, { k: 'ready', v: true });
  assert.equal(allReady(L), true);
  applyLobbyMsg(L, 0, { k: 'char', i: 3 });
  assert.equal(L.phones.get(0).ready, false);
  assert.equal(applyLobbyMsg(L, 9, { k: 'ready', v: true }), false);
});

test('seats: domacin prvi (ako igra), pa telefoni po pid-u; boje redom; ista imena dobijaju broj', () => {
  const L = createLobby();
  joinPhone(L, 3);
  joinPhone(L, 1);
  applyLobbyMsg(L, 1, { k: 'name', v: 'Ana' });
  applyLobbyMsg(L, 3, { k: 'name', v: 'Ana' });
  const s = seats(L);
  assert.deepEqual(
    s.map(x => [x.id, x.color, x.name]),
    [
      [HOST_ID, 0, ''],
      ['p1', 1, 'Ana'],
      ['p3', 2, 'Ana 2'],
    ],
  );
  L.hostPlays = false;
  assert.deepEqual(
    seats(L).map(x => x.id),
    ['p1', 'p3'],
  );
});

test('start i spremnost: odsutni se ne cekaju; bez igraca nema starta', () => {
  const L = createLobby();
  L.hostPlays = false;
  assert.equal(canStart(L), false);
  assert.equal(allReady(L), false);
  joinPhone(L, 0);
  joinPhone(L, 1);
  applyLobbyMsg(L, 0, { k: 'ready', v: true });
  assert.equal(allReady(L), false);
  setAway(L, 1, true);
  assert.equal(allReady(L), true);
  resetReady(L);
  assert.equal(allReady(L), false);
  leavePhone(L, 0);
  leavePhone(L, 1);
  assert.equal(canStart(L), false);
});
