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

// Regresija "veza je pukla" tokom duge partije: telefon salje palice do 20/s i jos magije/predmete; stari server je
// dozvoljavao tacno 20/s i posle 400 odbacenih poruka UKUPNO zatvarao vezu telefona.
test('duga partija sa palicama u pokretu i magijama: veza telefona se ne zatvara (regresija)', () => {
  const { abuseGuard } = createRequire(import.meta.url)('../rooms.cjs');
  let t = 0;
  const now = () => t;
  const oldLimiter = rateLimiter({ rate: 20, burst: 40, now });
  const guard = abuseGuard({ now });
  let oldDropped = 0,
    closed = false;
  // 30 minuta: 20 `in` poruka u sekundi + 1,5 dodatnih (magija, predmet, meta) u sekundi, sa malim rafalima
  for (let ms = 0; ms < 30 * 60_000; ms += 10) {
    t = ms;
    const msgs = (ms % 50 === 0 ? 1 : 0) + (ms % 670 === 0 ? 1 : 0) + (ms % 5000 === 0 ? 6 : 0);
    for (let k = 0; k < msgs; k++) {
      if (!oldLimiter.allow()) oldDropped++;
      if (guard.check() === 'close') closed = true;
    }
  }
  assert.ok(oldDropped > 400, `stari limiter bi prekinuo vezu (odbaceno ${oldDropped})`);
  assert.equal(closed, false, 'novi cuvar ne prekida normalnu igru');
});

test('cuvar i dalje prekida vezu koja trajno preplavljuje server', () => {
  const { abuseGuard } = createRequire(import.meta.url)('../rooms.cjs');
  let t = 0;
  const guard = abuseGuard({ now: () => t });
  let closedAt = null;
  for (let ms = 0; ms < 60_000 && closedAt === null; ms += 1) {
    t = ms;
    if (guard.check() === 'close') closedAt = ms; // 1000 poruka u sekundi
  }
  assert.ok(closedAt !== null && closedAt < 5000, `zatvoreno posle ${closedAt} ms`);
});

// --- Svet lobi: lista, privatnost, PIN, zakljucavanje ------------------------------------------------------

const PUB = { name: 'Kod Marka', mode: 'td', level: 3, public: true };

test('lista: samo javne, sa domacinom i slobodnim mestom; izlaze tacno navedena polja', () => {
  const { R } = setup();
  const a = R.open('h1'),
    b = R.open('h2');
  assert.deepEqual(R.list(), [], 'nova soba je privatna dok domacin ne kaze drugacije');
  R.setMeta(a.code, 'h1', PUB);
  R.setMeta(b.code, 'h2', { ...PUB, public: false });
  assert.deepEqual(R.list(), [
    { code: a.code, name: 'Kod Marka', mode: 'td', level: 3, players: 1, max: 8, playing: false },
  ]);
  R.join(a.code, null, 'p');
  R.setMeta(a.code, 'h1', { status: 'playing' });
  assert.deepEqual([R.list()[0].players, R.list()[0].playing], [2, true], 'i partija u toku se vidi');
  R.setMeta(a.code, 'h1', { max: 2 });
  assert.deepEqual(R.list(), [], 'puna soba se ne vidi');
  R.setMeta(a.code, 'h1', { max: 8, locked: true });
  assert.deepEqual(R.list(), [], 'zakljucana se ne vidi');
  R.setMeta(a.code, 'h1', { locked: false, pin: '1234' });
  assert.deepEqual(R.list(), [], 'soba sa PIN-om se ne vidi ni kad je oznacena kao javna');
  R.setMeta(a.code, 'h1', { pin: null });
  assert.equal(R.list().length, 1);
  R.hostGone(a.code, 'h1');
  assert.deepEqual(R.list(), [], 'bez domacina nema igre');
});

