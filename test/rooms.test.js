// Sobe (cista logika, preuzeta iz Adventure Pack-a): ulazak, puna soba, povratak, istek, izbacivanje, limit poruka.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { createRooms, rateLimiter, LETTERS } = createRequire(import.meta.url)('../rooms.cjs');
const setup = (opts = {}) => {
  let t = 0,
    n = 0;
  const R = createRooms({ now: () => t, token: () => `tok${++n}`, ...opts });
  return { R, tick: ms => (t += ms) };
};

test('nova soba: kod od 4 slova bez I/O, ne zavisi od velikih/malih slova', () => {
  const { R } = setup();
  const room = R.open('host');
  assert.match(room.code, /^[A-Z]{4}$/);
  assert.ok([...room.code].every(c => LETTERS.includes(c)));
  assert.equal(R.get(room.code.toLowerCase()), room);
});

test('ulazak: redom pid 0,1; nepostojeca soba; puna soba (max ukljucuje domacina)', () => {
  const { R } = setup({ maxPhones: 2 });
  const { code } = R.open('h');
  assert.equal(R.join(code, null, 'a').pid, 0);
  assert.equal(R.join(code, null, 'b').pid, 1);
  assert.match(R.join(code, null, 'c').error, /puna/);
  assert.match(R.join('ZZZZ', null, 'd').error, /ne postoji/);
  const { R: R2 } = setup();
  const r2 = R2.open('h');
  R2.setMeta(r2.code, 'h', { max: 2 });
  R2.join(r2.code, null, 'a');
  assert.match(R2.join(r2.code, null, 'b').error, /puna \(2/);
});

test('povratak igraca istim tokenom; zakasnelo zatvaranje stare veze ne brise novu', () => {
  const { R, tick } = setup();
  const { code } = R.open('h');
  const a = R.join(code, null, 'a1');
  assert.equal(R.phoneGone(code, a.pid, 'a1'), true);
  tick(20_000);
  assert.equal(R.join(code, null, 'b').pid, 1, 'novi ne uzima odsutno mesto');
  const back = R.join(code, a.token, 'a2');
  assert.deepEqual([back.pid, back.resumed], [0, true]);
  assert.equal(R.phoneGone(code, 0, 'a1'), false);
});

test('istek: odsutan telefon posle roka (duzi dok igra traje), soba bez domacina', () => {
  const { R, tick } = setup({ phoneGraceMs: 1000, phoneGameGraceMs: 3000, hostGraceMs: 500 });
  const { code } = R.open('h');
  const a = R.join(code, null, 'a');
  R.setMeta(code, 'h', { status: 'playing' });
  R.phoneGone(code, a.pid, 'a');
  tick(1500);
  assert.deepEqual(R.sweep().left, [], 'igra traje: duzi rok');
  tick(1500);
  assert.deepEqual(
    R.sweep().left.map(l => l.pid),
    [0],
  );
  R.hostGone(code, 'h');
  tick(500);
  assert.deepEqual(
    R.sweep().closed.map(r => r.code),
    [code],
  );
});

test('domacin se vraca sa tokenom sobe; pogresan token ne moze; izbacivanje je trajno za token', () => {
  const { R } = setup();
  const room = R.open('h1');
  const a = R.join(room.code, null, 'a');
  R.hostGone(room.code, 'h1');
  assert.match(R.resumeHost(room.code, 'los', 'x').error, /ne postoji/);
  assert.equal(R.resumeHost(room.code, room.hostToken, 'h2').room.host, 'h2');
  assert.ok(R.kick(room.code, a.pid));
  assert.match(R.join(room.code, a.token, 'a2').error, /izbacio/);
  assert.equal(R.setMeta(room.code, 'h1', { max: 3 }), null, 'samo trenutni domacin menja podesavanja');
});

test('limit poruka: rafal do kapaciteta, pa se puni u vremenu', () => {
  let t = 0;
  const L = rateLimiter({ rate: 10, burst: 5, now: () => t });
  assert.equal([...Array(8)].filter(() => L.allow()).length, 5);
  t += 300;
  assert.equal([...Array(5)].filter(() => L.allow()).length, 3);
});

test('ukupna granica soba: open vraca null kad je server pun', () => {
  const { R } = setup({ maxRooms: 2 });
  assert.ok(R.open('a'));
  assert.ok(R.open('b'));
  assert.equal(R.open('c'), null);
});
