// Podesavanje „Parry i kombo (eksperimentalno)“ u lobiju velikog ekrana (docs/KOMBO.md) u headless Chrome-u, bez
// servera: podrazumevano iskljuceno, klik ga ukljucuje i pamti (localStorage 'tda.kombo'), partija pocinje sa tim
// pravilom (s.kombo), a za vreme partije se vise ne menja. Slika lobija ide u docs/img.
// Upotreba: node tools/kombo-lobby-check.cjs [--out=dir]
const assert = require('assert');
const path = require('path');
const { launch, sleep } = require('./cdp.cjs');
const OUT = process.argv.find(a => a.startsWith('--out='))?.split('=')[1] ?? path.join(__dirname, '..', 'docs', 'img');

(async () => {
  const chrome = await launch();
  try {
    const open = async (label, extra = '') => {
      const t = await chrome.tab('http://tda.local/siege/', {
        label,
        width: 1920,
        height: 891,
        files: path.join(__dirname, '..', 'public'),
        init: `localStorage.setItem('tda.mode','opsada');localStorage.setItem('tda.lang','sr');localStorage.setItem('tda.nick','Proba');${extra}`,
      });
      await t.until(`!!window.__siege && !document.getElementById('loading')`, 60000);
      await sleep(800);
      return t;
    };
    const btn = t => t.ev(`document.querySelector('#set-kombo').textContent.replace(/\\s+/g, ' ').trim()`);
    const click = t => t.ev(`(document.querySelector('#set-kombo').click(), 1)`);
    const start = async t => {
      await t.ev('(window.__siege.setHostPlays(true), window.__siege.start(), 1)');
      await t.until(`window.__siege.mode === 'game'`, 30000);
    };

    // 1. podrazumevano iskljuceno, partija bez kombo-a
    const a = await open('podrazumevano', `localStorage.removeItem('tda.kombo');`);
    assert.equal(await btn(a), 'Parry i kombo (eksperimentalno) ne');
    await start(a);
    assert.equal(await a.ev('window.__siege.state.kombo'), null, 'iskljuceno: nema kombo-a u partiji');
    assert.equal(await a.ev('window.__siege.state.heroes[0].kombo'), null);
    a.close();

    // 2. klik ukljucuje i pamti; posle osvezavanja i dalje ukljuceno; partija ga ima; za vreme partije se ne menja
    const b = await open('klik');
    await click(b);
    assert.equal(await btn(b), 'Parry i kombo (eksperimentalno) da');
    assert.equal(await b.ev(`localStorage.getItem('tda.kombo')`), '1');
    await b.shot(path.join(OUT, 'lobi-kombo-1920x891.png'));
    b.close();
    const c = await open('zapamceno');
    assert.equal(await btn(c), 'Parry i kombo (eksperimentalno) da', 'zapamceno u pregledacu domacina');
    await start(c);
    assert.ok(await c.ev('!!window.__siege.state.kombo'), 'ukljuceno: partija ima kombo');
    assert.ok(await c.ev('!!window.__siege.state.heroes[0].kombo'));
    await click(c); // dugme je u lobiju; i kad bi se kliknulo, partija ostaje kakva je pocela
    assert.equal(await c.ev(`localStorage.getItem('tda.kombo')`), '1', 'u partiji se ne menja');
    assert.ok(await c.ev('!!window.__siege.state.kombo'));
    c.close();
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    console.log('OK: podrazumevano iskljuceno, klik ukljucuje i pamti, partija prati izbor, u partiji se ne menja');
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
