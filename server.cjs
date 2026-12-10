// Server: servira public/ (bez kesa) + WebSocket sobe za telefone kao kontrolere + QR kod.
// Preuzeto iz Adventure Pack-a (server.cjs), skraceno: bez javne liste soba. Server samo prosledjuje poruke;
// pravila igre su u browseru domacina. Pokretanje: npm start -> http://localhost:8080/host/ (telefon: /pad/)
const http = require('http'),
  fs = require('fs'),
  path = require('path'),
  os = require('os');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { createRooms, rateLimiter } = require('./rooms.cjs');
const { isValidName } = require('./public/logic/names.js'); // ista pravila kao telefon i domacin
const QRCode = require('qrcode');

const PORT = +process.env.PORT || 8080,
  ROOT = path.join(__dirname, 'public'),
  MAX_PHONES = 8,
  MAX_MSG = 2048, // telefon: male poruke (palice, komande)
  MAX_HOST_MSG = 64 * 1024; // domacin: pogled za telefon (inventar, prodavnica, mini-mapa) je veci od 2 KB
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};
// Iza reverse proxy-ja: spoljni host/protokol iz X-Forwarded-* (samo ako izgledaju ispravno), da QR vodi na pravu adresu.
const forwarded = req => {
  const host = String(req.headers['x-forwarded-host'] ?? '')
      .split(',')[0]
      .trim(),
    proto = String(req.headers['x-forwarded-proto'] ?? '')
      .split(',')[0]
      .trim();
  return /^[a-z0-9.-]+(:\d{1,5})?$/i.test(host) && host.length <= 253
    ? { host, proto: proto === 'https' ? 'https' : 'http' }
    : undefined;
};
// Adresa klijenta za limite. Iza reverse proxy-ja (TRUST_PROXY=1) svi dolaze sa adrese proxy-ja, pa se uzima poslednja
// adresa iz X-Forwarded-For (tu je upisuje nas proxy; ranije adrese klijent moze da izmisli).
const TRUST_PROXY = /^(1|true|yes)$/i.test(process.env.TRUST_PROXY ?? '');
const clientIp = (req, trust = TRUST_PROXY) => {
  const xff = trust
    ? String(req.headers['x-forwarded-for'] ?? '')
        .split(',')
        .at(-1)
        .trim()
    : '';
  return xff || req.socket.remoteAddress;
};
const lanIp = () =>
  Object.values(os.networkInterfaces())
    .flat()
    .find(i => i.family === 'IPv4' && !i.internal)?.address ?? 'localhost';

