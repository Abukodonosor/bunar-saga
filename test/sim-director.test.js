// Reditelj: staze po broju igraca, talasi i super-creep, kasarne -> ledene kule -> finalni talas -> arene,
// teleport (glavno bojiste miruje), dogadjaji po vremenu i broju ubistava, pobeda i poraz.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siegeCommand, viewFor } from '../public/engine/sim/siege.js';
import { kill } from '../public/engine/sim/units.js';
import { makeSiege, run, place, spawn } from './helpers/world.js';

const HEROES = ['marko', 'perun', 'vesna', 'tesla', 'biberce', 'mravojed', 'marko', 'perun', 'vesna', 'tesla'];
const killAll = (s, list) => list.filter(u => u && !u.dead).forEach(u => kill(s, u, s.heroes[0]));
// dalje od svega, da junaci ne diraju bojiste dok test gura faze
const park = s => s.heroes.forEach(h => place(h, s.well.x + 1, s.well.z + 1));

// mod: lanes { min: 1, perPlayer: 0.5 } - sam igrac jedna staza, inace jedna staza na dva junaka
test('otvorene staze: min 1, jedna na dva igraca (perPlayer), najvise 8, redom po `order`', () => {
  for (const [n, want] of [
    [1, 1],
    [2, 1],
    [3, 2],
    [5, 3],
    [8, 4],
    [10, 5],
  ]) {
    const s = makeSiege({ heroes: HEROES.slice(0, n) });
    assert.equal(s.dir.lanes.length, want, `${n} igraca`);
    assert.deepEqual(
      s.dir.lanes.map(L => L.lane.order),
      [...Array(want).keys()],
    );
    assert.equal(s.structures.filter(x => x.kind === 'barracks').length, want);
  }
});

const FOUR = ['marko', 'perun', 'vesna', 'tesla']; // 4 junaka = 2 staze

test('talasi: prvi posle `first` s pa na `interval`; jacaju; svaki 4. ima super-creepa', () => {
  const s = makeSiege({ heroes: FOUR });
  park(s);
  s.heroes.forEach(h => (h.atkT = 1e9));
  s.well.dmg = 0;
  const ph = s.mode.phases[0].waves;
  let ev = run(s, ph.first - 0.1);
  assert.equal(ev.filter(e => e.e === 'wave').length, 0);
  ev = run(s, 0.2);
  assert.equal(ev.filter(e => e.e === 'wave').length, 1);
  const first = s.enemies.filter(e => !e.dead);
  assert.ok(first.length >= 2 * 5);
  const hp1 = first.find(e => e.kind === 'drekavac').maxHp;
  ev = run(s, ph.interval * 3);
  const waves = ev.filter(e => e.e === 'wave');
  assert.equal(waves.length, 3);
  assert.equal(waves[2].super, true, '4. talas');
  assert.ok(s.enemies.some(e => e.kind === ph.super && e.elite));
  const newest = s.enemies.filter(e => e.kind === 'drekavac').at(-1);
  assert.ok(newest.maxHp > hp1);
});

test('srusena kasarna gasi svoju stazu i nagradjuje ceo tim', () => {
  const s = makeSiege({ heroes: FOUR });
  park(s);
  const [L0, L1] = s.dir.lanes;
  const g = s.heroes.map(h => h.gold);
  kill(s, L0.barracks, s.heroes[0]);
  s.heroes.forEach((h, i) => assert.equal(h.gold - g[i], s.mode.phases[0].barracks.reward.gold));
  s.enemies.length = 0;
  run(s, 31);
  const lanesOf = new Set(s.enemies.map(e => e.lane));
  assert.ok(!lanesOf.has(L0.lane.id) && lanesOf.has(L1.lane.id));
});

