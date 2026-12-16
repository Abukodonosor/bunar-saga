// Parry i kombo ISKLJUCEN (podrazumevano, docs/KOMBO.md): igra je ista kao bez ove mogucnosti. Ista partija sa botovima
// sa prekidacem iskljucenim i sa modom bez `kombo` podataka daje isto stanje i iste dogadjaje; u pogledu nema polja,
// komanda se odbija, nema teskog udarca elitnih, brojaca ni bonusa magijama. Ukljucen menja partiju (prekidac radi).
import test from 'node:test';
import assert from 'node:assert/strict';
import { siegeCommand, siegeTick, STEP, takeEvents, viewFor } from '../public/engine/sim/siege.js';
import { toPhoneView } from '../public/siege/phone-view.js';
import { parseView } from '../public/engine/net/protocol.js';
import { makeSiege, run, place, spawn, content } from './helpers/world.js';
import { createBots, botsThink } from './helpers/bot.js';

const noKombo = { ...content.mode('opsada'), kombo: undefined };

function digest(s) {
  const u = list => list.map(e => [e.id, e.kind, e.x, e.z, e.hp, e.anim, e.dead, e.holdT, e.statuses.length]);
  return JSON.stringify({
    t: s.t,
    rng: s.rng.state(),
    heroes: s.heroes.map(h => [h.x, h.z, h.hp, h.level, h.xp, h.gold, h.cds, h.target, h.power, h.kombo ?? null]),
    enemies: u(s.enemies),
    summons: u(s.summons),
    zones: s.zones.map(z => [z.id, z.kind, z.x, z.z, z.t]),
    well: s.well.hp,
    kills: s.kills,
    phase: s.dir.phase,
  });
}

// 4 bota, prava partija (talasi, sampioni, super-creep), surova tezina da bude elitnih
function play(opts, secs = 150) {
  const s = makeSiege({ heroes: ['marko', 'perun', 'vesna', 'tesla'], seed: 5, difficulty: 3, ...opts });
  const bots = createBots(s, Object.keys(s.players));
  const evs = [];
  for (let i = 0; i < secs * 30; i++) {
    if (i % 6 === 0) botsThink(s, bots);
    siegeTick(s, STEP);
    evs.push(...takeEvents(s));
  }
  return { s, digest: digest(s), evs };
}

test('iskljuceno = isto kao mod bez kombo podataka (isto stanje i dogadjaji); ukljuceno menja partiju', () => {
  const off = play({}),
    base = play({ mode: noKombo, kombo: true }),
    on = play({ kombo: true });
  assert.equal(off.digest, base.digest, 'stanje');
  assert.equal(JSON.stringify(off.evs), JSON.stringify(base.evs), 'dogadjaji');
  for (const e of off.evs) assert.ok(!['guard', 'finisher'].includes(e.e), e.e);
  assert.ok(off.s.heroes.every(h => h.kombo === null));
  assert.notEqual(on.digest, off.digest, 'ukljucen prekidac zaista nesto menja');
  assert.ok(
    on.s.heroes.some(h => h.kombo.ok + h.kombo.n > 0),
    'ukljuceno: brojac radi',
  );
});

test('iskljuceno: nema polja u pogledu ni na telefonu, komanda se odbija, magije bez bonusa', () => {
  const s = makeSiege({ heroes: ['marko'], quiet: true });
  const v = viewFor(s, 'p1');
  assert.ok(!('kombo' in v.hero));
  const raw = toPhoneView(v, { content, phase: 'play' });
  assert.ok(!('kombo' in raw));
  assert.equal(parseView(JSON.parse(JSON.stringify(raw))).kombo, null, 'telefon: nema dugmeta');
  assert.deepEqual(siegeCommand(s, 'p1', { kind: 'guard' }), { ok: false, reason: 'off' });
  // ukljuceno: polje postoji i dugme se vidi
  const on = makeSiege({ heroes: ['marko'], quiet: true, kombo: true });
  assert.ok(parseView(JSON.parse(JSON.stringify(toPhoneView(viewFor(on, 'p1'), { content })))).kombo);
});

test('iskljuceno: elitni nemaju tezak najavljen udarac; ukljuceno imaju', () => {
  for (const kombo of [false, true]) {
    const s = makeSiege({ heroes: ['marko'], quiet: true, kombo });
    const h = place(s.players.p1, 30, 20);
    h.hp = h.maxHp = 1e6;
    h.dmg = 0;
    const e = spawn(s, 'bauk', 31.2, 20, { elite: true });
    e.speed = 0;
    const tg = run(s, e.atkCd * 20).filter(x => x.e === 'telegraph' && x.src === e.id);
    assert.equal(tg.length > 0, kombo, `kombo=${kombo}`);
    assert.equal(e.heavyN, kombo ? e.heavyN : undefined);
  }
});
