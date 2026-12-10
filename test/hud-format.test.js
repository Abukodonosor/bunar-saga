// Ciste pomocne funkcije HUD-a i logika izbora junaka u lobiju (duh oko fontane).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clock,
  compact,
  pct,
  displayNames,
  heroClass,
  rosterOrder,
  cdFrac,
  cdText,
  abilityMark,
  abilityTone,
  shopsOf,
  quickSlots,
  cycle,
  DIFFICULTIES,
} from '../public/siege/ui-format.js';
import { heroRing, createLobbyPick } from '../public/siege/lobby-pick.js';
import contentIndex from '../public/content/index.js';
import { createRegistry } from '../public/engine/content/registry.js';

const content = createRegistry(contentIndex);

test('brojevi i vreme za TV', () => {
  assert.equal(clock(0), '0:00');
  assert.equal(clock(65.9), '1:05');
  assert.equal(clock(-3), '0:00');
  assert.equal(compact(950), '950');
  assert.equal(compact(1234), '1.2k');
  assert.equal(compact(2000), '2k');
  assert.equal(compact(25300), '25k');
  assert.equal(compact(1250000), '1.2M');
  assert.equal(compact(NaN), '0');
  assert.equal(pct(50, 200), 25);
  assert.equal(pct(-5, 100), 0);
  assert.equal(pct(300, 100), 100);
  assert.equal(pct(1, 0), 0);
});

test('ime igraca i junaka bez dupliranja ("Perun · Perun")', () => {
  assert.deepEqual(displayNames('', 'Perun'), { main: 'Perun', sub: '' });
  assert.deepEqual(displayNames('  ', 'Perun'), { main: 'Perun', sub: '' });
  assert.deepEqual(displayNames('perun', 'Perun'), { main: 'Perun', sub: '' });
  assert.deepEqual(displayNames('Ana', 'Vesna'), { main: 'Ana', sub: 'Vesna' });
  assert.deepEqual(displayNames(undefined, 'Tesla'), { main: 'Tesla', sub: '' });
});

test('melee/range i redosled junaka (gotovi prvi)', () => {
  assert.equal(heroClass({ class: 'melee', attack: { kind: 'ranged' } }), 'melee');
  assert.equal(heroClass({ attack: { kind: 'melee' } }), 'melee');
  assert.equal(heroClass({ attack: { kind: 'ranged' } }), 'ranged');
  assert.equal(heroClass(content.hero('marko')), 'melee');
  assert.equal(heroClass(content.hero('perun')), 'ranged');
  const order = rosterOrder(content.heroes);
  assert.equal(order.length, content.heroes.length);
  // pravilo vazi i kad u sadrzaju vise nema nacrta: proverava se na vestackom spisku
  const mixed = rosterOrder([{ id: 'a', draft: true }, { id: 'b' }, { id: 'c', draft: true }, { id: 'd' }]);
  const firstDraft = mixed.findIndex(h => h.draft);
  assert.ok(firstDraft > 0 && mixed.slice(firstDraft).every(h => h.draft));
  assert.ok(order.every((h, i) => !h.draft || order.slice(i).every(x => x.draft)));
});

test('hladjenja i ikonice magija', () => {
  assert.equal(cdFrac(0, 10), 0);
  assert.equal(cdFrac(5, 10), 0.5);
  assert.equal(cdFrac(12, 10), 1);
  assert.equal(cdFrac(3, 0), 0);
  assert.equal(cdText(0), '');
  assert.equal(cdText(3.21), '3.3');
  assert.equal(cdText(12.2), '13');
  assert.equal(abilityMark('Udar groma'), 'UG');
  assert.equal(abilityMark('Oluja'), 'OL');
  assert.equal(abilityMark('Šargija'), 'ŠA');
  assert.equal(abilityMark(''), '?');
  assert.equal(abilityTone(['aoe', 'lightning']), 'storm');
  assert.equal(abilityTone(['nature']), 'nature');
  assert.equal(abilityTone([]), 'steel');
});