test('lista nikad ne sadrzi PIN, token ni vezu; redosled: prvo one koje cekaju', () => {
  const { R } = setup();
  const rooms = ['h1', 'h2', 'h3'].map(h => R.open(h));
  rooms.forEach((r, i) => R.setMeta(r.code, r.host, { ...PUB, name: `Soba ${i}`, status: i ? 'waiting' : 'playing' }));
  R.join(rooms[2].code, null, 'p');
  assert.deepEqual(
    R.list().map(r => r.name),
    ['Soba 2', 'Soba 1', 'Soba 0'],
  );
  assert.ok(!/tok|pin|host|conn|ip/i.test(JSON.stringify(R.list().map(Object.keys))));
  assert.equal(R.list({ limit: 2 }).length, 2);
});

test('podesavanja sobe su spoljni podatak: ime se cisti, lose vrednosti se ignorisu', () => {
  const { R } = setup();
  const r = R.open('h');
  const m = R.setMeta(r.code, 'h', {
    name: '<b>Ana</b>  i   Bora!!',
    mode: '../x',
    level: 1e9,
    public: 'da',
    pin: '12',
  });
  assert.equal(m.name, 'bAnab i Bora');
  assert.deepEqual([m.mode, m.level, m.public, m.pin], ['', 1, false, null]);
  assert.equal(R.setMeta(r.code, 'h', { name: 'x'.repeat(5000) }).name.length, 24);
  assert.equal(R.setMeta(r.code, 'h', { name: 'kurva 1' }).name, '');
  R.setMeta(r.code, 'h', { public: true });
  assert.equal(R.list()[0].name, `Soba ${r.code}`, 'ruzno ili prazno ime: podrazumevano');
});

test('PIN: trazi se, pogresan ne pusta, tacan pusta; povratak tokenom ga ne trazi', () => {
  const { R } = setup();
  const { code } = R.open('h');
  R.setMeta(code, 'h', { pin: '4821' });
  assert.deepEqual(R.join(code, null, 'a', { who: '1' }), { needPin: true });
  assert.deepEqual(R.join(code, null, 'a', { who: '1', pin: '0000' }), { needPin: true, wrong: true });
  const ok = R.join(code, null, 'a', { who: '1', pin: '4821' });
  assert.equal(ok.pid, 0);
  R.phoneGone(code, 0, 'a');
  assert.equal(R.join(code, ok.token, 'a2').resumed, true);
});

test('PIN: posle 5 promasaja adresa ceka i sa tacnim PIN-om; druga adresa ne, dok i soba ne predje granicu', () => {
  const { R, tick } = setup({ pinTries: 5, pinRoomTries: 12, pinBlockMs: 1000 });
  const { code } = R.open('h');
  R.setMeta(code, 'h', { pin: '4821' });
  const bad = who => R.join(code, null, 'x', { who, pin: '1111' });
  for (let i = 0; i < 5; i++) assert.equal(bad('zli').wrong, true);
  assert.match(R.join(code, null, 'x', { who: 'zli', pin: '4821' }).error, /Previse/);
  assert.equal(R.join(code, null, 'dobar', { who: 'dobar', pin: '4821' }).pid, 0);
  for (let i = 0; i < 7; i++) bad(`bot${i}`);
  assert.match(R.join(code, null, 'x', { who: 'novi', pin: '4821' }).error, /Previse/, 'granica za celu sobu');
  tick(1000);
  assert.equal(R.join(code, null, 'x', { who: 'zli', pin: '4821' }).pid, 1, 'posle roka moze ponovo');
});

test('zakljucana soba: niko nov, ali ko je bio unutra se vraca', () => {
  const { R } = setup();
  const { code } = R.open('h');
  const a = R.join(code, null, 'a');
  R.setMeta(code, 'h', { locked: true });
  assert.match(R.join(code, null, 'b').error, /zakljucao/);
  R.phoneGone(code, a.pid, 'a');
  assert.equal(R.join(code, a.token, 'a2').resumed, true);
});

test('domacin koji samo gleda ne zauzima mesto', () => {
  const { R } = setup();
  const { code } = R.open('h');
  R.setMeta(code, 'h', { ...PUB, max: 2, seat: false });
  assert.equal(R.list()[0].players, 0);
  assert.equal(R.join(code, null, 'a').pid, 0);
  assert.equal(R.join(code, null, 'b').pid, 1);
  assert.match(R.join(code, null, 'c').error, /puna/);
});
