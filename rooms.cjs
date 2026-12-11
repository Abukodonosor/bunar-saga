// Sobe za igru preko mreze: CISTA logika (bez soketa i tajmera), pa se testira u node-u. server.cjs je tanak sloj oko nje.
// Preuzeto iz Adventure Pack-a (rooms.cjs), skraceno: bez javne liste soba, imena sobe i PIN-a (vidi TICKETS T22).
// Soba: host (ekran sa igrom) + do 8 telefona. Svako dobija tajni token: sa njim se vraca u istu sobu posle prekida
// (isti pid, isto mesto). Host koji padne ima rok da se vrati; sa tokenom sobe moze da je preuzme i drugi ekran.
// Telefon koji padne ostaje "odsutan" (mesto se cuva) dok ne istekne rok. Izbacen igrac ne moze nazad sa istim tokenom.

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // bez I i O (lako se pomesaju sa 1 i 0)
// Podesavanja sobe (domacin ih menja): najvise igraca (sa domacinom, 2-8) i da li igra traje (duzi rok za povratak).
const META = { max: 8, status: 'waiting' };
function cleanMeta(m, old = META) {
  const o = m && typeof m === 'object' ? m : {};
  return {
    max: Number.isInteger(o.max) && o.max >= 2 && o.max <= 8 ? o.max : old.max,
    status: o.status === 'playing' || o.status === 'waiting' ? o.status : old.status,
  };
}

