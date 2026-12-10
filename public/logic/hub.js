// Hub: livada oko velikog bunara gde cuvari setaju pre partije (Pokemon-stil). CISTO.
// - postolja '1'-'4': ko stane na postolje, postaje taj cuvar;
// - kapije zona 'D' (Dolina), 'M' (Mocvara), 'S' (Suma), 'P' (Planina): kad SVI igraci stoje na istoj otkljucanoj
//   kapiji, krece odbrojavanje; ko sidje, odbrojavanje staje.
import { isUnlocked } from './campaign.js';

export const HUB_ROWS = [
  '#####################',
  '#..DD..MM..SS..PP...#',
  '#...................#',
  '#..#.............#..#',
  '#.......WWW.........#',
  '#.......WWW.........#',
  '#.......WWW.........#',
  '#..#.............#..#',
  '#...................#',
  '#....1...2...3...4..#',
  '#...................#',
  '#####################',
];
export const PORTALS = { D: 'dolina', M: 'mocvara', S: 'suma', P: 'planina' };
export const COUNTDOWN = 3;
const START = [
  [9, 8],
  [11, 8],
  [7, 8],
  [13, 8],
  [9, 10],
  [11, 10],
  [7, 10],
  [13, 10],
];

export function createHub(rows = HUB_ROWS) {
  return { rows, w: rows[0].length, h: rows.length, players: new Map(), countdown: null };
}
const at = (hub, x, y) => hub.rows[y]?.[x] ?? '#';
export const walkableHub = c => c !== '#' && c !== 'W';
export const zoneAt = (hub, x, y) => PORTALS[at(hub, x, y)] ?? null;

export function addHubPlayer(hub, { id, name = '', ch = 0, color = 0 }) {
  const old = hub.players.get(id);
  if (old) return Object.assign(old, { name, color });
  const [x, y] = START[hub.players.size % START.length];
  const p = { id, name, ch, color, x, y };
  hub.players.set(id, p);
  return p;
}
export const removeHubPlayer = (hub, id) => hub.players.delete(id);

// Korak; vraca dogadjaj ({ e: 'char', id, ch } kad igrac stane na postolje) ili null.
export function hubMove(hub, id, dx, dy) {
  const p = hub.players.get(id);
  if (!p) return null;
  const sx = Math.sign(dx | 0),
    sy = sx ? 0 : Math.sign(dy | 0);
  const nx = p.x + sx,
    ny = p.y + sy;
  if (!walkableHub(at(hub, nx, ny))) return null;
  p.x = nx;
  p.y = ny;
  const c = at(hub, nx, ny);
  if (c >= '1' && c <= '4' && p.ch !== +c - 1) {
    p.ch = +c - 1;
    return { e: 'char', id, ch: p.ch };
  }
  return { e: 'step', id };
}

// Zona na kojoj stoje SVI igraci (ista kapija), ili null.
export function sharedZone(hub) {
  if (!hub.players.size) return null;
  const zones = new Set([...hub.players.values()].map(p => zoneAt(hub, p.x, p.y)));
  return zones.size === 1 ? [...zones][0] : null;
}

// Odbrojavanje: vraca { e: 'count', zone, n } kad se promeni ceo broj, { e: 'start', zone } na kraju,
// { e: 'locked', zone } kad svi stoje na zakljucanoj kapiji, ili null.
export function updateHub(hub, dt, progress) {
  const zone = sharedZone(hub);
  if (!zone) {
    hub.countdown = null;
    return null;
  }
  if (!isUnlocked(progress, zone)) {
    const fresh = hub.countdown?.zone !== zone;
    hub.countdown = { zone, t: 0, locked: true };
    return fresh ? { e: 'locked', zone } : null;
  }
  if (!hub.countdown || hub.countdown.zone !== zone || hub.countdown.locked) {
    hub.countdown = { zone, t: COUNTDOWN, locked: false };
    return { e: 'count', zone, n: COUNTDOWN };
  }
  const before = Math.ceil(hub.countdown.t);
  hub.countdown.t -= dt;
  if (hub.countdown.t <= 0) {
    hub.countdown = null;
    return { e: 'start', zone };
  }
  const n = Math.ceil(hub.countdown.t);
  return n !== before ? { e: 'count', zone, n } : null;
}
