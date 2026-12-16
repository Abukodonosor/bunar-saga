// Najava sledeceg ulaza na velikom ekranu (1920x891) u headless Chrome-u, bez servera: tekst u gornjoj traci sa
// odbrojavanjem, strelice na ivici ekrana prema ulazima van kadra (po jedna za svaki sledeci), pa slika u docs/img.
// Upotreba: node tools/gate-check.cjs [--out=dir]
const assert = require('assert');
const path = require('path');
const { launch, sleep } = require('./cdp.cjs');
const OUT = process.argv.find(a => a.startsWith('--out='))?.split('=')[1] ?? path.join(__dirname, '..', 'docs', 'img');

(async () => {
  const chrome = await launch();
  try {
    const t = await chrome.tab('http://tda.local/siege/', {
      label: 'racunar',
      width: 1920,
      height: 891,
      files: path.join(__dirname, '..', 'public'),
      init: `localStorage.setItem('tda.mode','td');localStorage.setItem('tda.hostPlays','1');localStorage.setItem('tda.nick','Proba')`,
    });
    await t.until(`!!window.__siege && !document.getElementById('loading')`, 60000);
    await t.ev('(window.__siege.setHostPlays(true), window.__siege.start(), 1)');
    await t.until(`window.__siege.mode === 'game' && window.__siege.mapId === 'td-centar'`, 30000);
    await t.ev(
      `(() => { const s = __siege.state; __siege.cmd(s.heroes[0].pid, { kind: 'talent', node: 'magija-1' }); return 1 })()`,
    );
    await t.until(`/otvara se .*kapija za \\d+ s/.test(document.getElementById('h-obj').textContent)`, 10000);
    const text = await t.ev(`document.getElementById('h-obj').textContent`);
    assert.match(text, /^Talas 1: otvara(ju)? se .*za \d+ s$/, text);
    const n = await t.ev(`__siege.state.td.lanes.filter(L => L.from === 1).length`);
    await t.until(`[...document.querySelectorAll('.gate-arrow')].filter(a => !a.hidden).length === ${n}`, 10000);
    await sleep(1200);
    await t.shot(path.join(OUT, 'td-kapija-1920x891.png'));
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    console.log(`OK: "${text}", strelica ${n}`);
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