test('faze: kasarne -> ledene kule (gadjaju junake) -> finalni talas sa bosom -> arene', () => {
  const s = makeSiege({ heroes: FOUR });
  park(s);
  let ev;
  killAll(
    s,
    s.dir.lanes.map(L => L.barracks),
  );
  ev = run(s, 0.1);
  assert.ok(ev.some(e => e.e === 'phase' && e.kind === 'towers'));
  assert.equal(viewFor(s, 'p1').phase.kind, 'towers');
  const towers = s.structures.filter(x => x.kind === 'iceTower' && !x.dead);
  assert.equal(towers.length, 2);
  const L = s.dir.lanes[0].lane;
  assert.deepEqual([towers[0].x, towers[0].z], [L.iceTower.x, L.iceTower.z]);
  // kula gadja junaka u dometu i usporava ga
  const h = place(s.heroes[0], towers[0].x, towers[0].z + 4);
  h.atkT = 1e9;
  run(s, 2);
  assert.ok(h.hp < h.maxHp);
  assert.ok(h.statuses.some(x => x.id === 'chill'));
  park(s);
  killAll(s, towers);
  killAll(s, s.enemies);
  ev = run(s, 0.1);
  assert.ok(ev.some(e => e.e === 'phase' && e.kind === 'final'));
  run(s, 0.2);
  assert.ok(
    s.enemies.some(e => e.boss && e.final),
    'finalni talas ima bosa',
  );
  // sve grupe finalnog talasa, pa cisto bojiste => arene
  ev = [];
  const fin = s.mode.phases.find(p => p.kind === 'final');
  for (let i = 0; i <= fin.batches; i++) {
    killAll(s, s.enemies);
    ev.push(...run(s, fin.every + 0.1));
  }
  assert.ok(ev.some(e => e.e === 'phase' && e.kind === 'arenas'));
});

function toArenas(heroes = ['marko', 'perun']) {
  const s = makeSiege({ heroes });
  park(s);
  s.dir.phase = s.mode.phases.findIndex(p => p.kind === 'arenas') - 1;
  killAll(s, s.structures);
  s.structures.length = 0;
  s.dir.lanes.forEach(L => (L.barracks = L.tower = null));
  // prelazak u fazu arena kroz isti mehanizam: zavrsetak finalnog talasa
  s.dir.final = { left: 0, t: 0, bossDone: true };
  s.enemies.length = 0;
  run(s, 0.1);
  return s;
}

test('arena: teleport tima, glavno bojiste miruje dok je tim u areni', () => {
  const s = toArenas();
  assert.equal(s.mode.phases[s.dir.phase].kind, 'arenas');
  const frozen = spawn(s, 'vukodlak', 32, 8);
  const ev = run(s, s.mode.phases[s.dir.phase].pause + 0.2);
  const z0 = frozen.z,
    wave0 = s.dir.wave;
  const tp = ev.find(e => e.e === 'teleport');
  assert.ok(tp && tp.to !== 'main');
  assert.equal(s.area, tp.to);
  const arena = s.map.arenas.find(a => a.id === tp.to);
  for (const h of s.heroes) {
    assert.equal(h.area, arena.id);
    assert.ok(h.x > arena.rect[0] && h.x < arena.rect[0] + arena.rect[2]);
  }
  const boss = s.enemies.find(e => e.boss && e.area === arena.id);
  assert.equal(boss.kind, s.mode.phases[s.dir.phase].bosses[0]);
  run(s, 5);
  assert.equal(frozen.z, z0, 'neprijatelj na glavnom bojistu se ne pomera');
  assert.equal(s.dir.wave, wave0);
  assert.equal(viewFor(s, 'p1').shop.inReach, true, 'prodavnica radi u areni');
  assert.ok(!viewFor(s, 'p1').minimap.structures.length);
});

