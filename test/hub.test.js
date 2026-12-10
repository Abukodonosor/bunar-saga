// Kampanja (napredak) i hub (setnja, postolja, kapije, odbrojavanje).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseProgress, isUnlocked, markCleared, emptyProgress } from '../public/logic/campaign.js';
import {
  createHub,
  addHubPlayer,
  hubMove,
  updateHub,
  sharedZone,
  HUB_ROWS,
  PORTALS,
  COUNTDOWN,
  removeHubPlayer,
  setHubAway,
  stepOffGates,
} from '../public/logic/hub.js';
import { ZONES } from '../public/logic/zones.js';

test('napredak: validacija zapisa iz localStorage', () => {
  assert.deepEqual(parseProgress('{"cleared":["mocvara","mocvara","mesec",5]}'), { cleared: ['mocvara'] });
  assert.deepEqual(parseProgress('pokvareno{'), emptyProgress());
  assert.deepEqual(parseProgress(null), emptyProgress());
  assert.deepEqual(parseProgress({ cleared: 'suma' }), emptyProgress());
});

test('otkljucavanje redom: Dolina i Mocvara odmah, Suma posle Mocvare, Planina posle Sume', () => {
  let p = emptyProgress();
  assert.deepEqual(
    ['dolina', 'mocvara', 'suma', 'planina'].map(z => isUnlocked(p, z)),
    [true, true, false, false],
  );
  p = markCleared(p, 'mocvara');
  assert.equal(isUnlocked(p, 'suma'), true);
  assert.equal(isUnlocked(p, 'planina'), false);
  assert.equal(markCleared(p, 'mocvara'), p, 'dvaput ociscena = isto');
  assert.equal(isUnlocked(p, 'mesec'), false);
});

test('hub mapa: iste duzine redova, sve kapije vode na postojece zone, 4 postolja', () => {
  assert.ok(HUB_ROWS.every(r => r.length === HUB_ROWS[0].length));
  for (const z of Object.values(PORTALS)) assert.ok(ZONES[z]);
  for (const c of ['1', '2', '3', '4']) assert.ok(HUB_ROWS.some(r => r.includes(c)));
});

// Hodanje do polja najkracim putem (BFS po hub mapi), korak po korak kroz hubMove.
const walkTo = (hub, id, x, y) => {
  const p = hub.players.get(id),
    key = (a, b) => `${a},${b}`,
    prev = new Map([[key(p.x, p.y), null]]),
    q = [[p.x, p.y]];
  while (q.length) {
    const [cx, cy] = q.shift();
    if (cx === x && cy === y) break;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cx + dx,
        ny = cy + dy,
        c = hub.rows[ny]?.[nx];
      if (!c || c === '#' || c === 'W' || prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), [cx, cy]);
      q.push([nx, ny]);
    }
  }
  const steps = [];
  for (let c = [x, y]; c && key(...c) !== key(p.x, p.y); c = prev.get(key(...c))) steps.unshift(c);
  let [cx, cy] = [p.x, p.y];
  for (const [nx, ny] of steps) {
    hubMove(hub, id, nx - cx, ny - cy);
    [cx, cy] = [nx, ny];
  }
  assert.deepEqual([p.x, p.y], [x, y], `${id} nije stigao`);
};
const find = c => {
  const y = HUB_ROWS.findIndex(r => r.includes(c));
  return [HUB_ROWS[y].indexOf(c), y];
};

test('kretanje: zidovi i bunar se ne prolaze; jedna osa po koraku', () => {
  const hub = createHub();
  const p = addHubPlayer(hub, { id: 'a' });
  const start = [p.x, p.y];
  for (let k = 0; k < 30; k++) hubMove(hub, 'a', -1, 0);
  assert.equal(p.x, 1, 'zid na x=0');
  walkTo(hub, 'a', 9, 7);
  assert.equal(hubMove(hub, 'a', 0, -1), null, 'bunar');
  assert.equal(hubMove(hub, 'nema', 1, 0), null);
  hubMove(hub, 'a', 1, 1);
  assert.equal(p.y, 7, 'dijagonala = samo x');
  assert.notDeepEqual(start, [p.x, p.y]);
});

