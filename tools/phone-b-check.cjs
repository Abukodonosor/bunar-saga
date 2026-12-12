// Provera prikaza B (igra na telefonu) u headless Chrome-u: veliki ekran (/siege/) + telefon (/phone/, polozeno
// 844x390, dodir) preko prave sobe. Telefon izabere junaka, prebaci se u B, palica pomera junaka, dodir na
// neprijatelja u 3D zakljucava metu; mere se velicina i ucestanost snimaka i proverava da nema gresaka u konzoli.
// Screenshotovi: docs/img/phone-b-*.png i docs/img/phone-settings-*.png.
// Upotreba: node tools/phone-b-check.cjs [--out=docs/img]
//
// Dok main.js ne vezuje snimke (docs/KONTROLE.md, odeljak 8), alat to radi sam u stranici domacina: uhvati
// WebSocket domacina, slusa { k: 'mode' } telefona i salje snapshotter.forPlayer(...) kao sto ce main.js. Kad
// main.js izlozi window.__siege.snapshotter, alat ne ubacuje nista i meri pravo vezivanje.
const fs = require('fs'),
  path = require('path');
const { start } = require('../server.cjs');
const { launch, sleep } = require('./cdp.cjs');

const OUT = process.argv.find(a => a.startsWith('--out='))?.split('=')[1] ?? path.join(__dirname, '..', 'docs', 'img');
const W = 844,
  H = 390;

// pre ucitavanja stranice domacina: zapamti WebSocket i poruke telefona { k: 'mode' }
const HOOK = `(() => {
  const Orig = window.WebSocket;
  window.__modes = new Map();
  window.__modeNew = new Set(); // telefoni koji su upravo javili prikaz: snapshotter.reset (cela tabela niski)
  window.WebSocket = class extends Orig {
    constructor(...a) {
      super(...a);
      if (String(a[0]).includes('role=host')) {
        window.__hostWs = this;
        this.addEventListener('message', e => {
          try {
            const m = JSON.parse(e.data);
            if (m.t === 'from' && m.data?.k === 'mode') window.__modes.set(m.pid, m.data.v), window.__modeNew.add(m.pid);
          } catch {}
        });
      }
    }
  };
})()`;

