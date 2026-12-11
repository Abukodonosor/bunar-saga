// Veze domacina i telefona: razlog svakog zatvaranja je u logu, mrtva veza (bez odgovora na ping) se zatvara,
// preplavljivanje se prekida, a telefon koji salje palice punom brzinom uz magije NE biva izbacen (regresija
// "connection lost, reconnecting" tokom duge partije).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { start } = require('../server.cjs');
const WebSocket = require('ws');

const sleep = ms => new Promise(r => setTimeout(r, ms));
function open(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url),
      inbox = [];
    ws.on('message', m => inbox.push(JSON.parse(m)));
    ws.next = async (pred, ms = 3000) => {
      for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(10)) {
        const i = inbox.findIndex(pred);
        if (i >= 0) return inbox.splice(i, 1)[0];
      }
      throw new Error('poruka nije stigla');
    };
    ws.closed = new Promise(r => ws.on('close', r));
    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });
}
const room = async port => {
  const h = await open(`ws://127.0.0.1:${port}/ws?role=host`);
  const { code } = await h.next(m => m.t === 'room');
  return { h, code };
};

test('telefon sa palicama 20/s + magije 5 s ostaje povezan; razlog zatvaranja je u logu', async () => {
  const lines = [];
  const { port, stop } = await start(0, { log: l => lines.push(l) });
  try {
    const { h, code } = await room(port);
    const p = await open(`ws://127.0.0.1:${port}/ws?role=phone&room=${code}`);
    await p.next(m => m.t === 'hello');
    let seq = 0,
      got = 0;
    h.on('message', m => JSON.parse(m).t === 'from' && got++);
    for (let k = 0; k < 100; k++) {
      p.send(JSON.stringify({ k: 'in', mx: 1, my: 0, ax: 0, ay: 1, seq: seq++ }));
      if (k % 4 === 0) p.send(JSON.stringify({ k: 'cast', slot: k % 4 }));
      await sleep(50);
    }
    await sleep(200);
    assert.equal(p.readyState, WebSocket.OPEN, 'telefon i dalje povezan');
    assert.ok(got >= 120, `domacin je dobio ${got} poruka`);
    p.send(JSON.stringify({ t: 'leave' }));
    await p.closed;
    await sleep(50);
    assert.ok(
      lines.some(l => /uloga=phone .*razlog=igrac-napustio/.test(l)),
      lines.join('\n'),
    );
    h.close();
  } finally {
    await stop(200);
  }
});

test('preplavljivanje: telefon koji salje hiljade poruka bez prestanka se prekida, razlog u logu', async () => {
  const lines = [];
  const { port, stop } = await start(0, { log: l => lines.push(l) });
  try {
    const { h, code } = await room(port);
    const p = await open(`ws://127.0.0.1:${port}/ws?role=phone&room=${code}`);
    await p.next(m => m.t === 'hello');
    for (let k = 0; k < 3000 && p.readyState === WebSocket.OPEN; k++) p.send('{"k":"in","mx":0,"my":0,"seq":1}');
    await Promise.race([p.closed, sleep(3000)]);
    await sleep(50);
    assert.ok(
      lines.some(l => /razlog=preplavljivanje/.test(l)),
      lines.join('\n'),
    );
    h.close();
  } finally {
    await stop(200);
  }
});

test('mrtva veza (ne odgovara na ping) se zatvara posle provere zivota', async () => {
  const lines = [];
  const { port, stop } = await start(0, { log: l => lines.push(l), heartbeatMs: 80 });
  try {
    const { h, code } = await room(port);
    const p = await open(`ws://127.0.0.1:${port}/ws?role=phone&room=${code}`);
    await p.next(m => m.t === 'hello');
    p._socket.pause(); // telefon "zamrznut": ne cita ni ping
    await sleep(400);
    assert.ok(
      lines.some(l => /uloga=phone .*razlog=nema-odgovora-na-ping/.test(l)),
      lines.join('\n'),
    );
    assert.ok(!lines.some(l => /uloga=host .*nema-odgovora/.test(l)), 'ziv domacin ostaje');
    h.close();
  } finally {
    await stop(200);
  }
});
