// Proba bosa na velikom ekranu (1920x891) u headless Chrome-u, bez servera: /siege/?boss=<id> skace u arenu, ceka
// najavu bosa i prvu najavu mehanike („POMERI SE!"...), pa slika u docs/img. Upotreba:
//   node tools/boss-check.cjs [--out=dir] [--boss=babaroga,bascelik]
const assert = require('assert');
const path = require('path');
const { launch, sleep } = require('./cdp.cjs');
const arg = k => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1];
const OUT = arg('out') ?? path.join(__dirname, '..', 'docs', 'img');
const BOSSES = (arg('boss') ?? 'babaroga,bascelik').split(',');

(async () => {
  const chrome = await launch();
  try {
    for (const boss of BOSSES) {
      const t = await chrome.tab(`http://tda.local/siege/?boss=${boss}`, {
        label: boss,
        width: 1920,
        height: 891,
        files: path.join(__dirname, '..', 'public'),
        init: `localStorage.setItem('tda.mode','opsada');localStorage.setItem('tda.hostPlays','1');localStorage.setItem('tda.nick','Proba')`,
      });
      await t.until(`!!window.__siege && !document.getElementById('loading')`, 60000);
      await t.ev('(window.__siege.setHostPlays(true), window.__siege.start(), 1)');
      // headless crta sporo (softverski), pa igra tece sporo: 4x brzina (dugme u traci)
      await sleep(1500);
      await t.ev(`([...document.querySelectorAll('button')].find(b => b.textContent.trim() === '4x')?.click(), 1)`);
      await t.until(
        `window.__siege.mode === 'game' && (window.__siege.state?.enemies ?? []).some(e => e.boss && e.kind === '${boss}')`,
        30000,
      );
      // junak racunara ide na bosa (bot ga vodi), da boss pocne sa magijama
      await t.ev(`(() => { const s = __siege.state; s.mods.dmgTaken = 0.2; return 1 })()`);
      await t.until(
        `document.getElementById('banner')?.dataset.kind === 'alert' && !document.getElementById('banner').hidden`,
        90000,
      );
      // slika odmah (na 4x najava traje kratko)
      await t.shot(path.join(OUT, `boss-${boss}-1920x891.png`));
      const text = await t.ev(`document.getElementById('banner').textContent`);
      assert.ok(text.length > 3, text);
      console.log(`${boss}: najava "${text}"`);
      t.close();
    }
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
