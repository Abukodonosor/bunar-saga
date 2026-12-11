// Glasanje za zelju (bunar): igra tece dok traje, zatvara se samo (svi glasali ili vreme) i igra se posle nastavlja.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siegeTick, siegeCommand, viewFor, STEP } from '../public/engine/sim/siege.js';
import { applyWish } from '../public/engine/sim/director.js';
import { voteView } from '../public/engine/sim/view.js';
import { realSec } from '../public/engine/sim/tempo.js';
import { createBots, botsThink } from '../public/engine/sim/bot.js';
import { parseView } from '../public/engine/net/protocol.js';
import { toPhoneView } from '../public/siege/phone-view.js';
import { createDouble } from '../public/engine/ui/double.js';
import { makeSiege, run, content } from './helpers/world.js';

const HEROES = ['marko', 'perun', 'vesna'];
function voting(n) {
  const s = makeSiege({ heroes: HEROES.slice(0, n), quiet: true });
  s.dir.wishT = 0.01;
  run(s, 0.1);
  assert.ok(s.vote, 'glasanje je pocelo');
  return s;
}
const phone = (s, pid) => parseView(toPhoneView(viewFor(s, pid), { content, phase: 'play', mapW: s.w, mapH: s.h }));
// simulacija zivi: vreme tece i junak se pomera na palicu
function alive(s) {
  const h = s.players.p1,
    t = s.t,
    x = h.x;
  h.input.mx = h.x > s.w / 2 ? -1 : 1;
  run(s, 1);
  h.input.mx = 0;
  assert.ok(s.t > t + 0.9, 'vreme tece');
  assert.ok(Math.abs(h.x - x) > 1, 'junak se krece');
}

for (const n of [1, 3]) {
  test(`${n} igrac(a): igra tece za vreme glasanja, a kad svi glasaju odmah se zatvara`, () => {
    const s = voting(n);
    alive(s);
    assert.ok(s.vote, 'kretanje ne prekida glasanje');
    for (let i = 1; i < n; i++) {
      siegeCommand(s, `p${i}`, { kind: 'vote', option: 1 });
      run(s, 0.1);
      assert.deepEqual([viewFor(s, 'p1').vote.voted, viewFor(s, 'p1').vote.of], [i, n]);
    }
    const want = s.vote.options[1];
    siegeCommand(s, `p${n}`, { kind: 'vote', option: 1 });
    run(s, 0.1);
    assert.equal(s.vote, null);
    assert.deepEqual(s.wishes, [want]);
    const v = phone(s, 'p1');
    assert.equal(v.vote, null, 'telefon vise nije na glasanju');
    assert.ok(v.wish.name && v.wish.desc, 'telefon dobija sta je izabrano');
    alive(s);
    run(s, 10);
    assert.equal(phone(s, 'p1').wish, null, 'prikaz izbora nestaje sam');
  });
}

test('tajmer: 12 pravih sekundi; istek bez glasova bira nasumicno, sa jednim glasom bas tu zelju', () => {
  for (const pick of [null, 2]) {
    const s = voting(3);
    assert.ok(Math.abs(s.vote.dur - 15) < 1e-9 && Math.abs(viewFor(s, 'p1').vote.dur - realSec(15)) < 0.06);
    const options = [...s.vote.options];
    if (pick !== null) siegeCommand(s, 'p2', { kind: 'vote', option: pick });
    run(s, 14.5);
    assert.ok(s.vote, 'ceka ostale do kraja vremena');
    run(s, 0.6);
    assert.equal(s.vote, null);
    if (pick === null) assert.ok(options.includes(s.wishes[0]));
    else assert.equal(s.wishes[0], options[pick]);
    alive(s);
  }
});

test('svaka zelja iz sadrzaja se primeni bez greske i igra tece dalje', () => {
  for (const w of content.mode('opsada').wishes.pool) {
    const s = makeSiege({ heroes: ['marko', 'vesna'], quiet: true });
    applyWish(s, w.id);
    alive(s);
    for (const h of s.heroes) assert.ok([h.hp, h.maxHp, h.dmg, h.speed, h.atkCd].every(Number.isFinite), w.id);
    assert.equal(phone(s, 'p1').wish.name, w.name);
  }
});

test('botovi se ne cekaju: glasanje se zatvara cim glasaju ljudi; bez ijednog coveka odlucuje vreme', () => {
  const s = voting(3);
  const bots = createBots(s, ['p2', 'p3']);
  botsThink(s, bots);
  assert.equal(viewFor(s, 'p1').vote.of, 1);
  siegeCommand(s, 'p1', { kind: 'vote', option: 0 });
  siegeTick(s, STEP);
  assert.equal(s.vote, null);
  const b = voting(1);
  botsThink(b, createBots(b, ['p1']));
  run(b, 5);
  assert.ok(b.vote, 'samo botovi: ceka se vreme');
  assert.equal(voteView(b, null).of, 0);
  run(b, 10.2);
  assert.equal(b.vote, null);
});

test('dupli dodir: ista stvar u roku, ne razlicite i ne presporo', () => {
  let t = 0;
  const d = createDouble({ ms: 400, now: () => t });
  assert.equal(d.tap(1), false);
  t = 300;
  assert.equal(d.tap(1), true);
  t = 400;
  assert.equal(d.tap(1), false, 'treci dodir pocinje iznova');
  t = 500;
  assert.equal(d.tap(2), false);
  t = 1000;
  assert.equal(d.tap(2), false, 'presporo');
});
