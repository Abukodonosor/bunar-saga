// Provera glasanja i torbe pravim dodirima i klikovima u headless Chrome-u, bez servera (fajlovi idu sa diska):
// telefon (/dev/pad.html): napitak na jedan dodir, zelja: dodir oznaci, dupli dodir potvrdi; racunar (/siege/): igra
// tece dok traje glasanje, klik oznaci, dupli klik potvrdi, panel nestane. Upotreba: node tools/vote-check.cjs [--out=dir]
const assert = require('assert');
const path = require('path');
const { launch, sleep } = require('./cdp.cjs');
const OUT = process.argv.find(a => a.startsWith('--out='))?.split('=')[1] ?? path.join(__dirname, '..', 'docs', 'img');
const files = path.join(__dirname, '..', 'public');

const center = (t, sel) =>
  t.ev(
    `(()=>{const r=document.querySelector('${sel}').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`,
  );

async function phone(chrome) {
  const t = await chrome.tab('http://tda.local/dev/pad.html?bare=1&lang=sr&view=A&s=vote', {
    width: 844,
    height: 390,
    mobile: true,
    label: 'telefon',
    files,
  });
  await t.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await t.until('!!window.__ui', 20000);
  await sleep(500);
  const tap = async sel => {
    const [x, y] = await center(t, sel);
    await t.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    await t.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const sent = k => t.ev(`JSON.stringify(window.__sent.filter(m=>m.k==='${k}'))`).then(JSON.parse);
  await tap('.bag-slot');
  await sleep(100);
  assert.deepEqual(await sent('item'), [{ k: 'item', slot: 0, act: 'use' }], 'napitak na jedan dodir');
  await tap('.vote-opt:nth-child(2)');
  await sleep(700);
  assert.deepEqual(await sent('vote'), [], 'jedan dodir samo oznaci');
  assert.ok(await t.ev(`document.querySelector('.vote-opt:nth-child(2)').classList.contains('mine')`));
  await tap('.vote-opt:nth-child(3)');
  await tap('.vote-opt:nth-child(3)');
  await sleep(100);
  assert.deepEqual(await sent('vote'), [{ k: 'vote', option: 2 }], 'dupli dodir potvrdi');
  assert.ok(await t.ev(`document.querySelector('.vote-opts').hidden`), 'posle glasa ostaje samo jedan red');
  await t.send('Page.close');
}

async function host(chrome) {
  const t = await chrome.tab('http://tda.local/siege/', { width: 1280, height: 720, label: 'racunar', files });
  await t.until(`!!window.__siege && !document.getElementById('loading')`, 60000);
  await t.ev(`(window.__siege.setHostPlays(true), window.__siege.start(), 1)`);
  await t.until(`window.__siege.mode === 'game'`);
  await t.ev(`(window.__siege.state.dir.wishT = 0, 1)`);
  await t.until(`!!window.__siege.state.vote && !document.querySelector('.hp-vote').hidden`);
  const t0 = await t.ev('window.__siege.state.t');
  // softverski renderer crta ~1 frejm u sekundi, pa se ceka napredak simulacije a ne vreme
  await t.until(`window.__siege.state.vote && window.__siege.state.t > ${t0} + 1`, 30000);
  const click = async (sel, n = 1) => {
    const [x, y] = await center(t, sel);
    for (let i = 1; i <= n; i++)
      for (const type of ['mousePressed', 'mouseReleased'])
        await t.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: i });
  };
  await click('.hp-vote [data-vote="1"]');
  await t.until(`!!document.querySelector('.hp-vote .choice.on[data-vote="1"]')`);
  assert.ok(await t.ev('!!window.__siege.state.vote'), 'klik ne potvrdjuje');
  await t.shot(path.join(OUT, 'siege-glasanje.png'));
  await sleep(600);
  const want = await t.ev('window.__siege.state.vote.options[2]');
  await click('.hp-vote [data-vote="2"]', 2);
  await t.until('!window.__siege.state.vote', 20000);
  assert.equal(await t.ev('window.__siege.state.wishes.at(-1)'), want);
  await t.until(`document.querySelector('.hp-vote').hidden`, 20000);
  const said = await t.ev(
    `(()=>{const b=document.getElementById('banner'),r=b.getBoundingClientRect();return [b.hidden, b.textContent, r.left >= 0 && r.right <= innerWidth]})()`,
  );
  assert.ok(!said[0] && said[1].startsWith('Želja') && said[2], `natpis o izabranoj zelji: ${said}`);
  await t.shot(path.join(OUT, 'siege-zelja.png'));
  const t1 = await t.ev('window.__siege.state.t');
  await t.until(`window.__siege.state.t > ${t1} + 1`, 30000);
}

(async () => {
  const chrome = await launch();
  try {
    await phone(chrome);
    console.log('OK telefon');
    await host(chrome);
    console.log('OK racunar');
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
