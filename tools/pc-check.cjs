// Dva igraca sa svojih racunara (tastatura i mis) i telefon u istoj sobi, u headless Chrome-u BEZ servera
// (tools/fake-relay.js). Drugi PC ulazi u partiju koja je vec u toku, hoda (WASD), bira magiju (7 + Enter), baca je
// (1), koristi predmet (Z), otvara talente (T); domacin je u pozadini, pa se proverava i da igra ne stane.
// Upotreba: node tools/pc-check.cjs [--out=dir]
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { launch, sleep } = require('./cdp.cjs');
const OUT = process.argv.find(a => a.startsWith('--out='))?.split('=')[1] ?? path.join(__dirname, '..', 'docs', 'img');
const net = {
  files: path.join(__dirname, '..', 'public'),
  // TDA_RENDERER=three: veliki ekran na Three backendu (telefon i PC prikaz su jos stari renderer)
  init:
    fs.readFileSync(path.join(__dirname, 'fake-relay.js'), 'utf8') +
    `;localStorage.setItem('tda.renderer','${process.env.TDA_RENDERER || 'gl'}');`,
};

(async () => {
  const chrome = await launch();
  const base = 'http://tda.local';
  try {
    const host = await chrome.tab(`${base}/siege/`, { label: 'domacin', ...net });
    await host.until(`!!window.__siege?.code && !document.getElementById('loading')`, 60000);
    await host.ev(`(localStorage.setItem('tda.nick','Marko'), localStorage.setItem('tda.lang','sr'), 1)`);
    await host.ev(`(__siege.setHostPlays(true), __siege.start(), 1)`);
    await host.until(`__siege.mode === 'game'`);

    // drugi racunar ulazi usred partije, sam bira junaka
    const pc = await chrome.tab(`${base}/phone/?room=TEST&desk=1`, { label: 'pc', ...net });
    await pc.ev(`(localStorage.setItem('tda.nick','Ana'), 1)`);
    await pc.until(
      `document.querySelector('.scr-pick')?.hidden === false && !!window.__ui?.view.heroes?.length`,
      30000,
    );
    const key = (t, code, type = 'keydown') =>
      t.ev(`(window.dispatchEvent(new KeyboardEvent('${type}',{code:'${code}',bubbles:true,cancelable:true})), 1)`);
    const tap = async (t, code) => (await key(t, code), key(t, code, 'keyup'));
    await key(pc, 'ArrowRight');
    await key(pc, 'Enter');
    await pc.until(`!!window.__ui.view.pick`);
    await sleep(400);
    await key(pc, 'Enter');
    await pc.until(`document.querySelector('.scr-play')?.hidden === false`, 20000);
    const mine = `Object.values(__siege.state.players).find(h => h.pid !== 'host')`;
    assert.equal(await host.ev(`__siege.state.heroes.length`), 2, 'novi junak u partiji');
    await pc.until('window.__ui.g3d?.ready', 40000);

    // domacin je sada u pozadini: igra mora da tece (radnik), a hod sa tastature da pomeri junaka
    const t0 = await host.ev('__siege.state.t');
    const x0 = await host.ev(`${mine}.x`);
    await key(pc, 'KeyD');
    await host.until(`__siege.state.t > ${t0} + 3`, 30000);
    await key(pc, 'KeyD', 'keyup');
    const x1 = await host.ev(`${mine}.x`);
    assert.ok(x1 > x0 + 2, `WASD sa drugog racunara: ${x0} -> ${x1}`);

    await key(pc, 'Digit7');
    await key(pc, 'Enter');
    await host.until(`${mine}.tal.open.filter(Boolean).length === 1`, 20000);
    await host.ev(
      `(()=>{const h=${mine};h.level=4;h.tal.points=3;h.inv[0]={id:'napitak',n:2,cd:0};h.hp=h.maxHp/2;return 1})()`,
    );
    await pc.until(`window.__ui.view.team.find(t=>t.name==='Ana')?.mark === 3 && !!window.__ui.view.inv[0]`, 20000);
    await tap(pc, 'KeyZ');
    await host.until(`(${mine}.inv[0]?.n ?? 0) === 1`, 20000);
    const slot = await host.ev(`${mine}.tal.open.indexOf(true)`);
    await host.ev(`(__siege.spawn('bauk', ${mine}.x + 3, ${mine}.z, 3, 1), 1)`);
    await tap(pc, `Digit${slot + 1}`);
    await host.until(`${mine}.cds[${slot}] > 0`, 20000);
    await sleep(800);
    await pc.shot(path.join(OUT, 'pc-prikaz-b.png'));
    assert.ok(await pc.ev(`[...document.querySelectorAll('.nt-name')].some(e => e.textContent === 'Ana')`), 'nadimak');
    assert.ok(
      await pc.ev(`[...document.querySelectorAll('.nt-mark')].some(e => !e.hidden && /3/.test(e.textContent))`),
    );
    await tap(pc, 'KeyT');
    await pc.until(`document.querySelector('.panel.tal').hidden === false`, 10000);
    await tap(pc, 'Escape');
    await pc.until(`document.querySelector('.panel.tal').hidden === true`, 10000);

    // isto na velikom ekranu: nadimci, zvezdica, LEVEL
    await host.send('Page.bringToFront');
    await host.ev(`(()=>{const h=${mine};h.level=5;h.tal.points=4;return 1})()`);
    await host.until(
      `[...document.querySelectorAll('.nt-level')].some(e => !e.hidden && e.textContent === 'LEVEL 5!')`,
      20000,
    );
    await host.shot(path.join(OUT, 'siege-nivo.png'));
    await host.ev(`(__siege.setAuto(${mine}.pid, true), 1)`);
    await host.until(
      `![...document.querySelectorAll('.nt-mark')].some(e => !e.hidden && /Ana/.test(e.parentNode.textContent))`,
    );
    await host.until(`${mine}.tal.points === 0`, 20000);
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    console.log('OK: PC ulazi usred partije, tastatura, predmet, magija, talenti, natpisi, domacin u pozadini');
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
