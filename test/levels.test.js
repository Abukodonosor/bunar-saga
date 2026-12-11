// Tezine 1-10 (content/levels + sim/surge.js): 1 je referenca bez ikakvih pojacanja, svaka sledeca je u svemu bar
// jednako teska i ukupno teza, a pojacani talasi postuju granicu broja cudovista.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNav } from '../public/engine/world/nav.js';
import { createSiege, siegeCommand, viewFor } from '../public/engine/sim/siege.js';
import { waveUnits, surgeUnits } from '../public/engine/sim/td.js';
import { kill } from '../public/engine/sim/units.js';
import { makeSiege, content, run, spawn } from './helpers/world.js';

const levels = content.levels;
const alive = s => s.enemies.filter(e => !e.dead && !e.camp);

test('ima ih 10; tezina 1 ne menja nista, a nepoznata je 1', () => {
  assert.deepEqual(
    levels.map(l => l.n),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  );
  const [one] = levels;
  assert.deepEqual([one.mods, one.surge, one.boss, one.loot], [{}, null, null, 0]);
  assert.equal(content.level(99), one);
  assert.equal(new Set(levels.map(l => l.name)).size, 10);
});

// vrednost polja na tezini (1 = podrazumevano) i smer u kom je igra teza (+1 raste, -1 opada)
const FIELDS = [
  ['cudovista: zivot', l => l.mods.hp ?? 1, 1],
  ['cudovista: steta', l => l.mods.dmg ?? 1, 1],
  ['bosovi: zivot', l => l.mods.bossHp ?? 1, 1],
  ['zlato po cudovistu', l => l.mods.gold ?? 1, -1],
  ['cekanje na ustajanje', l => l.mods.respawn ?? 1, 1],
  ['vreme za zelju', l => l.mods.vote ?? 1, -1],
  ['dodatna ceta', l => l.surge?.squad ?? 0, 1],
  ['elitna cudovista', l => l.surge?.champion ?? 0, 1],
  ['super-creep: zivot', l => l.surge?.superHp ?? 1, 1],
  ['zivot po igracu', l => l.surge?.playerHp ?? 0, 1],
  ['horda sa strane', l => (l.surge ? (l.surge.flank * l.surge.flankLanes) / l.surge.flankEvery : 0), 1],
  ['bosovi: hladjenje magija', l => l.boss?.cd ?? 1, -1],
];
test('svaka tezina je strogo teza od prethodne u svim brojkama', () => {
  for (let i = 1; i < levels.length; i++)
    for (const [name, f, dir] of FIELDS)
      assert.ok((f(levels[i]) - f(levels[i - 1])) * dir > 0, `${name}: ${levels[i - 1].n} -> ${levels[i].n}`);
});
test('super-creep je sve cesci, bosovi ne gube magije, nagrada ne opada', () => {
  for (let i = 1; i < levels.length; i++) {
    const a = levels[i - 1],
      b = levels[i];
    assert.ok((b.surge.superEvery ?? 4) <= (a.surge?.superEvery ?? 4));
    for (const ab of a.boss?.abilities ?? []) assert.ok(b.boss.abilities.includes(ab), `${b.n}: ${ab.id}`);
    assert.ok(b.loot >= a.loot);
  }
  assert.ok(levels[9].loot > levels[1].loot);
});

test('magije bosova sa tezina: svaki udarac ima upozorenje bar 0,8 s', () => {
  for (const ab of levels[9].boss.abilities)
    for (const e of ab.effects) assert.ok(e.type === 'summon' || (e.type === 'delay' && e.t >= 0.8), ab.id);
});

// opsada na pravoj mapi bez igranja: koliko cudovista i zivota stigne u prvih `waves` talasa
function siegeThreat(n, players, waves = 12) {
  const map = content.map('dolina-osam');
  const s = createSiege({
    content,
    nav: createNav(map),
    map,
    mode: 'opsada',
    difficulty: n,
    players: Array.from({ length: players }, (_, i) => ({ id: `p${i}`, heroId: 'marko', color: '#fff' })),
    seed: 5,
  });
  s.well.hp = s.well.maxHp = 1e9;
  const out = { count: 0, hp: 0, champions: 0, kinds: new Set(), lanes: new Set(), s };
  const seen = new Set();
  while (s.dir.wave < waves) {
    run(s, 1);
    for (const e of alive(s)) {
      if (seen.has(e.id)) continue;
      seen.add(e.id);
      out.count++;
      out.hp += e.maxHp;
      out.champions += e.champion ? 1 : 0;
      out.kinds.add(e.kind);
      out.lanes.add(e.lane);
      e.dead = true; // oslobodi mesto: broji se samo sta je izaslo
    }
  }
  return out;
}

