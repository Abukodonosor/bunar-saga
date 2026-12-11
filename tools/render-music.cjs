// Render muzike u WAV bez zvucne kartice: headless Chrome pokrene pravi audio motor (public/audio) nad
// OfflineAudioContext-om, WAV se kodira u browseru (public/audio/wav.js), bajtovi se izvuku preko CDP-a.
// Uz to meri nivoe (vrh, RMS, odsecanje) muzike, efekata i miksa, da se proveri da magije ostaju iznad muzike.
//
//   node tools/render-music.cjs                    sve demo snimke u docs/audio + izvestaj o nivoima
//   node tools/render-music.cjs --only boss,poraz  samo neke
//   node tools/render-music.cjs --no-write         samo merenje
//   node tools/render-music.cjs --rate 44100 --out /neki/folder
//   node tools/render-music.cjs --layers           RMS svakog sloja svake teme posebno (balans miksa)
//
// Chrome se pokrece sa --mute-audio (offline render nikad ne ide na zvucnike, a ovako ni slucajno ne moze) i gasi
// se u finally i na izlasku procesa, i kad render pukne. Server je lokalni (127.0.0.1) i gasi se zajedno sa njim.
const http = require('http'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
const { spawn, execFileSync } = require('child_process');
const WebSocket = require('ws');

const ROOT = path.join(__dirname, '..'),
  PUB = path.join(ROOT, 'public');
const arg = (name, d) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const OUT = path.resolve(arg('out', path.join(ROOT, 'docs/audio'))),
  RATE = Number(arg('rate', 22050)),
  ONLY = arg('only', '').split(',').filter(Boolean),
  WRITE = !process.argv.includes('--no-write');
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Magije u demo miksu (sekunde): da se cuje stisavanje muzike i da se izmeri odnos muzika/efekti.
const SPELLS = [
  ['phase', 1.2, 'stinger'],
  ['thunder', 3.5],
  ['ult', 6],
  ['zap', 8],
  ['boss', 9.5],
  ['boss', 9.5, 'stinger'],
];

// ime fajla -> sta se renderuje (intenzitet je sirov 0..1, tema ga mapira u svoj opseg; section = odakle pocinje)
const DEMOS = [
  { name: 'metal-refren', theme: 'napad', intensity: 0.9, seconds: 22, section: 'C' },
  { name: 'lobby-mirna', theme: 'lobby', intensity: 0.6, seconds: 18, section: 'C' },
  { name: 'boss', theme: 'boss', intensity: 0.8, seconds: 9, section: 'V' },
  { name: 'staze-tiho', theme: 'staze', intensity: 0.08, seconds: 7 },
  { name: 'staze-zestoko', theme: 'staze', intensity: 1, seconds: 7 },
  { name: 'pobeda', theme: 'pobeda', intensity: 0.7, seconds: 8 },
  { name: 'poraz', theme: 'poraz', intensity: 0.3, seconds: 8 },
  { name: 'miks-napad-magije', theme: 'napad', intensity: 0.85, seconds: 12, section: 'V', spells: SPELLS },
];
// samo za merenje (ne pisu se): ista scena bez efekata i bez muzike, i najglasnije teme
const PROBES = [
  { name: 'probe-muzika', theme: 'napad', intensity: 0.85, seconds: 12, section: 'V' },
  { name: 'probe-efekti', theme: null, intensity: 0, seconds: 12, spells: SPELLS },
  { name: 'probe-napad-max', theme: 'napad', intensity: 1, seconds: 14, section: 'C' },
  { name: 'probe-solo-max', theme: 'napad', intensity: 1, seconds: 14, section: 'S' },
  { name: 'probe-boss-max', theme: 'boss', intensity: 1, seconds: 14, section: 'C' },
];

const PAGE = `<!doctype html><meta charset="utf-8"><title>render</title><script type="module">
import { createAudio } from '/audio/audio.js';
import { encodeWav, levelStats } from '/audio/wav.js';
import { THEMES } from '/audio/themes.js';
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
window.render = async ({ theme, intensity, seconds, spells = [], rate, seed = 7, section }) => {
  const ctx = new OfflineAudioContext(1, Math.round(rate * seconds), rate);
  const audio = createAudio({ context: ctx, storage: null, seed, userMusic: false });
  audio.unlock();
  audio.setIntensity(intensity, true);
  audio.music(theme, { section });
  audio.pump(seconds);
  for (const [name, t, kind] of spells) kind === 'stinger' ? audio.stinger(name, t) : audio.sfx(name, t);
  const buf = await ctx.startRendering(), d = buf.getChannelData(0);
  // kratko utisavanje na kraju da isecak ne pukne
  const fade = Math.floor(rate * 0.4);
  for (let i = 0; i < fade; i++) d[d.length - 1 - i] *= i / fade;
  return { wav: b64(encodeWav(d, rate)), stats: levelStats(d, rate, { from: 1 }) };
};
// jedan sloj teme sam (ostali instrumenti privremeno skinuti), za proveru balansa slojeva
window.renderLayer = async ({ theme, layer, ...o }) => {
  const def = THEMES[theme], inst = def.inst;
  def.inst = { [layer]: inst[layer] };
  try { return (await window.render({ theme, ...o })).stats; } finally { def.inst = inst; }
};
window.ready = true;
</script>`;

function serve() {
  const srv = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/') return (res.writeHead(200, { 'content-type': 'text/html' }), res.end(PAGE));
    const file = path.resolve(PUB, '.' + decodeURIComponent(url.pathname));
    if (!file.startsWith(PUB + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory())
      return (res.writeHead(404), res.end());
    res.writeHead(200, { 'content-type': file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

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

// Nemi headless Chrome + jedan tab; kill() je idempotentan i zove se i na 'exit'.
async function launchMuted() {
  const bin = findChrome();
  if (!bin) throw new Error('Chrome/Chromium nije pronadjen (postavi CHROME=putanja).');
  const port = 9300 + Math.floor(Math.random() * 600),
    profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tda-render-'));
  const proc = spawn(
    bin,
    [
      '--headless=new',
      '--mute-audio',
      '--autoplay-policy=no-user-gesture-required',
      `--remote-debugging-port=${port}`,
      '--no-first-run',
      '--disable-gpu',
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  let dead = false;
  const kill = () => {
    if (!dead) {
      dead = true;
      try {
        proc.kill('SIGKILL');
      } catch {
        // vec ugasen
      }
    }
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
  proc.once('exit', () => (dead = true));
  process.once('exit', kill);
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`http://127.0.0.1:${port}/json/version`);
      break;
    } catch {
      await sleep(200);
    }
  }
  const problems = [];
  async function tab(url) {
    const t = await (await fetch(`http://127.0.0.1:${port}/json/new?${url}`, { method: 'PUT' })).json();
    const ws = new WebSocket(t.webSocketDebuggerUrl, { maxPayload: 256 * 1024 * 1024 });
    await new Promise(r => ws.on('open', r));
    let id = 0;
    const pend = new Map();
    ws.on('message', m => {
      const d = JSON.parse(m);
      if (d.id && pend.has(d.id)) (pend.get(d.id)(d.result ?? d), pend.delete(d.id));
      else if (d.method === 'Runtime.exceptionThrown') problems.push(d.params.exceptionDetails.exception?.description);
    });
    const send = (method, params = {}) =>
      new Promise(res => {
        const i = ++id;
        pend.set(i, res);
        ws.send(JSON.stringify({ id: i, method, params }));
      });
    await send('Runtime.enable');
    const ev = async e => {
      const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(`eval: ${r.exceptionDetails.exception?.description}`);
      return r.result?.value;
    };
    return { ev, close: () => ws.close() };
  }
  async function close() {
    const exited = dead ? Promise.resolve() : new Promise(r => proc.once('exit', r));
    if (!dead) proc.kill();
    await Promise.race([exited, sleep(3000)]);
    kill();
  }
  return { tab, close, problems };
}

(async () => {
  const srv = await serve(),
    port = srv.address().port;
  let chrome = null;
  const report = {};
  process.once('SIGINT', () => process.exit(130));
  try {
    chrome = await launchMuted();
    const tab = await chrome.tab(`http://127.0.0.1:${port}/`);
    for (let i = 0; !(await tab.ev('window.ready === true').catch(() => false)); i++) {
      if (i > 100) throw new Error('stranica za render se nije ucitala');
      await sleep(150);
    }
    if (process.argv.includes('--layers')) {
      for (const theme of ['lobby', 'staze', 'napad', 'boss', 'pobeda', 'poraz']) {
        const row = {};
        for (const layer of ['drone', 'pad', 'bass', 'riff', 'perc', 'lead', 'counter', 'choir', 'hits']) {
          const st = await tab.ev(
            `renderLayer(${JSON.stringify({ theme, layer, intensity: 1, seconds: 10, rate: RATE, section: theme === 'napad' || theme === 'boss' ? 'C' : undefined })})`,
          );
          if (Number.isFinite(st.rmsDb)) row[layer] = `${st.rmsDb}/${st.peakDb}`;
        }
        console.log(theme.padEnd(8), 'RMS/vrh dB po sloju:', JSON.stringify(row));
      }
      return;
    }
    const jobs = [...DEMOS, ...PROBES].filter(j => !ONLY.length || ONLY.includes(j.name));
    if (WRITE) fs.mkdirSync(OUT, { recursive: true });
    for (const j of jobs) {
      const r = await tab.ev(`render(${JSON.stringify({ ...j, rate: RATE })})`);
      report[j.name] = r.stats;
      const bytes = Buffer.from(r.wav, 'base64');
      if (WRITE && !j.name.startsWith('probe-')) {
        fs.writeFileSync(path.join(OUT, `${j.name}.wav`), bytes);
        report[j.name].kb = Math.round(bytes.length / 1024);
      }
      console.log(j.name.padEnd(20), JSON.stringify(report[j.name]));
    }
    tab.close();
    if (chrome.problems.length) console.log('problemi u browseru:', chrome.problems);
  } finally {
    await chrome?.close();
    srv.close();
  }
  const m = report['probe-muzika'],
    s = report['probe-efekti'];
  if (m && s)
    console.log(
      `muzika RMS ${m.rmsDb} dB (najglasniji prozor ${m.maxWinRmsDb}) vs vrh efekata ${s.peakDb} dB: razmak ${(s.peakDb - m.rmsDb).toFixed(1)} dB`,
    );
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
