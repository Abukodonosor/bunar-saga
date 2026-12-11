// Junaci druge ture (JUNACI-1): Gilgames, Herkules, Kamenko, Kiklop, Patuljak, Azazel, Veles. Svaki test proverava
// potpisnu mehaniku junaka iz pravih podataka (ne test junaka), plus kombinacije koje donose i determinizam.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siegeCommand, siegeInput, siegeTick, STEP, takeEvents } from '../public/engine/sim/siege.js';
import { kill, hasStatus } from '../public/engine/sim/units.js';
import { giveXp, xpToNext } from '../public/engine/sim/heroes.js';
import { makeSiege, run, place, dummy, spawn, content } from './helpers/world.js';
import { createBots, botsThink } from './helpers/bot.js';

const IDS = ['gilgames', 'herkul', 'kamenko', 'kiklop', 'patuljak', 'azazel', 'veles'];
const MELEE = ['gilgames', 'herkul', 'kamenko', 'patuljak', 'azazel', 'veles'];

// Junak na (32, 20) koji sam ne napada (da merenja budu cista); slot = indeks magije.
function solo(id, players = [id]) {
  const s = makeSiege({ heroes: players, quiet: true });
  const h = place(s.players.p1, 32, 20);
  for (const x of s.heroes) x.atkT = 1e9;
  return { s, h };
}
const cast = (s, slot, pid = 'p1') => siegeCommand(s, pid, { kind: 'cast', slot });
const aimUp = (s, pid = 'p1') => siegeInput(s, pid, { mx: 0, my: 0, ax: 0, ay: 1 });
const hurt = e => e.maxHp - e.hp;
const slotOf = (id, abId) => content.hero(id).abilities.findIndex(a => a.id === abId);

test('junaci-1: gotovi, klasa po spisku (Kiklop ranged, Veles melee), preobrazaj na postojecem modelu', () => {
  const models = new Set(content.models.map(m => m.id));
  for (const id of IDS) {
    const h = content.hero(id);
    assert.ok(h && !h.draft, id);
    assert.equal(h.class, MELEE.includes(id) ? 'melee' : 'ranged', id);
    assert.equal(h.attack.kind, h.class, id);
    assert.ok(h.passive?.effects?.length, `${id}: pasiva`);
    assert.equal(h.abilities.length, 4, id);
    for (const ab of h.abilities) assert.deepEqual(ab.ranks.map(r => r.level).slice(0, 3), [4, 7, 10], ab.id);
    assert.equal(h.transform.level, 10, id);
    assert.ok(models.has(h.transform.model), `${id}: model ${h.transform.model}`);
    // svaki junak mesa vrste efekata, ne samo stetu u krugu
    const types = new Set();
    const walk = list => list.forEach(e => (types.add(e.type), e.effects && walk(e.effects)));
    h.abilities.forEach(ab => walk(ab.effects));
    assert.ok(types.size >= 5, `${id}: samo ${[...types]}`);
  }
  const k = content.hero('kiklop');
  assert.ok(k.base.hp <= 560 && k.base.armor <= 3 && k.base.range >= 4.5);
  assert.ok(k.attack.projectile && k.attack.splash);
});

test('gilgames: Enkidu mami hordu na sebe, kraljevska aura jaca junaka; pasiva obelezava svaki cetvrti udarac', () => {
  const { s, h } = solo('gilgames');
  const foe = spawn(s, 'drekavac', 32, 28);
  foe.hp = foe.maxHp = 1e5; // prezivi Enkiduov doskok
  run(s, 0.05);
  aimUp(s);
  assert.equal(cast(s, slotOf('gilgames', 'gilgames-enkidu')).ok, true);
  const enkidu = s.summons.find(m => m.taunt);
  assert.ok(enkidu, 'Enkidu je prizvan kao mamac');
  assert.ok(Math.hypot(enkidu.x - 32, enkidu.z - 28) < 2, 'Enkidu je kod gomile');
  run(s, 0.2); // prvi tik aure
  assert.ok(
    h.buffs.some(b => b.stat === 'dmg' && b.v >= 0.2),
    'aura daje stetu',
  );
  run(s, 3);
  assert.ok(hurt(enkidu) > 0, 'horda udara Enkidua');
  assert.equal(h.hp, h.maxHp, 'a ne Gilgamesa');
  assert.ok(foe.hp < foe.maxHp, 'Enkidu uzvraca');

  const p = solo('gilgames');
  const d = dummy(p.s, 32, 21.3);
  p.h.atkT = 0;
  const evs = run(p.s, 6);
  const marks = evs.filter(e => e.e === 'passive' && e.passive === 'gilgames-polubog');
  assert.ok(marks.length >= 1, 'pasiva okinula');
  assert.ok(
    d.statuses.some(x => x.id === 'marked'),
    'meta obelezena',
  );
});

