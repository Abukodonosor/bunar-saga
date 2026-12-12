// Dim-test servera: staticki fajlovi, zastita putanje, /qr, i relej domacin <-> telefon preko WebSocket-a.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { start } = require('../server.cjs');
const WebSocket = require('ws');

const open = url =>
  new Promise((resolve, reject) => {
    const ws = new WebSocket(url),
      inbox = [],
      waiters = [];
    ws.on('message', m => {
      const d = JSON.parse(m);
      const w = waiters.findIndex(x => x.pred(d));
      if (w >= 0) waiters.splice(w, 1)[0].resolve(d);
      else inbox.push(d);
    });
    ws.next = (pred = () => true) =>
      new Promise(res => {
        const i = inbox.findIndex(pred);
        if (i >= 0) return res(inbox.splice(i, 1)[0]);
        waiters.push({ pred, resolve: res });
      });
    ws.send2 = o => ws.send(JSON.stringify(o));
    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });

test('server: staticki fajlovi, 404 van public/, /qr svg, relej poruka', async () => {
  const { port, stop } = await start(0);
  const base = `http://127.0.0.1:${port}`;
  try {
    const host = await fetch(`${base}/siege/`);
    assert.equal(host.status, 200);
    assert.match(await host.text(), /<canvas/);
    assert.match(await (await fetch(`${base}/host/`)).text(), /\/siege\//, '/host/ vodi na novu igru');
    assert.equal((await fetch(`${base}/host`, { redirect: 'manual' })).status, 301);
    assert.equal((await fetch(`${base}/..%2fpackage.json`)).status, 404);
    assert.equal((await fetch(`${base}/%E0%A4%A`)).status, 400);
    const qr = await fetch(`${base}/qr?u=${encodeURIComponent('http://x/pad/?room=ABCD')}`);
    assert.match(await qr.text(), /<svg/);
    assert.equal((await (await fetch(`${base}/health`)).json()).ok, true);

    const h = await open(`ws://127.0.0.1:${port}/ws?role=host`);
    const { code } = await h.next(m => m.t === 'room');
    const p = await open(`ws://127.0.0.1:${port}/ws?role=phone&room=${code}`);
    const hello = await p.next(m => m.t === 'hello');
    assert.equal(hello.pid, 0);
    assert.equal((await h.next(m => m.t === 'join')).pid, 0);
    p.send2({ k: 'build', tower: 'sling' });
    assert.deepEqual(await h.next(m => m.t === 'from'), { t: 'from', pid: 0, data: { k: 'build', tower: 'sling' } });
    p.send2({ k: 'name', v: '<b>x</b>' }); // nevalidno ime: server odbacuje
    p.send2({ k: 'name', v: 'Ana' });
    assert.deepEqual((await h.next(m => m.t === 'from')).data, { k: 'name', v: 'Ana' });
    h.send2({ t: 'to', pid: 0, data: { k: 'slot', n: 2 } });
    assert.deepEqual(await p.next(m => m.t === 'data'), { t: 'data', data: { k: 'slot', n: 2 } });
    const bad = await open(`ws://127.0.0.1:${port}/ws?role=phone&room=ZZZZ`);
    assert.match((await bad.next(m => m.t === 'error')).reason, /ne postoji/);
    for (const ws of [h, p, bad]) ws.close();
  } finally {
    await stop(200);
  }
});

test('server: staticki fajl se cuva i proverava (ETag -> 304), api odgovori se ne cuvaju; zvuk ima svoj tip', async () => {
  const { port, stop } = await start(0);
  const base = `http://127.0.0.1:${port}`;
  try {
    const first = await fetch(`${base}/siege/main.js`);
    assert.equal(first.status, 200);
    assert.equal(first.headers.get('cache-control'), 'no-cache', 'browser mora da proveri izmenu pri osvezavanju');
    const etag = first.headers.get('etag');
    assert.match(etag ?? '', /^"[0-9a-z]+-[0-9a-z]+"$/);
    await first.text();
    const again = await fetch(`${base}/siege/main.js`, { headers: { 'If-None-Match': etag } });
    assert.equal(again.status, 304);
    assert.equal((await again.text()).length, 0, '304 bez tela');
    const stale = await fetch(`${base}/siege/main.js`, { headers: { 'If-None-Match': '"staro"' } });
    assert.equal(stale.status, 200);
    await stale.text();
    assert.equal((await fetch(`${base}/health`)).headers.get('cache-control'), 'no-store');
    const readme = await fetch(`${base}/music/README.md`);
    assert.equal(readme.status, 200);
    await readme.text();
  } finally {
    await stop();
  }
});

test('server: losi zahtevi ne obaraju server (regresija iz review-a)', async () => {
  const { port, stop } = await start(0);
  const base = `http://127.0.0.1:${port}`;
  try {
    assert.equal((await fetch(`${base}/qr`)).status, 400, 'prazan /qr');
    assert.equal((await fetch(`${base}/qr?u=`)).status, 400);
    // CR/LF u putanji direktorijuma: ranije pad zbog nevalidnog Location zaglavlja
    const crlf = await fetch(`${base}/x%0d%0aSet-Cookie:%20a=b/..%2Fhost`, { redirect: 'manual' });
    assert.notEqual(crlf.headers.get('set-cookie'), 'a=b');
    // '//evil' bi bio redirect na drugi sajt
    const open = await fetch(`${base}/%2Fevil.example/..%2Fhost`, { redirect: 'manual' });
    assert.ok(!String(open.headers.get('location') ?? '').startsWith('//'));
    assert.equal((await fetch(`${base}/health`)).status, 200, 'server je i dalje ziv');
  } finally {
    await stop(200);
  }
});

test('server: jedna adresa ne moze da otvori neograniceno soba', async () => {
  const { port, stop } = await start(0);
  const socks = [];
  try {
    const results = [];
    for (let i = 0; i < 12; i++) {
      const ws = await open(`ws://127.0.0.1:${port}/ws?role=host`);
      socks.push(ws);
      results.push((await ws.next(m => m.t === 'room' || m.t === 'error')).t);
    }
    assert.ok(results.filter(t => t === 'room').length <= 8, results.join(','));
    assert.equal(results.at(-1), 'error');
  } finally {
    socks.forEach(ws => ws.close());
    await stop(200);
  }
});

test('server: domacin koji se vrati u sobu dobija spisak telefona koji su jos tu (regresija)', async () => {
  const { port, stop } = await start(0);
  try {
    const h = await open(`ws://127.0.0.1:${port}/ws?role=host`);
    const { code, token } = await h.next(m => m.t === 'room');
    const a = await open(`ws://127.0.0.1:${port}/ws?role=phone&room=${code}`);
    const b = await open(`ws://127.0.0.1:${port}/ws?role=phone&room=${code}`);
    await a.next(m => m.t === 'hello');
    await b.next(m => m.t === 'hello');
    h.close();
    await a.next(m => m.t === 'wait');
    b.send2({ t: 'leave' }); // otisao dok domacina nema
    await new Promise(r => setTimeout(r, 100));
    const h2 = await open(`ws://127.0.0.1:${port}/ws?role=host&room=${code}&token=${token}`);
    const back = await h2.next(m => m.t === 'room');
    assert.equal(back.resumed, true);
    assert.deepEqual(back.pids, [0]);
    for (const ws of [h2, a]) ws.close();
  } finally {
    await stop(200);
  }
});

test('server: domacin sme da posalje pogled veci od 2 KB i 80 poruka u sekundi, telefon ne sme veliku poruku (regresija)', async () => {
  const { port, stop } = await start(0);
  try {
    const h = await open(`ws://127.0.0.1:${port}/ws?role=host`);
    const { code } = await h.next(m => m.t === 'room');
    const p = await open(`ws://127.0.0.1:${port}/ws?role=phone&room=${code}`);
    await p.next(m => m.t === 'hello');
    const big = { k: 'view', pad: 'x'.repeat(6000) };
    for (let i = 0; i < 80; i++) h.send2({ t: 'to', pid: 0, data: { ...big, i } });
    let got = 0;
    for (let i = 0; i < 80; i++) if ((await p.next(m => m.t === 'data')).data.pad.length === 6000) got++;
    assert.equal(got, 80, 'svi pogledi stigli, veza domacina ziva');
    const closed = new Promise(r => p.on('close', r));
    p.send2({ k: 'in', pad: 'y'.repeat(5000) });
    await closed; // telefon sa prevelikom porukom se prekida
  } finally {
    await stop(200);
  }
});

const hostWith = async (port, meta) => {
  const h = await open(`ws://127.0.0.1:${port}/ws?role=host`);
  const { code } = await h.next(m => m.t === 'room');
  h.send2({ t: 'meta', meta });
  return { h, code };
};
const rooms = async port => (await (await fetch(`http://127.0.0.1:${port}/rooms`)).json()).rooms;
const until = async f => {
  for (let i = 0; i < 100; i++) {
    const v = await f();
    if (v) return v;
    await new Promise(r => setTimeout(r, 20));
  }
  throw new Error('nije se desilo');
};

test('server: /rooms daje samo javne sobe, bez adresa i tajni, i ogranicava brzinu', async () => {
  const { port, stop } = await start(0);
  try {
    const a = await hostWith(port, { name: 'Javna', mode: 'opsada', level: 2, public: true });
    const b = await hostWith(port, { name: 'Tajna', mode: 'td', public: false, pin: '4821' });
    const list = await until(async () => ((await rooms(port)).length ? rooms(port) : null));
    assert.deepEqual(list, [
      { code: a.code, name: 'Javna', mode: 'opsada', level: 2, players: 1, max: 8, playing: false },
    ]);
    const raw = await (await fetch(`http://127.0.0.1:${port}/rooms`)).text();
    assert.ok(!/127\.0|4821|Tajna|token/.test(raw), raw);
    const codes = [];
    for (let i = 0; i < 40; i++) {
      const r = await fetch(`http://127.0.0.1:${port}/rooms`);
      codes.push(r.status);
      await r.text();
    }
    assert.ok(codes.includes(429), 'stalno osvezavanje se odbija');
    for (const x of [a, b]) x.h.close();
  } finally {
    await stop(200);
  }
});

test('server: PIN se trazi porukom; bez njega nista ne stize domacinu; pogresan se prijavi', async () => {
  const { port, stop } = await start(0);
  try {
    const { h, code } = await hostWith(port, { pin: '4821' });
    await new Promise(r => setTimeout(r, 50));
    const p = await open(`ws://127.0.0.1:${port}/ws?role=phone&room=${code}`);
    assert.deepEqual(await p.next(), { t: 'pin', wrong: false });
    p.send2({ k: 'cast', slot: 1 }); // jos nije u sobi
    p.send2({ t: 'leave' });
    p.send2({ t: 'pin', pin: '0000' });
    assert.deepEqual(await p.next(), { t: 'pin', wrong: true });
    p.send2({ t: 'pin', pin: '4821' });
    assert.equal((await p.next(m => m.t === 'hello')).pid, 0);
    assert.equal((await h.next()).t, 'join', 'prva poruka domacinu je ulazak, nista pre toga');
    p.send2({ k: 'cast', slot: 2 });
    assert.deepEqual((await h.next(m => m.t === 'from')).data, { k: 'cast', slot: 2 });
    for (const ws of [h, p]) ws.close();
  } finally {
    await stop(200);
  }
});

test('server: ko ne unese PIN na vreme biva iskljucen', async () => {
  const { port, stop } = await start(0, { pinWaitMs: 100, log: () => {} });
  try {
    const { h, code } = await hostWith(port, { pin: '4821' });
    await new Promise(r => setTimeout(r, 50));
    const p = await open(`ws://127.0.0.1:${port}/ws?role=phone&room=${code}`);
    assert.match((await p.next(m => m.t === 'error')).reason, /PIN/);
    h.close();
  } finally {
    await stop(200);
  }
});

test('server: nadimak u poruci hello stize domacinu ociscen (HTML, predug, ruzan, prekratak)', async () => {
  const { port, stop } = await start(0);
  try {
    const { h, code } = await hostWith(port, {});
    const p = await open(`ws://127.0.0.1:${port}/ws?role=phone&room=${code}`);
    await p.next(m => m.t === 'hello');
    for (const [raw, want] of [
      ['Žika Šarac', 'Žika Šarac'],
      ['<img src=x>', 'img srcx'],
      ['x'.repeat(50), 'x'.repeat(16)],
      ['kurva', ''],
      ['A', ''],
      [{ a: 1 }, ''],
    ]) {
      p.send2({ k: 'hello', name: raw });
      assert.equal((await h.next(m => m.t === 'from')).data.name, want);
    }
    for (const ws of [h, p]) ws.close();
  } finally {
    await stop(200);
  }
});
