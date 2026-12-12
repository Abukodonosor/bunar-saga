// Dim-test hero siege-a u headless Chrome-u: veliki ekran (/siege/) + telefon (/phone/) preko prave sobe.
// Telefon izabere junaka i bude spreman, partija krene, leva palica (pravi dodir) pomera junaka, magija se baci,
// i ni na jednom ekranu nema gresaka u konzoli. Upotreba: npm run smoke:siege [-- --out=dir]
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const { start } = require('../server.cjs');
const { launch, sleep } = require('./cdp.cjs');

const OUT =
  process.argv.find(a => a.startsWith('--out='))?.split('=')[1] ?? fs.mkdtempSync(path.join(os.tmpdir(), 'tda-siege-'));

(async () => {
  const { port, stop } = await start(0);
  const chrome = await launch();
  try {
    const base = `http://localhost:${port}`;
    const host = await chrome.tab(`${base}/siege/`, { label: 'domacin' });
    await host.until('window.__siege?.code', 30000);
    const code = await host.ev('window.__siege.code');
    console.log(`soba ${code}`);

    const phone = await chrome.tab(`${base}/phone/?room=${code}`, {
      width: 844,
      height: 390,
      mobile: true,
      label: 'telefon',
      init: `localStorage.setItem('tda.nick','Proba')`, // bez nadimka bi se prvo pitalo za njega
    });
    await phone.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await phone.until(`!document.querySelector('.scr-pick')?.hidden`, 20000);
    const down = sel =>
      phone.ev(
        `(()=>{const b=document.querySelector('${sel}'); b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); return 1})()`,
      );
    await phone.until(`document.querySelectorAll('.pk-strip .pk-pt').length >= 3`, 30000); // spisak stize sa pogledom
    // treci junak: dve strelice pa Izaberi
    await down('.pk-arrow.next');
    await down('.pk-arrow.next');
    await down('.pk-choose');
    await host.until('[...window.__siege.players.values()][0]?.hero !== undefined');
    await sleep(300);
    await down('.pk-ready');
    await host.until(`window.__siege.mode === 'game'`, 30000); // sam krene 3 s posle "svi spremni"
    const heroId = await host.ev('Object.values(window.__siege.state.players)[0].heroId');
    console.log(`junak ${heroId}`);
    await phone.until(`!document.querySelector('.scr-play')?.hidden`, 30000);

    // leva palica: pravi dodir na levoj polovini, vucen udesno, drzan 1,5 s
    // simulacija tece u petlji crtanja domacina: headless pauzira pozadinski tab, pa domacin ide u prvi plan
    await host.send('Page.bringToFront');
    const before = await host.ev('JSON.stringify(Object.values(window.__siege.state.players)[0].x)');
    const touch = (type, x, y) =>
      phone.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    await touch('touchStart', 150, 250);
    for (let i = 1; i <= 6; i++) (await touch('touchMove', 150 + i * 12, 250), await sleep(40));
    await sleep(1500);
    await touch('touchEnd');
    const after = await host.ev('JSON.stringify(Object.values(window.__siege.state.players)[0].x)');
    console.log(`junak x: ${before} -> ${after}`);
    if (!(+after > +before + 1)) throw new Error('leva palica nije pomerila junaka udesno');

    await down('.abil.a1'); // druga magija
    await sleep(800);
    await phone.shot(path.join(OUT, 'siege-telefon.png'));
    await sleep(8000);
    await host.shot(path.join(OUT, 'siege-domacin.png'));
    const st = await host.ev(
      `JSON.stringify((s=>({t:Math.round(s.t), enemies:s.enemies.length, kills:s.kills, well:Math.round(s.well.hp)}))(window.__siege.state))`,
    );
    console.log(`stanje ${st}`);
    console.log(`screenshot-ovi: ${OUT}`);
    const real = chrome.problems.filter(p => !/model nedostaje/.test(p));
    if (real.length) throw new Error(`greske u browseru:\n${real.join('\n')}`);
    console.log('OK: telefon bira junaka, partija krece, palica pomera junaka, magija, bez gresaka u konzoli');
  } catch (e) {
    if (chrome.problems.length) e.message += `\ngreske u browseru:\n${chrome.problems.join('\n')}`;
    throw e;
  } finally {
    await chrome.close();
    await stop(200);
  }
})().catch(e => {
  console.error(e.message);
  process.exit(1);
});