test('postolje menja cuvara', () => {
  const hub = createHub();
  const p = addHubPlayer(hub, { id: 'a', ch: 0 });
  const [x, y] = find('3');
  walkTo(hub, 'a', x, y - 1);
  assert.deepEqual(hubMove(hub, 'a', 0, 1), { e: 'char', id: 'a', ch: 2 });
  assert.equal(p.ch, 2);
});

test('kapija: odbrojavanje kad su svi na istoj otkljucanoj, prekid kad neko sidje, start na kraju', () => {
  const hub = createHub(),
    prog = emptyProgress();
  addHubPlayer(hub, { id: 'a' });
  addHubPlayer(hub, { id: 'b' });
  const [mx, my] = find('M');
  walkTo(hub, 'a', mx, my);
  assert.equal(updateHub(hub, 0.1, prog), null, 'b jos nije tu');
  walkTo(hub, 'b', mx + 1, my); // druga polovina iste kapije
  assert.equal(sharedZone(hub), 'mocvara');
  assert.deepEqual(updateHub(hub, 0.1, prog), { e: 'count', zone: 'mocvara', n: COUNTDOWN });
  assert.deepEqual(updateHub(hub, 1.0, prog), { e: 'count', zone: 'mocvara', n: COUNTDOWN - 1 });
  hubMove(hub, 'b', 0, 1);
  assert.equal(updateHub(hub, 0.1, prog), null);
  assert.equal(hub.countdown, null, 'odbrojavanje prekinuto');
  hubMove(hub, 'b', 0, -1);
  let ev = null;
  for (let k = 0; k < 400 && ev?.e !== 'start'; k++) ev = updateHub(hub, 1 / 60, prog) ?? ev;
  assert.deepEqual(ev, { e: 'start', zone: 'mocvara' });
});

test('zakljucana kapija: javlja jednom, nema starta', () => {
  const hub = createHub();
  addHubPlayer(hub, { id: 'a' });
  const [px, py] = find('P');
  walkTo(hub, 'a', px, py);
  assert.deepEqual(updateHub(hub, 0.1, emptyProgress()), { e: 'locked', zone: 'planina' });
  for (let k = 0; k < 600; k++) assert.equal(updateHub(hub, 1 / 60, emptyProgress()), null);
});

test('odsutni igrac ne blokira kapiju; kad se pomeri, ponovo ucestvuje (regresija)', () => {
  const hub = createHub();
  addHubPlayer(hub, { id: 'a' });
  const b = addHubPlayer(hub, { id: 'b', away: true });
  const [mx, my] = find('M');
  walkTo(hub, 'a', mx, my);
  assert.equal(sharedZone(hub), 'mocvara', 'b je odsutan');
  hubMove(hub, 'b', 1, 0);
  assert.equal(b.away, false);
  assert.equal(sharedZone(hub), null);
  setHubAway(hub, 'b', true);
  assert.equal(sharedZone(hub), 'mocvara');
});

test('novi igrac posle odlaska drugog dobija slobodnu boju i slobodno mesto (regresija)', () => {
  const hub = createHub();
  for (const id of ['h', 'p1', 'p2']) addHubPlayer(hub, { id });
  removeHubPlayer(hub, 'p1');
  const p3 = addHubPlayer(hub, { id: 'p3' }),
    p2 = hub.players.get('p2');
  assert.notEqual(p3.color, p2.color);
  assert.notDeepEqual([p3.x, p3.y], [p2.x, p2.y]);
});

test('posle partije igraci silaze sa kapije, pa zona ne krece sama (regresija)', () => {
  const hub = createHub();
  addHubPlayer(hub, { id: 'a' });
  const [mx, my] = find('M');
  walkTo(hub, 'a', mx, my);
  stepOffGates(hub);
  assert.equal(sharedZone(hub), null);
  for (let k = 0; k < 600; k++) assert.notEqual(updateHub(hub, 1 / 60, emptyProgress())?.e, 'start');
});
