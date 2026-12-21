// Merenje horde u headless Chrome-u: ucita public/dev/horde.html za n=300 i n=600 (LOD 'horde') i jednom za
// n=300 sa punim modelima (poredjenje), pa ispise vreme frejma, CPU vreme, pozive crtanja, instance i trouglove.
// Upotreba: node tools/horde-bench.cjs [--ns=300,600] [--frames=120] [--full=0] [--size=1280x720]
//                                       [--styles=pixel,realistic,wc3] (stil modela, docs/STILOVI-MODELA.md)
// Stranice se sluze sa diska kroz CDP (bez servera igre). Bez TDA_GPU headless crta softverski (SwiftShader), pa su
// apsolutni fps pesimisticni; pozivi crtanja, instance i trouglovi su isti kao na pravom GPU-u.
// TDA_GPU=1 TDA_GPU_ANGLE=vulkan: pravi GPU (meriti samo kad masina miruje).
const path = require('path');
const { launch } = require('./cdp.cjs');

const arg = (name, d) => process.argv.find(a => a.startsWith(`--${name}=`))?.split('=')[1] ?? d;
const NS = arg('ns', '300,600').split(',').map(Number);
const FRAMES = +arg('frames', 120);
const [W, H] = arg('size', '1280x720').split('x').map(Number);
const STYLES = arg('styles', 'pixel').split(',');

(async () => {
  const chrome = await launch();
  const rows = [];
  try {
    const runs = NS.map(n => ({ n, lod: true }));
    if (arg('full', '1') !== '0') runs.push({ n: NS[0], lod: false });
    for (const style of STYLES)
      for (const { n, lod } of runs) {
        const url = `http://tda.local/dev/horde.html?n=${n}&frames=${FRAMES}&style=${style}${lod ? '' : '&lod=0'}`;
        const tab = await chrome.tab(url, {
          width: W,
          height: H,
          label: `horda ${n} ${style}`,
          files: path.join(__dirname, '..', 'public'),
        });
        await tab.send('Page.bringToFront');
        await tab.until('window.__horde?.done', 180000);
        const h = await tab.ev('window.__horde');
        rows.push(h);
        tab.close();
      }
    console.log(`horda (${W}x${H}, konture ukljucene, ${FRAMES} frejmova posle zagrevanja; SwiftShader)`);
    console.log('n     modeli  stil       frejm ms   fps    CPU ms  JS ms  poziva  instanci  trouglova (GPU)');
    for (const h of rows)
      console.log(
        [
          String(h.n).padEnd(5),
          String(h.lod).padEnd(7),
          String(h.style).padEnd(10),
          String(h.avgFrameMs).padStart(8),
          String(h.fps).padStart(6),
          String(h.avgCpuMs).padStart(8),
          String(h.avgAddMs).padStart(6),
          String(h.stats.drawCalls).padStart(7),
          String(h.stats.instances).padStart(9),
          String(h.gpuTriangles ?? h.triangles).padStart(10),
        ].join(' '),
      );
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exit(1);
});