test('herkules: bacena stena je skillshot koji probija dvojicu i odbacuje; dvanaest podviga = 12 udaraca koji ga prate', () => {
  const { s } = solo('herkul');
  const a = dummy(s, 32, 23),
    b = dummy(s, 32, 25),
    c = dummy(s, 32, 27),
    side = dummy(s, 34.5, 20.5);
  run(s, 0.05);
  aimUp(s);
  assert.equal(cast(s, slotOf('herkul', 'herkul-stena')).ok, true);
  assert.equal(hurt(a), 0, 'stena jos leti');
  run(s, 1);
  assert.ok(hurt(a) > 0 && hurt(b) > 0, 'probija prvog');
  assert.equal(hurt(c), 0, 'pierce 1: treci ostaje');
  assert.equal(hurt(side), 0, 'nisan, ne najblizi');
  assert.ok(a.z > 23.5, `odbacen z=${a.z}`);

  const u = solo('herkul');
  for (const z of [21.5, 22.5, 18.5, 17.5]) dummy(u.s, 32, z);
  run(u.s, 0.05);
  assert.equal(cast(u.s, slotOf('herkul', 'herkul-podvizi')).ok, true);
  assert.ok(u.h.shield > 0, 'stit lavlje koze');
  const evs = run(u.s, 2);
  place(u.h, 40, 20); // podvizi idu za njim
  evs.push(...run(u.s, 4));
  const booms = evs.filter(e => e.e === 'boom' && e.kind === 'toljaga-udar');
  assert.equal(booms.length, 12);
  assert.ok(
    booms.slice(-3).every(e => Math.abs(e.x - 40) <= 4.1),
    'poslednji udarci su oko novog mesta',
  );
});

test('kamenko: zid zaustavlja hordu, potres udara tek posle upozorenja i vezuje, izazov vuce hordu na njega', () => {
  const { s, h } = solo('kamenko');
  place(h, 32, 26);
  siegeInput(s, 'p1', { mx: 0, my: 0, ax: 0, ay: -1 });
  assert.equal(cast(s, slotOf('kamenko', 'kamenko-zid')).ok, true);
  const w = s.walls[0];
  assert.ok(w && Math.abs(w.z - 19) < 0.01, 'zid na tacki nisana');
  siegeInput(s, 'p1', { mx: 0, my: 0 });
  const foes = [30, 31.5, 32, 33.5].map(x => spawn(s, 'drekavac', x, 13));
  run(s, 3);
  for (const e of foes) assert.ok(e.z < 19 - 0.4, `prosao kroz kameni zid z=${e.z}`);

  const q = solo('kamenko');
  const d = dummy(q.s, 32, 25);
  run(q.s, 0.05);
  const ev0 = [];
  assert.equal(cast(q.s, slotOf('kamenko', 'kamenko-potres')).ok, true);
  ev0.push(...takeEvents(q.s));
  assert.ok(ev0.some(e => e.e === 'telegraph' && e.t === 0.9));
  run(q.s, 0.6);
  assert.equal(hurt(d), 0, 'pre potresa nema stete');
  run(q.s, 0.5);
  assert.ok(hurt(d) > 0 && d.root, 'potres ranio i vezao');

  const t = solo('kamenko');
  const far = dummy(t.s, 32, 24.5);
  run(t.s, 0.05);
  assert.equal(cast(t.s, slotOf('kamenko', 'kamenko-izazov')).ok, true);
  assert.ok(far.z < 22.6, `dovucen z=${far.z}`);
  assert.ok(hasStatus(far, 'gathered'));
  assert.ok(t.h.shield > 0);
});

test('kiklop: stena je nisanjeni projektil (ne najblizi), udar oko pogotka omamljuje i druge', () => {
  const { s } = solo('kiklop');
  const first = dummy(s, 32, 26),
    next = dummy(s, 33.2, 27),
    side = dummy(s, 34.5, 20.5);
  run(s, 0.05);
  aimUp(s);
  const evs = [];
  assert.equal(cast(s, slotOf('kiklop', 'kiklop-stena')).ok, true);
  evs.push(...takeEvents(s));
  assert.ok(evs.some(e => e.e === 'missile' && e.phase === 'fire' && e.kind === 'stena'));
  assert.equal(hurt(first), 0, 'stena jos leti');
  evs.push(...run(s, 0.45));
  assert.ok(hurt(first) > 0 && first.stun, 'pogodjen i omamljen');
  assert.ok(hurt(next) > 0 && next.stun, 'udar oko pogotka');
  assert.equal(hurt(side), 0);
  assert.ok(evs.some(e => e.e === 'missile' && e.phase === 'hit' && e.target === first.id));
});