test('opsada: pretnja raste sa tezinom i sa brojem igraca; horde dolaze i sa zatvorenih staza', () => {
  const solo = [1, 2, 5, 10].map(n => siegeThreat(n, 1));
  for (let i = 1; i < solo.length; i++) {
    assert.ok(solo[i].count > solo[i - 1].count, `broj ${solo.map(x => x.count)}`);
    assert.ok(solo[i].hp > solo[i - 1].hp * 1.05, `zivot ${solo.map(x => Math.round(x.hp))}`);
  }
  assert.equal(solo[0].champions, 0);
  assert.ok(solo[3].champions > solo[1].champions);
  assert.equal(solo[0].lanes.size, 1, 'tezina 1: samo otvorena staza');
  assert.ok(solo[1].lanes.size > 1, 'tezina 2: i sa strane');
  assert.ok(solo[3].lanes.size >= 5);
  assert.ok(solo[1].kinds.size > solo[0].kinds.size - 1);
  const four = siegeThreat(5, 4);
  assert.ok(four.hp > solo[2].hp * 1.5, 'vise igraca, jaci talasi');
});

test('TD: visa tezina salje dodatnu cetu na svaku granu staze', () => {
  const map = content.map('td-hodnici');
  const mk = n =>
    createSiege({
      content,
      nav: createNav(map),
      map,
      mode: 'td',
      difficulty: n,
      players: [{ id: 'p1', heroId: 'marko', color: '#fff', slot: 0 }],
      seed: 5,
    });
  const total = n => {
    const s = mk(n),
      L = s.td.lanes[0];
    let k = 0;
    for (let w = 1; w <= 20; w++) {
      const x = surgeUnits(s, L, w);
      k += waveUnits(s, w).length + x.length;
      if (n > 1) assert.equal(new Set(x.filter(u => !u.super).map(u => u.route)).size, L.routes.length, `talas ${w}`);
      else assert.equal(x.length, 0);
    }
    return k;
  };
  const t = [1, 2, 5, 10].map(total);
  for (let i = 1; i < t.length; i++) assert.ok(t[i] > t[i - 1], `${t}`);
  // stvarno krenu tom granom
  const s = mk(10);
  run(s, content.mode('td').td.waves.first + 25);
  const L = s.td.lanes[0];
  assert.equal(new Set(alive(s).map(e => e.td.route)).size, L.routes.length);
});

test('performanse: dodatne grupe ne prelaze granicu zivih cudovista', () => {
  const s = makeSiege({ heroes: ['marko', 'perun', 'vesna', 'tesla'], difficulty: 10 });
  s.well.hp = s.well.maxHp = 1e9;
  const cap = s.mode.surge.cap;
  while (alive(s).length < cap - 5) spawn(s, 'drekavac', 5, 5).hp = 1e9;
  s.dir.waveT = 0;
  const before = alive(s).length;
  run(s, 0.1);
  // redovan talas moda i super-creep dolaze uvek; dodatak staje na granici
  const base = makeSiege({ heroes: ['marko', 'perun', 'vesna', 'tesla'], difficulty: 1 });
  base.dir.waveT = 0;
  run(base, 0.1);
  assert.ok(alive(s).length - before <= alive(base).length + 5, `${alive(s).length - before} / ${alive(base).length}`);
});

test('nagrade: na visoj tezini predmet bosa dobija vise junaka', () => {
  const drops = n => {
    const s = makeSiege({ heroes: ['marko', 'perun', 'vesna'], quiet: true, difficulty: n });
    const b = spawn(s, 'musa', 30, 30);
    b.dmgBy = Object.fromEntries(s.heroes.map((h, i) => [h.id, 100 - i]));
    kill(s, b, s.heroes[0]);
    return s.events.filter(e => e.e === 'drop').length;
  };
  assert.deepEqual([drops(1), drops(2), drops(10)], [1, 2, 3]);
});

test('zelja: na visoj tezini se bira brze', () => {
  const dur = n => {
    const s = makeSiege({ quiet: true, difficulty: n });
    s.dir.wishT = 0;
    run(s, 0.1);
    const v = viewFor(s, 'p1').vote.dur;
    assert.ok(siegeCommand(s, 'p1', { kind: 'vote', option: 0 }).ok);
    return v;
  };
  assert.ok(dur(10) < dur(1));
  assert.ok(dur(10) >= 8, 'dovoljno da se procita');
});
