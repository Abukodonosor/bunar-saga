// Zum prikaza B na telefonu (844x390) u headless Chrome-u, bez servera (/dev/pad.html): dugmad, pravi dodiri sa dva prsta,
// palcevi na palicama koji NE zumiraju, pamcenje posle osvezavanja, i slike podrazumevanog i najdaljeg pogleda (opsada, kule).
// Upotreba: node tools/zoom-check.cjs [--out=dir]
const assert = require('assert');
const path = require('path');
const { launch, sleep } = require('./cdp.cjs');
const OUT = process.argv.find(a => a.startsWith('--out='))?.split('=')[1] ?? path.join(__dirname, '..', 'docs', 'img');
const URL = 'http://tda.local/dev/pad.html?bare=1&lang=sr&s=full&view=B';

(async () => {
  const chrome = await launch();
  try {
    const open = async (url, label) => {
      const t = await chrome.tab(url, {
        width: 844,
        height: 390,
        mobile: true,
        dpr: 2,
        label,
        files: path.join(__dirname, '..', 'public'),
      });
      await t.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      await t.until('!!window.__ui?.g3d?.ready', 60000);
      await sleep(1500);
      return t;
    };
    const t = await open(URL, 'telefon');
    const zoom = () => t.ev('window.__ui.zoom');
    const tap = sel =>
      t.ev(
        `(document.querySelector('${sel}').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })), 1)`,
      );
    const touch = (type, ...pts) =>
      t.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    // kamera ide glatko (softversko crtanje je sporo): ceka se dok se sirina ne smiri
    const settledOn = async tab => {
      await sleep(2000); // prvi kadar posle promene zuma ume da kasni
      let w = await tab.ev('window.__ui.g3d.viewW');
      for (let i = 0; i < 30; i++) {
        await sleep(600);
        const n = await tab.ev('window.__ui.g3d.viewW');
        if (Math.abs(n - w) < 0.05) return n;
        w = n;
      }
      return w;
    };
    const settled = () => settledOn(t);
    const w1 = await settled();
    assert.ok(w1 > 19.5 * 1.25 && w1 < 19.5 * 1.35, `podrazumevano je 25-35% sire od nekadasnjih 19,5 polja: ${w1}`);
    assert.equal(await zoom(), 1);
    // dugmad: "−" je vece, nista ne prekrivaju (mini-mapa, magije, torba, gornja traka)
    const overlaps = await t.ev(`(() => {
      const r = e => e.getBoundingClientRect(), hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const zb = [...document.querySelectorAll('.zoom-btn')].map(r);
      const other = [...document.querySelectorAll('.scr-play button, .scr-play canvas.minimap, .scr-play .minimap')]
        .filter(e => !e.classList.contains('zoom-btn') && e.offsetParent).map(e => [e.className, r(e)]);
      return other.filter(([, o]) => zb.some(z => hit(z, o))).map(([c]) => c);
    })()`);
    assert.deepEqual(overlaps, [], 'dugmad zuma ne prekrivaju druge kontrole');
    const size = sel => t.ev(`document.querySelector('${sel}').getBoundingClientRect().width`);
    assert.ok((await size('.zoom-btn.out')) >= 54 && (await size('.zoom-btn.out')) > (await size('.zoom-btn.in')));
    await t.shot(path.join(OUT, 'phone-zum-podrazumevano-844x390.png'));
    // dugme −: do granice, pa je ugaseno
    for (let i = 0; i < 12; i++) await tap('.zoom-btn.out');
    assert.equal(await zoom(), 2.2, 'najdalji');
    assert.ok(await t.ev(`document.querySelector('.zoom-btn.out').disabled`));
    const far = await settled();
    assert.ok(far > w1 * 2.1, `${w1} -> ${far}`);
    await t.shot(path.join(OUT, 'phone-zum-najdalje-844x390.png'));
    assert.ok(await t.ev(`window.__sent.some(m => m.k === 'zoom' && m.v === 2.9)`), 'domacin zna sirinu pogleda');
    // dva prsta u slobodnom delu: sire se = blize
    // oba prsta u istom dogadjaju: softversko crtanje najdaljeg pogleda je sporo, pa bi drugi kasnio preko PINCH_MS
    await touch('touchStart', [300, 130], [420, 130]);
    for (let k = 1; k <= 8; k++) await touch('touchMove', [300 - k * 15, 130], [420 + k * 20, 130]);
    await touch('touchEnd');
    const near = await zoom();
    assert.ok(near < 0.9, `posle dva prsta ${near}`);
    const nearW = await settled();
    assert.ok(nearW < 19.5 && nearW > 19.5 * 0.85, `najblize je malo blize od nekadasnjeg: ${nearW}`);
    const stick = () => t.ev(`(() => { const o = window.__ui.sticks.output(); return Math.hypot(o.mx, o.my) })()`);
    assert.equal(await stick(), 0, 'palica nije ostala ukljucena');
    const z0 = await zoom();
    // dva palca na palicama: hoda i nisani, ne zumira
    await touch('touchStart', [110, 300]);
    await touch('touchStart', [110, 300], [520, 310]);
    for (let k = 1; k <= 5; k++) await touch('touchMove', [110 + k * 8, 300 - k * 6], [520 - k * 8, 310 - k * 5]);
    assert.ok((await stick()) > 0.5, 'palica radi');
    assert.equal(await zoom(), z0, 'palcevi ne zumiraju');
    await touch('touchEnd');
    // zum stranice je i dalje ugasen, a izbor se pamti
    assert.equal(await t.ev('visualViewport.scale'), 1);
    t.close();
    const again = await open(URL, 'ponovo');
    assert.equal(await again.ev('window.__ui.zoom'), z0, 'zapamceno na uredjaju');
    again.close();
    // Odbrana kulama: podrazumevani pogled je jos dalji (lavirint); zum se racuna od njega
    const td = await open(`${URL}&map=td`, 'kule');
    // zapamceni zum je iz opsade; vrati na podrazumevano za sliku
    await td.ev(`(localStorage.setItem('tda.zoom', '1'), 1)`);
    td.close();
    const td1 = await open(`${URL}&map=td`, 'kule');
    const tdW = await settledOn(td1);
    assert.ok(tdW > w1 * 1.15, `kule dalje od opsade: ${tdW} / ${w1}`);
    assert.ok(await td1.ev(`window.__sent.some(m => m.k === 'zoom' && m.v === 1.6)`), 'domacin zna sirinu u kulama');
    await td1.shot(path.join(OUT, 'phone-zum-kule-podrazumevano-844x390.png'));
    for (let i = 0; i < 12; i++)
      await td1.ev(
        `(document.querySelector('.zoom-btn.out').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })), 1)`,
      );
    assert.equal(await td1.ev('window.__ui.zoom'), 2.2);
    const tdFar = await settledOn(td1);
    assert.ok(tdFar > tdW * 2.1, `kule: ${tdW} -> ${tdFar}`);
    await td1.shot(path.join(OUT, 'phone-zum-kule-najdalje-844x390.png'));
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    console.log(
      `OK: opsada ${w1.toFixed(1)} -> ${far.toFixed(1)} polja (najblize ${nearW.toFixed(1)}), kule ${tdW.toFixed(1)} -> ` +
        `${tdFar.toFixed(1)}; dva prsta, palice, pamcenje (${z0})`,
    );
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
