// TD mod na zajednickoj mapi (docs/TD-REDIZAJN.md; docs/ENGINE.md odeljak 8): junaci u centru, ulazi koji se otvaraju,
// talasi, gradnja sa razlozima odbijanja i zajednickim ogranicenjem, prodaja, curenje, poraz i pobeda. Lavirint je u
// test/td-maze.test.js, a kule u borbi u test/td-towers.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { content, index, makeTd, run, buildAt, spots, tower } from './helpers/td.js';
import { createRegistry } from '../public/engine/content/registry.js';
import { siegeCommand, takeEvents, viewFor, step } from '../public/engine/sim/siege.js';
import { spawnEnemy } from '../public/engine/sim/spawn.js';
import { kill } from '../public/engine/sim/units.js';
import { waveUnits, towerCap, wallCap } from '../public/engine/sim/td.js';
import { playMatch, joinMidMatch } from '../public/engine/sim/bot.js';

const mode = content.mode('td');

test('pocetak: svi junaci su kod Bunara u sredini, nema dodeljenih staza', () => {
  const s = makeTd({ n: 8 });
  for (const h of s.heroes) {
    assert.ok(Math.hypot(h.x - s.well.x, h.z - s.well.z) < 4, h.heroId);
  }
  const v = viewFor(s, 'p1').td;
  assert.equal(v.state, 'build');
  assert.deepEqual([v.towers, v.cap], [0, towerCap(s)]);
  assert.equal(v.types.length, 16);
});

test('ulazi: broj zavisi od igraca i talasa, novi se najavi pre svog talasa', () => {
  const rows = mode.td.lanes.open;
  for (const n of [1, 4, 8]) {
    const s = makeTd({ n });
    assert.equal(s.td.lanes.filter(L => L.from === 1).length, rows[0].n[n - 1]);
    assert.equal(s.td.lanes.length, rows.at(-1).n[n - 1]);
  }
  const s = makeTd({ n: 4 });
  const later = s.td.lanes.find(L => L.from > 1);
  s.td.wave = later.from - 2;
  s.td.t = 0;
  const ev = [];
  for (let i = 0; i < 30 * 120 && s.td.wave < later.from; i++) {
    step(s);
    for (const x of s.enemies) if (!x.dead && x.td) kill(s, x, s.players.p1);
    ev.push(...takeEvents(s));
  }
  const open = ev.findIndex(e => e.kind === 'open' && e.lane === later.lane.id),
    wave = ev.findIndex(e => e.e === 'wave' && e.n === later.from);
  assert.ok(open >= 0 && open < wave, `najava ${open} pre talasa ${wave}`);
  assert.ok(later.queue.length > 0, 'nova staza salje cudovista');
});

test('talasi: sastav po tieru i rastu, boss svaki 5. talas, ista seme = isti tok, sve cetiri rute', () => {
  const s = makeTd();
  const w1 = waveUnits(s, 1);
  assert.ok(w1.length >= 12 && w1.every(u => u.kind === 'drekavac' && !u.boss));
  assert.equal(waveUnits(s, 5).filter(u => u.boss).length, 1);
  assert.equal(waveUnits(s, 5).at(-1).kind, 'musa');
  const a = makeTd({ seed: 7 }),
    b = makeTd({ seed: 7 });
  const sec = mode.td.waves.first + 14,
    evA = run(a, sec),
    evB = run(b, sec);
  assert.ok(evA.some(e => e.e === 'wave' && e.n === 1 && e.td));
  const pos = q => q.enemies.map(e => [e.kind, e.td.route, Math.round(e.x * 100), Math.round(e.z * 100)]);
  assert.ok(a.enemies.length > 0);
  assert.deepEqual(pos(a), pos(b));
  assert.equal(evA.length, evB.length);
  assert.equal(new Set(a.enemies.map(e => e.td.route)).size, 4, 'letaci dobijaju sve cetiri rute mape');
});

