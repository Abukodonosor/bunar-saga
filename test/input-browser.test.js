// Telefon u pravom browseru (headless Chrome preko CDP-a, kao tools/smoke.cjs): dva istovremena dodira pokrecu obe
// palice, dugmad i mini-mapa salju ispravne poruke, nema gresaka u konzoli. Screenshot-ovi svih stanja dev stranice.
// Preskace se bez TDA_BROWSER=1 (treba Chrome; CHROME=putanja). SHOTS=docs/img cuva slike phone-*.png.
//   TDA_BROWSER=1 SHOTS=docs/img node --test test/input-browser.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parsePhoneMsg } from '../public/engine/net/protocol.js';

const require = createRequire(import.meta.url);
const ON = process.env.TDA_BROWSER === '1';
const SHOTS = process.env.SHOTS;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const findChrome = () =>
  [process.env.CHROME, 'google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser'].find(c => {
    if (!c) return false;
    try {
      execFileSync('which', [c], { stdio: 'ignore' });
      return true;
    } catch {
      return fs.existsSync(c);
    }
  });

async function openTab(cdpPort, problems) {
  const WebSocket = require('ws');
  const t = await (await fetch(`http://127.0.0.1:${cdpPort}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => ws.on('open', r));
  let id = 0;
  const pend = new Map();
  const send = (method, params = {}) =>
    new Promise(res => {
      const i = ++id;
      pend.set(i, res);
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  ws.on('message', m => {
    const d = JSON.parse(m);
    if (d.id && pend.has(d.id)) {
      pend.get(d.id)(d.result ?? d);
      pend.delete(d.id);
    } else if (d.method === 'Runtime.exceptionThrown')
      problems.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error')
      problems.push(d.params.args.map(a => a.value ?? a.description).join(' '));
    else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error' && !/vibrate/.test(d.params.entry.text))
      problems.push(`${d.params.entry.text} ${d.params.entry.url ?? ''}`);
  });
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  const ev = async e => {
    const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`eval: ${r.exceptionDetails.exception?.description}`);
    return r.result?.value;
  };
  const size = async (w, h) => {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  };
  const open = async url => {
    await send('Page.navigate', { url });
    for (let i = 0; i < 50 && !(await ev('!!window.__ui').catch(() => false)); i++) await sleep(100);
    await sleep(150);
  };
  const shot = async name => {
    if (!SHOTS) return;
    const s = await send('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(SHOTS, { recursive: true });
    fs.writeFileSync(path.join(SHOTS, `${name}.png`), Buffer.from(s.data, 'base64'));
  };
  const touch = (type, points) => send('Input.dispatchTouchEvent', { type, touchPoints: points });
  return { ev, size, open, shot, touch, close: () => ws.close() };
}

test(
  'telefon: dve palice istovremeno, dugmad, mini-mapa, screenshot-ovi',
  { skip: !ON && 'TDA_BROWSER=1' },
  async () => {
    const chromeBin = findChrome();
    assert.ok(chromeBin, 'Chrome/Chromium nije pronadjen (CHROME=putanja)');
    const { start } = require('../server.cjs');
    const { port, stop } = await start(0);
    const cdpPort = 9300 + Math.floor(Math.random() * 500);
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tda-phone-'));
    const chrome = spawn(
      chromeBin,
      [
        '--headless=new',
        '--mute-audio', // provere nikad ne smeju da se cuju
        `--remote-debugging-port=${cdpPort}`,
        '--no-first-run',
        `--user-data-dir=${profile}`,
        'about:blank',
      ],
      { stdio: 'ignore' },
    );
    // i kad provera padne ili je prekinu: Chrome se gasi zajedno sa procesom (bez zaostalih pozadinskih prozora)
    const killChrome = () => chrome.exitCode === null && chrome.kill('SIGKILL');
    process.once('exit', killChrome);
    const problems = [];
    try {
      for (let i = 0; i < 50; i++) {
        try {
          await fetch(`http://127.0.0.1:${cdpPort}/json/version`);
          break;
        } catch {
          await sleep(200);
        }
      }
      const tab = await openTab(cdpPort, problems);
      const base = `http://localhost:${port}/dev/pad.html?bare=1&lang=sr`;

      // ---- screenshot-ovi: landscape (glavni) i portrait
      const shots = [
        ['join', 's=join'],
        ['pick', 's=pick'],
        ['play', 's=play'],
        ['target', 's=shop'],
        ['shop', 's=shop&panel=shop'],
        ['full-inv', 's=full&panel=inv&item=1'],
        ['full-shop', 's=full&panel=shop'],
        ['vote', 's=vote'],
        ['dead', 's=dead'],
        ['won', 's=won'],
        ['empty', 's=empty'],
        ['play-en', 's=play&lang=en'],
      ];
      for (const [w, h, o] of [
        [844, 390, 'land'],
        [390, 844, 'port'],
      ]) {
        await tab.size(w, h);
        for (const [name, qs] of shots) {
          await tab.open(`${base}&${qs}`);
          await tab.shot(`phone-${o}-${name}`);
        }
      }

      // ---- dve palice istovremeno (landscape)
      await tab.size(844, 390);
      await tab.open(`${base}&s=play`);
      const L = { x: 120, y: 300, id: 1 },
        R = { x: 600, y: 300, id: 2 };
      await tab.touch('touchStart', [L]);
      await tab.touch('touchStart', [L, R]);
      for (let k = 1; k <= 6; k++) {
        await tab.touch('touchMove', [
          { ...L, y: L.y - k * 12 },
          { ...R, x: R.x + k * 12 },
        ]);
        await sleep(30);
      }
      await sleep(120);
      const both = await tab.ev(`JSON.stringify(window.__ui.sticks.snapshot())`);
      await tab.shot('phone-land-two-sticks');
      const snap = JSON.parse(both);
      assert.ok(snap.left.on && snap.right.on, `obe palice aktivne: ${both}`);
      let sent = await tab.ev('JSON.stringify(window.__sent)').then(JSON.parse);
      const ins = sent.filter(m => m.k === 'in');
      const last = ins.at(-1);
      assert.ok(last.my <= -0.9 && last.ax === 1 && last.ay === 0, `hoda gore i nisani desno: ${JSON.stringify(last)}`);
      // pusti samo desnu: nisan nestaje, hodanje ostaje
      await tab.touch('touchEnd', [{ ...R, x: R.x + 72 }]); // CDP: navedena tacka se podize
      await sleep(120);
      sent = await tab.ev('JSON.stringify(window.__sent)').then(JSON.parse);
      const afterR = sent.filter(m => m.k === 'in').at(-1);
      assert.ok(afterR.my <= -0.9 && !('ax' in afterR), `posle desne: ${JSON.stringify(afterR)}`);
      await tab.touch('touchEnd', []);
      await sleep(120);
      sent = await tab.ev('JSON.stringify(window.__sent)').then(JSON.parse);
      assert.deepEqual(
        (({ mx, my }) => ({ mx, my }))(sent.filter(m => m.k === 'in').at(-1)),
        { mx: 0, my: 0 },
        'pusteno sve: stoji',
      );
      const seqs = sent.filter(m => m.k === 'in').map(m => m.seq);
      assert.deepEqual(
        seqs,
        [...seqs].sort((a, b) => a - b),
        'seq raste',
      );

      // ---- magija dok se nisani: poruka nosi smer desne palice
      const abil = await tab.ev(
        `(()=>{const r=document.querySelector('.abil.a0').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`,
      );
      await tab.touch('touchStart', [{ ...R, id: 3 }]);
      await tab.touch('touchMove', [{ ...R, id: 3, y: R.y - 60 }]);
      await tab.touch('touchStart', [
        { ...R, id: 3, y: R.y - 60 },
        { x: abil[0], y: abil[1], id: 4 },
      ]);
      await tab.touch('touchEnd', []);
      await sleep(100);
      // mini-mapa: tap salje tacku u granicama mape
      const map = await tab.ev(
        `(()=>{const r=document.querySelector('.minimap').getBoundingClientRect();return [r.x+r.width*0.3,r.y+r.height*0.3]})()`,
      );
      await tab.touch('touchStart', [{ x: map[0], y: map[1], id: 5 }]);
      await tab.touch('touchEnd', []);
      await sleep(100);
      sent = await tab.ev('JSON.stringify(window.__sent)').then(JSON.parse);
      const cast = sent.find(m => m.k === 'cast');
      assert.deepEqual(cast, { k: 'cast', slot: 0, ax: 0, ay: -1 });
      const tap = sent.find(m => m.k === 'target');
      assert.ok(tap?.tap && tap.tap.x > 0 && tap.tap.x < 96, JSON.stringify(tap));
      assert.ok(
        sent.every(m => parsePhoneMsg(m, { bounds: { w: 96, h: 96 } })),
        'sve poruke prolaze parser domacina',
      );
      tab.close();
      assert.deepEqual(problems, [], 'bez gresaka u konzoli');
    } finally {
      const exited = new Promise(r => chrome.once('exit', r));
      chrome.kill();
      await Promise.race([exited, sleep(3000)]);
      await stop(200);
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  },
);
