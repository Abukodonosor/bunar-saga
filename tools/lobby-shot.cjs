// Slika lobija i HUD-a velikog ekrana u headless Chrome-u, bez servera, i provera izbora tezine: zakljucane se ne
// biraju, „otkljucaj sve" radi, partija krece na izabranoj. Upotreba: node tools/lobby-shot.cjs [--out=dir]
const assert = require('assert');
const path = require('path');
const { launch, sleep } = require('./cdp.cjs');
const OUT = process.argv.find(a => a.startsWith('--out='))?.split('=')[1] ?? path.join(__dirname, '..', 'docs', 'img');

(async () => {
  const chrome = await launch();
  try {
    const t = await chrome.tab('http://tda.local/siege/', {
      width: 1280,
      height: 720,
      label: 'racunar',
      files: path.join(__dirname, '..', 'public'),
    });
    await t.until(`!!window.__siege && !document.getElementById('loading')`, 60000);
    const click = sel => t.ev(`(document.querySelector('${sel}').click(), 1)`);
    const level = () => t.ev(`document.querySelector('.lv.on').dataset.level`);
    await click('[data-level="3"]');
    assert.equal(await level(), '1', 'zakljucana tezina se ne bira');
    await click('#set-all');
    await click('[data-level="3"]');
    assert.equal(await level(), '3');
    await t.ev('(window.__siege.setHostPlays(true), 1)');
    await sleep(1500);
    await t.shot(path.join(OUT, 'siege-lobi-tezine.png'));
    await t.ev('(window.__siege.start(), 1)');
    await t.until(`window.__siege.mode === 'game' && document.getElementById('h-level').textContent === '3'`, 20000);
    assert.equal(await t.ev('window.__siege.state.difficulty'), 3);
    // pobeda: upisuje se i otkljucava sledecu, a ime dobija oznaku
    await t.ev(`(window.__siege.state.over = 'won', 1)`);
    await t.until(`document.getElementById('end-level').textContent.includes('4')`, 20000);
    await t.shot(path.join(OUT, 'siege-kraj-tezina.png'));
    const saved = JSON.parse(await t.ev(`localStorage.getItem('tda.levels')`));
    assert.deepEqual([saved.won.opsada, saved.names['#racunar']], [3, 3]);
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    console.log('OK: izbor tezine, HUD i otkljucavanje');
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
