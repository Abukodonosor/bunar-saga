// Poredjenje starog (gl) i Three backenda na velikom ekranu: slike lobija (livada) i partije, plus fps po nivou
// grafike. BEZ servera igre: stranice se sluze iz public/ (cdp files) uz tools/fake-relay.js. Jedan headless Chrome bez
// zvuka; ne pokrece se kad je slobodne memorije manje od 1,5 GB (korisnik mozda igra na istoj masini).
//
//   nice node tools/three-shots.cjs [--out=docs/img/three] [--size=1920x1080] [--backends=gl,three]
//                                   [--perf=high,medium,low] [--sec=6] [--game=1] [--gfx=high]
//                                   [--horde=300]   merenje u partiji sa hordom (kao perf-check), inace u lobiju
//   TDA_GPU=1 TDA_GPU_ANGLE=vulkan ...   pravi GPU (RTX 2060) za merenje; bez TDA_GPU je softverski (samo slike)
// Tvrda granica: --limit=300 (s, podrazumevano). Posle nje alat ubija svoj Chrome i izlazi, i kad CDP poziv visi
// (jednom je merenje stajalo 2 h 40 min sa Chrome-om na 0% CPU). Spolja ipak: timeout -k 15 360 nice node ...
const fs = require('fs');
const path = require('path');
const { launch, sleep } = require('./cdp.cjs');

const arg = (name, d) => process.argv.find(a => a.startsWith(`--${name}=`))?.split('=')[1] ?? d;
const OUT = arg('out', path.join(__dirname, '..', 'docs', 'img', 'three')),
  [W, H] = arg('size', '1920x1080').split('x').map(Number),
  BACKENDS = arg('backends', 'gl,three').split(','),
  PERF = arg('perf', '').split(',').filter(Boolean),
  SEC = +arg('sec', 6),
  GAME = arg('game', '1') !== '0',
  SHOT_GFX = arg('gfx', 'high'),
  HORDE = +arg('horde', 0),
  LIMIT = +arg('limit', 300);

function freeMb() {
  const m = /MemAvailable:\s+(\d+)/.exec(fs.readFileSync('/proc/meminfo', 'utf8'));
  return m ? +m[1] / 1024 : Infinity;
}

async function open(chrome, backend, gfx) {
  const t = await chrome.tab(`http://tda.local/siege/?r=${backend}`, {
    width: W,
    height: H,
    label: `${backend} ${gfx}`,
    files: path.join(__dirname, '..', 'public'),
    init:
      fs.readFileSync(path.join(__dirname, 'fake-relay.js'), 'utf8') +
      `;localStorage.setItem('tda.gfx', '${gfx}');localStorage.setItem('tda.audio', '{"muted":true}');`,
  });
  await t.send('Page.bringToFront');
  await t.until(`!!window.__siege && !document.getElementById('loading')`, 90000);
  return t;
}

async function fps(t) {
  await sleep(1500); // zagrevanje (mreze, shaderi)
  await t.ev(
    `(window.__fpsN = 0, window.__fpsT0 = performance.now(), (function f() { window.__fpsN++; if (performance.now() - window.__fpsT0 < ${SEC * 1000}) requestAnimationFrame(f); })(), 1)`,
  );
  await sleep(SEC * 1000 + 300);
  const n = await t.ev('window.__fpsN'),
    perf = await t.ev('window.__perf?.() ?? null'),
    info = await t.ev('window.__siege.gfxInfo?.() ?? null');
  return {
    fps: Math.round((n / SEC) * 10) / 10,
    p90: perf?.p90,
    p99: perf?.p99,
    cpu: perf?.cpu,
    gfx: perf?.gfx,
    draws: info?.calls,
    tris: info?.triangles,
  };
}

let chromeRef = null;
setTimeout(() => {
  console.error(`tvrda granica ${LIMIT} s: gasim Chrome i izlazim`);
  try {
    chromeRef?.close().catch(() => {});
  } finally {
    // cdp.cjs na 'exit' ubija sve svoje Chrome procese (SIGKILL)
    setTimeout(() => process.exit(2), 2000).unref();
  }
}, LIMIT * 1000).unref();

(async () => {
  if (freeMb() < 1500)
    throw new Error(`premalo slobodne memorije (${Math.round(freeMb())} MB < 1500): ne pokrecem Chrome`);
  fs.mkdirSync(OUT, { recursive: true });
  const chrome = (chromeRef = await launch());
  const results = [];
  try {
    for (const b of BACKENDS) {
      const t = await open(chrome, b, SHOT_GFX);
      await sleep(2500);
      await t.shot(path.join(OUT, `${b}-livada.png`));
      if (GAME) {
        await t.ev('(window.__siege.autoPlay(), 1)');
        await t.until(`window.__siege.mode === 'game'`, 30000);
        await sleep(9000);
        await t.shot(path.join(OUT, `${b}-partija.png`));
      }
      t.close();
      for (const gfx of PERF) {
        if (freeMb() < 1500) throw new Error('premalo slobodne memorije: prekidam merenje');
        const p = await open(chrome, b, gfx);
        if (HORDE) {
          // horda koja prezivi merenje (isto kao perf-check): merimo crtanje i simulaciju, ne borbu
          await p.ev('(window.__siege.autoPlay(), 1)');
          await p.until(`window.__siege.mode === 'game'`, 30000);
          await p.ev(`(() => {
            const S = window.__siege, s = S.state, c = S.director.cam;
            s.well.dmg = 0; s.well.hp = s.well.maxHp = 1e9;
            const kinds = ['drekavac', 'vukodlak', 'psoglav', 'bauk'];
            for (let i = 0; i < 4; i++) S.spawn(kinds[i], c.cx, c.cz, Math.round(${HORDE} / 4), 16);
            for (const e of s.enemies) e.hp = e.maxHp = 1e7;
          })()`);
          await sleep(3000);
        }
        results.push({ backend: b, level: gfx, horde: HORDE, ...(await fps(p)) });
        p.close();
      }
    }
    if (results.length) console.table(results);
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    console.log(`OK: slike u ${path.relative(process.cwd(), OUT)}`);
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
