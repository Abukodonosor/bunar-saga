// Svet lobi od pocetka do kraja u headless Chrome-u, BEZ servera (fajlovi sa diska, relej je tools/fake-relay.js):
// nadimak, javna igra na listi, ulazak sa liste, isti nadimak, privatna sa PIN-om, izbacivanje, zakljucavanje.
// Upotreba: node tools/world-check.cjs [--out=dir]
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { launch, sleep } = require('./cdp.cjs');
const OUT = process.argv.find(a => a.startsWith('--out='))?.split('=')[1] ?? path.join(__dirname, '..', 'docs', 'img');
const net = {
  files: path.join(__dirname, '..', 'public'),
  init: fs.readFileSync(path.join(__dirname, 'fake-relay.js'), 'utf8'),
};
const q = JSON.stringify;
const click = (t, sel) => t.ev(`(document.querySelector(${q(sel)}).click(), 1)`);
const type = (t, sel, v) =>
  t.ev(
    `(()=>{const i=document.querySelector(${q(sel)});i.value=${q(v)};for(const e of ['input','change'])i.dispatchEvent(new Event(e,{bubbles:true}));return 1})()`,
  );

(async () => {
  const chrome = await launch();
  const base = 'http://tda.local';
  try {
    const host = await chrome.tab(`${base}/`, { label: 'domacin', ...net });
    await host.until(`!!document.querySelector('.t-create')`);
    await click(host, '.t-create');
    assert.ok(await host.ev(`document.querySelector('.err').textContent.length > 5`), 'bez nadimka se ne ide dalje');
    await host.shot(path.join(OUT, 'lobi-pocetna.png'));
    await type(host, '#nick', 'Marko');
    await click(host, '.t-create');
    await type(host, '#room-name', 'Subota uveče');
    await host.shot(path.join(OUT, 'lobi-napravi.png'));
    await click(host, '.view .wide.go');
    await host.until(`!!window.__siege?.code && !document.getElementById('loading')`, 60000);
    const names = async () => JSON.parse(await host.ev(`JSON.stringify([...__siege.players.values()].map(p=>p.name))`));
    assert.deepEqual(await names(), ['Marko'], 'domacin igra sa svojim nadimkom');

    const guest = await chrome.tab(`${base}/`, { width: 390, height: 844, mobile: true, label: 'gost', ...net });
    await guest.until(`!!document.querySelector('.t-world')`);
    await type(guest, '#nick', 'Marko');
    await click(guest, '.t-world');
    await guest.until(`!!document.querySelector('.room[data-code="TEST"]')`, 10000);
    assert.match(await guest.ev(`document.querySelector('.room').textContent`), /Subota uveče.*1\/8/);
    await guest.shot(path.join(OUT, 'lobi-svet.png'));
    await click(guest, '.room .go');
    await guest.until(`!!document.querySelector('.scr-pick') && !document.querySelector('.scr-pick').hidden`, 30000);
    await host.until('__siege.players.size === 2');
    assert.deepEqual(await names(), ['Marko', 'Marko 2'], 'zauzet nadimak dobija broj');
    await host.send('Page.bringToFront');
    await sleep(2500);
    await host.shot(path.join(OUT, 'siege-lobi-soba.png'));

    // privatna sa PIN-om
    await click(host, '#room-public');
    await type(host, '#room-pin', '4821');
    const third = await chrome.tab(`${base}/phone/?room=TEST`, { width: 844, height: 390, label: 'treci', ...net });
    const err = re => third.until(`${re}.test(document.querySelector('.card.join .err').textContent)`, 10000);
    await third.until(`document.querySelector('.pin-row')?.hidden === false`, 20000);
    await type(third, 'input.pin', '1111');
    await click(third, '.card.join .go');
    await err(/PIN/);
    await third.shot(path.join(OUT, 'phone-pin.png'));
    await type(third, 'input.pin', '4821');
    await click(third, '.card.join .go');
    await host.until('__siege.players.size === 3', 10000);
    await host.ev(`(document.querySelectorAll('[data-kick]')[1].click(), 1)`);
    await host.until('__siege.players.size === 2', 10000);
    await err(/izbacio/);
    await click(host, '#room-lock');
    await click(third, '.card.join .go');
    await err(/zakljucao/);
    if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
    console.log('OK: lista, ulazak, nadimci, PIN, izbacivanje, zakljucavanje');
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
