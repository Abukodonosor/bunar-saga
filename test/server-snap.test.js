// Opseg sobe za snimke (prikaz B): zakonit saobracaj (8 telefona x 12 snimaka/s x 8 KB + pogledi) prolazi ceo i
// domacin se nikad ne prekida; preko opsega se odbacuju samo snimci, pogledi stizu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { start } = require('../server.cjs');
const { byteBucket } = require('../rooms.cjs');
const WebSocket = require('ws');

const sleep = ms => new Promise(r => setTimeout(r, ms));
const open = url =>
  new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.got = { view: 0, snap: 0, other: [] };
    ws.on('message', m => {
      const d = JSON.parse(m);
      if (d.t === 'data' && d.data?.k === 'view') ws.got.view++;
      else if (d.t === 'data' && d.data?.k === 'snap') ws.got.snap++;
      else ws.got.other.push(d);
    });
    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });
const first = (ws, t) =>
  new Promise(res => {
    const i = ws.got.other.findIndex(d => d.t === t);
    if (i >= 0) return res(ws.got.other[i]);
    ws.on('message', function f(m) {
      const d = JSON.parse(m);
      if (d.t === t) (ws.off('message', f), res(d));
    });
  });

test('byteBucket: snimak se odbacuje kad nema mesta, pogled ide u dug do granice', () => {
  let t = 0;
  const b = byteBucket({ rate: 1000, burst: 1000, now: () => t });
  assert.equal(b.take(800, true), true);
  assert.equal(b.take(800, true), false, 'snimak: nema mesta');
  assert.equal(b.take(800), true, 'pogled: ide u dug');
  assert.equal(b.take(500), true);
  assert.equal(b.take(10), false, 'dug preko granice: i pogled se odbacuje');
  t += 3000;
  assert.equal(b.take(800, true), true, 'opseg se puni u vremenu');
  assert.equal(b.dropped, 2);
});

async function room(port, phones) {
  const h = await open(`ws://127.0.0.1:${port}/ws?role=host`);
  const { code } = await first(h, 'room');
  const ps = [];
  for (let i = 0; i < phones; i++) {
    const p = await open(`ws://127.0.0.1:${port}/ws?role=phone&room=${code}`);
    await first(p, 'hello');
    ps.push(p);
  }
  return { h, ps, code };
}
// sekunde saobracaja: svakom primaocu (pid) 12 snimaka od 8 KB i 10 pogleda od 3 KB u sekundi, u koracima od 1/12 s
async function blast(h, pids, seconds) {
  const snap = { k: 'snap', m: 1, t: 0, e: [], pad: 'x'.repeat(8000 - 40) };
  const view = { k: 'view', pad: 'v'.repeat(3000) };
  let views = 0;
  for (let step = 0; step < seconds * 12; step++) {
    for (const pid of pids) {
      h.send(JSON.stringify({ t: 'to', pid, data: snap }));
      if (step % 6 < 5) (h.send(JSON.stringify({ t: 'to', pid, data: view })), views++);
    }
    await sleep(1000 / 12);
  }
  return views / pids.length;
}

// soba ima najvise 8 igraca sa domacinom (7 telefona); saobracaj 8 telefona: prvi telefon dobija duplo
test('server: saobracaj 8 telefona x 12 snimaka/s x 8 KB + pogledi prolazi, domacin ostaje povezan', async () => {
  const { port, stop, roomStats } = await start(0);
  try {
    const { h, ps, code } = await room(port, 7);
    let hostClosed = false;
    h.on('close', () => (hostClosed = true));
    const views = await blast(h, [0, 1, 2, 3, 4, 5, 6, 0], 2);
    await sleep(400);
    assert.equal(hostClosed, false, 'domacin nije prekinut');
    ps.forEach((p, i) => {
      assert.equal(p.got.view, views * (i ? 1 : 2), 'svi pogledi stigli');
      assert.equal(p.got.snap, 24 * (i ? 1 : 2), 'svi snimci stigli');
    });
    assert.equal(roomStats(code).dropped, 0);
    for (const ws of [h, ...ps]) ws.close();
  } finally {
    await stop(200);
  }
});

test('server: preko opsega sobe se odbacuju samo snimci, pogledi stizu, domacin ostaje', async () => {
  // opseg 150 KB/s, a trazi se ~500 KB/s (pogledi 120 + snimci 384): vecina snimaka mora da otpadne, i kad je
  // masina zauzeta (sporija petlja = vise dopune, ali isti odnos)
  const { port, stop, roomStats } = await start(0, { roomBandwidth: 150_000 });
  try {
    const { h, ps, code } = await room(port, 4);
    let hostClosed = false;
    h.on('close', () => (hostClosed = true));
    const views = await blast(h, [0, 1, 2, 3], 2);
    await sleep(400);
    assert.equal(hostClosed, false);
    for (const p of ps) assert.equal(p.got.view, views, 'pogledi nisu odbaceni');
    const snaps = ps.reduce((n, p) => n + p.got.snap, 0);
    assert.ok(snaps < 96 * 0.6, `vecina snimaka odbacena (${snaps}/96)`);
    assert.ok(roomStats(code).dropped > 0);
    for (const ws of [h, ...ps]) ws.close();
  } finally {
    await stop(200);
  }
});
