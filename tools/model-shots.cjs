// Screenshotovi voxel modela iz galerije (public/dev/models.html) u headless Chrome-u.
// Upotreba: node tools/model-shots.cjs [--out=docs/img/models] [--ids=marko,vukodlak] [--anims=idle,walk,attack]
//           [--groups] (pregled cele grupe u jednoj slici) [--size=900x700]
//           [--grid-ids=a,b,c --grid-name=_ime] (grupna slika samo odabranih modela)
// Za svaki model: pogled 3/4 sa prednje strane u svakoj animaciji (zaustavljen trenutak), pa LOD 'horde' ako postoji.
const path = require('path');
const { start } = require('../server.cjs');
const { launch } = require('./cdp.cjs');

const arg = (name, d) => process.argv.find(a => a.startsWith(`--${name}=`))?.split('=')[1] ?? d;
const OUT = path.resolve(arg('out', 'docs/img/models'));
const [W, H] = arg('size', '900x700').split('x').map(Number);
const ANIMS = arg('anims', 'idle,walk,attack').split(',');
// trenutak u animaciji koji najbolje pokazuje pozu (udarac je oko sredine)
const T = { idle: 0.4, walk: 0.15, attack: 0.25, cast: 0.4 };

(async () => {
  const { port, stop } = await start(0);
  const chrome = await launch();
  try {
    const base = `http://localhost:${port}/dev/models.html`;
    const tab = await chrome.tab(`${base}?ui=0`, { width: W, height: H, label: 'galerija' });
    await tab.until('window.__gallery?.ready');
    const ids = arg('ids', null)?.split(',') ?? (await tab.ev('window.__gallery.ids'));
    const shots = [];
    // pod opterecenjem masine galerija se ponekad sporo ucita: jos jedan pokusaj pre greske
    const open = async url => {
      for (let k = 0; ; k++) {
        await tab.go(url);
        try {
          return await tab.until('window.__gallery?.ready', 30000);
        } catch (e) {
          if (k >= 1) throw e;
        }
      }
    };
    if (arg('grid-ids', null)) {
      await open(`${base}?ui=0&grid=1&ids=${arg('grid-ids')}&anim=idle&t=0.4&yaw=20&pitch=14`);
      const file = path.join(OUT, `${arg('grid-name', '_grupa')}.png`);
      await tab.shot(file);
      shots.push(file);
      ids.length = arg('ids', null) ? ids.length : 0;
    }
    for (const id of ids) {
      for (const anim of ANIMS) {
        await open(`${base}?ui=0&id=${id}&anim=${anim}&t=${T[anim] ?? 0.3}&yaw=28&pitch=16`);
        const file = path.join(OUT, `${id}-${anim}.png`);
        await tab.shot(file);
        shots.push(file);
      }
      await open(`${base}?ui=0&id=${id}&anim=walk&t=0.15&yaw=28&pitch=16&lod=horde`);
      const hasLod = await tab.ev('document.getElementById("info").textContent');
      if (!/LOD: nema/.test(hasLod ?? '')) {
        const file = path.join(OUT, `${id}-lod.png`);
        await tab.shot(file);
        shots.push(file);
      }
    }
    if (process.argv.includes('--groups'))
      for (const g of ['heroes', 'monsters', 'bosses']) {
        await open(`${base}?ui=0&grid=1&group=${g}&anim=idle&t=0.4&yaw=20&pitch=14`);
        const file = path.join(OUT, `_${g}.png`);
        await tab.shot(file);
        shots.push(file);
      }
    console.log(shots.join('\n'));
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
  } finally {
    await chrome.close();
    await stop(200);
  }
})().catch(e => {
  console.error(e.message);
  process.exit(1);
});