function start(port = PORT) {
  const server = http.createServer((req, res) =>
    handle(req, res).catch(() => {
      // nijedan zahtev ne sme da obori server (sobe su samo u memoriji)
      if (!res.headersSent) res.statusCode = 500;
      res.end();
    }),
  );
  async function handle(req, res) {
    const url = new URL(req.url, 'http://x');
    res.setHeader('Cache-Control', 'no-store');
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      res.statusCode = 400; // npr. "%E0%A4%A": losa adresa ne sme da obori server
      return res.end('400');
    }
    // zdravlje (za HEALTHCHECK, quadlet, proxy) i otvorene sobe (telefon bira sobu sa liste)
    if (url.pathname === '/health') {
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify({ ok: true, rooms: R.rooms.size }));
    }
    if (url.pathname === '/info') {
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify({ ip: lanIp(), port: server.address().port, forwarded: forwarded(req) }));
    }
    if (url.pathname === '/qr') {
      const u = url.searchParams.get('u') ?? '';
      if (!u || u.length > 300) {
        res.statusCode = 400;
        return res.end();
      }
      res.setHeader('Content-Type', 'image/svg+xml');
      return res.end(await QRCode.toString(u, { type: 'svg', margin: 1 }));
    }
    // staticki fajlovi: samo unutar public/ (bez izlaska iz foldera)
    const target = path.normalize(path.join(ROOT, pathname));
    const inside = target.startsWith(ROOT + path.sep);
    if (inside && !pathname.endsWith('/') && fs.existsSync(target) && fs.statSync(target).isDirectory()) {
      res.statusCode = 301; // /host -> /host/
      // sirova putanja (jos enkodirana): bez CR/LF u zaglavlju i bez '//' (otvoren redirect na drugi sajt)
      if (!/^\/(?!\/)[\x21-\x7e]*$/.test(url.pathname)) {
        res.statusCode = 404;
        return res.end('404');
      }
      res.setHeader('Location', url.pathname + '/' + url.search);
      return res.end();
    }
    const file = pathname.endsWith('/') ? path.join(target, 'index.html') : target;
    if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.statusCode = 404;
      return res.end('404');
    }
    res.setHeader('Content-Type', TYPES[path.extname(file)] ?? 'application/octet-stream');
    fs.createReadStream(file)
      .on('error', () => res.destroy()) // fajl nestao izmedju provere i citanja: prekini zahtev, ne server
      .pipe(res);
  }

  // ---- sobe: host (ekran) + do 8 telefona. Server samo prosledjuje poruke; pravila igre su u browseru.
  // Pravila soba (povratak posle prekida, izbacivanje, istek) su u rooms.cjs; ovde su samo veze.
  // rokovi za povratak (sekunde) mogu da se podese okruzenjem; podrazumevano: domacin 2 min, telefon 2 min / 5 min u igri
  const sec = (name, d) => (Number(process.env[name]) > 0 ? Number(process.env[name]) * 1000 : d);
  const R = createRooms({
    maxPhones: MAX_PHONES,
    token: () => crypto.randomBytes(12).toString('hex'),
    hostGraceMs: sec('HOST_GRACE_S', 120_000),
    phoneGraceMs: sec('PHONE_GRACE_S', 120_000),
    phoneGameGraceMs: sec('PHONE_GAME_GRACE_S', 300_000),
  });
  const send = (ws, o) => {
    if (ws?.readyState === 1) ws.send(JSON.stringify(o));
  };
  const bye = (ws, reason) => {
    send(ws, { t: 'error', reason });
    ws?.close();
  };
  // ogranicenja po adresi (vidi wss 'connection'); mape se prazne u sweep-u da ne rastu bez kraja
  const MAX_HOSTS_PER_IP = 8;
  const hostConns = new Map(),
    roomLimits = new Map(),
    joinLimits = new Map();
  const limit = (map, ip, opts) => {
    if (!map.has(ip)) map.set(ip, rateLimiter(opts));
    return map.get(ip).allow();
  };
  const sweep = setInterval(() => {
    for (const m of [roomLimits, joinLimits]) if (m.size > 5000) m.clear();
    for (const [ip, n] of hostConns) if (!n) hostConns.delete(ip);
    const { closed, left } = R.sweep();
    for (const room of closed) room.phones.forEach(p => bye(p.conn, 'Host je zatvorio sobu.'));
    for (const { room, pid } of left) send(room.host, { t: 'leave', pid });
  }, 5000);
  sweep.unref();
  server.on('close', () => clearInterval(sweep));
  // Svaka veza ima limit poruka; ko stalno preteruje, prekida se. Telefon: male poruke, 20/s. Domacin salje pogled
  // svakom telefonu ~10/s (8 telefona = 80/s), pa ima vise prostora i vece poruke.
  const limited = (ws, handle, { max = MAX_MSG, rate = 20, burst = 40 } = {}) => {
    const L = rateLimiter({ rate, burst });
    ws.on('message', raw => {
      if (raw.length > max) return ws.close(); // prevelika poruka: kao ranije maxPayload, ali po ulozi
      if (!L.allow()) return L.dropped > 400 && ws.close();
      let m;
      try {
        m = JSON.parse(raw);
      } catch {
        return;
      }
      if (m && typeof m === 'object') handle(m);
    });
  };

  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_HOST_MSG });
  wss.on('connection', (ws, req) => {
    ws.on('error', () => ws.terminate()); // npr. prevelika poruka: prekini vezu, ne obaraj server
    const q = new URL(req.url, 'http://x').searchParams,
      role = q.get('role'),
      ip = clientIp(req);
    if (role === 'host') {
      hostConns.set(ip, (hostConns.get(ip) ?? 0) + 1);
      ws.on('close', () => hostConns.set(ip, hostConns.get(ip) - 1 || 0));
      let room;
      if (q.get('room')) {
        // povratak hosta (osvezena stranica) ili preuzimanje sobe sa drugog ekrana
        const r = R.resumeHost(q.get('room'), q.get('token'), ws);
        if (r.error) return bye(ws, r.error);
        room = r.room;
        if (r.old && r.old !== ws) bye(r.old, 'Drugi ekran je preuzeo sobu.');
        send(ws, { t: 'room', code: room.code, token: room.hostToken, resumed: true, pids: [...room.phones.keys()] });
        room.phones.forEach((p, pid) => {
          send(ws, p.conn ? { t: 'join', pid, resumed: true } : { t: 'away', pid });
          send(p.conn, { t: 'resync' }); // telefon ponovo javi lika/ime/spremnost
        });
      } else {
        // nova soba: ograniceno po adresi (otvorene veze domacina i brzina pravljenja soba) i ukupno
        if (hostConns.get(ip) > MAX_HOSTS_PER_IP || !limit(roomLimits, ip, { rate: 0.1, burst: 6 }))
          return bye(ws, 'Previse soba sa ove adrese. Sacekaj malo.');
        room = R.open(ws);
        if (!room) return bye(ws, 'Server je pun. Probaj za minut.');
        send(ws, { t: 'room', code: room.code, token: room.hostToken });
      }
      limited(
        ws,
        m => {
          if (room.host !== ws) return;
          const pid = Number.isInteger(m.pid) ? m.pid : -1;
          if (m.t === 'to') send(room.phones.get(pid)?.conn, { t: 'data', data: m.data });
          else if (m.t === 'all') room.phones.forEach(p => send(p.conn, { t: 'data', data: m.data }));
          else if (m.t === 'meta')
            R.setMeta(room.code, ws, m.meta); // max, status (igra traje: duzi rok za povratak telefona)
          else if (m.t === 'close') {
            // namerno zatvaranje (Esc u lobiju): telefoni odmah saznaju da sobe vise nema
            const closed = R.close(room.code, ws);
            closed?.phones.forEach(p => bye(p.conn, 'Host je zatvorio sobu.'));
          } else if (m.t === 'kick') {
            const p = R.kick(room.code, pid);
            if (p) {
              bye(p.conn, 'Host te je izbacio iz sobe.');
              send(ws, { t: 'leave', pid });
            }
          }
        },
        { max: MAX_HOST_MSG, rate: 200, burst: 400 },
      );
      ws.on('close', () => {
        R.hostGone(room.code, ws);
        if (room.host === null)
          room.phones.forEach(p => send(p.conn, { t: 'wait', reason: 'Ekran se ponovo povezuje...' }));
      });
    } else if (role === 'phone') {
      // pogadjanje kodova soba: ograniceno po adresi
      if (!limit(joinLimits, ip, { rate: 1, burst: 20 })) return bye(ws, 'Previse pokusaja. Sacekaj malo.');
      const r = R.join(q.get('room'), q.get('token'), ws);
      if (r.error) return bye(ws, r.error);
      const { room, pid } = r;
      if (r.old && r.old !== ws) r.old.close(); // stara (polumrtva) veza istog igraca
      send(ws, { t: 'hello', pid, room: room.code, token: r.token, resumed: r.resumed });
      send(room.host, { t: 'join', pid, resumed: r.resumed });
      limited(ws, m => {
        if (m.t === 'leave') {
          // 'Napusti sobu' na telefonu: mesto se oslobadja odmah, domacin to vidi
          if (R.leave(room.code, pid, ws)) send(room.host, { t: 'leave', pid });
          return ws.close();
        }
        if (m.k === 'name' && !isValidName(m.v)) return; // nevalidan nadimak (HTML, predug, ruzan): odbaci
        if (room.phones.get(pid)?.conn === ws) send(room.host, { t: 'from', pid, data: m });
      });
      ws.on('close', () => {
        if (R.phoneGone(room.code, pid, ws)) send(room.host, { t: 'away', pid });
      });
    } else ws.close();
  });

  // Gasenje (SIGTERM iz podman stop/systemd): sobe su samo u memoriji, pa svima javi zasto veza pada, zatvori WS
  // i sacekaj da se HTTP isprazni (najvise `wait` ms, pa prekini preostale veze).
  const stop = (wait = 5000) =>
    new Promise(resolve => {
      for (const ws of wss.clients) bye(ws, 'Server se restartuje. Napravite sobu ponovo za minut.');
      wss.close();
      const force = setTimeout(() => {
        wss.clients.forEach(ws => ws.terminate());
        server.closeAllConnections();
      }, wait);
      force.unref();
      server.close(() => (clearTimeout(force), resolve()));
      server.closeIdleConnections();
    });

  return new Promise(resolve =>
    server.listen(port, '0.0.0.0', () => resolve({ server, wss, stop, port: server.address().port })),
  );
}

module.exports = { start, clientIp };
if (require.main === module)
  start().then(({ port, stop }) => {
    console.log(`Veliki ekran: http://localhost:${port}/host/\nTelefon:      http://${lanIp()}:${port}/pad/`);
    let stopping = false;
    for (const sig of ['SIGTERM', 'SIGINT'])
      process.on(sig, () => {
        if (stopping) return process.exit(1); // drugi signal: odmah
        stopping = true;
        console.log(`${sig}: zatvaram sobe i veze...`);
        stop().then(() => (console.log('Server ugasen.'), process.exit(0)));
      });
  });