function createRooms({
  now = Date.now,
  random = Math.random,
  token = () => Math.floor(random() * 2 ** 52).toString(36),
  maxPhones = 8,
  // Rokovi za povratak posle prekida (tab zatvoren, ekran ugasen, aplikacija u pozadini): mesto se cuva.
  // Domacin: osvezena stranica ili drugi ekran preuzima sobu. Telefon: u lobiju 2 min, dok igra traje 5 min.
  hostGraceMs = 120_000,
  phoneGraceMs = 120_000,
  phoneGameGraceMs = 300_000,
  maxRooms = 2000, // gornja granica memorije servera
} = {}) {
  const rooms = new Map();
  const newCode = () => {
    let c;
    // ograniceno: kad je skoro sve zauzeto, bolje greska nego beskonacna petlja
    for (let i = 0; i < 1000; i++) {
      c = Array.from({ length: 4 }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join('');
      if (!rooms.has(c)) return c;
    }
    return null;
  };
  const get = code => rooms.get(String(code ?? '').toUpperCase());

  return {
    rooms,
    get,
    // Novi host: nova soba, ili null kad je server pun.
    open(host) {
      const code = rooms.size < maxRooms ? newCode() : null;
      if (!code) return null;
      const room = {
        code,
        hostToken: token(),
        host,
        hostAway: null,
        phones: new Map(),
        kicked: new Set(),
        meta: { ...META },
        nextPid: 0,
      };
      rooms.set(code, room);
      return room;
    },
    // Host se vraca (ili ga drugi ekran preuzima) sa tokenom sobe.
    resumeHost(code, tok, host) {
      const room = get(code);
      if (!room || !tok || room.hostToken !== tok) return { error: 'Soba ne postoji ili je istekla.' };
      const old = room.host;
      room.host = host;
      room.hostAway = null;
      return { room, old };
    },
    hostGone(code, host) {
      const room = get(code);
      if (room && room.host === host) {
        room.host = null;
        room.hostAway = now();
      }
    },
    // Domacin menja podesavanja sobe (validirana).
    setMeta(code, host, m) {
      const room = get(code);
      if (!room || room.host !== host) return null;
      room.meta = cleanMeta(m, room.meta);
      return room.meta;
    },
    // Telefon ulazi; sa poznatim tokenom dobija svoje staro mesto.
    join(code, tok, conn) {
      const room = get(code);
      if (!room) return { error: 'Soba ne postoji. Proveri kod.' };
      if (tok && room.kicked.has(tok)) return { error: 'Host te je izbacio iz ove sobe.' };
      for (const [pid, p] of room.phones)
        if (tok && p.token === tok) {
          const old = p.conn;
          p.conn = conn;
          p.away = null;
          return { room, pid, token: p.token, resumed: true, old };
        }
      const cap = Math.min(maxPhones, room.meta.max - 1); // domacin je jedno mesto
      if (room.phones.size >= cap) return { error: `Soba je puna (${room.meta.max} igraca).` };
      // pid se ne ponavlja u sobi: novi igrac nikad ne nasledi mesto (kursor, kule) onoga ko je otisao
      const pid = room.nextPid++;
      const p = { token: token(), conn, away: null };
      room.phones.set(pid, p);
      return { room, pid, token: p.token, resumed: false };
    },
    // Telefon je pao: mesto se cuva (away). Stara veza koja se zatvara posle povratka se ignorise.
    phoneGone(code, pid, conn) {
      const p = get(code)?.phones.get(pid);
      if (p && p.conn === conn) {
        p.conn = null;
        p.away = now();
        return true;
      }
      return false;
    },
    // Host je namerno zatvorio sobu: soba nestaje odmah (bez cekanja na povratak hosta). Vraca sobu ili null.
    close(code, host) {
      const room = get(code);
      if (!room || room.host !== host) return null;
      rooms.delete(room.code);
      return room;
    },
    // Telefon namerno napusta sobu (dugme): mesto se oslobadja odmah.
    leave(code, pid, conn) {
      const room = get(code),
        p = room?.phones.get(pid);
      if (!p || p.conn !== conn) return false;
      room.phones.delete(pid);
      return true;
    },
    kick(code, pid) {
      const room = get(code),
        p = room?.phones.get(pid);
      if (!p) return null;
      room.kicked.add(p.token);
      room.phones.delete(pid);
      return p;
    },
    // Istekli rokovi: vraca sta je zatvoreno, da server obavesti veze.
    sweep() {
      const t = now(),
        closed = [],
        left = [];
      for (const room of rooms.values()) {
        if (!room.host && t - room.hostAway >= hostGraceMs) {
          rooms.delete(room.code);
          closed.push(room);
          continue;
        }
        const grace = room.meta?.status === 'playing' ? phoneGameGraceMs : phoneGraceMs;
        for (const [pid, p] of room.phones)
          if (!p.conn && t - p.away >= grace) {
            room.phones.delete(pid);
            left.push({ room, pid });
          }
      }
      return { closed, left };
    },
  };
}

// Ogranicenje poruka po vezi (token bucket): kapacitet `burst`, puni se `rate` poruka u sekundi.
function rateLimiter({ rate = 20, burst = 40, now = Date.now } = {}) {
  let tokens = burst,
    last = now(),
    dropped = 0;
  return {
    allow() {
      const t = now();
      tokens = Math.min(burst, tokens + ((t - last) / 1000) * rate);
      last = t;
      if (tokens >= 1) {
        tokens--;
        return true;
      }
      dropped++;
      return false;
    },
    get dropped() {
      return dropped;
    },
  };
}

// Cuvar veze: ogranicava brzinu (token bucket), a vezu zatvara SAMO pri trajnom preterivanju. "Pritisak" odbacenih
// poruka opada sa vremenom (poluvreme ~ windowMs), pa povremeno prekoracenje tokom duge partije (palice stalno u
// pokretu + magije) nikad ne prekida vezu; ranije je brojac odbacenih bio kumulativan i posle 400 odbacenih poruka
// tokom partije telefon je bio izbacen ("veza je pukla"). Vraca 'ok' | 'drop' | 'close'.
function abuseGuard({ rate = 40, burst = 80, windowMs = 10_000, maxPressure = 200, now = Date.now } = {}) {
  const L = rateLimiter({ rate, burst, now });
  let pressure = 0,
    last = now();
  return {
    check() {
      if (L.allow()) return 'ok';
      const t = now();
      pressure = pressure * Math.exp(-(t - last) / windowMs) + 1;
      last = t;
      return pressure > maxPressure ? 'close' : 'drop';
    },
    get dropped() {
      return L.dropped;
    },
    get pressure() {
      return pressure * Math.exp(-(now() - last) / windowMs);
    },
  };
}

// Propusni opseg sobe (domacin -> telefoni) u bajtovima: kapacitet `burst`, puni se `rate` bajtova u sekundi.
// Snimci (droppable) se odbacuju cim nema mesta: telefon interpolira, pa propusten snimak ne smeta. Pogled i ostale
// poruke prolaze i u dug, a odbacuju se tek kad je dug veci od `burst` (domacin dugo salje duplo vise od dozvoljenog).
function byteBucket({ rate = 1.5e6, burst = rate, now = Date.now } = {}) {
  let tokens = burst,
    last = now(),
    dropped = 0,
    droppedBytes = 0;
  return {
    take(bytes, droppable = false) {
      const t = now();
      tokens = Math.min(burst, tokens + ((t - last) / 1000) * rate);
      last = t;
      if ((droppable && tokens < bytes) || tokens < -burst) {
        dropped++;
        droppedBytes += bytes;
        return false;
      }
      tokens -= bytes;
      return true;
    },
    get dropped() {
      return dropped;
    },
    get droppedBytes() {
      return droppedBytes;
    },
    get tokens() {
      return tokens;
    },
  };
}

module.exports = { createRooms, rateLimiter, abuseGuard, byteBucket, LETTERS, cleanMeta, META };