test('prodavnice iz pogleda (stari i novi oblik), brza mesta, kruzni izbor', () => {
  assert.deepEqual(shopsOf(null), []);
  const old = shopsOf({ shop: { inReach: true, items: [{ id: 'mac', kind: 'item', cost: 5 }] } });
  assert.equal(old.length, 1);
  assert.equal(old[0].near, true);
  assert.equal(old[0].items[0].book, false);
  const v2 = shopsOf({ shops: [{ id: 's1', kind: 'knjige', name: 'Knjige', items: [{ id: 'k', book: true }] }] });
  assert.equal(v2[0].id, 's1');
  assert.equal(v2[0].near, true);
  assert.equal(v2[0].items[0].book, true);
  assert.deepEqual(quickSlots({ quick: [3, 1, 2] }), [3, 1]);
  assert.deepEqual(quickSlots({ inventory: [null, { usable: true }, { usable: false }, { usable: true }] }), [1, 3]);
  assert.equal(cycle(DIFFICULTIES, 'extreme'), 'easy');
  assert.equal(cycle(DIFFICULTIES, 'easy', -1), 'extreme');
  assert.equal(cycle(DIFFICULTIES, 'nepoznato'), 'easy');
});

const C = { x: 0, z: 0 };
const heroes = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd', draft: true }];

test('krug junaka: svi na poluprecniku, prvi napred, prazan luk napred', () => {
  const ring = heroRing(heroes, C, 5);
  for (const s of ring) assert.ok(Math.abs(Math.hypot(s.x, s.z) - 5) < 1e-9);
  assert.ok(ring[0].z > 4.99, 'prvi junak stoji napred (+z, ka kameri)');
  assert.equal(ring[3].draft, true);
  const gap = 0.5,
    withGap = heroRing(heroes, C, 5, gap);
  for (const s of withGap) {
    const off = Math.abs(Math.atan2(s.x, s.z)); // ugao od pravca napred
    assert.ok(off >= gap - 1e-9, `${s.id} nije u praznom luku`);
  }
  // prva dva stoje sa dve strane praznog luka
  assert.ok(withGap[0].x * withGap[1].x < 0);
});

test('duh se krece, ne izlazi sa trga i ne ulazi u fontanu', () => {
  const lp = createLobbyPick({ center: C, plaza: 6, inner: 2, slots: heroRing(heroes, C, 5), speed: 4 });
  const a = lp.join('p1');
  assert.ok(Math.hypot(a.x, a.z) >= 2 && Math.hypot(a.x, a.z) <= 6);
  assert.equal(lp.join('p1'), a, 'ponovni ulazak ne pravi novog duha');
  lp.input('p1', { mx: 0, my: 5 }); // predugacak vektor se skrati na 1
  lp.step(10);
  assert.ok(Math.abs(Math.hypot(a.x, a.z) - 6) < 1e-9, 'zaustavljen na ivici trga');
  lp.input('p1', { mx: 0, my: -1 });
  for (let i = 0; i < 100; i++) lp.step(0.05);
  assert.ok(Math.hypot(a.x, a.z) >= 2 - 1e-9, 'ne ulazi u fontanu');
  lp.input('nepostoji', { mx: 1 }); // bez greske
  lp.leave('p1');
  assert.equal(lp.avatars.size, 0);
});

test('izbor stajanjem pored junaka: posle ~1 s, ne za nacrt, ne ponovo isti, prekid kad se udalji', () => {
  const slots = heroRing(heroes, C, 5),
    lp = createLobbyPick({ center: C, plaza: 7, inner: 2, slots, pickR: 1.2, dwell: 1 });
  const a = lp.join('p1'),
    at = id => slots.find(s => s.id === id);
  const stand = id => ((a.x = at(id).x * 0.85), (a.z = at(id).z * 0.85));
  let cur = 'a';
  const current = () => cur;
  stand('b');
  assert.deepEqual(lp.step(0.5, current), []);
  assert.ok(Math.abs(lp.progress('p1') - 0.5) < 1e-9);
  stand('c'); // presao kod drugog junaka: brojanje krece iz pocetka
  assert.deepEqual(lp.step(0.6, current), []);
  assert.ok(Math.abs(lp.progress('p1') - 0.6) < 1e-9);
  assert.deepEqual(lp.step(0.5, current), [{ id: 'p1', hero: 'c' }]);
  cur = 'c';
  assert.deepEqual(lp.step(2, current), [], 'vec izabran junak se ne bira ponovo');
  assert.equal(lp.progress('p1'), 0);
  stand('d'); // nacrt ("uskoro") se ne moze izabrati
  assert.deepEqual(lp.step(3, current), []);
  a.x = 0;
  a.z = 2.5; // daleko od svih
  assert.deepEqual(lp.step(3, current), []);
  assert.equal(lp.progress('p1'), 0);
});
