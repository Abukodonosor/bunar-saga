// Merenje fps-a i ucitavanja u Chrome-u (TDA_GPU=1 za pravi GPU; TDA_GPU_ANGLE=vulkan za drugi GPU ako ga ima):
//  - veliki ekran: /siege/ -> vreme ucitavanja (window.__loadTimes), Auto play partija sa botovima + horda od --n
//    cudovista oko kamere, pa fps i percentili frejma (window.__perf) za automatski i za stalni 'high' kvalitet;
//  - telefon, prikaz B: /dev/pad.html?view=B&foes=N (lazni svet) na 390x844 -> fps i automatski nivo.
// Upotreba: TDA_GPU=1 node tools/perf-check.cjs [--n=300] [--size=1920x1080] [--sec=8] [--phone=1]
// Pokrece jedan Chrome (bez zvuka) i server u ovom procesu; oba se gase i kad merenje padne.
const { start } = require('../server.cjs');
const { launch } = require('./cdp.cjs');

const arg = (name, d) => process.argv.find(a => a.startsWith(`--${name}=`))?.split('=')[1] ?? d;
const N = +arg('n', 300),
  SEC = +arg('sec', 8),
  [W, H] = arg('size', '1920x1080').split('x').map(Number);
const wait = ms => new Promise(r => setTimeout(r, ms));

async function bigScreen(chrome, port, gfx) {
  const tab = await chrome.tab(`http://localhost:${port}/siege/`, { width: W, height: H, label: `siege ${gfx}` });
  await tab.send('Page.bringToFront');
  await tab.ev(`localStorage.setItem('tda.gfx', '${gfx}'), localStorage.setItem('tda.audio', '{"muted":true}')`);
  await tab.ev('location.reload()');
  await tab.until('window.__loadTimes', 60000);
  const load = await tab.ev('window.__loadTimes');
  await tab.ev('window.__siege.autoPlay()');
  await tab.until("window.__siege.mode === 'game'", 20000);
  // horda koja prezivi merenje: mnogo zivota, bunar ne puca i ne pada (merimo crtanje i simulaciju, ne borbu)
  await tab.ev(`(() => {
    const S = window.__siege, s = S.state, c = S.director.cam;
    s.well.dmg = 0; s.well.hp = s.well.maxHp = 1e9;
    const kinds = ['drekavac', 'vukodlak', 'psoglav', 'bauk'];
    for (let i = 0; i < 4; i++) S.spawn(kinds[i], c.cx, c.cz, Math.round(${N} / 4), 16);
    for (const e of s.enemies) e.hp = e.maxHp = 1e7;
  })()`);
  await wait(SEC * 1000);
  const perf = await tab.ev('window.__perf()');
  // sta kosta: isto merenje bez terena, bez jedinica, bez naknadne obrade (samo za 'auto' prolaz)
  const parts = {};
  if (arg('split', '0') !== '0' && gfx === 'auto')
    for (const ks of [['noTerrain'], ['noUnits'], ['noPost'], ['noTerrain', 'noUnits', 'noPost']]) {
      for (const k of ks) await tab.ev(`window.__dbg.${k} = true`);
      await wait(3000);
      const q = await tab.ev('window.__perf()');
      parts[ks.join('+')] = `${q.fps} fps (p90 ${q.p90}, CPU ${q.cpu})`;
      for (const k of ks) await tab.ev(`window.__dbg.${k} = false`);
    }
  let top = null;
  if (arg('profile', '0') !== '0' && gfx === 'auto') {
    // CPU profil 5 s: funkcije sa najvise sopstvenog vremena (gde ide JS vreme frejma)
    await tab.send('Profiler.enable');
    await tab.send('Profiler.start');
    await wait(5000);
    const { profile } = await tab.send('Profiler.stop');
    const dt = profile.timeDeltas,
      self = new Map(),
      byId = new Map(profile.nodes.map(nd => [nd.id, nd]));
    profile.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + (dt[i] || 0)));
    const agg = new Map();
    for (const [id, us] of self) {
      const cf = byId.get(id).callFrame,
        key = `${cf.functionName || '(anon)'} ${cf.url.split('/').slice(-2).join('/')}:${cf.lineNumber + 1}`;
      agg.set(key, (agg.get(key) || 0) + us);
    }
    const total = [...agg.values()].reduce((a, b) => a + b, 0);
    top = [...agg]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
      .map(([k, us]) => `    ${((100 * us) / total).toFixed(1).padStart(5)}%  ${k}`);
  }
  const gpu = await tab.ev(
    `(() => { const c = document.createElement('canvas').getContext('webgl2'); const d = c.getExtension('WEBGL_debug_renderer_info'); return d ? c.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?'; })()`,
  );
  tab.close();
  return { gfx, load, perf, gpu, top, parts };
}

async function phone(chrome, port, foes) {
  const tab = await chrome.tab(`http://localhost:${port}/dev/pad.html?s=play&view=B&foes=${foes}`, {
    width: 390,
    height: 844,
    label: `telefon B ${foes}`,
    mobile: true,
  });
  await tab.send('Page.bringToFront');
  // telefon bira kvalitet sam (isti origin kao veliki ekran: ocisti izbor sa merenja velikog ekrana)
  await tab.ev(`localStorage.setItem('tda.gfx', 'auto')`);
  await tab.ev('location.reload()');
  await tab.until('window.__ui?.g3d?.stats?.().fps > 0', 30000);
  await wait(SEC * 1000);
  const st = await tab.ev('window.__ui.g3d.stats()');
  tab.close();
  return { foes, fps: st.fps, ents: st.ents, gfx: st.gfx, autoLevel: st.autoLevel, canvas: st.canvas };
}

(async () => {
  const { port, stop } = await start(0, { log: () => {} });
  const chrome = await launch();
  try {
    for (const gfx of ['auto', 'high']) {
      const r = await bigScreen(chrome, port, gfx);
      const p = r.perf,
        l = r.load;
      console.log(
        `veliki ekran ${W}x${H} [${gfx}] ${r.gpu}\n` +
          `  ucitavanje ${l.total} ms (moduli ${l.modules}, sadrzaj ${l.setup}, svet ${l.world}, modeli ${l.models})\n` +
          `  ${p.fps} fps, p90 ${p.p90} ms, p99 ${p.p99} ms, CPU ${p.cpu} ms | nivo ${p.gfx} | cudovista ${p.enemies}, poziva ${p.draws}, ` +
          `instanci ${p.instances}, platno ${p.w}x${p.h}`,
      );
      for (const [k, v] of Object.entries(r.parts)) console.log(`  bez ${k.replace(/no/g, '')}: ${v}`);
      if (r.top) console.log('  CPU profil (sopstveno vreme):\n' + r.top.join('\n'));
    }
    if (arg('phone', '1') !== '0')
      for (const foes of [40, 150]) {
        const r = await phone(chrome, port, foes);
        console.log(
          `telefon B 390x844, ${foes} cudovista: ${r.fps} fps | izbor ${r.gfx}, nivo ${r.autoLevel} | ` +
            `entiteta ${r.ents}, platno ${r.canvas.join('x')}`,
        );
      }
  } finally {
    await chrome.close();
    await stop();
  }
})().catch(e => {
  console.error(e);
  process.exit(1);
});
