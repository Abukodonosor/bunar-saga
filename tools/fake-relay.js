// Lazni relej za provere u browseru BEZ servera: tabovi istog headless Chrome-a pricaju preko BroadcastChannel-a, a
// WebSocket('/ws') i fetch('/rooms') su zamenjeni. Ponasa se kao server.cjs samo koliko treba ekranima (soba, ulazak,
// PIN, izbacivanje, poruke); prava pravila servera proveravaju test/rooms.test.js i test/server.test.js.
// Ubacuje se kroz cdp tab({ init }). Soba domacina zivi u njegovom tabu.
(() => {
  const bus = new BroadcastChannel('tda-relay');
  const id = Math.random().toString(36).slice(2);
  let hostWs = null,
    meta = {},
    nextPid = 0;
  const CODE = 'TEST',
    phones = new Map(); // pid -> tab
  const later = f => setTimeout(f, 0);
  class FakeWS {
    constructor(url) {
      this.q = new URL(url).searchParams;
      this.role = this.q.get('role');
      this.readyState = 0;
      later(() => this.open());
    }
    deliver(o) {
      later(() => this.onmessage?.({ data: JSON.stringify(o) }));
    }
    open() {
      this.readyState = 1;
      if (this.role === 'host') {
        hostWs = this;
        this.deliver({ t: 'room', code: CODE, token: 'x' });
      } else {
        FakeWS.phone = this;
        bus.postMessage({ to: 'host', from: id, t: 'enter', pin: null });
      }
    }
    send(raw) {
      const m = JSON.parse(raw);
      if (this.role !== 'host') {
        if (m.t === 'pin') bus.postMessage({ to: 'host', from: id, t: 'enter', pin: m.pin });
        else bus.postMessage({ to: 'host', from: id, t: 'msg', data: m });
        return;
      }
      if (m.t === 'meta') meta = { ...meta, ...m.meta };
      else if (m.t === 'to') bus.postMessage({ to: phones.get(m.pid), o: { t: 'data', data: m.data } });
      else if (m.t === 'kick') {
        bus.postMessage({ to: phones.get(m.pid), o: { t: 'error', reason: 'Host te je izbacio iz sobe.' } });
        phones.delete(m.pid);
        this.deliver({ t: 'leave', pid: m.pid });
      }
    }
    close() {
      this.readyState = 3;
      later(() => this.onclose?.({}));
    }
  }
  const pidOf = tab => [...phones].find(([, t]) => t === tab)?.[0];
  const listed = () =>
    meta.public && !meta.locked
      ? [
          {
            code: CODE,
            name: meta.name,
            mode: meta.mode,
            level: meta.level,
            players: phones.size + (meta.seat ? 1 : 0),
            max: meta.max,
            playing: meta.status === 'playing',
          },
        ]
      : [];
  bus.onmessage = ({ data: m }) => {
    if (m.to === id && m.rooms) return window.__gotRooms?.(m.rooms);
    if (m.to === id) return FakeWS.phone?.deliver(m.o);
    if (m.to !== 'host' || !hostWs) return;
    if (m.t === 'rooms') return bus.postMessage({ to: m.from, rooms: listed() });
    if (m.t === 'msg') return hostWs.deliver({ t: 'from', pid: pidOf(m.from), data: m.data });
    if (meta.locked) return bus.postMessage({ to: m.from, o: { t: 'error', reason: 'Domacin je zakljucao sobu.' } });
    if (meta.pin && m.pin !== meta.pin) return bus.postMessage({ to: m.from, o: { t: 'pin', wrong: m.pin !== null } });
    const pid = nextPid++;
    phones.set(pid, m.from);
    bus.postMessage({ to: m.from, o: { t: 'hello', pid, room: CODE, token: 'y' } });
    hostWs.deliver({ t: 'join', pid });
  };
  window.WebSocket = FakeWS;
  const real = window.fetch.bind(window);
  window.fetch = (u, o) => {
    if (u !== '/rooms') return real(u, o);
    return new Promise(res => {
      const t = setTimeout(() => res(new Response('{"rooms":[]}')), 800);
      window.__gotRooms = rooms => (clearTimeout(t), res(new Response(JSON.stringify({ rooms }))));
      bus.postMessage({ to: 'host', from: id, t: 'rooms' });
    });
  };
})();
