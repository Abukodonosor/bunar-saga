// Slike mape Hero Siege (dolina-osam) za docs/img, 1920x891, u headless Chrome-u bez servera (tools/cdp.cjs,
// zvuk ugasen): 3D pogledi iz editora mape (cela mapa, staze, sela, reka, zamak) i jedan kadar igre sa HUD-om i
// mini-mapom. --files = folder public/ iz kog se citaju fajlovi (stara verzija za slike "pre"), --tag = before|after.
// Upotreba: node tools/hs-map-shots.cjs --tag=after [--files=public] [--out=docs/img] [--only=lane,full]
const path = require('path');
const { launch, sleep } = require('./cdp.cjs');
const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const FILES = path.resolve(arg('files', path.join(__dirname, '..', 'public')));
const OUT = path.resolve(arg('out', path.join(__dirname, '..', 'docs', 'img')));
const TAG = arg('tag', 'after');
const ONLY = arg('only', '').split(',').filter(Boolean);

// [ime, cx, cz, sirina pogleda] (editor: ?map=&shot=1&cx=&cz=&view=)
const VIEWS = [
  ['full', 116, 190, 250],
  ['swamp', 70, 120, 56],
  ['mountain', 160, 120, 56],
  ['river', 120, 168, 60],
  ['village', 76, 214, 44],
  ['front', 116, 250, 70],
  ['castle', 116, 282, 80],
  // samo nova mapa: selo Brezje na ostrvu racve, vodopad
  ['brezje', 84, 213, 40, 'after'],
  ['waterfall', 164, 150, 40, 'after'],
];

(async () => {
  const chrome = await launch();
  try {
    const views = VIEWS.filter(
      ([name, , , , only]) => (!ONLY.length || ONLY.includes(name)) && (!only || only === TAG),
    );
    const url = ([, cx, cz, w]) =>
      `http://tda.local/dev/map-editor.html?map=dolina-osam&shot=1&cx=${cx}&cz=${cz}&view=${w}`;
    // jedan tab za sve poglede (manje memorije): sledeci pogled je nova adresa u istom tabu
    const t = views.length
      ? await chrome.tab(url(views[0]), { label: 'mapa', width: 1920, height: 891, files: FILES })
      : null;
    for (const [k, v] of views.entries()) {
      if (k) await t.go(url(v));
      // editor je spreman kad je u rezimu slike i ima izabranu mapu (velika mapa se ucitava nekoliko sekundi)
      await t.until(
        `document.body.classList.contains('shot') && document.getElementById('map-select')?.value === 'dolina-osam'`,
        60000,
      );
      await sleep(7000);
      await t.shot(path.join(OUT, `hs-map-${TAG}-${v[0]}.png`));
      console.log(`${v[0]}: ok`);
    }
    if (!ONLY.length || ONLY.includes('game')) {
      // kadar igre: autoplay (botovi), premotano 4 min, kamera na otvorenoj stazi
      const t = await chrome.tab('http://tda.local/siege/', {
        label: 'igra',
        width: 1920,
        height: 891,
        files: FILES,
        init: `localStorage.setItem('tda.mode','opsada');localStorage.setItem('tda.nick','Proba')`,
      });
      await t.until(`!!window.__siege && !document.getElementById('loading')`, 60000);
      await t.ev('(window.__siege.autoPlay(), 1)');
      await t.until(`window.__siege.mode === 'game'`, 30000);
      await t.ev('(window.__siege.advance(240), 1)');
      await sleep(5000);
      await t.shot(path.join(OUT, `hs-map-${TAG}-game.png`));
      console.log('game: ok');
      // nova mapa: selo uz otvorenu stazu gori, predstraza do njega je srusena (vatra, dim, ruševina, poruka)
      const fire = await t.ev(`(() => {
        const S = window.__siege, s = S.state;
        if (!s.villages?.length) return null;
        const v = s.villages.find(q => q.id === 'dubrava') ?? s.villages[0];
        for (const d of v.houses.slice(0, 2)) ((d.hp = 0), (d.broken = d.dead = true));
        const o = s.outposts.filter(q => q.lane === v.lane).sort((a, b) => Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z))[0];
        if (o) ((o.hp = 0), (o.broken = o.dead = true));
        const d = S.director, c = d.cam;
        d.setMode('auto'); c.cx = v.x; c.cz = v.z + 2; c.viewW = 46; d.setMode('free');
        return v.name;
      })()`);
      if (fire) {
        await sleep(4000);
        await t.shot(path.join(OUT, `hs-map-${TAG}-burning.png`));
        console.log(`burning (${fire}): ok`);
      }
    }
    if (chrome.problems.length) console.log(`upozorenja u browseru:\n${chrome.problems.slice(0, 10).join('\n')}`);
  } finally {
    await chrome.close();
  }
})().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
