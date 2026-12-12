// Provera talenata na racunaru (/siege/) u headless Chrome-u, bez servera: izbor prve magije tasterom, panel (T),
// uzimanje cvora duplim klikom, zakljucane magije na kartici. Upotreba: node tools/talent-check.cjs [--out=dir]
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
    await t.ev(`(window.__siege.setHostPlays(true), window.__siege.start(), 1)`);
    await t.until(`window.__siege.mode === 'game' && !document.querySelector('.hp-first').hidden`, 30000);
    const key = async code => {
      await t.ev(
        `(document.dispatchEvent(new KeyboardEvent('keydown',{code:'${code}',key:'${code}',bubbles:true})),document.dispatchEvent(new KeyboardEvent('keyup',{code:'${code}',bubbles:true})),1)`,
      );
    };
    const tal = 'window.__siege.state.players.host.tal';
    await key('Digit8');
    await t.until(`!!document.querySelector('.hp-first .choice.on')`, 20000);
    await t.shot(path.join(OUT, 'siege-prva-magija.png'));
    await key('Enter');
    await t.until(`${tal}.open.filter(Boolean).length === 1`, 20000);
    await t.until(`document.querySelector('.hp-first').hidden`, 20000);
    // nivo 7: ima poena za trosenje
    await t.ev(`(()=>{const h=window.__siege.state.players.host;h.level=7;${tal}.points+=6;return 1})()`);
    await key('KeyT');
    await t.until(
      `!document.querySelector('.hp-tal').hidden && document.querySelectorAll('.hp-tal .tal-n.can').length > 2`,
      20000,
    );
    const before = await t.ev(`${tal}.points`);
    await t.ev(`(()=>{const s='.hp-tal .tal-n.can';for(let i=0;i<2;i++)document.querySelector(s).click();return 1})()`);
    await t.until(`${tal}.points === ${before - 1}`, 20000);
    await sleep(1500);
    await t.shot(path.join(OUT, 'siege-talenti.png'));
    await key('Escape');
    await t.until(`document.querySelector('.hp-tal').hidden`, 20000);
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    console.log('OK: prva magija, panel talenata i uzimanje cvora');
  } catch (e) {
    if (chrome.problems.length) e.message += `\ngreske u browseru:\n${chrome.problems.slice(0, 5).join('\n')}`;
    throw e;
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
