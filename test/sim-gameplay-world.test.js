// Farme (ENGINE 7.6), lov na pticu Bas Celika, dogadjaji u sobama (cilj + nagrada), tezine, raspored v3.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siegeTick, STEP, takeEvents, viewFor } from '../public/engine/sim/siege.js';
import { kill, addStatus } from '../public/engine/sim/units.js';
import { teleport, roomFor } from '../public/engine/sim/director.js';
import { makeSiege, place, run, spawn } from './helpers/world.js';

test('farme: logori po tier-u, cuvaju kucu, obnavljaju se posle ciscenja; ne drze fazu', () => {
  const s = makeSiege({ v3: true, quiet: true });
  for (const c of s.camps) c.t = 0.1;
  let evs = run(s, 0.5);
  assert.equal(evs.filter(e => e.e === 'camp' && e.phase === 'spawn').length, 2);
  const c = s.camps[0],
    T = s.mode.farms.tiers.find(t => t.tier === c.tier);
  assert.equal(
    c.units.length,
    T.units.reduce((a, u) => a + u[1], 0),
  );
  // bez junaka u blizini ne idu ka bunaru
  run(s, 10);
  for (const u of c.units) assert.ok(Math.hypot(u.x - c.x, u.z - c.z) < 4, 'stoji kod logora');
  // vise zlata nego ista jedinica u talasu
  const plain = spawn(s, c.units[0].kind, 30, 30);
  assert.ok(c.units[0].gold > plain.gold);
  plain.dead = true;
  // junak ih pobije: logor ociscen, pa obnovljen
  const h = s.players.p1;
  for (const u of c.units) kill(s, u, h);
  evs = run(s, 0.1);
  assert.ok(evs.some(e => e.e === 'camp' && e.phase === 'cleared' && e.id === c.id));
  assert.equal(viewFor(s, 'p1').minimap.farms[0][3], 0, 'mini-mapa: prazan logor');
  evs = run(s, T.respawn + 0.2);
  assert.ok(evs.some(e => e.e === 'camp' && e.phase === 'spawn' && e.id === c.id));
  assert.equal(viewFor(s, 'p1').minimap.farms[0][3], 1);
});

test('farme: predaleko od kuce se vracaju i lece', () => {
  const s = makeSiege({ v3: true, quiet: true });
  for (const c of s.camps) c.t = 0.1;
  run(s, 0.5);
  const c = s.camps[0],
    u = c.units[0];
  u.z = c.z - 12; // daleko od nasih kula na zidinama
  u.hp = u.maxHp * 0.3;
  run(s, 12);
  assert.ok(Math.hypot(u.x - u.home.x, u.z - u.home.z) < 1, 'vratio se');
  assert.equal(u.hp, u.maxHp);
});

function birdArena(seed = 2) {
  const s = makeSiege({ v3: true, quiet: true, seed });
  const arena = s.map.arenas[0];
  teleport(s, arena);
  const boss = spawn(s, 'bascelik', arena.bossSpawn.x, arena.bossSpawn.z, { area: arena.id, aggroR: 40 });
  const bird = s.enemies.find(e => e.kind === 'ptica');
  return { s, arena, boss, bird };
}

test('ptica: leti izmedju tacaka pored stubova, bezi od junaka, vidi se na mini-mapi', () => {
  const { s, bird, boss } = birdArena();
  boss.speed = 0;
  boss.dmg = 0;
  const h = s.players.p1;
  place(h, 66, 36);
  let evs = run(s, 3);
  assert.ok(bird.perch.pts.length === 4, 'tacke pored 4 stuba');
  assert.ok(
    evs.some(e => e.e === 'pulse' && e.kind === 'perch'),
    'sletela na tacku',
  );
  const v = viewFor(s, 'p1');
  assert.equal(v.minimap.keys.length, 1);
  assert.equal(v.minimap.keys[0][2], bird.id);
  // junak pridje: posle kratkog oklevanja odleti na drugu tacku
  const at = bird.perch.at;
  place(h, bird.x + 1, bird.z);
  evs = run(s, 1.2);
  assert.ok(evs.some(e => e.e === 'pulse' && e.kind === 'flee' && e.id === bird.id));
  assert.notEqual(bird.perch.at, at);
  // vezana ptica ne leti
  run(s, 3);
  assert.ok(addStatus(s, bird, 'root', 5));
  const x = bird.x;
  place(h, bird.x + 1, bird.z);
  run(s, 1.5);
  assert.equal(bird.x, x, 'oborena korenjem');
});

test('Bas Celik je neranjiv dok je ptica ziva; ptica daje nagradu celom timu', () => {
  const { s, bird, boss } = birdArena();
  boss.speed = 0;
  boss.dmg = 0;
  run(s, 0.2);
  assert.equal(boss.immune, true);
  const [a] = s.heroes;
  const g = a.gold;
  kill(s, bird, a);
  const evs = run(s, 0.1);
  assert.equal(boss.immune, false);
  assert.ok(evs.some(e => e.e === 'pulse' && e.kind === 'vulnerable'));
  assert.equal(a.gold - g, bird.gold, 'cela nagrada');
});

