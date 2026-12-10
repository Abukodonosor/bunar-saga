// Igraci u sobi (bez crtanja i mreze, pa se testira u node-u): ime, cuvar, spremnost, boja, odsutnost.
// Boja = mesto u sobi (indeks u PLAYER_COLORS): domacin na tastaturi je 0, telefoni redom po pid-u od 1.
import { uniqueNames } from './names.js';
import { CHARS } from './chars.js';

export const HOST_ID = 'host';
export const phoneId = pid => `p${pid}`;

export function createLobby() {
  return { phones: new Map(), hostPlays: true, hostCh: 0 };
}

export function joinPhone(lobby, pid) {
  const old = lobby.phones.get(pid);
  if (old) return ((old.away = false), old);
  const used = new Set([...lobby.phones.values()].map(p => p.ch));
  const ch =
    [...CHARS.keys()].find(i => !used.has(i) && !(lobby.hostPlays && i === lobby.hostCh)) ?? pid % CHARS.length;
  const p = { pid, name: '', ch, ready: false, away: false };
  lobby.phones.set(pid, p);
  return p;
}
export const leavePhone = (lobby, pid) => lobby.phones.delete(pid);
export function setAway(lobby, pid, away) {
  const p = lobby.phones.get(pid);
  if (p) p.away = away;
}

// Primenjuje (vec validiranu, vidi net.parsePhoneMsg) lobby poruku. Vraca true ako se nesto promenilo.
export function applyLobbyMsg(lobby, pid, m) {
  const p = lobby.phones.get(pid);
  if (!p || !m) return false;
  if (m.k === 'name' && p.name !== m.v) return ((p.name = m.v), true);
  if (m.k === 'char' && p.ch !== m.i) return ((p.ch = m.i), (p.ready = false), true);
  if (m.k === 'ready' && p.ready !== m.v) return ((p.ready = m.v), true);
  return false;
}

// Redosled mesta: domacin (ako igra), pa telefoni po pid-u. Boja = redni broj.
export function seats(lobby) {
  const pids = [...lobby.phones.keys()].sort((a, b) => a - b);
  const list = [];
  if (lobby.hostPlays) list.push({ id: HOST_ID, pid: null, ch: lobby.hostCh, name: '', ready: true, away: false });
  for (const pid of pids) {
    const p = lobby.phones.get(pid);
    list.push({ id: phoneId(pid), pid, ch: p.ch, name: p.name, ready: p.ready, away: p.away });
  }
  const names = uniqueNames(list.map(s => s.name));
  return list.map((s, i) => ({ ...s, color: i % 8, n: i + 1, name: names[i] }));
}

// Moze li start: bar jedan igrac. allReady: svi prisutni telefoni su spremni (i bar jedan telefon postoji).
export const canStart = lobby => lobby.hostPlays || lobby.phones.size > 0;
export const allReady = lobby => {
  const here = [...lobby.phones.values()].filter(p => !p.away);
  return here.length > 0 && here.every(p => p.ready);
};
export const resetReady = lobby => lobby.phones.forEach(p => (p.ready = false));
