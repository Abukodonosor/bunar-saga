// Server: servira public/ (bez kesa) + WebSocket sobe za telefone kao kontrolere + QR kod.
// Preuzeto iz Adventure Pack-a (server.cjs). Lista otvorenih igara je na /rooms.
// Lista pokazuje samo sobe OVOG servera: vide je oni koji dodju na istu adresu (LAN ili gde je postavljen). Server samo prosledjuje poruke;
// pravila igre su u browseru domacina. Pokretanje: make start (ili npm start) -> http://localhost:PORT/
const http = require('http'),
  fs = require('fs'),
  path = require('path'),
  os = require('os');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { createRooms, rateLimiter, abuseGuard, byteBucket } = require('./rooms.cjs');
const { isValidName, cleanNick } = require('./public/logic/names.js'); // ista pravila kao telefon i domacin
const QRCode = require('qrcode');

const PORT = +process.env.PORT || 8080,
  ROOT = path.join(__dirname, 'public'),
  MAX_PHONES = 8,
  MAX_MSG = 2048, // telefon: male poruke (palice, komande)
  MAX_HOST_MSG = 64 * 1024, // domacin: pogled za telefon (inventar, prodavnica, mini-mapa) je veci od 2 KB
  // Propusni opseg sobe domacin -> telefoni (B/s). Zakonito najvise: 8 telefona x (12 snimaka x 8 KB + 10 pogleda
  // x ~4 KB) ~ 1,1 MB/s; preko toga se prvo odbacuju snimci (telefon interpolira), pogledi nikad pri zakonitom saobracaju.
  ROOM_BW = Number(process.env.ROOM_BW_KBPS) > 0 ? Number(process.env.ROOM_BW_KBPS) * 1000 : 1.5e6,
  PHONE_BUFFER = 512 * 1024; // spor telefon (los wifi): dok mu ovoliko ceka u baferu, snimci mu se ne salju
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  // korisnikova muzika (public/music/)
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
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