test('ptica: ranjena je sporija i duze odmara (lov ima kraj)', () => {
  const { s, bird } = birdArena();
  run(s, 0.1);
  const fresh = bird.perch;
  bird.hp = bird.maxHp * 0.1;
  fresh.state = 'fly';
  fresh.at = (fresh.at + 2) % fresh.pts.length;
  const x0 = bird.x,
    z0 = bird.z;
  run(s, 0.5);
  const slow = Math.hypot(bird.x - x0, bird.z - z0) / 0.5;
  assert.ok(slow < bird.def.perch.speed * 0.6, `${slow}`);
});

test('dogadjaji idu u sobe po vrsti; lov: uhvati sve = zlato svima i predmet', () => {
  const s = makeSiege({ v3: true, quiet: true, heroes: ['marko', 'perun'] });
  const ev = s.mode.events.find(e => e.kind === 'hunt');
  assert.equal(roomFor(s, ev).id, 'soba-4');
  assert.equal(
    roomFor(
      s,
      s.mode.events.find(e => e.kind === 'farm'),
    ).id,
    'soba-1',
  );
  s.dir.done = s.dir.done.filter(id => id !== ev.id);
  s.t = ev.at;
  s.dir.calmT = 1e9;
  let evs = run(s, 0.1);
  assert.ok(evs.some(e => e.e === 'event' && e.kind === 'hunt' && e.start));
  assert.equal(s.area, 'soba-4');
  let v = viewFor(s, 'p1').event;
  assert.equal(v.kind, 'hunt');
  assert.equal(v.objective, 'obj.hunt');
  assert.equal(v.left, ev.count);
  const prey = s.enemies.filter(e => e.event === ev.id);
  assert.equal(prey.length, ev.count);
  assert.equal(viewFor(s, 'p1').minimap.keys.length, ev.count);
  const [a, b] = s.heroes;
  const g = [a.gold, b.gold];
  for (const p of prey) kill(s, p, b);
  evs = run(s, 0.1);
  assert.ok(evs.some(e => e.e === 'event' && e.kind === 'hunt' && e.end && e.success));
  assert.equal(s.area, 'main');
  assert.ok(a.gold - g[0] >= ev.reward.gold);
  assert.ok(
    b.inv.some(x => x && x.id === ev.reward.item),
    'predmet onom ko je uhvatio poslednju',
  );
  v = viewFor(s, 'p1').event;
  assert.equal(v, null);
});

test('farma dogadjaj: cilj ubistava tima donosi nagradu svima', () => {
  const s = makeSiege({ v3: true, quiet: true });
  const ev = s.mode.events.find(e => e.kind === 'farm');
  s.dir.done = s.dir.done.filter(id => id !== ev.id);
  s.t = ev.at;
  s.dir.calmT = 1e9;
  run(s, 2);
  const h = s.players.p1;
  let n = 0;
  while (n < ev.goal) {
    for (const e of s.enemies) if (!e.dead && e.event === ev.id && n < ev.goal) (kill(s, e, h), n++);
    run(s, 1);
  }
  assert.equal(viewFor(s, 'p1').event.kills >= ev.goal, true);
  const g = h.gold;
  const evs = run(s, ev.dur);
  assert.ok(evs.some(e => e.e === 'event' && e.kind === 'farm' && e.end));
  assert.ok(h.gold - g >= ev.reward.gold);
});

test('tezine: mnozioci iz moda (zivot, steta, cekanje na ustajanje)', () => {
  const mk = d => makeSiege({ quiet: true, difficulty: d });
  const n = mk('normal'),
    e = mk('easy'),
    x = mk('extreme');
  const hp = s => spawn(s, 'vukodlak', 30, 30).maxHp;
  assert.ok(Math.abs(hp(x) - hp(n) * 1.7) < 1e-6);
  assert.ok(Math.abs(hp(e) - hp(n) * 0.75) < 1e-6);
  assert.ok(x.well.maxHp < n.well.maxHp && e.well.maxHp > n.well.maxHp);
  for (const s of [n, x]) kill(s, s.players.p1, null);
  assert.ok(Math.abs(x.players.p1.respawnT - n.players.p1.respawnT * 1.5) < 1e-6);
  assert.equal(viewFor(x, 'p1').mode.difficulty, 'extreme');
  assert.equal(mk('nepostojeca').difficulty, 'normal');
});

test('raspored v3: talasi iz kasarni gore idu hodnicima do kapija zamka, bez izuzetaka', () => {
  const s = makeSiege({ v3: true, heroes: ['marko', 'perun', 'vesna', 'tesla'], seed: 5 });
  s.dir.wishT = 1e9;
  for (let i = 0; i < 70 * 30; i++) {
    siegeTick(s, STEP);
    takeEvents(s);
  }
  const foes = s.enemies.filter(e => !e.dead && e.area === 'main' && !e.camp);
  assert.ok(foes.length > 0);
  assert.ok(foes.every(e => Number.isFinite(e.x) && Number.isFinite(e.z)));
  // ni jedan zemaljski neprijatelj nije u dvoristu dok su kapije zive
  const inside = foes.filter(e => !e.fly && e.z > 41.5);
  assert.equal(inside.length, 0, 'kapije drze');
});
