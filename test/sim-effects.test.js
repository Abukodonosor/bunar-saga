// Svaki opsti tip efekta, oblici, statusi i kombinacije. Test junak ima jednu magiju sastavljenu od efekata,
// pa se vidi da engine radi samo iz podataka.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siegeCommand, siegeInput } from '../public/engine/sim/siege.js';
import { addStatus } from '../public/engine/sim/units.js';
import { makeSiege, run, place, dummy, contentWith, spawn } from './helpers/world.js';

let n = 0;
// Junak sa jednom magijom; ne napada sam (atkT ogroman), da se meri samo magija.
function withAbility(effects, { target = 'self', range = 8, tags = [], hero = {} } = {}) {
  const id = `test-junak-${++n}`;
  const def = {
    id,
    name: 'Test',
    group: 'predanja',
    role: 'test',
    model: 'test',
    draft: true,
    base: { hp: 1000, dmg: 10, armor: 0, speed: 4, range: 1.5, atkCd: 1 },
    attack: { kind: 'melee' },
    abilities: [{ id: `${id}-q`, name: 'Q', desc: 'test', cd: 5, target, range, tags, effects }],
    ...hero,
  };
  const s = makeSiege({ heroes: [id], quiet: true, registry: contentWith({ heroes: [def] }) });
  const h = place(s.players.p1, 32, 20);
  h.atkT = 1e9;
  return { s, h };
}
const cast = s => siegeCommand(s, 'p1', { kind: 'cast', slot: 0 });
const hurt = e => e.maxHp - e.hp;

test('damage: krug oko tacke pogadja samo unutra; nivo i Mudrost skaliraju broj', () => {
  const { s, h } = withAbility([{ type: 'damage', shape: 'circle', radius: 2, amount: { base: 100, perLevel: 10 } }], {
    target: 'point',
  });
  const a = dummy(s, 32, 16),
    b = dummy(s, 32, 12.5);
  run(s, 0.05);
  assert.equal(cast(s).ok, true);
  assert.equal(Math.round(hurt(a)), 100);
  assert.equal(hurt(b), 0);
  // nivo 5 + Mudrost 1.5 => (100 + 4*10) * 1.5
  h.level = 5;
  h.power = 1.5;
  h.cds[0] = 0;
  cast(s);
  assert.equal(Math.round(hurt(a)), 100 + 210);
});

test('damage: linija i kupa u smeru nisana', () => {
  const line = withAbility([{ type: 'damage', shape: 'line', length: 6, width: 1, amount: 50 }], { target: 'aim' });
  const inL = dummy(line.s, 32, 24),
    outL = dummy(line.s, 34, 24);
  run(line.s, 0.05);
  siegeInput(line.s, 'p1', { mx: 0, my: 0, ax: 0, ay: 1 });
  cast(line.s);
  assert.ok(hurt(inL) > 0);
  assert.equal(hurt(outL), 0);

  const cone = withAbility([{ type: 'damage', shape: 'cone', radius: 4, angle: 90, amount: 50 }], { target: 'aim' });
  const front = dummy(cone.s, 33, 22.5),
    back = dummy(cone.s, 32, 17.5);
  run(cone.s, 0.05);
  siegeInput(cone.s, 'p1', { mx: 0, my: 0, ax: 0, ay: 1 });
  cone.h.face = Math.PI / 2;
  cast(cone.s);
  assert.ok(hurt(front) > 0);
  assert.equal(hurt(back), 0);
});

test('enemy magija bez mete u dometu ne trosi hladjenje', () => {
  const { s, h } = withAbility([{ type: 'damage', shape: 'target', amount: 50 }], { target: 'enemy', range: 3 });
  assert.equal(cast(s).reason, 'noTarget');
  assert.equal(h.cds[0], 0);
});

