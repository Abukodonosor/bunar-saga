// TD mod na velikom ekranu u headless Chrome-u, bez servera: izbor moda, traka za gradnju (H i brojevi, klik na tlo),
// grana, pa premotana partija botova; slike idu u docs/img. Upotreba: node tools/td-check.cjs [--out=dir]
const assert = require('assert');
const path = require('path');
const { launch, sleep } = require('./cdp.cjs');
const OUT = process.argv.find(a => a.startsWith('--out='))?.split('=')[1] ?? path.join(__dirname, '..', 'docs', 'img');

(async () => {
  const chrome = await launch();
  try {
    const t = await chrome.tab('http://tda.local/siege/', {
      label: 'racunar',
      files: path.join(__dirname, '..', 'public'),
      init: `localStorage.setItem('tda.mode','td');localStorage.setItem('tda.hostPlays','1');localStorage.setItem('tda.nick','Proba')`,
    });
    await t.until(`!!window.__siege && !document.getElementById('loading')`, 60000);
    await t.ev('(window.__siege.setHostPlays(true), window.__siege.start(), 1)');
    await t.until(`window.__siege.mode === 'game' && window.__siege.mapId === 'td-centar'`, 30000);
    await sleep(2500);
    const key = async code => {
      const k = { code, key: code.replace(/Digit|Key/, '') };
      await t.send('Input.dispatchKeyEvent', { type: 'keyDown', ...k });
      await t.send('Input.dispatchKeyEvent', { type: 'keyUp', ...k });
    };
    // junak pored mesta uz severni put, traka otvorena, Perunov hrast (taster 4) pod misem
    await t.ev(
      `(() => { const s = __siege.state, h = s.heroes[0]; h.x = 92; h.z = 66; h.gold = 5000; s.td.t = 1e6; return 1 })()`,
    );
    await sleep(2500);
    await key('KeyH');
    await key('Digit4');
    await t.until(`__siege.state.heroes[0].tdPick === 'perunov-hrast'`, 5000);
    await sleep(400);
    await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 700, y: 300 });
    await sleep(600);
    await t.shot(path.join(OUT, 'td-traka-racunar.png'));
    const built = await t.ev(`(() => { const s = __siege.state, h = s.heroes[0];
      const r = __siege.cmd(h.pid, { kind: 'build', type: 'perunov-hrast', cx: 90, cz: 62 });
      __siege.cmd(h.pid, { kind: 'upgrade', tower: r.id }); return r.ok })()`);
    assert.ok(built, 'kula je sagradjena');
    await sleep(900);
    await t.shot(path.join(OUT, 'td-grane-racunar.png'));
    assert.equal(await t.ev(`document.querySelectorAll('#host-panels .tdp-br button').length`), 2, 'dve grane');
    await t.ev(`(document.querySelector('#host-panels .tdp-br button').click(), 1)`);
    await t.until(`__siege.state.td.towers[0].level === 3`, 5000);
    await key('Escape');
    await t.until(`__siege.state.heroes[0].tdPick === null`, 5000);
    // partija botova: premotaj do talasa sa bosom i uslikaj borbu
    await t.ev('(__siege.backToLobby?.(), 1)').catch(() => {});
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    t.close();
    const b = await chrome.tab('http://tda.local/siege/', {
      label: 'botovi',
      files: path.join(__dirname, '..', 'public'),
      init: `localStorage.setItem('tda.mode','td');localStorage.setItem('tda.hostPlays','0')`,
    });
    await b.until(`!!window.__siege && !document.getElementById('loading')`, 60000);
    await b.ev('(window.__siege.autoPlay(), 1)');
    await b.until(`window.__siege.mode === 'game'`, 30000);
    await b.ev(
      `(() => { for (let i = 0; i < 200 && __siege.state.td.wave < 10 && !__siege.state.over; i++) __siege.advance(5); __siege.advance(22); return 1 })()`,
    );
    await sleep(5000);
    console.log(
      await b.ev(
        `JSON.stringify({ talas: __siege.state.td.wave, kula: __siege.state.td.towers.length, junaka: __siege.state.heroes.length })`,
      ),
    );
    await b.shot(path.join(OUT, 'td-borba.png'));
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    console.log('OK: traka, grane, partija botova');
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
