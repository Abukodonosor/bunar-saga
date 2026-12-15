// Kolona akcija racunara (siege/action-col.js) na 1920x891 u headless Chrome-u, bez servera: T G E F R uz levu
// ivicu, ne preklapa karticu junaka, mini-mapu, traku gradnje ni panel kule; klik na G otvara traku; strelica skuplja
// kolonu i to se pamti posle osvezavanja. Slike idu u docs/img. Upotreba: node tools/hud-col-check.cjs [--out=dir]
const assert = require('assert');
const path = require('path');
const { launch, sleep } = require('./cdp.cjs');
const OUT = process.argv.find(a => a.startsWith('--out='))?.split('=')[1] ?? path.join(__dirname, '..', 'docs', 'img');

const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

(async () => {
  const chrome = await launch();
  try {
    const open = async label => {
      const t = await chrome.tab('http://tda.local/siege/', {
        label,
        width: 1920,
        height: 891,
        files: path.join(__dirname, '..', 'public'),
        init: `localStorage.setItem('tda.mode','td');localStorage.setItem('tda.hostPlays','1');localStorage.setItem('tda.nick','Proba')`,
      });
      await t.until(`!!window.__siege && !document.getElementById('loading')`, 60000);
      await t.ev('(window.__siege.setHostPlays(true), window.__siege.start(), 1)');
      await t.until(`window.__siege.mode === 'game' && window.__siege.mapId === 'td-centar'`, 30000);
      await t.ev(`(() => { const s = __siege.state, h = s.heroes[0]; h.x = 88; h.z = 30; h.gold = 900; s.td.t = 1e6;
        __siege.cmd(h.pid, { kind: 'talent', node: 'magija-1' }); return 1 })()`);
      await t.until(`!document.querySelector('.act-col').hidden`, 10000);
      await sleep(2000);
      return t;
    };
    const rects = t =>
      t.ev(`(() => {
        const r = e => (e && !e.hidden && e.getClientRects().length && getComputedStyle(e).display !== 'none' ? e.getBoundingClientRect().toJSON() : null);
        return {
          col: r(document.querySelector('.act-col')),
          btns: [...document.querySelectorAll('.act-col .act')].map(b => ({ id: b.dataset.act, ...b.getBoundingClientRect().toJSON(), op: getComputedStyle(b).opacity })),
          card: r(document.querySelector('#h-players .pcard')),
          mm: r([...document.querySelectorAll('.big-minimap')].find(e => e.getClientRects().length && getComputedStyle(e).display !== 'none')),
          tdp: r(document.querySelector('#host-panels .tdp')),
          tds: r(document.querySelector('#host-panels .tds')),
        };
      })()`);
    const t = await open('racunar');
    // mini-mapa se pojavi tek posle prvog crtanja
    await t.until(
      `[...document.querySelectorAll('.big-minimap')].some(e => e.getClientRects().length && getComputedStyle(e).display !== 'none')`,
      10000,
    );
    let R = await rects(t);
    assert.deepEqual(
      R.btns.map(b => b.id),
      ['talents', 'build', 'shop', 'inv', 'recall'],
    );
    for (const b of R.btns) {
      assert.ok(b.width >= 36 && b.width <= 40, `${b.id}: ${b.width} px`);
      assert.ok(b.left < 60, `${b.id} uz levu ivicu`);
    }
    for (let i = 1; i < R.btns.length; i++) assert.ok(R.btns[i].top >= R.btns[i - 1].bottom, 'jedna ispod druge');
    assert.ok(Number(R.btns.find(b => b.id === 'shop').op) <= 0.65, 'u mirovanju poluprovidno');
    for (const k of ['card', 'mm'])
      assert.ok(R[k] && !overlap(R.col, R[k]), `kolona ne preklapa ${k}: ${JSON.stringify([R.col, R[k]])}`);
    assert.ok(await t.ev(`document.querySelector('.act-build').classList.contains('attn')`), 'ima zlata: tacka');
    assert.equal(await t.ev(`document.querySelector('.act-build em').textContent`), '0/16');
    await t.shot(path.join(OUT, 'hud-kolona-1920x891.png'));
    // klik na G: traka gradnje se otvara pored kolone
    await t.ev(`(document.querySelector('.act-build').click(), 1)`);
    await t.until(`!document.querySelector('#host-panels .tdp').hidden`, 5000);
    await sleep(600);
    R = await rects(t);
    assert.ok(R.tdp && !overlap(R.col, R.tdp), 'traka je pored kolone');
    await t.until(`document.querySelector('.act-build').classList.contains('on')`, 3000);
    await t.shot(path.join(OUT, 'hud-kolona-gradnja-1920x891.png'));
    await t.ev(`(document.querySelector('.act-build').click(), 1)`);
    await t.until(`document.querySelector('#host-panels .tdp').hidden`, 5000);
    // panel kule uz kulu na levoj ivici ne ide preko kolone
    await t.ev(`(() => { const s = __siege.state, h = s.heroes[0]; h.x = 60; h.z = 89;
      const r = __siege.cmd(h.pid, { kind: 'build', type: 'strelara', cx: 58, cz: 86 });
      __siege.cmd(h.pid, { kind: 'select', tower: r.id }); return r.ok })()`);
    await t.until(`!document.querySelector('#host-panels .tds').hidden`, 5000);
    await sleep(1500);
    R = await rects(t);
    assert.ok(R.tds && !overlap(R.col, R.tds), 'panel kule ne preklapa kolonu');
    // strelica: skupljena kolona se pamti
    await t.ev(`(document.querySelector('.act-fold').click(), 1)`);
    assert.ok(await t.ev(`document.querySelector('.act-list').hidden`));
    t.close();
    const t2 = await open('ponovo');
    assert.ok(await t2.ev(`document.querySelector('.act-list').hidden`), 'skupljena ostaje skupljena');
    await t2.ev(`(document.querySelector('.act-fold').click(), 1)`);
    assert.equal(await t2.ev(`localStorage.getItem('tda.actcol')`), '1');
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    console.log('OK: kolona T G E F R uz levu ivicu, bez preklapanja, G otvara traku, skupljanje se pamti');
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