test('status: omama zaustavlja, korenje vezuje, usporenje usporava, gorenje pece, zaslepljenje promasuje', () => {
  const s = makeSiege({ quiet: true });
  const st = spawn(s, 'drekavac', 32, 8),
    rt = spawn(s, 'drekavac', 30, 8),
    sl = spawn(s, 'drekavac', 34, 8),
    free = spawn(s, 'drekavac', 33, 6);
  addStatus(s, st, 'stun', 2);
  addStatus(s, rt, 'root', 2);
  addStatus(s, sl, 'slow', 2, 0.5);
  const z0 = { st: st.z, rt: rt.z, sl: sl.z, free: free.z };
  run(s, 1);
  assert.equal(st.z, z0.st);
  assert.equal(rt.z, z0.rt);
  const dFree = free.z - z0.free,
    dSlow = sl.z - z0.sl;
  assert.ok(dFree > 2 && dSlow > 0.8 && dSlow < dFree * 0.7, `${dFree} ${dSlow}`);
  run(s, 1.5);
  assert.ok(st.z > z0.st, 'omama je prosla');

  const b = dummy(s, 40, 40, 1000);
  addStatus(s, b, 'burning', 2, 50, s.players.p1);
  run(s, 2.1);
  assert.equal(Math.round(hurt(b)), 100);

  const h = place(s.players.p1, 32, 20);
  h.atkT = 1e9;
  const blind = spawn(s, 'vukodlak', 32, 21);
  blind.speed = 0;
  addStatus(s, blind, 'blind', 100);
  // vukodlak sa 50% promasaja: od ~10 napada pogodi samo deo
  const hits = run(s, 10).filter(x => x.e === 'hit' && x.src === blind.id).length;
  assert.ok(hits > 1 && hits < 9, `pogodaka ${hits}`);
});

test('heal leci junake u blizini i bunar; shield upija stetu; buff pojacava napad', () => {
  const { s, h } = withAbility(
    [
      { type: 'heal', shape: 'allies', radius: 9, amount: 100, well: 2 },
      { type: 'shield', shape: 'self', amount: 80, dur: 5 },
      { type: 'buff', shape: 'self', stat: 'dmg', value: 1, dur: 5 },
    ],
    { target: 'self' },
  );
  h.hp = 500;
  s.well.hp = 1000;
  cast(s);
  assert.equal(h.hp, 600);
  assert.equal(s.well.hp, 1200);
  assert.equal(h.shield, 80);
  const e = spawn(s, 'vukodlak', 32, 21);
  e.dmg = 50;
  e.armor = 0;
  const hp = h.hp;
  run(s, 1.05);
  assert.ok(h.shield < 80 && h.hp >= hp - 20, 'stit je upio prvi udarac');
  const d = dummy(s, 31, 20);
  h.atkT = 0;
  run(s, 0.05);
  assert.ok(Math.round(hurt(d)) === 20 || Math.round(hurt(e)) >= 20, 'udarac x2 sa buffom');
});

test('dash i blink pomeraju junaka; blink behind staje iza mete', () => {
  const d = withAbility([{ type: 'dash', dist: 5 }], { target: 'aim' });
  siegeInput(d.s, 'p1', { mx: 0, my: 0, ax: 0, ay: 1 });
  cast(d.s);
  assert.ok(Math.abs(d.h.z - 25) < 0.01);
  // u zid se ne ulazi (suma levo od staze)
  d.h.cds[0] = 0;
  place(d.h, 32, 10);
  siegeInput(d.s, 'p1', { mx: 0, my: 0, ax: -1, ay: 0 });
  cast(d.s);
  assert.ok(d.h.x > 27, `x=${d.h.x}`);

  const b = withAbility([{ type: 'blink', behind: true, dist: 8 }], { target: 'enemy', range: 8 });
  const t = dummy(b.s, 32, 25);
  run(b.s, 0.05);
  cast(b.s);
  assert.ok(b.h.z > t.z, 'iza mete');
});

