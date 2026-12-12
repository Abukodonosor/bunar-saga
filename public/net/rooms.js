// Mrezni klijenti (browser). Domacin: hostRoom (preuzeto iz Adventure Pack-a net.js) - soba i token se pamte u
// sesiji, pa se posle osvezavanja stranice domacin vraca u ISTU sobu sa istim igracima. Telefon: joinRoom - token po
// sobi u sessionStorage, ponovno povezivanje sa pauzama 1, 2, 4, 8 s i odmah kad se ekran vrati u prvi plan.
const HOST_KEY = 'tda.hostRoom';
const store = {
  get(k) {
    try {
      return JSON.parse(sessionStorage.getItem(k));
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      if (v === null) sessionStorage.removeItem(k);
      else sessionStorage.setItem(k, JSON.stringify(v));
    } catch {
      /* bez sesije: nema povratka posle osvezavanja */
    }
  },
};
const wsUrl = q => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?${q}`;
const parse = e => {
  try {
    return JSON.parse(e.data);
  } catch {
    return null;
  }
};

export function hostRoom({ onRoom, onJoin, onLeave, onAway, onMessage, onReconnecting }) {
  let ws,
    { code = null, token = null } = store.get(HOST_KEY) ?? {},
    meta = null,
    done = false,
    tries = 0;
  const send = o => {
    if (ws?.readyState === 1) ws.send(JSON.stringify(o));
  };
  const connect = () => {
    const resume = code && token ? `&room=${encodeURIComponent(code)}&token=${encodeURIComponent(token)}` : '';
    ws = new WebSocket(wsUrl(`role=host${resume}`));
    ws.onmessage = e => {
      const m = parse(e);
      if (!m) return;
      if (m.t === 'room') {
        tries = 0;
        ({ code, token } = m);
        store.set(HOST_KEY, { code, token });
        if (meta) send({ t: 'meta', meta });
        onRoom?.(m.code, !!m.resumed, Array.isArray(m.pids) ? m.pids.filter(Number.isInteger) : null);
      } else if (m.t === 'join') onJoin?.(m.pid, !!m.resumed);
      else if (m.t === 'away') onAway?.(m.pid);
      else if (m.t === 'leave') onLeave?.(m.pid);
      else if (m.t === 'from') onMessage?.(m.pid, m.data);
      else if (m.t === 'error' && code) {
        code = token = null; // soba je istekla ili ju je preuzeo drugi ekran: nova soba
        store.set(HOST_KEY, null);
      }
    };
    ws.onclose = () => {
      if (done) return;
      // ne odustajemo: soba ceka domacina 2 min, a posle toga server javi gresku i pravimo novu sobu
      onReconnecting?.();
      setTimeout(connect, 1000 * Math.min(++tries, 3));
    };
  };
  connect();
  return {
    to: (pid, data) => send({ t: 'to', pid, data }),
    all: data => send({ t: 'all', data }),
    kick: pid => send({ t: 'kick', pid }),
    meta: m => {
      meta = { ...meta, ...m };
      send({ t: 'meta', meta });
    },
    close: () => {
      done = true;
      store.set(HOST_KEY, null);
      send({ t: 'close' });
      ws.close();
    },
  };
}

// onPin(wrong): soba trazi PIN; odgovor ide preko pin(v) vracenog objekta. PIN se pamti samo dok je stranica otvorena.
export function joinRoom(room, { onHello, onData, onWait, onError, onLost, onResync, onPin }) {
  const key = `tda.tok.${room}`;
  let ws,
    done = false,
    tries = 0,
    timer = null,
    lastPin = null;
  const send = o => {
    if (ws?.readyState === 1) ws.send(JSON.stringify(o));
  };
  const connect = () => {
    clearTimeout(timer);
    const tok = store.get(key);
    ws = new WebSocket(
      wsUrl(`role=phone&room=${encodeURIComponent(room)}${tok ? `&token=${encodeURIComponent(tok)}` : ''}`),
    );
    ws.onmessage = e => {
      const m = parse(e);
      if (!m) return;
      if (m.t === 'hello') {
        tries = 0;
        store.set(key, m.token);
        onHello?.(m);
      } else if (m.t === 'pin') {
        // posle prekida pre ulaska: isti PIN se posalje sam, jednom
        if (lastPin !== null && !m.wrong) send({ t: 'pin', pin: lastPin });
        else ((lastPin = null), onPin?.(!!m.wrong));
      } else if (m.t === 'data') onData?.(m.data);
      else if (m.t === 'wait') onWait?.(m.reason);
      else if (m.t === 'resync') onResync?.();
      else if (m.t === 'error') {
        done = true; // soba ne postoji, puna, izbacen: nema ponovnog pokusaja
        store.set(key, null);
        onError?.(m.reason);
      }
    };
    ws.onclose = () => {
      if (done) return;
      onLost?.();
      tries++;
      timer = setTimeout(connect, 1000 * Math.min(8, 2 ** (tries - 1)));
    };
  };
  const wake = () => {
    if (!done && document.visibilityState === 'visible' && ws?.readyState > 1) connect();
  };
  document.addEventListener('visibilitychange', wake);
  connect();
  return {
    send,
    pin(v) {
      lastPin = String(v ?? '');
      send({ t: 'pin', pin: lastPin });
    },
    leave() {
      done = true;
      send({ t: 'leave' });
      store.set(key, null);
      document.removeEventListener('visibilitychange', wake);
      ws.close();
    },
  };
}
