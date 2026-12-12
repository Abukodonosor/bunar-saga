// Slike naslovne strane iz iste scene koja na racunaru radi uzivo (public/lobby/scene.js), bez servera.
//   node tools/title-shots.cjs           napravi public/lobby/img/*.webp (pozadine i portreti junaka)
//   node tools/title-shots.cjs --check   samo provera i slike ekrana u docs/img (racunar, telefon 360x780, EN)
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { launch, sleep } = require('./cdp.cjs');
const PUB = path.join(__dirname, '..', 'public'),
  IMG = path.join(PUB, 'lobby', 'img'),
  DOCS = path.join(__dirname, '..', 'docs', 'img');
const BASE = 'http://tda.local';
const HEROES = ['perun', 'marko', 'vesna', 'veles', 'tesla', 'biberce', 'mravojed', 'svetovid']; // redom kao u lobby.js
const q = JSON.stringify;

async function render(chrome) {
  const save = (name, url) => {
    const b = Buffer.from(url.split(',')[1], 'base64');
    fs.mkdirSync(IMG, { recursive: true });
    fs.writeFileSync(path.join(IMG, name), b);
    console.log(`${name}: ${Math.round(b.length / 1024)} KB`);
  };
  const scene = async (name, width, height, opts, quality) => {
    const t = await chrome.tab(`${BASE}/lobby/lobby.css`, { width, height, files: PUB, label: name });
    await t.until(`document.readyState === 'complete'`);
    const url = await t.ev(`(async () => {
      document.body.innerHTML = '<canvas style="position:fixed;inset:0;width:100vw;height:100vh"></canvas>';
      const { createTitleScene } = await import('/lobby/scene.js');
      const c = document.querySelector('canvas'), s = createTitleScene(c, ${q({ ...opts, gfx: 'high' })});
      await new Promise(r => setTimeout(r, 300));
      s.draw(3); s.draw(3);
      return c.toDataURL('image/webp', ${quality});
    })()`);
    save(name, url);
    t.close();
  };
  await scene('naslovna.webp', 1600, 900, { shift: [0.34, 0] }, 0.8);
  await scene('naslovna-tel.webp', 720, 1280, { shift: [0, 0.46] }, 0.78);
  const t = await chrome.tab(`${BASE}/lobby/lobby.css`, { width: 400, height: 400, files: PUB, label: 'portreti' });
  await t.until(`document.readyState === 'complete'`);
  save(
    'junaci.webp',
    await t.ev(`(async () => {
      const { createPortraits } = await import('/phone/portrait.js');
      const p = createPortraits(), ids = ${q(HEROES)}, S = 128, c = document.createElement('canvas');
      c.width = S * ids.length; c.height = S;
      const g = c.getContext('2d');
      for (const [i, id] of ids.entries()) {
        const im = new Image(); im.src = await p.get(id); await im.decode();
        g.drawImage(im, i * S, 0, S, S);
      }
      return c.toDataURL('image/webp', 0.82);
    })()`),
  );
}

async function check(chrome) {
  for (const [name, width, height, url, mobile, lang] of [
    ['naslovna-racunar', 1280, 720, '/?scena=ziva', false, 'sr'],
    ['naslovna-telefon-360x780', 360, 780, '/', true, 'sr'],
    ['naslovna-telefon-en', 390, 844, '/', true, 'en'],
    ['naslovna-telefon-polozen', 780, 360, '/', true, 'sr'],
  ]) {
    const t = await chrome.tab(BASE + url, {
      width,
      height,
      mobile,
      dpr: mobile ? 2 : 1,
      files: PUB,
      label: name,
      init: `localStorage.setItem('tda.lang', ${q(lang)})`,
    });
    await t.until(`!!document.querySelector('.t-create') && document.querySelector('#bg img').naturalWidth > 0`);
    if (!mobile) await t.until(`document.getElementById('bg').classList.contains('live')`, 60000);
    await sleep(mobile ? 800 : 4000);
    assert.equal(await t.ev(`document.getElementById('nick').value`), '', 'polje za nadimak je prazno');
    assert.ok(await t.ev(`document.getElementById('nick').placeholder.length > 3`), 'placeholder');
    assert.ok(await t.ev(`document.documentElement.scrollWidth <= innerWidth`), `${name}: nema vodoravnog klizanja`);
    assert.equal(await t.ev(`!!document.querySelector('#bg canvas')`), !mobile, 'telefon nema zivu scenu');
    await t.shot(path.join(DOCS, `${name}.png`));
    // muzika: dugme ukljuci i iskljuci (Chrome je utisan)
    await t.ev(`(document.querySelector('.music').click(), 1)`);
    await t.until(`document.querySelector('.music').getAttribute('aria-pressed') === 'true'`);
    await sleep(500);
    await t.ev(`(document.querySelector('.music').click(), 1)`);
    await t.until(`document.querySelector('.music').getAttribute('aria-pressed') === 'false'`);
    assert.equal(JSON.parse(await t.ev(`localStorage.getItem('tda.audio')`)).musicOn, false, 'izbor se pamti');
    t.close();
  }
  if (chrome.problems.length) throw new Error(`greske u browseru:\n${chrome.problems.join('\n')}`);
  console.log('OK: naslovna na racunaru i telefonu, SR i EN, muzika, prazan nadimak');
}

(async () => {
  const chrome = await launch();
  try {
    await (process.argv.includes('--check') ? check : render)(chrome);
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