test('pull privlaci, knock odbacuje; boss se ne pomera', () => {
  const p = withAbility([
    { type: 'pull', shape: 'circle', at: 'self', radius: 7, dist: 6, status: 'gathered', dur: 2 },
  ]);
  const e = dummy(p.s, 32, 26.5),
    boss = spawn(p.s, 'musa', 32, 14);
  run(p.s, 0.05);
  const bz = boss.z;
  cast(p.s);
  const d = Math.hypot(e.x - p.h.x, e.z - p.h.z);
  assert.ok(e.z < 22 && Math.abs(d - 1) < 0.2, `z=${e.z} d=${d}`); // privucen do bacaca
  assert.ok(e.statuses.some(x => x.id === 'gathered'));
  assert.equal(boss.z, bz);

  const k = withAbility([{ type: 'knock', shape: 'circle', at: 'self', radius: 3, dist: 3 }]);
  const f = dummy(k.s, 32, 22);
  run(k.s, 0.05);
  cast(k.s);
  assert.ok(f.z > 24.5);
});

test('chain skace po neprijateljima; broj skokova iz podataka', () => {
  const { s } = withAbility([{ type: 'chain', amount: 100, jumps: 2, range: 3, falloff: 1 }], { target: 'enemy' });
  const es = [21, 23, 25, 27].map(z => dummy(s, 32, z));
  run(s, 0.05);
  const ev = [];
  cast(s);
  const hit = es.filter(e => hurt(e) > 0);
  assert.equal(hit.length, 3, 'meta + 2 skoka');
  assert.equal(ev.length, 0);
});

test('summon: prizvani saveznik napada i nestaje kad istekne; cudoviste priziva cudovista', () => {
  const { s } = withAbility([
    { type: 'summon', count: 2, unit: { model: 'mrav', hp: 50, dmg: 20, range: 1, atkCd: 0.5, speed: 3, dur: 3 } },
  ]);
  const e = dummy(s, 33, 21);
  cast(s);
  assert.equal(s.summons.length, 2);
  run(s, 2);
  assert.ok(hurt(e) > 0);
  run(s, 2);
  assert.equal(s.summons.length, 0);

  const s2 = makeSiege({ quiet: true });
  const baba = spawn(s2, 'babaroga', 32, 14);
  const tank = place(s2.players.p1, 32, 18);
  tank.hp = tank.maxHp = 1e9; // prezivi dok Baba Roga ne prizove
  const before = s2.enemies.length;
  run(s2, 10); // metla (sa zadrzavanjem) moze da pomeri prvo prizivanje preko 7 s
  assert.ok(s2.enemies.some(x => x.kind === 'drekavac') && s2.enemies.length > before, 'Baba Roga prizvala drekavce');
  assert.ok(baba);
});

test('zone pece dok traje; barrage baca zadat broj udara', () => {
  const z = withAbility([{ type: 'zone', radius: 3, dur: 2, tick: 0.5, effects: [{ type: 'damage', amount: 10 }] }], {
    target: 'point',
  });
  const e = dummy(z.s, 32, 24);
  run(z.s, 0.05);
  cast(z.s);
  assert.equal(z.s.zones.length, 1);
  run(z.s, 3);
  assert.equal(Math.round(hurt(e)), 40);
  assert.equal(z.s.zones.length, 0);

  const b = withAbility(
    [{ type: 'barrage', count: 6, interval: 0.1, spread: 0.01, radius: 2, effects: [{ type: 'damage', amount: 10 }] }],
    { target: 'point' },
  );
  const f = dummy(b.s, 32, 24);
  run(b.s, 0.05);
  cast(b.s);
  const evs = run(b.s, 1.5);
  assert.equal(evs.filter(x => x.e === 'boom').length, 6);
  assert.equal(Math.round(hurt(f)), 60);
});

test('execute guta slabog (ne bosa); drain trosi zivot bacaca za stetu', () => {
  const ex = withAbility([{ type: 'execute', threshold: 300, amount: 50 }], { target: 'enemy', range: 3 });
  const weak = dummy(ex.s, 32, 21, 250);
  run(ex.s, 0.05);
  cast(ex.s);
  assert.ok(weak.dead);
  const boss = spawn(ex.s, 'musa', 32, 21);
  boss.hp = 200;
  ex.h.cds[0] = 0;
  ex.h.target = boss.id;
  run(ex.s, 0.05);
  cast(ex.s);
  assert.ok(!boss.dead && boss.hp < 200, 'bos se ne guta, samo prima stetu');

  const dr = withAbility([{ type: 'drain', shape: 'circle', at: 'self', radius: 3, cost: 0.2, ratio: 2 }]);
  const t = dummy(dr.s, 32, 21);
  run(dr.s, 0.05);
  cast(dr.s);
  assert.equal(Math.round(dr.h.hp), 800);
  assert.equal(Math.round(hurt(t)), 400);
});

