// Podesavanja sobe izmedju pocetne strane („Napravi igru") i velikog ekrana: putuju kroz sessionStorage, ne kroz
// adresu, pa PIN ne ostaje u istoriji browsera. Posle osvezavanja stranice soba zadrzava ista podesavanja. CISTO.
import { cleanRoomName, cleanPin } from '../logic/names.js';
const NEW = 'tda.create',
  ROOM = 'tda.room',
  HOST = 'tda.hostRoom'; // veza sa starom sobom (net/rooms.js)

export const ROOM_DEFAULT = Object.freeze({ name: '', public: false, pin: null, locked: false, max: 8 });

// spoljni podatak -> podesavanja sobe; javna soba nema PIN
export function cleanRoom(o) {
  const r = o && typeof o === 'object' ? o : {};
  const pub = r.public === true;
  return {
    name: cleanRoomName(r.name),
    public: pub,
    pin: pub ? null : cleanPin(r.pin),
    locked: r.locked === true,
    max: Number.isInteger(r.max) && r.max >= 2 && r.max <= 8 ? r.max : 8,
  };
}
const read = (store, k) => {
  try {
    return JSON.parse(store?.getItem(k) ?? 'null');
  } catch {
    return null;
  }
};
const write = (store, k, v) => {
  try {
    if (v === null) store?.removeItem(k);
    else store?.setItem(k, JSON.stringify(v));
  } catch {
    // bez sesije: soba ostaje privatna, bez imena
  }
};

// pocetna strana: nova igra (opts = cleanRoom polja + { mode, level, pad })
export function putNewGame(opts, store = globalThis.sessionStorage) {
  write(store, NEW, {
    ...cleanRoom(opts),
    mode: typeof opts.mode === 'string' ? opts.mode.slice(0, 24) : '',
    level: Number.isInteger(opts.level) ? opts.level : 1,
    pad: opts.pad === true, // domacin igra dodirom na istom uredjaju
  });
}
// veliki ekran, jednom: { room, create } gde je create null kad se stranica otvorila bez „Napravi igru"
export function takeRoomSetup(store = globalThis.sessionStorage) {
  const n = read(store, NEW);
  if (n) {
    write(store, NEW, null);
    write(store, HOST, null); // nova igra = nova soba, ne povratak u staru
    const room = cleanRoom(n);
    write(store, ROOM, { ...room, pad: n.pad === true });
    return { room, create: { mode: String(n.mode ?? ''), level: n.level }, pad: n.pad === true };
  }
  const old = read(store, ROOM);
  return { room: cleanRoom(old), create: null, pad: old?.pad === true };
}
export const keepRoom = (room, pad = false, store = globalThis.sessionStorage) =>
  write(store, ROOM, { ...cleanRoom(room), pad });

// odgovor servera /rooms -> bezbedan spisak za prikaz
export function parseRooms(d) {
  const list = Array.isArray(d?.rooms) ? d.rooms : [];
  const int = (v, lo, hi) => (Number.isInteger(v) ? Math.min(hi, Math.max(lo, v)) : lo);
  return list
    .slice(0, 100)
    .filter(r => r && typeof r === 'object' && /^[A-Z]{4}$/.test(r.code))
    .map(r => ({
      code: r.code,
      name: cleanRoomName(r.name) || r.code,
      mode: typeof r.mode === 'string' && /^[a-z0-9-]{1,24}$/.test(r.mode) ? r.mode : '',
      level: int(r.level, 1, 99),
      players: int(r.players, 0, 8),
      max: int(r.max, 2, 8),
      playing: r.playing === true,
    }));
}
