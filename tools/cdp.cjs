// Mali pomocnik za headless Chrome preko CDP-a (bez biblioteka osim `ws`): pokretanje, tab, eval, screenshot.
// Koriste ga alati za screenshotove i dim-testove.
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const WebSocket = require('ws');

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

// Svi Chrome procesi koje je ovaj proces pokrenuo: gase se i kad skripta padne ili je prekinu (Ctrl+C, kill),
// da posle provere ne ostane nijedan pozadinski Chrome (korisnik je cuo muziku igre bez ijednog prozora).
const live = new Set();
function killAll() {
  for (const c of live) {
    try {
      c.proc.kill('SIGKILL');
    } catch {
      /* vec ugasen */
    }
    try {
      fs.rmSync(c.profile, { recursive: true, force: true });
    } catch {
      /* profil ce obrisati sledece pokretanje */
    }
  }
  live.clear();
}
let hooked = false;
function hookExit() {
  if (hooked) return;
  hooked = true;
  process.on('exit', killAll);
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'])
    process.on(sig, () => {
      killAll();
      process.exit(130);
    });
  process.on('uncaughtException', e => {
    killAll();
    console.error(e);
    process.exit(1);
  });
  process.on('unhandledRejection', e => {
    killAll();
    console.error(e);
    process.exit(1);
  });
}

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webp': 'image/webp',
};
function fromDisk(root, { requestId, request }, headers = {}) {
  const rel = decodeURIComponent(new URL(request.url).pathname).replace(/\/$/, '/index.html');
  const file = path.join(root, path.normalize(rel));
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return { requestId, responseCode: 404 };
  const type = MIME[path.extname(file)] ?? 'application/octet-stream';
  return {
    requestId,
    responseCode: 200,
    responseHeaders: Object.entries({ 'content-type': type, ...headers }).map(([name, value]) => ({ name, value })),
    body: fs.readFileSync(file).toString('base64'),
  };
}

async function launch() {
  hookExit();
  const bin = findChrome();
  if (!bin) throw new Error('Chrome/Chromium nije pronadjen (postavi CHROME=putanja).');
  const port = 9300 + Math.floor(Math.random() * 600),
    profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tda-chrome-'));
  const proc = spawn(
    bin,
    [
      '--headless=new',
      '--mute-audio', // provere nikad ne smeju da se cuju
      `--remote-debugging-port=${port}`,
      // TDA_GPU=1: pravi GPU (merenje fps-a); inace softverski SwiftShader (isto na svakoj masini, za provere)
      ...(process.env.TDA_GPU
        ? ['--enable-gpu', '--ignore-gpu-blocklist', `--use-angle=${process.env.TDA_GPU_ANGLE || 'gl'}`]
        : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
      '--no-first-run',
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  const entry = { proc, profile };
  live.add(entry);
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`http://127.0.0.1:${port}/json/version`);
      break;
    } catch {
      await sleep(200);
    }
  }
  const problems = [];
  // files: folder iz kog se citaju svi zahtevi (http://tda.local/...), bez ijednog servera i porta
  async function tab(
    url,
    { width = 1280, height = 720, mobile = false, label = 'tab', files = null, dpr = 1, init = '', headers = {} } = {},
  ) {
    const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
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
      } else if (d.method === 'Fetch.requestPaused') send('Fetch.fulfillRequest', fromDisk(files, d.params, headers));
      else if (d.method === 'Runtime.exceptionThrown')
        problems.push(
          `${label}: ${d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text}`,
        );
      else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error')
        problems.push(`${label}: console.error ${d.params.args.map(a => a.value ?? a.description).join(' ')}`);
    });
    await send('Runtime.enable');
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile });
    if (files) await send('Fetch.enable', { patterns: [{ urlPattern: 'http://tda.local/*' }] });
    if (init) await send('Page.addScriptToEvaluateOnNewDocument', { source: init }); // pre skripti stranice
    const go = async u => {
      await send('Page.navigate', { url: u });
    };
    await go(url);
    const ev = async e => {
      const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(`${label} eval: ${r.exceptionDetails.exception?.description}`);
      return r.result?.value;
    };
    const until = async (expr, ms = 15000) => {
      for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(150))
        if (await ev(expr).catch(() => false)) return true;
      throw new Error(`${label}: nije se desilo: ${expr}`);
    };
    const shot = async file => {
      await send('Page.bringToFront');
      const s = await send('Page.captureScreenshot', { format: 'png' });
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, Buffer.from(s.data, 'base64'));
    };
    return { ev, until, shot, send, go, close: () => ws.close() };
  }
  async function close() {
    const exited = new Promise(r => proc.once('exit', r));
    proc.kill();
    await Promise.race([exited, sleep(3000)]);
    if (proc.exitCode === null && proc.signalCode === null) proc.kill('SIGKILL'); // nije poslusao: silom
    live.delete(entry);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  return { tab, close, problems };
}

module.exports = { launch, sleep };
