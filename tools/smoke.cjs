// Dim-test u pravom browseru (headless Chrome, bez biblioteka: CDP preko `ws`). Pokrece server, otvara veliki ekran
// i telefon, prolazi lobby -> igra -> gradnja sa telefona -> kraj partije, pravi screenshot-ove i pada ako u konzoli
// ima gresaka ili izuzetaka. Upotreba: npm run smoke [-- --out=dir]   (treba Chrome/Chromium; CHROME=putanja)
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const WebSocket = require('ws');
const { start } = require('../server.cjs');

const arg = name => process.argv.find(a => a.startsWith(`--${name}=`))?.split('=')[1];
const OUT = arg('out') ?? fs.mkdtempSync(path.join(os.tmpdir(), 'tda-smoke-'));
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

const problems = [];
async function openTab(cdpPort, url, w, h, label) {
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
      problems.push(`${label}: ${d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text}`);
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error')
      problems.push(`${label}: console.error ${d.params.args.map(a => a.value ?? a.description).join(' ')}`);
    else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error' && !/vibrate/.test(d.params.entry.text))
      problems.push(`${label}: ${d.params.entry.text} ${d.params.entry.url ?? ''}`);
  });
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
  await send('Page.navigate', { url });
  const ev = async e => {
    const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`${label} eval: ${r.exceptionDetails.exception?.description}`);
    return r.result?.value;
  };
  const until = async (expr, ms = 10000) => {
    for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(200))
      if (await ev(expr).catch(() => false)) return true;
    throw new Error(`${label}: nije se desilo: ${expr}`);
  };
  const shot = async name => {
    await send('Page.bringToFront');
    await sleep(300);
    const s = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(s.data, 'base64'));
  };
  return { ev, until, shot, front: () => send('Page.bringToFront') };
}

