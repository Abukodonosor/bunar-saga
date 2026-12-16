// Snimci za prikaz B: kodiranje/dekodiranje, tabela niski, budzet bajtova, interpolacija, i pravljenje iz simulacije.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TEMPO } from '../public/engine/sim/tempo.js';
import {
  encodeSnap,
  decodeSnap,
  createStringTable,
  createClientTable,
  createInterp,
  lerpAngle,
  quantAngle,
  FLAG,
  STRIDE,
  BUDGET,
  VIEW_DEFAULT,
  budgetFor,
} from '../public/engine/net/snapshot.js';
import { createSnapshotter } from '../public/siege/snapshots.js';

const ent = (id, x, z, extra = {}) => ({
  id,
  type: 'enemy',
  model: 'vuk',
  x,
  z,
  face: 1,
  anim: 'walk',
  animT: 0.5,
  hp: 0.5,
  ex: 40,
  ...extra,
});

test('snimak: kodiranje i dekodiranje cuvaju polozaj (1/16), smer, animaciju, zivot i zastavice', () => {
  const table = createStringTable();
  const ents = [
    ent(7, 10.5, 20.25, { type: 'hero', model: 'tesla', ex: '#5ac8ff', flags: FLAG.me, hp: 0.73 }),
    ent(9, 12.03, 21.97, { flags: FLAG.boss | FLAG.foe }),
  ];
  const { msg, known, count } = encodeSnap({ match: 3, t: 1234, seq: 1, me: 7, map: 'dolina-osam', ents, table });
  assert.equal(count, 2);
  assert.equal(msg.e.length, 2 * STRIDE);
  assert.equal(msg.s0, 0);
  assert.equal(known, table.list.length);
  const ct = createClientTable();
  const { frame } = decodeSnap(JSON.parse(JSON.stringify(msg)), ct);
  assert.equal(frame.map, 'dolina-osam');
  assert.equal(frame.me, 7);
  const [h, e] = frame.ents;
  assert.deepEqual([h.type, h.model, h.x, h.z, h.color, h.hp], ['hero', 'tesla', 10.5, 20.25, '#5ac8ff', 0.73]);
  assert.ok(Math.abs(e.x - 12.03) <= 1 / 32 && Math.abs(e.z - 21.97) <= 1 / 32);
  assert.ok(Math.abs(e.face - 1) < (Math.PI * 2) / 256);
  assert.equal(e.anim, 'walk');
  assert.equal(e.animT, 0.5);
  assert.equal(e.r, 0.4);
  assert.equal(e.flags, FLAG.boss | FLAG.foe);
});

test('snimak: niske se salju jednom po partiji; rupa u tabeli se prijavljuje (gap)', () => {
  const table = createStringTable();
  const a = encodeSnap({ match: 1, t: 0, ents: [ent(1, 1, 1)], table, known: 0, map: 'm' });
  const b = encodeSnap({ match: 1, t: 83, ents: [ent(1, 2, 1)], table, known: a.known, map: 'm' });
  assert.equal(b.msg.sd, undefined, 'nista novo: bez tabele');
  const c = encodeSnap({ match: 1, t: 166, ents: [ent(1, 2, 1, { anim: 'attack' })], table, known: b.known });
  assert.deepEqual(c.msg.sd, ['attack']);
  const ct = createClientTable();
  assert.ok(decodeSnap(a.msg, ct).frame);
  assert.ok(decodeSnap(b.msg, ct).frame);
  assert.equal(decodeSnap(c.msg, ct).frame.ents[0].anim, 'attack');
  // telefon koji je propustio prvi snimak: ne zna niske -> gap (trazi ponovo celu tabelu)
  const late = createClientTable();
  assert.deepEqual(decodeSnap(c.msg, late), { gap: true });
  // nova partija brise staru tabelu
  const d = encodeSnap({ match: 2, t: 0, ents: [ent(1, 1, 1)], table: createStringTable(), known: 0 });
  assert.ok(decodeSnap(d.msg, ct).frame);
  assert.equal(ct.match, 2);
});