test('niz arena: posle svakog bosa sledeca arena; poslednji boss (Bas Celik) = pobeda', () => {
  const s = toArenas();
  const ph = s.mode.phases[s.dir.phase];
  const events = [];
  for (let i = 0; i < ph.bosses.length; i++) {
    events.push(...run(s, ph.pause + 0.2));
    const boss = s.enemies.find(e => e.boss && !e.dead && e.area === s.area);
    assert.equal(boss.kind, ph.bosses[i]);
    if (boss.def.invulnerableWhile) {
      // Bas Celik: neranjiv dok je ptica ziva
      const bird = s.enemies.find(e => e.kind === boss.def.invulnerableWhile.alive);
      assert.ok(bird, 'ptica je u areni');
      run(s, 0.1);
      assert.equal(boss.immune, true);
      const hp = boss.hp;
      const h = place(s.heroes[0], boss.x + 1, boss.z);
      h.atkT = 0;
      run(s, 0.5);
      assert.equal(boss.hp, hp, 'neranjiv');
      // ptica bezi od junaka
      const b = place(s.heroes[1], bird.x + 1, bird.z);
      const d0 = Math.hypot(bird.x - b.x, bird.z - b.z);
      b.atkT = 1e9;
      run(s, 0.5);
      assert.ok(Math.hypot(bird.x - b.x, bird.z - b.z) > d0, 'ptica bezi');
      kill(s, bird, b);
      run(s, 0.1);
      assert.equal(boss.immune, false);
    }
    kill(s, boss, s.heroes[0]);
    events.push(...run(s, 0.1));
  }
  assert.equal(s.over, 'won');
  assert.ok(events.some(e => e.e === 'won'));
  assert.equal(siegeCommand(s, 'p1', { kind: 'cast', slot: 0 }).reason, 'over');
});

test('tim pao u areni bosa: nazad kod bunara, bunar gubi deo zivota, boss ceka novi pokusaj', () => {
  const s = toArenas();
  const ph = s.mode.phases[s.dir.phase];
  run(s, ph.pause + 0.2);
  const hp = s.well.hp;
  for (const h of s.heroes) kill(s, h, null);
  const ev = run(s, 0.1);
  assert.equal(s.area, 'main');
  assert.ok(ev.some(e => e.e === 'event' && e.kind === 'wipe'));
  // (+ obnova bunara za 0,1 s)
  assert.ok(Math.abs(s.well.hp - (hp - s.well.maxHp * s.mode.arenaWipe.wellDamage)) < s.well.regen * 0.2 + 1e-6);
  run(s, s.mode.arenaWipe.retry + 6);
  assert.notEqual(s.area, 'main', 'novi pokusaj');
  assert.equal(s.enemies.find(e => e.boss && !e.dead).kind, ph.bosses[0]);
});

test('dogadjaj farma po vremenu: arena puna slabih cudovista, pa povratak', () => {
  const s = makeSiege({ heroes: ['marko'] });
  park(s);
  const farm = s.mode.events.find(e => e.kind === 'farm');
  s.dir.done = s.mode.events.filter(e => e.id !== farm.id).map(e => e.id);
  s.dir.wishT = 1e9;
  s.t = farm.at - 1;
  run(s, 0.9);
  assert.equal(s.area, 'main');
  let ev = run(s, 0.2);
  assert.ok(ev.some(e => e.e === 'event' && e.kind === 'farm' && e.start));
  assert.notEqual(s.area, 'main');
  run(s, 5);
  assert.ok(s.enemies.filter(e => e.area === s.area && !e.dead).length > 3);
  assert.equal(viewFor(s, 'p1').event.kind, 'farm');
  ev = run(s, farm.dur);
  assert.ok(ev.some(e => e.e === 'event' && e.kind === 'farm' && e.end));
  assert.equal(s.area, 'main');
});

test('dogadjaj retki predmet posle 500 ubistava: cuvar, predmet najzasluznijem, ostalima zlato', () => {
  const s = makeSiege({ heroes: ['marko', 'perun'] });
  park(s);
  const ev0 = s.mode.events.find(e => e.kind === 'guardian');
  s.dir.done = s.mode.events.filter(e => e.id !== ev0.id).map(e => e.id);
  s.dir.wishT = 1e9;
  s.kills = ev0.kills - 1;
  run(s, 0.2);
  assert.equal(s.area, 'main');
  s.kills = ev0.kills;
  const ev = run(s, 0.1);
  assert.ok(ev.some(e => e.e === 'event' && e.kind === 'guardian' && e.start));
  const g = s.enemies.find(e => e.kind === ev0.boss && e.area === s.area);
  g.dmgBy = { [s.heroes[1].id]: 100 };
  const gold0 = s.heroes[0].gold;
  kill(s, g, s.heroes[1]);
  run(s, 0.1);
  assert.equal(s.area, 'main');
  assert.ok(s.heroes[1].inv.some(x => x && x.id === ev0.reward.item));
  assert.ok(s.heroes[0].gold >= gold0 + ev0.reward.gold);
});

