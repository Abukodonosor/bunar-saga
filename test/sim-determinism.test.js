// Determinizam: isti seed i isti unos => isto stanje; pogled za telefon je mali i stabilan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewFor } from '../public/engine/sim/siege.js';
import { makeSiege, run } from './helpers/world.js';
import { createBots, botsThink } from './helpers/bot.js';
import { siegeTick, STEP, takeEvents } from '../public/engine/sim/siege.js';

// Otisak stanja: sve sto render i telefon vide, bez referenci na podatke.
function digest(s) {
  const u = list => list.map(e => [e.id, e.kind, +e.x.toFixed(4), +e.z.toFixed(4), +e.hp.toFixed(3), e.anim, e.dead]);
  return JSON.stringify({
    t: s.t,
    rng: s.rng.state(),
    heroes: s.heroes.map(h => [h.x, h.z, h.hp, h.level, h.xp, h.gold, h.cds, h.target, h.transformed]),
    enemies: u(s.enemies),
    structures: u(s.structures),
    summons: u(s.summons),
    zones: s.zones.map(z => [z.id, z.x, z.z, z.t]),
    well: s.well.hp,
    kills: s.kills,
    phase: s.dir.phase,
    wishes: s.wishes,
  });
}

function play(seed, secs) {
  const s = makeSiege({ heroes: ['marko', 'perun', 'vesna', 'tesla'], seed });
  const bots = createBots(s, Object.keys(s.players));
  const evs = [];
  for (let i = 0; i < secs * 30; i++) {
    if (i % 6 === 0) botsThink(s, bots);
    siegeTick(s, STEP);
    evs.push(...takeEvents(s).map(e => e.e));
  }
  return { s, digest: digest(s), evs: evs.join(',') };
}

test('isti seed + isti unos => isto stanje i isti dogadjaji (3 min sa botovima)', () => {
  const a = play(11, 180),
    b = play(11, 180);
  assert.ok(a.s.kills > 50, 'partija se zaista igrala');
  assert.equal(a.digest, b.digest);
  assert.equal(a.evs, b.evs);
  const c = play(12, 60);
  const a60 = play(11, 60);
  assert.notEqual(c.digest, a60.digest, 'drugi seed => druga partija');
});

test('siegeTick sa promenljivim dt daje isto stanje kao fiksni koraci', () => {
  const a = makeSiege({ heroes: ['marko'], seed: 3 }),
    b = makeSiege({ heroes: ['marko'], seed: 3 });
  run(a, 20);
  const dts = [0.016, 0.017, 0.05, 0.001, 0.033];
  let t = 0,
    i = 0;
  while (b.tick < a.tick) {
    const dt = dts[i++ % dts.length];
    t += dt;
    siegeTick(b, Math.min(dt, (a.tick - b.tick) * STEP + 1e-9));
    takeEvents(b);
  }
  assert.equal(digest(a), digest(b));
  assert.ok(t > 0);
});

test('pogled za telefon: sve potrebno, mini-mapa kvantizovana, mali JSON', () => {
  const s = makeSiege({
    heroes: ['marko', 'perun', 'vesna', 'tesla', 'biberce', 'mravojed', 'marko', 'perun'],
    seed: 4,
  });
  run(s, 90);
  const v = viewFor(s, 'p1');
  for (const k of ['hero', 'inventory', 'shop', 'target', 'minimap', 'vote', 'phase', 'well', 'event'])
    assert.ok(k in v, k);
  assert.equal(v.inventory.length, 6);
  assert.equal(v.hero.abilities.length, 4);
  assert.ok(v.hero.abilities.every(a => a.name && a.desc && 'cd' in a && 'ready' in a));
  assert.ok(v.shop.items.every(i => i.name && i.desc && 'cost' in i && 'canAfford' in i));
  assert.equal(typeof v.shop.inReach, 'boolean');
  for (const p of v.minimap.enemies)
    assert.ok(Number.isInteger(p[0]) && p[0] >= 0 && p[0] < 64 && Number.isInteger(p[1]));
  // mrtav junak nema tacku na mini-mapi (partija od 90 s bez botova: neko je mozda bas tada pao)
  assert.equal(v.minimap.heroes.filter(p => p[3] === 1).length, v.hero.dead ? 0 : 1, 'moj junak je oznacen');
  assert.equal(v.phase.text, 'phase.lanes');
  assert.ok(JSON.stringify(v).length < 8000, `${JSON.stringify(v).length} bajtova`);
  assert.equal(viewFor(s, 'niko'), null);
});
