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
    const host = await fetch(`${base}/host/`);
    assert.equal(host.status, 200);
    assert.match(await host.text(), /<canvas/);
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