test('dogadjaj nepobedivi boss: ne prima stetu, pali ne ustaju do kraja, zivi dobijaju vise zlata', () => {
  const s = makeSiege({ heroes: ['marko', 'perun'] });
  park(s);
  const sv = s.mode.events.find(e => e.kind === 'survive');
  s.dir.done = s.mode.events.filter(e => e.id !== sv.id).map(e => e.id);
  s.dir.wishT = 1e9;
  s.t = sv.at;
  run(s, 0.1);
  const boss = s.enemies.find(e => e.kind === sv.boss && !e.dead);
  assert.ok(boss.immune);
  const [a, b] = s.heroes;
  kill(s, b, boss);
  place(a, boss.x + 15, boss.z);
  a.hp = a.maxHp = 1e9; // prezivi sigurno
  const g = [a.gold, b.gold];
  run(s, 30);
  assert.equal(b.dead, true, 'ne ustaje tokom dogadjaja');
  assert.equal(boss.hp, boss.maxHp);
  run(s, sv.dur);
  assert.equal(s.area, 'main');
  assert.equal(a.gold - g[0] >= sv.reward.alive, true);
  assert.ok(b.gold - g[1] >= sv.reward.dead && b.gold - g[1] < sv.reward.alive);
  run(s, 1.5);
  assert.equal(b.dead, false, 'ustaje posle dogadjaja');
});

test('dogadjaj ne pocinje usred finalnog talasa ili arena; ceka miran trenutak', () => {
  const s = toArenas();
  s.dir.done = [];
  s.t = 10000;
  s.kills = 10000;
  const ev = run(s, 1);
  assert.ok(!ev.some(e => e.e === 'event' && e.start));
});

test('poraz: bunar padne na 0 => lost; nista se vise ne menja', () => {
  const s = makeSiege({ heroes: ['marko'] });
  s.well.hp = 1;
  s.well.dmg = 0;
  place(s.heroes[0], 32, 60);
  const e = spawn(s, 'vukodlak', s.well.x + 2.2, s.well.z);
  e.hp = e.maxHp = 1e6;
  const ev = run(s, 2);
  assert.equal(s.over, 'lost');
  assert.ok(ev.some(x => x.e === 'lost'));
  const t = s.t;
  run(s, 1);
  assert.equal(s.t, t);
});

test('tezina i modifikatori su mnozioci iz moda', () => {
  const n = makeSiege({ heroes: ['marko'] });
  const x = makeSiege({ heroes: ['marko'], difficulty: 'extreme', modifiers: ['bunar-od-stakla', 'nema-ga'] });
  const d = x.mode.difficulty.extreme;
  assert.ok(Math.abs(x.well.maxHp - n.well.maxHp * d.well * 0.4) < 1e-6);
  assert.deepEqual(x.modifiers, ['bunar-od-stakla']);
  const a = spawn(n, 'bauk', 32, 8),
    b = spawn(x, 'bauk', 32, 8);
  assert.ok(Math.abs(b.maxHp - a.maxHp * d.hp) < 1e-6);
  const nb = makeSiege({ heroes: ['marko'], modifiers: ['bez-lecenja'] });
  const h = nb.players.p1;
  h.hp = 10;
  run(nb, 2);
  assert.equal(h.hp, 10, 'bez lecenja: ni obnova');
});

test('perPlayer: sam junak na svojoj stazi dobija manje talase nego dvojica na jednoj stazi (on i brani i napada)', () => {
  const firstWave = heroes => {
    const s = makeSiege({ heroes });
    park(s);
    s.heroes.forEach(h => (h.atkT = 1e9));
    s.well.dmg = 0;
    run(s, s.mode.phases[0].waves.first + 0.1);
    assert.equal(s.dir.lanes.length, 1);
    return s.enemies.filter(e => !e.dead).length;
  };
  const solo = firstWave(['marko']),
    pair = firstWave(['marko', 'perun']);
  assert.ok(solo < pair, `sam ${solo}, dvojica ${pair}`);
});
