// Domacin na telefonu, bez servera (tools/fake-relay.js): „Napravi igru" na uredjaju sa dodirom, njegov ekran igraca
// preko igre (privatna soba sa PIN-om ga ne pita za PIN), pocetak partije, glas, pa mala traka u uglu. Strana se
// ucitava sa istim Content-Security-Policy kao iza Caddy-ja. Upotreba: node tools/pad-check.cjs [--out=dir]
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { launch, sleep } = require('./cdp.cjs');
const OUT = process.argv.find(a => a.startsWith('--out='))?.split('=')[1] ?? path.join(__dirname, '..', 'docs', 'img');
const csp = fs
  .readFileSync(path.join(__dirname, '..', 'deploy', 'Caddyfile'), 'utf8')
  .match(/Content-Security-Policy "([^"]+)"/)[1]
  .replaceAll('bunar-saga.game.energma.co', 'tda.local');

(async () => {
  const chrome = await launch();
  try {
    const t = await chrome.tab('http://tda.local/', {
      width: 844,
      height: 390,
      mobile: true,
      label: 'telefon-domacin',
      files: path.join(__dirname, '..', 'public'),
      init:
        fs.readFileSync(path.join(__dirname, 'fake-relay.js'), 'utf8') +
        `;addEventListener('securitypolicyviolation',e=>console.error('CSP',e.violatedDirective,e.blockedURI));`,
      headers: { 'content-security-policy': csp },
    });
    await t.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await t.until(`!!document.querySelector('.t-create')`);
    const set = (sel, v) =>
      t.ev(
        `(()=>{const i=document.querySelector('${sel}');i.value='${v}';for(const e of ['input','change'])i.dispatchEvent(new Event(e,{bubbles:true}));return 1})()`,
      );
    await set('#nick', 'Vila');
    await t.ev(`(document.querySelector('.t-create').click(), document.querySelector('.opt.priv').click(), 1)`);
    await set('#room-pin', '4821');
    await t.ev(`(document.querySelector('.view .wide.go').click(), 1)`);
    const inner = `document.querySelector('.pad-frame')?.contentDocument`;
    await t.until(`${inner}?.querySelector('.scr-pick')?.hidden === false`, 60000);
    await t.until(`document.querySelector('.pad-frame').contentWindow.__ui.view.heroes?.length > 0`, 30000);
    const press = sel =>
      t.ev(
        `(${inner}.querySelector('${sel}').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true})), 1)`,
      );
    await press('.pk-choose');
    await t.until(`!!document.querySelector('.pad-frame').contentWindow.__ui.view.pick`, 10000);
    await press('.pk-ready');
    await t.until(`window.__siege.mode === 'game'`, 30000);
    await t.until(`${inner}.querySelector('.scr-play')?.hidden === false`, 30000);
    await t.ev(`(window.__siege.state.dir.wishT = 0, 1)`);
    await t.until(`${inner}.querySelectorAll('.ov.vote:not(.first) .vote-opt').length === 3`, 30000);
    // jos jedan junak ne glasa, pa glasanje ostaje otvoreno i vidi se traka
    await t.ev(
      `(window.__siege.state.vote.votes = {}, window.__siege.state.heroes.push({...window.__siege.state.heroes[0], pid:'x', id: 9999, dead: true, respawnT: 1e9}), 1)`,
    );
    await press('.ov.vote:not(.first) .vote-opt');
    await press('.ov.vote:not(.first) .vote-ok');
    await t.until(`${inner}.querySelector('.ov.vote.done')?.hidden === false`, 20000);
    await t.until(`document.querySelector('.pad-frame').contentWindow.__ui.g3d?.ready`, 60000);
    await sleep(2500);
    await t.shot(path.join(OUT, 'telefon-domacin.png'));
    const w = await t.ev(`${inner}.querySelector('.ov.vote.done').getBoundingClientRect().width`);
    assert.ok(w < 220, `traka posle glasa: ${w}px`);
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    console.log('OK: domacin na telefonu, PIN, pocetak, traka posle glasa, CSP');
  } catch (e) {
    if (chrome.problems.length) e.message += `\ngreske u browseru:\n${chrome.problems.slice(0, 6).join('\n')}`;
    throw e;
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