// opts: { roomBandwidth (B/s) } za testove
function start(port = PORT, opts = {}) {
  const roomBw = opts.roomBandwidth ?? ROOM_BW;
  // log svakog zatvaranja veze sa razlogom (dijagnoza "veza je pukla"); testovi ubacuju svoj log
  const log = opts.log ?? (line => console.log(line));
  const heartbeatMs = opts.heartbeatMs ?? 15_000;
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
    // otvorene igre (Svet lobi): samo javne sobe sa slobodnim mestom, bez adresa i PIN-a
    if (url.pathname === '/rooms') {
      res.setHeader('Content-Type', 'application/json');
      if (!limit(listLimits, clientIp(req), { rate: 5, burst: 30 })) {
        res.statusCode = 429;
        return res.end('{"rooms":[]}');
      }
      return res.end(JSON.stringify({ rooms: R.list() }));
    }
    // zdravlje (za HEALTHCHECK, quadlet, proxy)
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
    // Browser cuva fajl, ali ga pri svakom ucitavanju proverava (ETag -> 304 bez tela): izmena se vidi odmah posle
    // osvezavanja, a ~350 modula igre ne putuje ponovo (brze prvo ucitavanje, narocito na telefonu preko Wi-Fi-ja).
    const st = fs.statSync(file),
      etag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('ETag', etag);
    if (req.headers['if-none-match'] === etag) {
      res.statusCode = 304;
      return res.end();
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
  // Zatvaranje sa razlogom: razlog ide u log kad se veza stvarno zatvori (vidi 'close' u 'connection').
  const closeWith = (ws, why) => {
    if (!ws) return;
    ws.__why ??= why;
    ws.close();
  };
  const bye = (ws, reason, why = 'greska') => {
    send(ws, { t: 'error', reason });
    closeWith(ws, why);
  };
  // ogranicenja po adresi (vidi wss 'connection'); mape se prazne u sweep-u da ne rastu bez kraja
  const MAX_HOSTS_PER_IP = 8;
  const hostConns = new Map(),
    roomLimits = new Map(),
    joinLimits = new Map(),
    listLimits = new Map();
  const limit = (map, ip, opts) => {
    if (!map.has(ip)) map.set(ip, rateLimiter(opts));
    return map.get(ip).allow();
  };
  const sweep = setInterval(() => {
    for (const m of [roomLimits, joinLimits, listLimits]) if (m.size > 5000) m.clear();
    for (const [ip, n] of hostConns) if (!n) hostConns.delete(ip);
    const { closed, left } = R.sweep();
    for (const room of closed) room.phones.forEach(p => bye(p.conn, 'Host je zatvorio sobu.', 'soba-istekla'));
    for (const { room, pid } of left) send(room.host, { t: 'leave', pid });
  }, 5000);
  sweep.unref();
  server.on('close', () => clearInterval(sweep));
  // Svaka veza ima limit poruka. Telefon: male poruke, 20/s; ko stalno preteruje, prekida se. Domacin salje pogled
  // (~10/s) i snimak (do 12/s) svakom telefonu: 8 telefona = 176/s, pa ima 400/s i NIKAD se ne prekida zbog brzine
  // (visak se samo odbacuje), jer bi pad domacina prekinuo igru svima.
  // Telefon sme 40/s (rafal 80): dvostruko od onoga sto salje (palice do 20/s + magije), a zatvara se samo pri
  // TRAJNOM preterivanju (cuvar sa opadajucim pritiskom, rooms.cjs abuseGuard).
  const limited = (ws, handle, { max = MAX_MSG, rate = 40, burst = 80, neverClose = false } = {}) => {
    const G = abuseGuard({ rate, burst });
    ws.on('message', raw => {
      if (raw.length > max) return closeWith(ws, 'prevelika-poruka'); // kao ranije maxPayload, ali po ulozi
      const v = G.check();
      if (v === 'close' && !neverClose) return closeWith(ws, 'preplavljivanje');
      if (v !== 'ok') return;
      let m;
      try {
        m = JSON.parse(raw);
      } catch {
        return;
      }
      if (m && typeof m === 'object') handle(m, raw.length);
    });
  };

  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_HOST_MSG });
  wss.on('connection', (ws, req) => {
    ws.on('error', () => ((ws.__why ??= 'greska-soketa'), ws.terminate())); // ne obaraj server
    const q = new URL(req.url, 'http://x').searchParams,
      role = q.get('role'),
      ip = clientIp(req);
    // podaci za log zatvaranja; ping/pong otkriva mrtve veze (zakljucan telefon, pukao Wi-Fi) umesto da cekamo TCP
    ws.__meta = { role, room: q.get('room') ?? '-', pid: '-', t0: Date.now() };
    ws.__alive = true;
    ws.on('pong', () => (ws.__alive = true));
    ws.on('close', (code, buf) => {
      const m = ws.__meta,
        why = ws.__why ?? 'klijent';
      const extra = buf?.length ? ` poruka="${String(buf).slice(0, 60)}"` : '';
      log(
        `[veza] zatvoreno uloga=${m.role} soba=${m.room} pid=${m.pid} razlog=${why} kod=${code} trajanje=${((Date.now() - m.t0) / 1000).toFixed(1)}s${extra}`,
      );
    });
    if (role === 'host') {
      hostConns.set(ip, (hostConns.get(ip) ?? 0) + 1);
      ws.on('close', () => hostConns.set(ip, hostConns.get(ip) - 1 || 0));
      let room;
      if (q.get('room')) {
        // povratak hosta (osvezena stranica) ili preuzimanje sobe sa drugog ekrana
        const r = R.resumeHost(q.get('room'), q.get('token'), ws);
        if (r.error) return bye(ws, r.error);
        room = r.room;
        if (r.old && r.old !== ws) bye(r.old, 'Drugi ekran je preuzeo sobu.', 'drugi-ekran-preuzeo');
        send(ws, { t: 'room', code: room.code, token: room.hostToken, resumed: true, pids: [...room.phones.keys()] });
        room.phones.forEach((p, pid) => {
          send(ws, p.conn ? { t: 'join', pid, resumed: true } : { t: 'away', pid });
          send(p.conn, { t: 'resync' }); // telefon ponovo javi lika/ime/spremnost
        });
      } else {
        // nova soba: ograniceno po adresi (otvorene veze domacina i brzina pravljenja soba) i ukupno
        if (hostConns.get(ip) > MAX_HOSTS_PER_IP || !limit(roomLimits, ip, { rate: 0.1, burst: 6 }))
          return bye(ws, 'Previse soba sa ove adrese. Sacekaj malo.', 'previse-soba');
        room = R.open(ws);
        if (!room) return bye(ws, 'Server je pun. Probaj za minut.', 'server-pun');
        send(ws, { t: 'room', code: room.code, token: room.hostToken });
      }
      ws.__meta.room = room.code;
      room.bw ??= byteBucket({ rate: roomBw, burst: roomBw });
      // snimak (k: 'snap') sme da se odbaci: kad soba prelazi opseg ili telefonu kasni bafer
      const relay = (conn, data, size) => {
        if (!conn) return;
        const snap = data?.k === 'snap';
        if (snap && conn.bufferedAmount > PHONE_BUFFER) return;
        if (room.bw.take(size, snap)) send(conn, { t: 'data', data });
      };
      limited(
        ws,
        (m, size) => {
          if (room.host !== ws) return;
          const pid = Number.isInteger(m.pid) ? m.pid : -1;
          if (m.t === 'to') relay(room.phones.get(pid)?.conn, m.data, size);
          else if (m.t === 'all') room.phones.forEach(p => relay(p.conn, m.data, size));
          else if (m.t === 'meta')
            R.setMeta(room.code, ws, m.meta); // max, status (igra traje: duzi rok za povratak telefona)
          else if (m.t === 'close') {
            // namerno zatvaranje (Esc u lobiju): telefoni odmah saznaju da sobe vise nema
            const closed = R.close(room.code, ws);
            closed?.phones.forEach(p => bye(p.conn, 'Host je zatvorio sobu.', 'domacin-zatvorio-sobu'));
          } else if (m.t === 'kick') {
            const p = R.kick(room.code, pid);
            if (p) {
              bye(p.conn, 'Host te je izbacio iz sobe.', 'izbacen');
              send(ws, { t: 'leave', pid });
            }
          }
        },
        { max: MAX_HOST_MSG, rate: 400, burst: 800, neverClose: true },
      );
      ws.on('close', () => {
        R.hostGone(room.code, ws);
        if (room.host === null)
          room.phones.forEach(p => send(p.conn, { t: 'wait', reason: 'Ekran se ponovo povezuje...' }));
      });
    } else if (role === 'phone') {
      // pogadjanje kodova soba: ograniceno po adresi
      if (!limit(joinLimits, ip, { rate: 1, burst: 20 }))
        return bye(ws, 'Previse pokusaja. Sacekaj malo.', 'previse-pokusaja');
      // Soba sa PIN-om: server ga trazi porukom { t: 'pin' }, pa PIN nikad nije u adresi (dnevnici proxy-ja, istorija
      // browsera). Dok ne udje, veza sme da posalje samo PIN i ceka najvise dva minuta.
      const enter = pin => {
        const r = R.join(q.get('room'), q.get('token'), ws, { pin, who: ip });
        if (r.needPin) return send(ws, { t: 'pin', wrong: !!r.wrong });
        if (r.error) return bye(ws, r.error, 'ulazak-odbijen');
        clearTimeout(waiting);
        entered(r);
      };
      const waiting = setTimeout(
        () => ws.__inRoom || bye(ws, 'PIN nije unet na vreme.', 'bez-pina'),
        opts.pinWaitMs ?? 120_000,
      );
      waiting.unref();
      ws.on('close', () => clearTimeout(waiting));
      let inRoom = null; // { room, pid } posle ulaska
      limited(ws, m => {
        if (inRoom) return fromPlayer(inRoom, m);
        if (m.t === 'pin' && ws.readyState === 1) enter(typeof m.pin === 'string' ? m.pin.slice(0, 16) : '');
      });
      const entered = r => {
        const { room, pid } = r;
        inRoom = { room, pid };
        ws.__inRoom = true;
        Object.assign(ws.__meta, { room: room.code, pid });
        if (r.old && r.old !== ws) closeWith(r.old, 'zamenjena-novom-vezom'); // stara (polumrtva) veza istog igraca
        send(ws, { t: 'hello', pid, room: room.code, token: r.token, resumed: r.resumed });
        send(room.host, { t: 'join', pid, resumed: r.resumed });
        ws.on('close', () => {
          if (R.phoneGone(room.code, pid, ws)) send(room.host, { t: 'away', pid });
        });
      };
      const fromPlayer = ({ room, pid }, m) => {
        if (m.t === 'leave') {
          // 'Napusti sobu' na telefonu: mesto se oslobadja odmah, domacin to vidi
          if (R.leave(room.code, pid, ws)) send(room.host, { t: 'leave', pid });
          return closeWith(ws, 'igrac-napustio');
        }
        if (m.k === 'name' && !isValidName(m.v)) return; // nevalidan nadimak (HTML, predug, ruzan): odbaci
        if (m.k === 'hello' && m.name !== undefined) m.name = cleanNick(m.name); // isti filter i za ulazak
        if (room.phones.get(pid)?.conn === ws) send(room.host, { t: 'from', pid, data: m });
      };
      enter(null);
    } else closeWith(ws, 'nepoznata-uloga');
  });
  // ping/pong: veza koja ne odgovori do sledeceg pinga je mrtva (telefon u dzepu, pukao Wi-Fi) i zatvara se
  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.__alive === false) {
        ws.__why ??= 'nema-odgovora-na-ping';
        ws.terminate();
        continue;
      }
      ws.__alive = false;
      try {
        ws.ping();
      } catch {
        /* veza se upravo zatvara */
      }
    }
  }, heartbeatMs);
  beat.unref();
  server.on('close', () => clearInterval(beat));

  // Gasenje (SIGTERM iz podman stop/systemd): sobe su samo u memoriji, pa svima javi zasto veza pada, zatvori WS
  // i sacekaj da se HTTP isprazni (najvise `wait` ms, pa prekini preostale veze).
  const stop = (wait = 5000) =>
    new Promise(resolve => {
      for (const ws of wss.clients) bye(ws, 'Server se restartuje. Napravite sobu ponovo za minut.', 'server-se-gasi');
      wss.close();
      const force = setTimeout(() => {
        wss.clients.forEach(ws => ws.terminate());
        server.closeAllConnections();
      }, wait);
      force.unref();
      server.close(() => (clearTimeout(force), resolve()));
      server.closeIdleConnections();
    });

  // za testove i nadzor: koliko je soba odbacila (snimci preko opsega)
  const roomStats = code => {
    const b = R.get(code)?.bw;
    return b ? { dropped: b.dropped, droppedBytes: b.droppedBytes } : null;
  };
  return new Promise(resolve =>
    server.listen(port, '0.0.0.0', () => resolve({ server, wss, stop, roomStats, port: server.address().port })),
  );
}

module.exports = { start, clientIp };
if (require.main === module)
  start().then(({ port, stop }) => {
    console.log(
      `Bunar Saga radi.\nNa ovom racunaru:  http://localhost:${port}/\nOstali na mrezi:   http://${lanIp()}:${port}/`,
    );
    let stopping = false;
    for (const sig of ['SIGTERM', 'SIGINT'])
      process.on(sig, () => {
        if (stopping) return process.exit(1); // drugi signal: odmah
        stopping = true;
        console.log(`${sig}: zatvaram sobe i veze...`);
        stop().then(() => (console.log('Server ugasen.'), process.exit(0)));
      });
  });
