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
for (const [w, h, view] of [
  [360, 780, 'A'],
  [390, 844, 'A'],
  [844, 390, 'B'],
  [740, 360, 'A'],
])
  for (const [name, q] of [
    ['kule', 's=td&td=svarogova-vatra'],
    ['grane', 's=tdGrana&td=barjak'],
    ['panel', 's=tdKula'],
  ])
    SHOTS.push({ name: `phone-td-${name}-${w}x${h}`, w, h, q: `${q}&view=${view}` });
// pre partije: ulaz, cekanje i izbor junaka na nocnoj sceni sa pocetne strane
for (const [w, h] of [
  [360, 780],
  [390, 844],
  [844, 390],
])
  for (const [name, q] of [
    ['ulaz', 's=join'],
    ['cekanje', 's=wait'],
    ['izbor', 's=pick'],
  ])
    SHOTS.push({ name: `phone-pozadina-${name}-${w}x${h}`, w, h, q });
SHOTS.push({ name: 'phone-A-igra-844x390', w: 844, h: 390, q: 's=full&view=A' });

(async () => {
  const chrome = await launch();
  try {
    for (const s of SHOTS.filter(x => !arg('only') || x.name.includes(arg('only')))) {
      const url = `http://tda.local/dev/pad.html?bare=1&lang=sr&${s.q}`;
      const t = await chrome.tab(url, { width: s.w, height: s.h, mobile: true, label: s.name, files: ROOT, dpr: 2 });
      await t.until('!!window.__ui', 20000);
      if (s.q.includes('view=B')) await t.until('window.__ui.g3d?.ready', 40000).catch(e => console.log(e.message));
      if (s.q === 's=pick') await t.until(`!!document.querySelector('.pk-stage canvas')`, 30000);
      await sleep(s.q === 's=pick' ? 4000 : 1500);
      if (s.q === 's=join') {
        // pravo kucanje (ne skripta) ostaje u polju; pre toga je prazno, uz natpis
        const nick = `document.querySelector('input.nick')`;
        if (await t.ev(`${nick}.value || !${nick}.placeholder`)) throw new Error('polje za nadimak nije prazno');
        await t.shot(path.join(OUT, `${s.name}.png`));
        await t.ev(`(${nick}.focus(), 1)`);
        await t.send('Input.insertText', { text: 'Vila' });
        if ((await t.ev(`${nick}.value`)) !== 'Vila') throw new Error('kucanje u polje za nadimak ne radi');
        console.log(s.name);
        await t.send('Page.close');
        continue;
      }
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
