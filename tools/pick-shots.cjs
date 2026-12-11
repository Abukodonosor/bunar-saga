// Screenshotovi ekrana izbora junaka na telefonu (docs/KONTROLE.md 7.3) iz dev stranice (/dev/pad.html, lazni
// pogled sa svih 20 junaka): uspravno 360x780 (glavni, opis magije, traka na drugoj druzini, izabran i spreman) i
// polozeno 844x390. Jedan Chrome, jedan tab (portreti se pamte u sessionStorage taba, pa se crtaju samo jednom),
// server u ovom procesu; oba se gase i kad nesto pukne. Slike su u CSS velicini (deviceScaleFactor 1).
// Upotreba: node tools/pick-shots.cjs [--out=docs/img]
const path = require('path');
const { start } = require('../server.cjs');
const { launch, sleep } = require('./cdp.cjs');

const OUT = process.argv.find(a => a.startsWith('--out='))?.split('=')[1] ?? path.join(__dirname, '..', 'docs', 'img');
const SHOTS = [
  // [datoteka, upit dev stranice, sirina, visina]
  ['phone-pick2-main.png', 's=pick&hero=gilgames', 360, 780],
  ['phone-pick2-ability.png', 's=pick&hero=tesla&abil=3', 360, 780],
  ['phone-pick2-strip.png', 's=pick&hero=perun', 360, 780],
  ['phone-pick2-picked.png', 's=picked', 360, 780],
  ['phone-pick2-landscape.png', 's=pick&hero=jarilo&abil=1', 844, 390],
];

// u stranici: pravougaonici glavnih delova i delovi koji izlaze van ekrana ili se prelivaju
const LAYOUT = `(() => {
  const r = s => { const e = document.querySelector(s); if (!e || e.hidden) return null;
    const b = e.getBoundingClientRect(); return [s, Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
  const parts = ['.pk-head', '.pk-stage', '.pk-abils', '.pk-stats', '.pk-strip', '.pk-foot', '.pk-pop'].map(r).filter(Boolean);
  const out = parts.filter(([, x, y, w, h]) => x < 0 || y < 0 || x + w > innerWidth + 1 || y + h > innerHeight + 1).map(p => p[0]);
  const over = [...document.querySelectorAll('.scr-pick *')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1
    && !e.matches('.pk-strip, .pk-strip *') && getComputedStyle(e).overflow !== 'visible').map(e => e.className).slice(0, 6);
  return { parts: parts.map(p => p.join(':')), out, over, gl: !!document.querySelector('.pk-stage canvas') };
})()`;

(async () => {
  const { port, stop } = await start(0);
  const chrome = await launch();
  try {
    const base = `http://127.0.0.1:${port}/dev/pad.html?bare=1&lang=sr`;
    const tab = await chrome.tab('about:blank', { width: 360, height: 780, mobile: true, label: 'izbor' });
    let first = true;
    for (const [file, qs, w, h] of SHOTS) {
      await tab.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true });
      await tab.go(`${base}&${qs}`);
      // cekanja ne obaraju alat: slika se pravi i kad nesto kasni (ispis kaze sta)
      const wait = (expr, ms) => tab.until(expr, ms).catch(e => console.log(`upozorenje: ${e.message}`));
      await wait(`!!document.querySelector('.pk-stage canvas.portrait-gl')`, 30000);
      // prvi put: svi portreti trake (crtaju se izmedju kadrova pozornice); posle stizu iz sessionStorage
      await wait(`[...document.querySelectorAll('.pk-pt img')].every(i => !i.hidden)`, first ? 120000 : 20000);
      first = false;
      await sleep(1500); // skrol trake i prelaz junaka
      await tab.shot(path.join(OUT, file));
      // raspored: sve na ekranu, nista se ne preliva (ispis za proveru uz sliku)
      const lay = await tab.ev(LAYOUT);
      console.log(`${file} (${w}x${h}) ${JSON.stringify(lay)}`);
    }
    tab.close();
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    console.log(`OK: ${SHOTS.length} slika u ${OUT}`);
  } finally {
    await chrome.close();
    await stop(200);
  }
})().catch(e => {
  console.error(e);
  process.exit(1);
});