test('snimak: budzet bajtova se postuje, najblizi (prvi) entiteti ostaju', () => {
  const table = createStringTable();
  const ents = Array.from({ length: 2000 }, (_, i) => ent(1000 + i, 100 + (i % 50) * 0.37, 200 + i * 0.01));
  for (const budget of [BUDGET, 2000, 500]) {
    const { msg, bytes, count } = encodeSnap({ match: 1, t: 99999, ents, table: createStringTable(), budget });
    assert.equal(bytes, JSON.stringify(msg).length);
    assert.ok(bytes <= budget, `${bytes} <= ${budget}`);
    assert.ok(count > 0 && count < 2000);
    assert.equal(msg.e[0], 1000, 'prvi je najvazniji');
  }
  assert.ok(encodeSnap({ match: 1, t: 1, ents, table }).count >= 120, '8 KB nosi bar 120 entiteta');
});

test('snimak: los ulaz ne prolazi, brojevi se ogranicavaju', () => {
  const ct = createClientTable();
  for (const bad of [null, 5, { k: 'view' }, { k: 'snap', m: 1, t: 0 }, { k: 'snap', m: 'x', t: 0, e: [] }])
    assert.equal(decodeSnap(bad, ct), null);
  const r = decodeSnap(
    { k: 'snap', m: 1, t: 0, s0: 0, sd: ['', '<script>'], e: [1, 99, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    ct,
  );
  assert.equal(r.frame.ents.length, 0, 'nepoznata vrsta se preskace');
  assert.equal(ct.list[1], '', 'losa niska postaje prazna');
  const big = decodeSnap({ k: 'snap', m: 1, t: 0, e: [1, 1, 0, -50, 1e12, 999, 0, -4, 1e9, 1e9, 0] }, ct);
  const e = big.frame.ents[0];
  assert.ok(e.x === 0 && e.z > 0 && e.hp === 1 && e.flags === 511 && e.animT === 0); // 9 bita (i lutalica)
});

test('ugao: kvantizacija i najkraci put interpolacije', () => {
  assert.equal(quantAngle(0), 0);
  assert.equal(quantAngle(-Math.PI / 2), 192);
  assert.ok(Math.abs(lerpAngle(0.1, Math.PI * 2 - 0.1, 0.5)) < 1e-9, 'preko nule, ne oko celog kruga');
});

const frame = (t, ents, extra = {}) => ({ match: 1, t, seq: t, me: 1, map: 'm', ents, ...extra });
const e1 = (x, extra = {}) => ({
  id: 1,
  type: 'hero',
  x,
  z: 0,
  face: 0,
  anim: 'walk',
  animT: x,
  hp: 1,
  flags: 0,
  ...extra,
});

test('interpolacija: crta delay ms iza, glatko izmedju snimaka, ignorise stare, predvidja kratko', () => {
  const ip = createInterp({ delay: 100, extrap: 200 });
  assert.equal(ip.sample(0), null);
  // domacin t=1000 stize lokalno u 5000 (offset -4000); svaki sledeci posle 100 ms
  ip.push(frame(1000, [e1(0)]), 5000);
  ip.push(frame(1100, [e1(10)]), 5100);
  assert.equal(ip.push(frame(1050, [e1(99)]), 5110), false, 'stari snimak se odbacuje');
  const s = ip.sample(5150); // rt = 1050: pola puta
  assert.ok(Math.abs(s.ents[0].x - 5) < 1e-9);
  assert.ok(Math.abs(s.ents[0].animT - 5) < 1e-9);
  // snimci kasnu: predvidjanje najvise 200 ms, pa stoji
  const far = ip.sample(5600);
  assert.ok(Math.abs(far.ents[0].x - 30) < 1e-9, `${far.ents[0].x}`);
});

test('interpolacija: novi entitet se pojavi, nestali ostaje jedan korak, promena animacije ne skace', () => {
  const ip = createInterp({ delay: 0 });
  ip.push(frame(0, [e1(0), { ...e1(5), id: 2 }]), 0);
  ip.push(frame(100, [e1(1, { anim: 'attack', animT: 0.02 }), { ...e1(9), id: 3 }]), 100);
  const s = ip.sample(30);
  const byId = new Map(s.ents.map(e => [e.id, e]));
  assert.equal(byId.get(1).anim, 'walk', 'pre polovine stara animacija tece dalje');
  assert.ok(Math.abs(byId.get(1).animT - 0.03 * TEMPO) < 1e-9);
  assert.equal(byId.get(3).x, 9, 'novi je na svom mestu');
  assert.ok(byId.get(2).stale, 'nestali se jos vidi');
  assert.equal(ip.sample(80).ents.find(e => e.id === 1).anim, 'attack');
  // nova partija brise bafer
  ip.push({ ...frame(5, [e1(0)]), match: 2 }, 200);
  assert.equal(ip.size, 1);
});

// ---------------- domacin: snimci iz stanja simulacije
const content = { model: id => (id === 'tesla-t' || id === 'tesla' ? {} : null) };
function fakeState() {
  const hero = {
    id: 1,
    type: 'hero',
    model: 'tesla',
    x: 50,
    z: 50,
    face: 0,
    anim: 'idle',
    animT: 0,
    hp: 50,
    maxHp: 100,
    color: '#5ac8ff',
    target: 77,
  };
  const enemies = Array.from({ length: 900 }, (_, i) => ({
    id: 100 + i,
    type: 'enemy',
    model: 'vuk',
    side: 1,
    x: 50 + Math.cos(i) * (i % 40),
    z: 50 + Math.sin(i) * (i % 40),
    face: i,
    anim: 'walk',
    animT: (i % 30) / 10,
    hp: 30,
    maxHp: 40,
    r: 0.4,
  }));
  enemies.push({ id: 77, type: 'enemy', model: 'ala', side: 1, x: 90, z: 90, hp: 5, maxHp: 900, boss: true });
  return {
    t: 10,
    area: 'main',
    map: { id: 'dolina-osam' },
    heroes: [hero, { ...hero, id: 2, x: 52, z: 50, target: null, transformed: true, color: '#e0533d' }],
    players: { p0: hero },
    enemies,
    summons: [],
    structures: [
      { id: 5300, kind: 'gate', side: 0, x: 55, z: 50, hp: 0, maxHp: 500, dead: true },
      { id: 5301, kind: 'barracks', side: 1, x: 200, z: 200, hp: 5, maxHp: 5 },
    ],
    projectiles: [{ id: 5400, kind: 'munja', x: 51, z: 50, dx: 1, dz: 0, side: 0 }],
    zones: [{ id: 5500, kind: 'oluja', x: 49, z: 49, r: 3, t: 1, dur: 4, side: 0 }],
  };
}

test('snapshotter: ja prvi, zakljucana meta i daleko, budzet, kapija, najvise 12 Hz', () => {
  const sn = createSnapshotter({ content });
  const s = fakeState();
  const m = sn.forPlayer(s, 'p0', 1000);
  assert.equal(m.k, 'snap');
  assert.ok(JSON.stringify(m).length <= budgetFor(VIEW_DEFAULT));
  assert.equal(sn.forPlayer(s, 'p0', 1040), null, 'premalo vremena: nema snimka');
  assert.ok(sn.forPlayer(s, 'p0', 1084), 'posle 1/12 s ide sledeci');
  const { frame: f } = decodeSnap(m, createClientTable());
  assert.equal(f.ents[0].id, 1);
  assert.ok(f.ents[0].flags & FLAG.me);
  assert.equal(f.ents[1].id, 77, 'zakljucana meta odmah posle mene, iako je daleko');
  assert.ok(f.ents[1].flags & FLAG.target && f.ents[1].flags & FLAG.boss);
  const ally = f.ents.find(e => e.id === 2);
  assert.equal(ally.model, 'tesla-t', 'preobrazen junak nosi svoj model');
  const gate = f.ents.find(e => e.id === 5300);
  assert.ok(gate && gate.flags & FLAG.dead && !(gate.flags & FLAG.foe), 'srusena kapija se salje');
  assert.ok(!f.ents.some(e => e.id === 5301), 'daleka zgrada ne');
  assert.ok(f.ents.some(e => e.type === 'zone' && e.r === 3));
  assert.ok(f.ents.some(e => e.type === 'projectile' && e.model === 'munja'));
  assert.equal(f.map, 'dolina-osam');
  // drugi snimak: bez tabele niski; reset (telefon ponovo usao u B): opet cela tabela
  const m2 = sn.forPlayer(s, 'p0', 2000);
  assert.equal(m2.sd, undefined);
  sn.reset('p0');
  assert.equal(sn.forPlayer(s, 'p0', 3000).s0, 0);
  assert.ok(sn.stats().max <= budgetFor(VIEW_DEFAULT));
  assert.equal(createSnapshotter().forPlayer(s, 'nema', 0), null);
});
