// Kontekstno dugme (parry, izmicanje, zavrsni; docs/KOMBO.md) na telefonu 844x390 u headless Chrome-u, bez servera
// (/dev/pad.html): mesto uz desni palac, ne prekriva nijednu drugu kontrolu (magije, torba, zum, mini-mapa, gornja
// traka), pritisak salje { k: 'guard' }, i slike tri stanja (obicno, pretnja, zavrsni) u prikazu B i A.
// Upotreba: node tools/kombo-shots.cjs [--out=dir]
const assert = require('assert');
const path = require('path');
const { launch, sleep } = require('./cdp.cjs');
const OUT = process.argv.find(a => a.startsWith('--out='))?.split('=')[1] ?? path.join(__dirname, '..', 'docs', 'img');
const BASE = 'http://tda.local/dev/pad.html?bare=1&lang=sr';

(async () => {
  const chrome = await launch();
  try {
    const open = async (q, label, view = 'B') => {
      const t = await chrome.tab(`${BASE}&s=${q}&view=${view}`, {
        width: 844,
        height: 390,
        mobile: true,
        dpr: 2,
        label,
        files: path.join(__dirname, '..', 'public'),
      });
      await t.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      if (view === 'B') await t.until('!!window.__ui?.g3d?.ready', 60000);
      else await t.until('!!document.querySelector(".kombo")', 20000);
      await sleep(1500);
      return t;
    };
    const shots = [];
    for (const [q, view, name, expect] of [
      ['full', 'B', 'phone-kombo-844x390.png', { mode: 'dodge', threat: false }],
      ['kombo', 'B', 'phone-kombo-pretnja-844x390.png', { mode: 'dodge', threat: true }],
      ['komboFin', 'B', 'phone-kombo-zavrsni-844x390.png', { mode: 'fin', threat: false }],
      ['full', 'A', 'phone-kombo-prikaz-a-844x390.png', { mode: 'dodge', threat: false }],
    ]) {
      const t = await open(q, name, view);
      const st = await t.ev(`(() => {
        const b = document.querySelector('.kombo'), r = b.getBoundingClientRect();
        return { hidden: b.hidden, mode: b.dataset.mode, threat: b.classList.contains('threat'),
          text: b.querySelector('.kname').textContent, r: [r.left, r.top, r.right, r.bottom] };
      })()`);
      assert.equal(st.hidden, false, `${name}: dugme se vidi`);
      assert.equal(st.mode, expect.mode, name);
      assert.equal(st.threat, expect.threat, name);
      assert.ok(st.r[0] >= 0 && st.r[2] <= 844 && st.r[3] <= 390, `${name}: na ekranu ${st.r}`);
      assert.ok(st.r[0] > 422, `${name}: na strani desnog palca ${st.r}`);
      const overlaps = await t.ev(`(() => {
        const r = e => e.getBoundingClientRect(), hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const k = r(document.querySelector('.kombo'));
        return [...document.querySelectorAll('.scr-play button, .scr-play canvas.minimap, .scr-play .minimap, .scr-play .top')]
          .filter(e => !e.classList.contains('kombo') && e.offsetParent && !e.closest('.kombo') && !e.closest('.panel'))
          // okrugla dugmad magija: krug prema krugu (uglovi pravougaonika se smeju dodirivati)
          .filter(e => e.classList.contains('abil')
            ? Math.hypot((r(e).left + r(e).right - k.left - k.right) / 2, (r(e).top + r(e).bottom - k.top - k.bottom) / 2) < (r(e).width + k.width) / 2
            : hit(r(e), k))
          .map(e => e.className);
      })()`);
      assert.deepEqual(overlaps, [], `${name}: dugme ne prekriva druge kontrole: ${JSON.stringify(overlaps)}`);
      if (q === 'full' && view === 'B') {
        await t.ev(
          `(document.querySelector('.kombo').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })), 1)`,
        );
        assert.ok(await t.ev(`window.__sent.some(m => m.k === 'guard')`), 'pritisak salje { k: guard }');
      }
      const file = path.join(OUT, name);
      await t.shot(file);
      shots.push(file);
      t.close();
    }
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    console.log(`OK: kontekstno dugme na 844x390, bez preklapanja\n${shots.join('\n')}`);
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
