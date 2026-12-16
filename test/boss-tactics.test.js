// Taktika u areni (docs/BOSOVI.md): uzorci Baba Roga i Baš Čelik se NE dobijaju stajanjem i udaranjem. Tim koji
// ispostuje mehanike (kugle, sigurni krugovi, lanac, rasirivanje, upozorenja: bossTactic, isto kao botovi) pobedjuje
// na tezini 2; isti tim koji samo stoji i udara gubi (ili ne pobedi u istom vremenu). Deterministicki.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siegeTick, STEP, takeEvents, siegeCommand, siegeInput } from '../public/engine/sim/siege.js';
import { teleport } from '../public/engine/sim/director.js';
import { giveXp, xpToNext } from '../public/engine/sim/heroes.js';
import { bossTactic } from '../public/engine/sim/boss-mech.js';
import { makeSiege, spawn } from './helpers/world.js';

const TEAM = ['marko', 'perun', 'vesna', 'tesla'];
const MAX_S = 240;
const playerOf = (s, h) => Object.keys(s.players).find(p => s.players[p] === h);

function arena(kind, seed = 3) {
  const s = makeSiege({ heroes: TEAM, quiet: true, difficulty: 2, seed });
  for (const h of s.heroes) {
    for (let k = 0; k < 200 && h.level < 25; k++) giveXp(s, h, xpToNext(s, h.level) + 1);
    h.hp = h.maxHp;
    // jak tim (borba traje minute, ne desetine minuta); obicni udarci bosa se preziv ljavaju, kazne mehanika ne
    h.buffs.push({ stat: 'dmg', v: 6, t: 1e9, src: 'test' });
  }
  s.mods.dmgTaken = 0.35;
  const a = s.map.arenas[0];
  teleport(s, a);
  takeEvents(s);
  const boss = spawn(s, kind, a.bossSpawn.x, a.bossSpawn.z, { area: a.id, aggroR: 40 });
  return { s, boss };
}

function fight(s, boss, tactics) {
  const t0 = s.t;
  let i = 0;
  const ev = [];
  while (s.t - t0 < MAX_S && !boss.dead && s.heroes.some(h => !h.dead)) {
    if (i++ % 6 === 0)
      for (const h of s.heroes) {
        if (h.dead) continue;
        const pid = playerOf(s, h),
          must = tactics ? bossTactic(s, h) : null;
        if (must) {
          const l = Math.hypot(must.x - h.x, must.z - h.z) || 1;
          siegeInput(s, pid, { mx: (must.x - h.x) / l, my: (must.z - h.z) / l });
          continue;
        }
        siegeInput(s, pid, { mx: 0, my: 0 });
        const key = s.enemies.find(e => !e.dead && e.area === s.area && e.def.tags?.includes('key'));
        const t = key || boss;
        siegeCommand(s, pid, { kind: 'target', id: t.id });
        for (let slot = 0; slot < 4; slot++) if (h.cds[slot] <= 0) siegeCommand(s, pid, { kind: 'cast', slot });
      }
    siegeTick(s, STEP);
    ev.push(...takeEvents(s));
  }
  return { won: boss.dead, alive: s.heroes.filter(h => !h.dead).length, T: Math.round(s.t - t0), ev };
}

for (const kind of ['babaroga', 'bascelik'])
  test(`${kind}: takticki tim pobedjuje, tim koji stoji i udara ne`, () => {
    const a = arena(kind);
    const smart = fight(a.s, a.boss, true);
    assert.ok(smart.won, `takticki: pobeda za ${MAX_S} s (bilo ${smart.T} s, zivih ${smart.alive})`);
    const b = arena(kind);
    const dumb = fight(b.s, b.boss, false);
    assert.ok(!dumb.won, `stajanje i udaranje ne sme da pobedi (pobeda za ${dumb.T} s)`);
    // mehanike su se zaista desile i najavljene su
    const kinds = new Set(smart.ev.filter(e => e.e === 'boss').map(e => e.kind));
    for (const k of ['enter', 'phase', 'alert', 'hint']) assert.ok(kinds.has(k), `${kind}: dogadjaj ${k}`);
    console.log(
      `${kind}: takticki ${smart.T} s (zivih ${smart.alive}), stajanje: ${dumb.alive} zivih posle ${dumb.T} s`,
    );
  });

test('determinizam: ista borba daje isti ishod', () => {
  const run = () => {
    const a = arena('babaroga', 9);
    const r = fight(a.s, a.boss, true);
    return `${r.won}:${r.T}:${r.alive}:${Math.round(a.boss.hp)}`;
  };
  assert.equal(run(), run());
});

test('proba bosa (?boss=): skok u arenu sa trazenim bosom, sila kao u pravoj partiji', async () => {
  const { jumpToBoss } = await import('../public/engine/sim/director.js');
  const { createNav } = await import('../public/engine/world/nav.js');
  const { createSiege } = await import('../public/engine/sim/siege.js');
  const { content } = await import('./helpers/world.js');
  const map = content.map('dolina-osam');
  for (const kind of ['babaroga', 'bascelik']) {
    const s = createSiege({
      content,
      nav: createNav(map),
      map,
      mode: 'opsada',
      players: [{ id: 'p1', heroId: 'marko', color: '#fff' }],
      seed: 1,
    });
    assert.ok(jumpToBoss(s, kind));
    for (let i = 0; i < 5 / STEP; i++) siegeTick(s, STEP);
    const boss = s.enemies.find(e => e.boss && !e.dead);
    assert.equal(boss?.kind, kind);
    assert.notEqual(s.area, 'main', 'junaci su u areni');
    assert.ok(s.dir.wave >= 40);
  }
  assert.equal(jumpToBoss(makeSiege({ quiet: true }), 'nepostojeci'), false);
});
