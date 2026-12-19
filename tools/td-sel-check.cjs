// Panel TD kule na velikom ekranu (1920x891) u headless Chrome-u, bez servera: pravi klik misem na kulu otvara panel
// uz nju, U unapredjuje, X prodaje (70%), klik na prazno tlo i Esc zatvaraju. Slika ide u docs/img.
// Upotreba: node tools/td-sel-check.cjs [--out=dir]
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
    const click = async (x, y) => {
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
        await t.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    };
    // kamera malo prati kursor: mis se dovede do mesta, saceka se da kamera stane, pa tek onda klik
    const clickOn = async (where, y = 1.4) => {
      let at = null;
      for (let i = 0, still = 0; i < 40 && still < 3; i++) {
        const q = await t.ev(`(() => { const p = ${where}; return __siege.toScreen(p.x, ${y}, p.z) })()`);
        await t.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.round(q.x), y: Math.round(q.y) });
        await sleep(400);
        still = at && Math.hypot(at.x - q.x, at.y - q.y) < 1 ? still + 1 : 0;
        at = q;
      }
      await click(Math.round(at.x), Math.round(at.y));
    };
    const towerPos = i => `__siege.state.td.byId.get(__ids[${i}])`;
    // junak kod tri kule: dve strelare i jedan zid, uz prvi talas koji jos ne krece
    await t.ev(`(() => { const s = __siege.state, h = s.heroes[0]; h.x = 88; h.z = 30; h.gold = 5000; s.td.t = 1e6;
      __siege.cmd(h.pid, { kind: 'talent', node: 'magija-1' });
      window.__ids = [[86, 32, 'perunov-hrast'], [91, 32, 'strelara'], [86, 26, 'zid']]
        .map(([cx, cz, type]) => ((h.x = cx + 1), (h.z = cz + 3), __siege.cmd(h.pid, { kind: 'build', type, cx, cz }).id));
      h.x = 88; h.z = 30; return __ids.every(Boolean) })()`);
    assert.ok(await t.ev('__ids.every(Boolean)'), 'tri gradnje');
    await sleep(2500);
    await clickOn(towerPos(0));
    await t.until(`!document.querySelector('.tds').hidden`, 5000);
    const shown = await t.ev(`document.querySelector('.tds').textContent`);
    assert.match(shown, /Perunov hrast/);
    assert.match(shown, /Prodaj \+\d+/);
    assert.match(shown, /Unapredi ● \d+/);
    // U: unapredjenje trosi zlato
    const g0 = await t.ev('__siege.state.heroes[0].gold');
    await key('KeyU');
    await t.until(`__siege.state.td.byId.get(__ids[0]).level === 2`, 5000);
    assert.ok((await t.ev('__siege.state.heroes[0].gold')) < g0);
    await sleep(1500);
    await t.shot(path.join(OUT, 'td-panel-kule-1920x891.png'));
    // nivo 2: dve grane; prava dugmad misem (prva grana)
    const br = await t.ev(`(() => { const r = document.querySelectorAll('.tds button.br')[0].getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`);
    await click(Math.round(br.x), Math.round(br.y));
    await t.until(`__siege.state.td.byId.get(__ids[0]).level === 3`, 5000);
    // X: prodaja 70%
    const spent = await t.ev('__siege.state.td.byId.get(__ids[0]).spent'),
      g1 = await t.ev('__siege.state.heroes[0].gold');
    await key('KeyX');
    await t.until(`!__siege.state.td.byId.has(__ids[0])`, 5000);
    assert.equal(await t.ev('__siege.state.heroes[0].gold'), g1 + Math.floor(spent * 0.7));
    await t.until(`document.querySelector('.tds').hidden`, 5000);
    // zid: klik otvara, klik na prazno tlo zatvara; Esc isto
    const wall = await t.ev(
      `(() => { const tw = __siege.state.td.byId.get(__ids[2]); return __siege.toScreen(tw.x, 0.6, tw.z) })()`,
    );
    await click(Math.round(wall.x), Math.round(wall.y));
    await t.until(
      `!document.querySelector('.tds').hidden && /Zid/.test(document.querySelector('.tds').textContent)`,
      5000,
    );
    await clickOn('({ x: 96, z: 30 })', 0);
    await t.until(`document.querySelector('.tds').hidden`, 5000);
    const st = await t.ev(
      `(() => { const tw = __siege.state.td.byId.get(__ids[1]); return __siege.toScreen(tw.x, 1.4, tw.z) })()`,
    );
    await click(Math.round(st.x), Math.round(st.y));
    await t.until(`!document.querySelector('.tds').hidden`, 5000);
    await key('Escape');
    await t.until(`document.querySelector('.tds').hidden && !__siege.state.heroes[0].tdSel`, 5000);
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    console.log('OK: klik otvara panel uz kulu, U unapredjuje, X prodaje 70%, klik pored i Esc zatvaraju');
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
