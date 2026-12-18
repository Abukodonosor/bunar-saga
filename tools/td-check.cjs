// TD mod na velikom ekranu u headless Chrome-u, bez servera: izbor moda, traka za gradnju (H i brojevi), lavirint sa prikazom puta (Q),
// zatvoren put, grana, pa premotana partija botova; slike idu u docs/img. Upotreba: node tools/td-check.cjs [--out=dir]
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
      init: `localStorage.setItem('tda.renderer','${process.env.TDA_RENDERER || 'gl'}');localStorage.setItem('tda.mode','td');localStorage.setItem('tda.hostPlays','1');localStorage.setItem('tda.nick','Proba')`,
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
    // prva magija je izabrana, da prozor izbora ne zaklanja
    await t.ev(`(() => { const s = __siege.state, h = s.heroes[0]; h.x = 88; h.z = 22; h.gold = 1e5; s.td.t = 1e6;
      __siege.cmd(h.pid, { kind: 'talent', node: 'magija-1' }); return 1 })()`);
    await sleep(2500);
    // cik-cak od zidova: cetiri reda sa naizmenicnim prolazom
    const row = (z, from, to) =>
      t.ev(`(() => { const s = __siege.state, h = s.heroes[0]; let n = 0;
        for (let x = ${from}; x <= ${to}; x += 2) { h.x = x + 1; h.z = ${z} + 3; n += __siege.cmd(h.pid, { kind: 'build', type: 'zid', cx: x, cz: ${z} }).ok ? 1 : 0 }
        h.x = 88; h.z = 22; return n })()`);
    for (const [k, z] of [12, 16, 20, 24].entries())
      assert.ok((await row(z, k % 2 ? 82 : 84, k % 2 ? 90 : 92)) >= 4, `red ${z}`);
    await key('KeyH');
    await key('Digit9'); // kategorija Magija
    await key('Digit1'); // Perunov hrast
    await t.until(`__siege.state.heroes[0].tdPick === 'perunov-hrast'`, 5000);
    await key('KeyQ');
    await t.until(`__siege.state.heroes[0].tdPath === true`, 5000);
    await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 800, y: 300 });
    await sleep(1200);
    const shown = await t.ev(`document.querySelector('.tdp .path').textContent`);
    assert.match(shown, /Put \d+ \(\+\d\d\)/, `duzina i produzenje puta: ${shown}`);
    await t.shot(path.join(OUT, 'td-lavirint-racunar.png'));
    // zatvori put: crvena linija i obelezena kula
    await row(28, 82, 92);
    await t.until(`!!document.querySelector('.tdp .path.shut')`, 5000);
    await sleep(900);
    await t.shot(path.join(OUT, 'td-zatvoren-racunar.png'));
    // grana: kula u blizini na nivou 2
    await t.ev(`(() => { const s = __siege.state, h = s.heroes[0]; h.x = 88; h.z = 36;
      const r = __siege.cmd(h.pid, { kind: 'build', type: 'perunov-hrast', cx: 90, cz: 36 });
      __siege.cmd(h.pid, { kind: 'upgrade', tower: r.id }); window.__r = r; return 1 })()`);
    assert.ok(await t.ev('__r.ok'), 'kula je sagradjena');
    await t.until(`document.querySelectorAll('#host-panels .tdp-br button').length === 2`, 5000);
    await t.shot(path.join(OUT, 'td-grane-racunar.png'));
    await t.ev(`(document.querySelector('#host-panels .tdp-br button').click(), 1)`);
    await t.until(`__siege.state.td.byId.get(__r.id).level === 3`, 5000);
    await key('Escape');
    await t.until(`__siege.state.heroes[0].tdPick === null`, 5000);
    // partija botova: premotaj do talasa sa bosom i uslikaj borbu
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    t.close();
    const b = await chrome.tab('http://tda.local/siege/', {
      label: 'botovi',
      files: path.join(__dirname, '..', 'public'),
      init: `localStorage.setItem('tda.renderer','${process.env.TDA_RENDERER || 'gl'}');localStorage.setItem('tda.mode','td');localStorage.setItem('tda.hostPlays','0')`,
    });
    await b.until(`!!window.__siege && !document.getElementById('loading')`, 60000);
    await b.ev('(window.__siege.autoPlay(), 1)');
    await b.until(`window.__siege.mode === 'game'`, 30000);
    await b.ev(
      `(() => { for (let i = 0; i < 200 && __siege.state.td.wave < 10 && !__siege.state.over; i++) __siege.advance(5); __siege.advance(22); __siege.state.heroes[0].tdPath = true; return 1 })()`,
    );
    await sleep(5000);
    console.log(
      await b.ev(
        `JSON.stringify({ talas: __siege.state.td.wave, kula: __siege.state.td.towers.length, junaka: __siege.state.heroes.length })`,
      ),
    );
    await b.shot(path.join(OUT, 'td-borba.png'));
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    console.log('OK: traka, lavirint, zatvoren put, grane, partija botova');
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