// ono sto ce main.js raditi (vidi KONTROLE.md 8): snimak svakom telefonu u B, najvise 12 Hz
const WIRE = `(async () => {
  // i kad main.js ima svoje vezivanje, alat salje sam: domacin u pozadini (headless) ne crta, pa ni ne salje
  if (window.__wired) return 'alat';
  const { createSnapshotter } = await import('/siege/snapshots.js');
  const sn = createSnapshotter({ content: window.__siege.content });
  window.__snapStats = { sent: 0, bytes: 0, max: 0, t0: performance.now() };
  let last = null;
  const tick = () => { // setInterval, ne frejm: headless domacin crta sporo, a snimci treba da idu 12 Hz
    const s = window.__siege.state;
    if (s && s !== last) { for (const pid of window.__modes.keys()) sn.reset('p' + pid); last = s; }
    for (const pid of window.__modeNew) sn.reset('p' + pid);
    window.__modeNew.clear();
    for (const [pid, v] of window.__modes) {
      if (v !== 'B' || !s) continue;
      const m = sn.forPlayer(s, 'p' + pid, performance.now());
      if (!m) continue;
      const str = JSON.stringify({ t: 'to', pid, data: m });
      window.__hostWs.send(str);
      const st = window.__snapStats;
      st.sent++; st.bytes += str.length; st.max = Math.max(st.max, str.length);
    }
  };
  setInterval(tick, 20);
  // kad je domacin u pozadini (headless), alat sam tera simulaciju i snimke
  window.__pump = dt => (window.__siege.advance(dt), tick(), 1);
  window.__wired = true;
  return 'alat';
})()`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { port, stop } = await start(0);
  const chrome = await launch();
  const report = {};
  try {
    const base = `http://localhost:${port}`;
    // mali veliki ekran: headless crta softverski (swiftshader), a domacin i telefon dele isti procesor
    const host = await chrome.tab('about:blank', { label: 'domacin', width: 640, height: 360 });
    await host.send('Page.addScriptToEvaluateOnNewDocument', { source: HOOK });
    await host.go(`${base}/siege/`);
    await host.until('window.__siege?.code', 30000);
    const code = await host.ev('window.__siege.code');
    console.log(`soba ${code}`);

    const phone = await chrome.tab(`${base}/phone/?room=${code}`, {
      width: W,
      height: H,
      mobile: true,
      label: 'telefon',
      init: `localStorage.setItem('tda.nick','Proba')`, // bez nadimka bi se prvo pitalo za njega
    });
    await phone.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    // slike na srpskom (igra je na srpskom; headless browser javlja engleski)
    await phone.until('window.__ui', 20000);
    await phone.ev(`(localStorage.setItem('tda.lang', 'sr'), location.reload(), 1)`);
    await sleep(1500);
    const down = sel =>
      phone.ev(
        `(()=>{const b=document.querySelector('${sel}'); b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); return 1})()`,
      );
    // korak koji ne zavrsi u roku je greska (ne visi beskonacno)
    const T0 = Date.now();
    const T = (p, label, ms = 30000) =>
      Promise.race([
        p,
        sleep(ms).then(() => {
          throw new Error(`zaglavljeno (${ms} ms): ${label}`);
        }),
      ]);
    const log = m => console.log(`[${((Date.now() - T0) / 1000).toFixed(1)} s] ${m}`);
    const touch = (type, x, y, id = 1) =>
      T(
        phone.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id }] }),
        `dodir ${type}`,
        40000, // softversko crtanje velike horde pod opterecenjem: jedan frejm ume da traje sekundama
      );
    const front = async (who, ms = 0) => (await who.send('Page.bringToFront'), ms && (await sleep(ms)));
    const shot = async name => {
      await front(phone, 1200);
      await phone.shot(path.join(OUT, name));
    };

    // izbor junaka: na izboru je i palica za hodanje duha
    await phone.until(`document.querySelectorAll('.pk-strip .pk-pt').length >= 3`, 30000);
    await front(phone, 500);
    report.pickStick = await phone.ev(`!!document.querySelector('.pick-sticks .stick-ring')`);
    await down('.pk-arrow.next');
    await down('.pk-arrow.next');
    await down('.pk-choose');
    await sleep(300);
    await down('.pk-ready');
    await host.until(`window.__siege.mode === 'game'`, 30000);
    await phone.until(`!document.querySelector('.scr-play')?.hidden`, 30000);
    const id = await host.ev('Object.keys(window.__siege.state.players)[0]');
    log(`pick stick: ${report.pickStick}`);
    console.log(`igrac ${id}, junak ${await host.ev(`window.__siege.state.players['${id}'].heroId`)}`);

    // prikaz A sa dopunama (polja v2 domacin jos ne salje: dugmad se ne vide, nista ne puca)
    await shot('phone-b-a-controller.png');

    // jedno dugme -> B; domacin dobija { k: 'mode', v: 'B' }
    await down('.mode-btn');
    await host.until('window.__modes?.get(0) === "B"', 10000);
    report.wiring = await host.ev(WIRE);
    // Headless crta i prima dodir samo u tabu koji je napred, a domacin u pozadini ne dobija frejmove. Zato je
    // telefon napred, a alat sam tera simulaciju domacina (10 koraka po 0,1 s u sekundi) i salje snimke.
    await front(phone);
    let busy = false;
    const pump = setInterval(() => {
      if (busy) return;
      busy = true;
      host.ev('window.__pump(0.1)').finally(() => (busy = false));
    }, 100);
    const hx = () => host.ev(`window.__siege.state.players['${id}'].x`);
    try {
      await phone.until('window.__ui.g3d?.ready', 30000);
      await sleep(2500);
      const s1 = JSON.parse(await phone.ev('JSON.stringify(window.__ui.g3d.stats())'));
      log(`snimci na telefonu: ${s1.snaps}, ~${s1.avgBytes} B, ${s1.rate}/s, entiteta ${s1.ents}, rupe ${s1.gaps}`);

      // leva palica: pravi dodir, vucen udesno 1,5 s
      const x0 = await hx();
      await touch('touchStart', 150, 280);
      for (let i = 1; i <= 6; i++) (await touch('touchMove', 150 + i * 12, 280), await sleep(40));
      await sleep(1500);
      await touch('touchEnd');
      const x1 = await hx();
      log(`palica: junak x ${x0.toFixed(2)} -> ${x1.toFixed(2)}`);
      if (!(x1 > x0 + 1)) throw new Error('leva palica nije pomerila junaka u prikazu B');
      await sleep(600);
      const meNow = JSON.parse(await phone.ev('JSON.stringify(window.__ui.g3d.stats().me)'));
      report.heroSync = +Math.abs(meNow.x - (await hx())).toFixed(2);
      log(`junak na telefonu x=${meNow.x.toFixed(2)} (razlika ${report.heroSync}, telefon crta 100 ms iza)`);

      // neprijatelji oko junaka (horda kao u igri), pa slika
      await host.ev(
        `(()=>{const h=window.__siege.state.players['${id}'];window.__siege.spawn('drekavac',h.x+5,h.z-1,10,2.5);window.__siege.spawn('bauk',h.x-5,h.z+1,8,2);window.__siege.spawn('vukodlak',h.x+1,h.z-5,6,2);return 1})()`,
      );
      await sleep(1500);
      await shot('phone-b-play.png');

      // dodir na neprijatelja u 3D -> meta (pickGround + najblizi neprijatelj). Do 3 pokusaja: pod opterecenjem
      // neprijatelj ume da padne izmedju dodira i komande (junak ga sam napada), pa domacin odbije metu.
      const findFoe = async () =>
        JSON.parse(
          await phone.ev(`JSON.stringify((() => {
            const g = window.__ui.g3d, layer = document.querySelector('.scr-play .sticks');
            const foes = g.entities().filter(e => e.flags & 128 && !(e.flags & 1) && e.type === 'enemy' && e.hp > 0.3);
            for (const e of foes) {
              const p = g.toScreen(e.x, e.z, 0.6);
              if (p && p.x > 60 && p.x < ${W} - 230 && p.y > 120 && p.y < ${H} - 40 && document.elementFromPoint(p.x, p.y) === layer)
                return { id: e.id, x: Math.round(p.x), y: Math.round(p.y) };
            }
            return null;
          })())`),
        );
      // pravi dodir; pod velikim opterecenjem (headless, softversko crtanje) CDP dodir ume da traje duze od 250 ms
      // pa ga telefon (s pravom) ne racuna kao kratak dodir: tada se proveri isti put preko ui.tapWorld
      await phone.ev(
        `(() => { const l = document.querySelector('.scr-play .sticks'); window.__tapT = []; for (const n of ['pointerdown', 'pointerup']) l.addEventListener(n, e => window.__tapT.push(Math.round(e.timeStamp)), { capture: true }); return 1 })()`,
      );
      const locked = () => host.ev(`window.__siege.state.players['${id}'].target !== null`);
      const waitLock = async () => {
        for (let i = 0; i < 15 && !(await locked()); i++) await sleep(150);
        return locked();
      };
      let pt = null,
        sent = null;
      for (let attempt = 0; attempt < 3 && !(await locked()); attempt++) {
        pt = await findFoe();
        if (!pt) throw new Error('nema neprijatelja na ekranu telefona za dodir');
        await phone.ev('(window.__tapT.length = 0, 1)');
        await touch('touchStart', pt.x, pt.y, 7);
        await touch('touchEnd');
        report.tapPath = 'touch';
        if (await waitLock()) break;
        const ts = JSON.parse(await phone.ev('JSON.stringify(window.__tapT)'));
        if (ts.length === 2 && ts[1] - ts[0] > 250) {
          report.tapPath = `api (dodir ${ts[1] - ts[0]} ms)`;
          sent = JSON.parse(await phone.ev(`JSON.stringify(window.__ui.tapWorld(${pt.x}, ${pt.y}))`));
          if (await waitLock()) break;
        }
        log(`pokusaj ${attempt + 1}: meta nije zakljucana (${JSON.stringify(sent)})`);
      }
      await host.until(`window.__siege.state.players['${id}'].target !== null`, 3000);
      const tg = await host.ev(`window.__siege.state.players['${id}'].target`);
      log(`dodir na (${pt.x}, ${pt.y}) -> meta ${tg} (pod prstom ${pt.id}, put: ${report.tapPath})`);
      report.target = { tapped: pt.id, locked: tg };
      await sleep(800);
      await shot('phone-b-target.png');

      // telefon crta brzo (low) po difoltu; 'high' = konture, veca rezolucija, puni LOD
      await phone.ev(`(()=>{window.__ui.g3d.setGfx('high');return 1})()`);
      await shot('phone-b-high.png');
      report.high = JSON.parse(await phone.ev('JSON.stringify(window.__ui.g3d.stats().canvas)'));
      await phone.ev(`(()=>{window.__ui.g3d.setGfx('low');return 1})()`);

      // podesavanja usred igre (B): igra tece, palica i dalje radi
      await down('.top .gear');
      await sleep(200);
      const xa = await hx();
      await touch('touchStart', 120, 300);
      for (let i = 1; i <= 6; i++) (await touch('touchMove', 120 - i * 10, 300), await sleep(40));
      await sleep(1200);
      await touch('touchEnd');
      const xb = await hx();
      log(`palica dok su podesavanja otvorena: x ${xa.toFixed(2)} -> ${xb.toFixed(2)}`);
      if (!(xb < xa - 0.5)) throw new Error('palica ne radi dok su podesavanja otvorena');
      await shot('phone-settings-b.png');
      await down('.panel.settings .close');

      // merenje snimaka: 5 s igre sa VELIKOM hordom oko junaka (250 neprijatelja): budzet od 8 KB mora da drzi
      await host.ev(
        `(()=>{const h=window.__siege.state.players['${id}'];return window.__siege.spawn('drekavac',h.x,h.z+8,250,14)})()`,
      );
      await host.ev('(Object.assign(window.__snapStats,{sent:0,bytes:0,max:0,t0:performance.now()}), 1)');
      const p0 = JSON.parse(await phone.ev('JSON.stringify(window.__ui.g3d.stats())'));
      await sleep(5000);
      const hs = JSON.parse(await host.ev('JSON.stringify({ ...window.__snapStats, now: performance.now() })'));
      const p1 = JSON.parse(await phone.ev('JSON.stringify(window.__ui.g3d.stats())'));
      const secs = (hs.now - hs.t0) / 1000;
      report.host = {
        perSec: +(hs.sent / secs).toFixed(1),
        avgBytes: Math.round(hs.bytes / Math.max(1, hs.sent)),
        maxBytes: hs.max,
      };
      report.phone = { got: p1.snaps - p0.snaps, ents: p1.ents, gaps: p1.gaps, fps: p1.fps };
      log(`snimci: domacin ${JSON.stringify(report.host)}, telefon ${JSON.stringify(report.phone)}`);
      if (report.host.maxBytes > 8300) throw new Error(`snimak veci od budzeta: ${report.host.maxBytes}`);
      if (report.host.perSec > 12.5) throw new Error(`previse snimaka: ${report.host.perSec}/s`);

      // uspravno: natpis "Okreni telefon"
      await phone.send('Emulation.setDeviceMetricsOverride', {
        width: H,
        height: W,
        deviceScaleFactor: 1,
        mobile: true,
      });
      await sleep(500);
      report.rotateOverlay = await phone.ev(
        `getComputedStyle(document.querySelector('.ov.rotate')).display !== 'none'`,
      );
      await shot('phone-b-portrait.png');
      await phone.send('Emulation.setDeviceMetricsOverride', {
        width: W,
        height: H,
        deviceScaleFactor: 1,
        mobile: true,
      });
      if (!report.rotateOverlay) throw new Error('uspravno nema natpisa "Okreni telefon"');

      // nazad u A: domacin dobija { k: 'mode', v: 'A' } i prestaje sa snimcima
      await down('.mode-btn');
      await host.until('window.__modes.get(0) === "A"', 10000);
      await down('.top .gear');
      await shot('phone-settings-a.png');
      await down('.panel.settings .close');
    } finally {
      clearInterval(pump);
    }

    // polja koja domacin jos ne salje (kule-prodavnice, brzi napici, izbor, kapija/kula): lazni pogled iz dev pad-a
    host.close();
    phone.close();
    for (const [name, qs] of [
      ['phone-b-a-actions.png', 's=tower&view=A'],
      ['phone-b-shop.png', 's=tower&view=B&panel=shop'],
      ['phone-b-choice.png', 's=choice&view=B'],
      ['phone-b-pick.png', 's=pick'],
    ]) {
      const t = await chrome.tab(`${base}/dev/pad.html?bare=1&lang=sr&${qs}`, {
        width: W,
        height: H,
        mobile: true,
        label: name,
      });
      await sleep(qs.includes('view=B') ? 4000 : 1200);
      await t.shot(path.join(OUT, name));
      t.close();
    }

    console.log(JSON.stringify(report));
    const real = chrome.problems.filter(p => !/model nedostaje/.test(p));
    if (real.length) throw new Error(`greske u browseru:\n${real.join('\n')}`);
    console.log(`OK: prikaz B, palica, dodir na metu, snimci, bez gresaka. Slike: ${OUT}`);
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
