// Proba izdrzljivosti veza (bez browsera, malo memorije): domacin + N telefona u dugoj "partiji".
// Telefoni salju obe palice punom brzinom (20/s) uz magije i predmete; domacin svakom salje pogled 10/s, a telefonima
// u prikazu B i snimke 12/s (~8 KB). Na kraju se otvara DRUGI tab domacina sa istom sobom (preuzimanje).
// Ispisuje svako zatvaranje veze iz loga servera i broj ponovnih povezivanja. Upotreba:
//   node tools/conn-soak.cjs [--phones=3] [--seconds=120]
const { start } = require('../server.cjs');
const WebSocket = require('ws');

const arg = (n, d) => Number(process.argv.find(a => a.startsWith(`--${n}=`))?.split('=')[1] ?? d);
const PHONES = arg('phones', 3),
  SECONDS = arg('seconds', 120);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const open = url =>
  new Promise((res, rej) => {
    const ws = new WebSocket(url);
    ws.inbox = [];
    ws.on('message', m => ws.inbox.push(JSON.parse(m)));
    ws.on('open', () => res(ws));
    ws.on('error', rej);
  });

(async () => {
  const lines = [];
  const { port, stop } = await start(0, { log: l => (lines.push(l), console.log(l)) });
  const host = await open(`ws://127.0.0.1:${port}/ws?role=host`);
  while (!host.inbox.some(m => m.t === 'room')) await sleep(10);
  const { code, token } = host.inbox.find(m => m.t === 'room');
  const phones = [];
  let closes = 0;
  for (let i = 0; i < PHONES; i++) {
    const p = await open(`ws://127.0.0.1:${port}/ws?role=phone&room=${code}`);
    p.on('close', () => closes++);
    p.view = i % 2 ? 'B' : 'A';
    phones.push(p);
  }
  const view = 'v'.repeat(3000),
    snap = 's'.repeat(8000);
  const t0 = Date.now();
  let tick = 0,
    seq = 0;
  while (Date.now() - t0 < SECONDS * 1000) {
    tick++;
    for (const p of phones) {
      if (p.readyState !== 1) continue;
      const a = tick * 0.1;
      p.send(
        JSON.stringify({ k: 'in', mx: Math.cos(a), my: Math.sin(a), ax: Math.sin(a), ay: Math.cos(a), seq: seq++ }),
      );
      if (tick % 7 === 0) p.send(JSON.stringify({ k: 'cast', slot: tick % 4 }));
      if (tick % 31 === 0) p.send(JSON.stringify({ k: 'item', slot: 0, act: 'use' }));
    }
    // domacin: pogled 10/s svakom, snimak 12/s telefonima u B (ovde 20/s petlja: pogled na svaki drugi tik)
    phones.forEach((p, pid) => {
      if (tick % 2 === 0) host.send(JSON.stringify({ t: 'to', pid, data: { k: 'view', pad: view, tick } }));
      if (p.view === 'B' && tick % 5 !== 0) host.send(JSON.stringify({ t: 'to', pid, data: { k: 'snap', pad: snap } }));
    });
    await sleep(50);
  }
  const alive = phones.filter(p => p.readyState === 1).length;
  console.log(
    `posle ${SECONDS}s: zivih telefona ${alive}/${PHONES}, zatvaranja telefona ${closes}, domacin ${host.readyState === 1 ? 'ziv' : 'PAO'}`,
  );
  // drugi tab domacina sa istom sobom (duplirani tab nosi isti token): stari dobija gresku, novi preuzima sobu
  const host2 = await open(`ws://127.0.0.1:${port}/ws?role=host&room=${code}&token=${token}`);
  await sleep(300);
  console.log(
    `drugi tab domacina: stari ${host.readyState === 1 ? 'i dalje ziv' : 'zatvoren'}, novi ${host2.readyState === 1 ? 'ziv' : 'zatvoren'}`,
  );
  for (const p of phones) p.close();
  host2.close();
  await sleep(200);
  await stop(200);
  const bad = lines.filter(l => /uloga=phone/.test(l) && !/razlog=(klijent|igrac-napustio)/.test(l));
  console.log(
    bad.length ? `NEOCEKIVANA zatvaranja telefona:\n${bad.join('\n')}` : 'OK: nijedan telefon nije izbacen tokom igre',
  );
  process.exit(bad.length || alive < PHONES ? 1 : 0);
})();
