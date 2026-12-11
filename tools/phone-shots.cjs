// Slike i provera rasporeda telefona (/dev/pad.html) u headless Chrome-u, bez servera (fajlovi idu sa diska).
// Upotreba: node tools/phone-shots.cjs [--out=dir] [--only=deo-imena]
const path = require('path');
const { launch, sleep } = require('./cdp.cjs');
const arg = k => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1];
const OUT = arg('out') ?? path.join(__dirname, '..', 'docs', 'img');
const ROOT = path.join(__dirname, '..', 'public');

const SHOTS = [];
for (const [w, h] of [
  [844, 390],
  [740, 360],
])
  for (const [name, q] of [
    ['igra', 's=full'],
    ['glasanje', 's=vote'],
    ['izbor-nivoa', 's=choice'],
    ['kartica', 's=full&panel=inv&item=1'],
    ['prva-magija', 's=first'],
    ['talenti', 's=talents&panel=tal&node=2'],
  ])
    SHOTS.push({ name: `phone-B-${name}-${w}x${h}`, w, h, q: `${q}&view=B` });
for (const [w, h] of [
  [360, 780],
  [390, 844],
])
  for (const [name, q] of [
    ['igra', 's=full'],
    ['glasanje', 's=vote'],
    ['prva-magija', 's=first'],
    ['talenti', 's=talents&panel=tal&node=2'],
    ['izbor-nivoa', 's=choice'],
  ])
    SHOTS.push({ name: `phone-A-${name}-${w}x${h}`, w, h, q: `${q}&view=A` });
SHOTS.push({ name: 'phone-A-igra-844x390', w: 844, h: 390, q: 's=full&view=A' });

(async () => {
  const chrome = await launch();
  try {
    for (const s of SHOTS.filter(x => !arg('only') || x.name.includes(arg('only')))) {
      const url = `http://tda.local/dev/pad.html?bare=1&lang=sr&${s.q}`;
      const t = await chrome.tab(url, { width: s.w, height: s.h, mobile: true, label: s.name, files: ROOT, dpr: 2 });
      await t.until('!!window.__ui', 20000);
      if (s.q.includes('view=B')) await t.until('window.__ui.g3d?.ready', 40000).catch(e => console.log(e.message));
      await sleep(1500);
      await t.shot(path.join(OUT, `${s.name}.png`));
      console.log(s.name);
      await t.send('Page.close');
    }
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