test('patuljak: okno se urusava posle 1 s (omama), prasina jos usporava; tunel izbaci patuljka kod gomile', () => {
  const { s } = solo('patuljak');
  const d = dummy(s, 32, 25);
  run(s, 0.05);
  assert.equal(cast(s, slotOf('patuljak', 'patuljak-okno')).ok, true);
  run(s, 0.8);
  assert.equal(hurt(d), 0);
  run(s, 0.3);
  assert.ok(hurt(d) > 0 && d.stun, 'urusavanje');
  run(s, 1.5);
  assert.ok(!d.stun && hasStatus(d, 'slow'), 'prasina usporava posle omame');

  const t = solo('patuljak');
  const e = dummy(t.s, 32, 26);
  run(t.s, 0.05);
  assert.equal(cast(t.s, slotOf('patuljak', 'patuljak-tunel')).ok, true);
  assert.ok(t.h.leap, 'pod zemljom');
  run(t.s, 1);
  assert.ok(Math.hypot(t.h.x - 32, t.h.z - 26) < 1.6, `izronio kod gomile z=${t.h.z}`);
  assert.ok(hurt(e) > 0);
});

test('azazel: krvava zrtva trosi njegov zivot i pretvara ga u stetu; pakt svakog tika trosi zivot, ali ga ne ubija', () => {
  const { s, h } = solo('azazel');
  const d = dummy(s, 32, 24);
  run(s, 0.05);
  const before = h.hp;
  aimUp(s);
  assert.equal(cast(s, slotOf('azazel', 'azazel-zrtva')).ok, true);
  const cost = before * 0.12;
  assert.ok(Math.abs(before - h.hp - cost) < 1, `potrosio ${before - h.hp}`);
  assert.ok(Math.abs(hurt(d) - (cost * 3.5 + 20)) < 1, `steta ${hurt(d)}`);
  assert.ok(hasStatus(d, 'marked'));

  const p = solo('azazel');
  const e = dummy(p.s, 32, 22);
  run(p.s, 0.05);
  const hp0 = p.h.hp;
  assert.equal(cast(p.s, slotOf('azazel', 'azazel-pakt')).ok, true);
  run(p.s, 8.2);
  assert.ok(p.h.hp < hp0 * 0.75, `pakt trosi zivot: ${p.h.hp}/${hp0}`);
  assert.ok(!p.h.dead && p.h.hp >= 1);
  assert.ok(hurt(e) > hp0 - p.h.hp, 'steta veca od potrosenog');

  // pasiva: udarci vracaju zivot
  const q = solo('azazel');
  dummy(q.s, 32, 21.2);
  q.h.hp = q.h.maxHp * 0.5;
  q.h.regen = 0;
  q.h.atkT = 0;
  const evs = run(q.s, 2.5);
  assert.ok(evs.some(x => x.e === 'passive' && x.passive === 'azazel-krv'));
  assert.ok(q.h.hp > q.h.maxHp * 0.5 + 10);
});

test('veles: mocvara kvasi, a Kamenkov potres (zemlja) na mokrom = blato (kombinacija); vrata Navi vracaju pale', () => {
  const { s } = solo('veles', ['veles', 'kamenko']);
  const k = place(s.players.p2, 33, 20);
  const d = dummy(s, 32, 25);
  run(s, 0.05);
  assert.equal(cast(s, slotOf('veles', 'veles-mocvara')).ok, true);
  run(s, 0.3);
  assert.ok(hasStatus(d, 'wet'), 'mokar u mocvari');
  assert.ok(k);
  assert.equal(cast(s, slotOf('kamenko', 'kamenko-potres'), 'p2').ok, true);
  const evs = run(s, 1.1);
  assert.ok(
    evs.some(e => e.e === 'combo' && e.status === 'wet' && e.tag === 'earth' && e.id === d.id),
    'blato',
  );

  const r = solo('veles', ['veles', 'marko']);
  const fallen = r.s.players.p2;
  dummy(r.s, 32, 26);
  kill(r.s, fallen, null);
  assert.ok(fallen.dead);
  run(r.s, 0.05);
  assert.equal(cast(r.s, slotOf('veles', 'veles-nav')).ok, true);
  assert.equal(fallen.dead, false);
  assert.equal(Math.round(fallen.hp), Math.round(fallen.maxHp * 0.4));
});

test('junaci-1: determinizam sa botovima na 10. nivou (isti seed => isto stanje)', () => {
  const play = () => {
    const s = makeSiege({ heroes: IDS, seed: 9 });
    for (const h of s.heroes) while (h.level < 10) giveXp(s, h, xpToNext(s, h.level));
    const bots = createBots(s, Object.keys(s.players));
    const evs = [];
    for (let i = 0; i < 60 * 30; i++) {
      if (i % 6 === 0) botsThink(s, bots);
      siegeTick(s, STEP);
      for (const e of takeEvents(s)) evs.push(e.e);
    }
    return JSON.stringify({
      h: s.heroes.map(h => [h.x, h.z, h.hp, h.cds]),
      e: s.enemies.map(e => [e.id, e.x, e.z, e.hp]),
      z: s.zones.map(z => [z.id, z.x, z.z, z.t]),
      w: (s.walls || []).map(w => [w.id, w.x, w.z, w.t]),
      sm: s.summons.map(m => [m.id, m.x, m.z, m.hp]),
      evs: evs.join(','),
    });
  };
  const a = play();
  assert.ok(a.includes('cast'), 'botovi bacaju magije');
  assert.equal(a, play());
});