async function main() {
  const chromeBin = findChrome();
  if (!chromeBin) throw new Error('Chrome/Chromium nije pronadjen (postavi CHROME=putanja).');
  const { port, stop } = await start(0);
  const cdpPort = 9300 + Math.floor(Math.random() * 500);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tda-chrome-'));
  const chrome = spawn(
    chromeBin,
    [
      '--headless=new',
      '--mute-audio', // provere nikad ne smeju da se cuju
      `--remote-debugging-port=${cdpPort}`,
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--no-first-run',
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  // i kad provera padne ili je prekinu: Chrome se gasi zajedno sa procesom (bez zaostalih pozadinskih prozora)
  const killChrome = () => chrome.exitCode === null && chrome.kill('SIGKILL');
  process.once('exit', killChrome);
  try {
    for (let i = 0; i < 50; i++) {
      try {
        await fetch(`http://127.0.0.1:${cdpPort}/json/version`);
        break;
      } catch {
        await sleep(200);
      }
    }
    const base = `http://localhost:${port}`;
    const host = await openTab(cdpPort, `${base}/host/`, 1280, 720, 'host');
    // Three engine na softverskom GPU-u (SwiftShader) prevodi PBR shadere sporo: prvi ekran stize za ~13 s
    await host.until(`/^[A-Z]{4}$/.test(document.getElementById('room-code')?.textContent ?? '')`, 30000);
    const code = await host.ev(`document.getElementById('room-code').textContent`);
    await host.until(`document.getElementById('qr').complete && document.getElementById('qr').naturalWidth > 0`);
    console.log(`soba ${code}`);

    const pad = await openTab(cdpPort, `${base}/pad/?room=${code}`, 390, 844, 'pad');
    await pad.until(`!document.getElementById('s-lobby').hidden`);
    await pad.ev(
      `(document.getElementById('name').value='Ana', document.getElementById('name').dispatchEvent(new Event('input')), document.querySelectorAll('#chars button')[2].click(), document.getElementById('ready').click(), 1)`,
    );
    await host.until(
      `window.__td.lobby.phones.get(0)?.ready === true && window.__td.lobby.phones.get(0)?.name === 'Ana'`,
    );
    await host.shot('1-host-lobby');
    await host.until(`window.__td.mode === 'hub'`, 6000); // auto-start 3 s posle "svi spremni"
    await pad.front();
    await pad.until(
      `!document.getElementById('s-game').hidden && document.getElementById('s-game').classList.contains('hub')`,
    );
    // hodanje telefonom po livadi
    const before = await host.ev(`JSON.stringify(window.__td.hub.players.get('p0'))`);
    await pad.ev(
      `(()=>{const b=document.querySelector('.dir[data-dx="-1"]'); b.dispatchEvent(new PointerEvent('pointerdown')); b.dispatchEvent(new PointerEvent('pointerup')); return 1})()`,
    );
    await host.until(`JSON.stringify(window.__td.hub.players.get('p0')) !== ${JSON.stringify(before)}`);
    await host.shot('1b-host-hub');
    // precica samo za test: svi na kapiju Doline (hodanje do nje pokrivaju testovi huba)
    await host.ev(
      `(()=>{const h=window.__td.hub; const y=h.rows.findIndex(r=>r.includes('D')); const x=h.rows[y].indexOf('D'); for (const p of h.players.values()) Object.assign(p,{x,y}); return 1})()`,
    );
    await host.front();
    await host.until(`window.__td.mode === 'game'`, 8000);
    await pad.front();
    await pad.until(`!document.getElementById('s-game').hidden`);
    const press = sel =>
      pad.ev(
        `(()=>{const b=document.querySelector('${sel}'); b.dispatchEvent(new PointerEvent('pointerdown')); b.dispatchEvent(new PointerEvent('pointerup')); return 1})()`,
      );
    await press('.dir[data-dy="-1"]');
    await sleep(200);
    await pad.ev(`document.getElementById('tw-sling').click()`);
    await press('.dir[data-dx="1"]');
    await sleep(200);
    await pad.ev(`document.getElementById('tw-frost').click()`);
    await host.until(`window.__td.game.towers.length === 2`);
    await pad.shot('2-pad-game');
    await pad.ev(`document.getElementById('go').click()`);
    await host.front();
    await host.until(`window.__td.game.mobs.length > 0`);
    await sleep(4000);
    await host.shot('3-host-wave');
    const g = await host.ev(
      `(g => ({ phase: g.phase, wave: g.wave, towers: g.towers.length, wishes: g.wishes, clean: g.clean }))(window.__td.game)`,
    );
    console.log('partija', JSON.stringify(g));
    // kraj: zaprljaj bunar do kraja, proveri ekran kraja na oba uredjaja i povratak u lobby
    await host.ev(`(window.__td.game.clean = 1, 1)`);
    await host.until(`window.__td.game.phase === 'lost'`, 30000);
    await host.until(`!document.getElementById('end').hidden`);
    await host.shot('4-host-end');
    await pad.front();
    await pad.until(`!document.getElementById('s-end').hidden`);
    await pad.ev(`document.getElementById('back').click()`); // telefon vraca sve na livadu
    await host.front();
    await host.until(`window.__td.mode === 'hub' && !document.getElementById('hubbar').hidden`);
    await pad.front();
    await pad.until(
      `document.getElementById('s-game').classList.contains('hub') && !document.getElementById('s-game').hidden`,
    );
  } finally {
    // Chrome jos pise u profil dok se gasi: sacekaj izlazak, pa brisi (sa ponavljanjem)
    const exited = new Promise(r => chrome.once('exit', r));
    chrome.kill();
    await Promise.race([exited, sleep(3000)]);
    await stop(200);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  console.log(`screenshot-ovi: ${OUT}`);
  if (problems.length) throw new Error(`greske u browseru:\n${problems.join('\n')}`);
  console.log('OK: lobby -> hub -> zona -> gradnja sa telefona -> kraj -> hub, bez gresaka u konzoli');
}

main().then(
  () => process.exit(0),
  e => {
    console.error(e.message);
    process.exit(1);
  },
);