test('gradnja: svako svuda; razlozi odbijanja i zajednicko ogranicenje tima', () => {
  const s = makeTd({ n: 2, gold: 1e6 });
  const list = spots(s, { gap: 3 });
  assert.ok(buildAt(s, 'p1', 'strelara', list[0]).ok);
  assert.equal(buildAt(s, 'p2', 'strelara', list[0]).reason, 'occupied');
  assert.ok(buildAt(s, 'p2', 'strelara', list[1]).ok, 'drugi igrac gradi pored prvog');
  assert.equal(buildAt(s, 'p1', 'nema-te-kule', list[2]).reason, 'unknownTower');
  const c = s.w / 2;
  assert.equal(buildAt(s, 'p1', 'strelara', { cx: c + 3, cz: c }).reason, 'zone', 'uz Bunar');
  assert.ok(buildAt(s, 'p1', 'strelara', { cx: c - 1, cz: 64 }).ok, 'i na samom putu');
  const h = s.players.p1;
  h.x = h.z = c;
  assert.equal(
    siegeCommand(s, 'p1', { kind: 'build', type: 'strelara', cx: list[3].cx, cz: list[3].cz }).reason,
    'far',
  );
  const e = spawnEnemy(s, 'bauk', list[3].x, list[3].z);
  assert.equal(buildAt(s, 'p1', 'strelara', list[3]).reason, 'mob');
  e.dead = true;
  s.enemies.length = 0;
  h.gold = 10;
  assert.equal(buildAt(s, 'p1', 'strelara', list[3]).reason, 'noGold');
  h.gold = 1e6;
  let k = 3;
  for (const spot of list.slice(3)) if (k < towerCap(s) && buildAt(s, k % 2 ? 'p1' : 'p2', 'strelara', spot).ok) k++;
  assert.equal(s.td.towers.length, towerCap(s));
  assert.equal(buildAt(s, 'p2', 'strelara', spots(s)[0]).reason, 'limit');
  const why = id => viewFor(s, 'p1').td.types.find(t => t.id === id).why;
  assert.deepEqual([why('strelara'), why('zid')], ['limit', null], 'zidovi se broje posebno');
  for (const spot of spots(s)) buildAt(s, 'p1', 'zid', spot);
  assert.ok(s.td.towers.filter(t => t.def.wall).length <= wallCap(s));
});

test('unapredjenje tudje kule sme, prodaja ne (osim kad graditelja vise nema); povrat 70%', () => {
  const s = makeTd({ n: 2, gold: 1000 });
  const [h, o] = s.heroes;
  const t = tower(s, buildAt(s, 'p1', 'kamenomet', spots(s)[0]));
  assert.equal(h.gold, 1000 - 120);
  o.x = h.x;
  o.z = h.z;
  const dmg = t.dmg;
  assert.ok(siegeCommand(s, 'p2', { kind: 'upgrade', tower: t.id }).ok);
  assert.ok(t.level === 2 && t.dmg > dmg && o.gold < 1000);
  assert.equal(siegeCommand(s, 'p2', { kind: 'sell', tower: t.id }).reason, 'owner');
  assert.equal(viewFor(s, 'p2').td.here.sell, null);
  const spent = t.spent,
    gold = h.gold;
  assert.ok(siegeCommand(s, 'p1', { kind: 'sell', tower: t.id }).ok);
  assert.equal(h.gold, gold + Math.floor(spent * 0.7));
  assert.equal(s.td.towers.length, 0);
  assert.equal(s.td.flow.toll[t.cells[0]], 0, 'polje je slobodno posle prodaje');
  const t2 = tower(s, buildAt(s, 'p1', 'kamenomet', spots(s)[0]));
  s.heroes.splice(0, 1);
  assert.ok(siegeCommand(s, 'p2', { kind: 'sell', tower: t2.id }).ok, 'graditelj je otisao');
});

test('poraz: curenje obara bunar; pobeda: poslednji talas ociscen (kratka partija)', () => {
  const s = makeTd();
  s.well.hp = 40;
  s.well.dmg = 0;
  const e = spawnEnemy(s, 'drekavac', s.well.x + 1.5, s.well.z);
  e.td = { lane: 0, route: 0, wave: 0, k: 0 };
  assert.ok(run(s, 1).some(x => x.e === 'lost'));
  assert.equal(s.over, 'lost');
  const short = {
    ...mode,
    td: { ...mode.td, waves: { ...mode.td.waves, count: 2, first: 0.5, pause: 0.5, every: 0.1, gap: 3 } },
  };
  const w = makeTd({ registry: createRegistry({ ...index, modes: [content.mode('opsada'), short] }) });
  const seen = [];
  for (let i = 0; i < 30 * 60 && !w.over; i++) {
    step(w);
    for (const x of w.enemies) if (!x.dead && x.td) kill(w, x, w.players.p1);
    seen.push(...takeEvents(w));
  }
  assert.equal(w.over, 'won');
  assert.deepEqual(
    seen.filter(x => x.e === 'maze' && x.kind === 'cleared').map(x => x.n),
    [1, 2],
  );
  assert.ok(w.players.p1.gold > mode.economy.startGold, 'nagrada za ociscen talas');
});

test('zelje se glasaju kao u Hero Siege-u, a ulazak usred partije podize ogranicenje kula', () => {
  const s = makeTd({ n: 1 });
  const ev = run(s, mode.wishes.first + 1);
  assert.ok(ev.some(e => e.e === 'event' && e.kind === 'vote'));
  const cap = towerCap(s);
  joinMidMatch(s, { id: 'p9', heroId: 'vesna', color: '#fff', slot: 3 });
  assert.equal(towerCap(s), cap + mode.td.build.max.perPlayer);
});

test('botovi: 2 bota za 4 minuta grade i bore se junacima', () => {
  const s = makeTd({ n: 2, seed: 3 });
  playMatch(s, { maxMin: 4 });
  assert.ok(s.td.towers.length >= 4, `kula: ${s.td.towers.length}`);
  assert.ok(new Set(s.td.towers.map(t => t.kind)).size >= 3, 'razne vrste');
  assert.ok(s.heroes.every(h => h.dmgDone > 0 && h.level > 1));
});