test('kombinacija: munja na naelektrisanom je jaca i skace dalje', () => {
  const chain = { type: 'chain', amount: 100, jumps: 1, range: 3, falloff: 1 };
  const plain = withAbility([chain], { target: 'enemy', tags: ['lightning'] });
  const pa = [21, 23, 25, 27].map(z => dummy(plain.s, 32, z));
  run(plain.s, 0.05);
  cast(plain.s);
  assert.equal(pa.filter(e => hurt(e) > 0).length, 2);

  const ch = withAbility([chain], { target: 'enemy', tags: ['lightning'] });
  const ca = [21, 23, 25, 27].map(z => dummy(ch.s, 32, z));
  for (const e of ca) addStatus(ch.s, e, 'charged', 10);
  run(ch.s, 0.05);
  const evs = [];
  cast(ch.s);
  assert.equal(ca.filter(e => hurt(e) > 0).length, 4, 'skokovi +2');
  // 100 * 1.5 (kombinacija) * 1.05 (naelektrisan prima 5% vise)
  assert.equal(Math.round(hurt(ca[0])), 158);
  assert.equal(evs.length, 0);
});

test('kombinacija: Vesnin zid od trnja vezuje + Perunov grom (tag thunder) => bonus i omama', () => {
  const s = makeSiege({ heroes: ['vesna', 'perun'], quiet: true });
  const v = place(s.players.p1, 32, 18),
    p = place(s.players.p2, 32, 19);
  v.atkT = p.atkT = 1e9;
  const e = dummy(s, 32, 24, 1e6);
  run(s, 0.05);
  siegeCommand(s, 'p1', { kind: 'cast', slot: 0 }); // zid od trnja na gomili
  run(s, 0.1);
  assert.ok(
    e.statuses.some(x => x.id === 'root'),
    'zid vezuje onog ko ga dodiruje',
  );
  siegeCommand(s, 'p2', { kind: 'cast', slot: 0 }); // udar groma (pada posle 0,5 s)
  const evs = run(s, 0.7);
  const strike = evs.find(x => x.e === 'hit' && x.id === e.id && x.src === p.id);
  assert.ok(strike && Math.abs(strike.n - 100 * 1.6) <= 1, `steta ${strike?.n}`);
  assert.ok(evs.some(x => x.e === 'combo' && x.status === 'root'));
  assert.ok(e.statuses.some(x => x.id === 'stun'));
});

test('kombinacija: mravojedov jezik skupi metu, Markov skok (aoe) jaci na skupljenoj', () => {
  const s = makeSiege({ heroes: ['mravojed', 'marko'], quiet: true });
  const m = place(s.players.p1, 32, 18),
    k = place(s.players.p2, 31, 18);
  m.atkT = k.atkT = 1e9;
  const e = dummy(s, 32, 24, 1e6);
  run(s, 0.05);
  siegeInput(s, 'p1', { mx: 0, my: 0, ax: 0, ay: 1 });
  siegeCommand(s, 'p1', { kind: 'cast', slot: 0 }); // jezik leti, pogodi i privuce
  run(s, 0.4);
  assert.ok(e.statuses.some(x => x.id === 'gathered') && e.z < 20.5, `z=${e.z}`);
  siegeCommand(s, 'p2', { kind: 'cast', slot: 1 }); // skok sa buzdovanom na skupljenu metu
  const evs = run(s, 0.7);
  const smash = evs.find(x => x.e === 'hit' && x.id === e.id && x.src === k.id);
  const expected = (80 + 1 * k.dmg) * 1.4;
  assert.ok(smash && Math.abs(smash.n - expected) <= 1, `${smash?.n} vs ${expected}`);
});
