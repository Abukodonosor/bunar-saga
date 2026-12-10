// Poruke telefon <-> domacin: validacija spoljnih podataka, kod sobe, QR adresa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePhoneMsg, parseHostMsg, parseRoomCode } from '../public/logic/net.js';
import { joinUrl } from '../public/net/qrlink.js';

test('parseRoomCode: kod ili link sa QR-a', () => {
  assert.equal(parseRoomCode('abcd'), 'ABCD');
  assert.equal(parseRoomCode(' http://10.0.0.2:8080/pad/?room=xyzw '), 'XYZW');
  assert.equal(parseRoomCode('abc'), null);
  assert.equal(parseRoomCode('?room=ABCDE'), null);
  assert.equal(parseRoomCode(null), null);
});

test('parsePhoneMsg: ispravne poruke prolaze ocisceno', () => {
  assert.deepEqual(parsePhoneMsg({ k: 'move', dx: 5, dy: 1 }), { k: 'move', dx: 1, dy: 0 }, 'jedna osa');
  assert.deepEqual(parsePhoneMsg({ k: 'move', dx: 0, dy: -3 }), { k: 'move', dx: 0, dy: -1 });
  assert.deepEqual(parsePhoneMsg({ k: 'build', tower: 'frost' }), { k: 'build', tower: 'frost' });
  assert.deepEqual(parsePhoneMsg({ k: 'name', v: '<i>Ana</i>' }), { k: 'name', v: 'iAnai' });
  assert.deepEqual(parsePhoneMsg({ k: 'ready', v: 'yes' }), { k: 'ready', v: false });
  assert.deepEqual(parsePhoneMsg({ k: 'char', i: 2 }), { k: 'char', i: 2 });
  assert.deepEqual(parsePhoneMsg({ k: 'go', extra: 1 }), { k: 'go' });
});

test('parsePhoneMsg: lose poruke su null', () => {
  for (const bad of [
    null,
    'go',
    5,
    {},
    { k: 'move', dx: 0, dy: 0 },
    { k: 'move', dx: 'x' },
    { k: 'build', tower: 'laser' },
    { k: 'build', tower: '__proto__' },
    { k: 'char', i: 99 },
    { k: 'char', i: 1.5 },
    { k: 'eval' },
  ])
    assert.equal(parsePhoneMsg(bad), null, JSON.stringify(bad));
});

test('parseHostMsg: granice i podrazumevane vrednosti', () => {
  const s = parseHostMsg({
    k: 'state',
    phase: 'hack',
    wishes: -5,
    clean: 300,
    can: { sling: true, catapult: 1 },
    tower: 'x',
    msg: 7,
  });
  assert.equal(s.phase, 'lobby');
  assert.equal(s.wishes, 0);
  assert.equal(s.clean, 0);
  assert.deepEqual(s.can, { sling: true, catapult: false, frost: false });
  assert.equal(s.tower, null);
  assert.equal(s.msg, '');
  assert.deepEqual(parseHostMsg({ k: 'slot', n: 3, color: 2 }), { k: 'slot', n: 3, color: 2 });
  assert.equal(parseHostMsg({ k: 'nope' }), null);
});

test('joinUrl: localhost -> LAN IP sa portom iz browsera; proxy host; javna adresa ostaje', () => {
  assert.equal(
    joinUrl({ origin: 'http://localhost:8080', info: { ip: '192.168.1.5' }, room: 'ABCD' }),
    'http://192.168.1.5:8080/pad/?room=ABCD',
  );
  assert.equal(
    joinUrl({ origin: 'http://127.0.0.1:5566', info: { forwarded: { host: 'td.example', proto: 'https' } } }),
    'https://td.example/pad/',
  );
  assert.equal(
    joinUrl({ origin: 'https://td.example', info: { ip: '10.0.0.1' }, room: 'WXYZ' }),
    'https://td.example/pad/?room=WXYZ',
  );
});
