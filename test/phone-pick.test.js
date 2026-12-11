// Izbor junaka na telefonu: domacin (pickView) salje svih 20 junaka sa po 4 magije (ikonica i stihija), vrednosti
// za trake, oznaku ko je koga uzeo i tekstove samo kad treba; parseView ih cisti i ogranicava, a pogled ostaje mali.
import test from 'node:test';
import assert from 'node:assert/strict';
import index from '../public/content/index.js';
import { createRegistry } from '../public/engine/content/registry.js';
import { pickView, heroStats, abilityIcon } from '../public/siege/pick-view.js';
import { parseView, PICK_GROUPS, ABILITY_ICONS, ABILITY_ELEMENTS } from '../public/engine/net/protocol.js';
import { randomHero, initials, mergeHeroInfo } from '../public/phone/pick-logic.js';
import { loadPick, savePick } from '../public/phone/prefs.js';

const content = createRegistry(index);
const players = new Map([
  [7, { hero: 'tesla', name: 'Ana' }],
  [9, { hero: 'marko', name: 'Mile' }],
  [11, { hero: null, name: 'Ja' }],
]);
const view = extra => parseView({ k: 'view', phase: 'pick', ...extra });

test('svih 20 junaka, svaki sa 4 magije (poslednja je ultimate) i pasivom, posle parseView', () => {
  const v = view(pickView(content, players, 11, { full: true }));
  assert.equal(v.heroes.length, 20);
  assert.equal(v.heroInfo.length, 20);
  for (const h of v.heroes) {
    assert.ok(h.name && h.role, h.id);
    assert.ok(['melee', 'ranged'].includes(h.cls), h.id);
    assert.ok(PICK_GROUPS.includes(h.group), h.id);
    assert.ok(content.model(h.model), `${h.id}: model ${h.model} postoji`);
  }
  for (const i of v.heroInfo) {
    assert.equal(i.abilities.length, 4, i.id);
    assert.deepEqual(
      i.abilities.map(a => a.ult),
      [false, false, false, true],
    );
    assert.ok(
      i.abilities.every(a => a.name && a.desc.length > 20),
      i.id,
    );
    assert.ok(i.passive?.name && i.passive.desc, i.id);
    for (const a of [i.passive, ...i.abilities]) {
      assert.ok(ABILITY_ICONS.includes(a.icon), `${i.id} ${a.name}: ikonica ${a.icon}`);
      assert.ok(a.el === null || ABILITY_ELEMENTS.includes(a.el), `${i.id} ${a.name}: stihija ${a.el}`);
    }
    const st = i.stats;
    assert.ok(st.hp >= 300 && st.dps > 10 && st.range >= 1 && st.speed >= 3, `${i.id} vrednosti`);
    assert.ok([1, 2, 3].includes(st.diff), i.id);
  }
  // ikonice se razlikuju (nije svaka magija ista slicica)
  assert.ok(new Set(v.heroInfo.flatMap(i => i.abilities.map(a => a.icon))).size >= 10);
  // sve cetiri druzine i obe vrste napada imaju junake (filteri nisu prazni)
  for (const g of PICK_GROUPS)
    assert.ok(
      v.heroes.some(h => h.group === g),
      g,
    );
  for (const c of ['melee', 'ranged'])
    assert.ok(
      v.heroes.some(h => h.cls === c),
      c,
    );
});

test('zauzeti junaci: oznaka sa slotom i imenom drugog igraca, moj izbor nije "zauzet"', () => {
  const v = view(pickView(content, players, 7));
  const by = id => v.heroes.find(h => h.id === id);
  assert.deepEqual([by('marko').takenBy, by('marko').takenName], [2, 'Mile']);
  assert.equal(by('tesla').takenBy, null, 'tesla je moj');
  assert.equal(by('perun').takenBy, null);
});

test('vrednosti i ikonice: iz osnovnih vrednosti i efekata magije', () => {
  const marko = content.hero('marko');
  const st = heroStats(marko);
  assert.equal(st.hp, marko.base.hp);
  assert.equal(st.dps, Math.round((marko.base.dmg / marko.base.atkCd) * 10) / 10);
  assert.equal(st.diff, 1, 'tenk je lak');
  assert.equal(heroStats({ role: 'lukavac', base: {} }).diff, 3);
  assert.equal(heroStats({ role: 'nepoznata', difficulty: 9, base: {} }).diff, 3, 'ograniceno');
  assert.deepEqual(heroStats(null), { hp: 0, dps: 0, range: 0, speed: 0, diff: 2 });
  // juris, skok, prizivanje, projektil stihije, polje, nista posebno
  assert.deepEqual(abilityIcon({ tags: ['heavy'], effects: [{ type: 'dash' }] }), { icon: 'dash', el: 'heavy' });
  assert.equal(abilityIcon({ effects: [{ type: 'leap' }] }).icon, 'leap');
  assert.equal(abilityIcon({ effects: [{ type: 'summon' }, { type: 'buff' }] }).icon, 'summon');
  assert.deepEqual(abilityIcon({ tags: ['lightning'], effects: [{ type: 'missile' }] }), {
    icon: 'storm',
    el: 'lightning',
  });
  assert.equal(abilityIcon({ tags: ['nature'], effects: [{ type: 'missile' }] }).icon, 'missile');
  assert.equal(abilityIcon({ effects: [{ type: 'buff', stat: 'armor' }] }).icon, 'shield');
  assert.equal(abilityIcon({ effects: [{ type: 'zone' }] }).icon, 'zone');
  assert.deepEqual(abilityIcon(null), { icon: 'strike', el: null });
});

test('velicina: lak pogled bez tekstova; pun staje daleko ispod 64 KB', () => {
  const light = JSON.stringify(pickView(content, players, 11));
  const full = JSON.stringify(pickView(content, players, 11, { full: true }));
  assert.ok(!('heroInfo' in pickView(content, players, 11)));
  assert.ok(light.length < 5000, `lak ${light.length}`);
  assert.ok(full.length < 40000, `pun ${full.length}`);
});

test('parseView: lose vrednosti se odbacuju, dugi tekstovi seku, stari domacin radi', () => {
  const v = view({
    heroes: [{ id: 'x', name: 'X', cls: 'laser', group: 'vanzemaljci', model: '../a', takenBy: 99 }],
    heroInfo: [
      { id: 'x', abilities: Array(9).fill({ name: 'a'.repeat(99), desc: 'b'.repeat(999), ult: 1 }) },
      { id: '<script>' },
    ],
  });
  const [h] = v.heroes;
  assert.deepEqual([h.cls, h.group, h.model, h.takenBy], [null, null, null, null]);
  assert.equal(v.heroInfo.length, 1);
  assert.equal(v.heroInfo[0].abilities.length, 4);
  assert.equal(v.heroInfo[0].abilities[0].name.length, 24);
  assert.equal(v.heroInfo[0].abilities[0].desc.length, 260);
  assert.equal(v.heroInfo[0].abilities[0].ult, false);
  assert.equal(v.heroInfo[0].passive, null);
  assert.equal(v.heroInfo[0].abilities[0].icon, null);
  assert.equal(v.heroInfo[0].stats, null, 'stari domacin: bez traka');
  const bad = view({
    heroInfo: [
      {
        id: 'y',
        abilities: [{ name: 'a', desc: 'b', icon: '../x', el: 'plazma' }],
        stats: { hp: 1e9, dps: -5, range: 'daleko', speed: Infinity, diff: 7 },
      },
    ],
  }).heroInfo[0];
  assert.deepEqual([bad.abilities[0].icon, bad.abilities[0].el], [null, null]);
  assert.deepEqual(bad.stats, { hp: 9999, dps: 0, range: 0, speed: 0, diff: 2 });
  const old = view({ heroes: [{ id: 'marko', name: 'Marko', role: 'tenk' }] });
  assert.equal(old.heroes[0].cls, null);
  assert.deepEqual(old.heroInfo, []);
});

test('nasumicno (bez zauzetih), inicijali i pamcenje izbora', () => {
  const hs = view(pickView(content, players, 11)).heroes;
  for (let i = 0; i < 20; i++) {
    const id = randomHero(hs, () => i / 20);
    assert.ok(!['tesla', 'marko'].includes(id), 'zauzete preskace');
  }
  assert.notEqual(
    randomHero(hs, () => 0, hs[2].id),
    hs[2].id,
    'ne vraca isti',
  );
  assert.equal(randomHero([], Math.random), null);
  assert.deepEqual(['Marko Kraljević', 'Perun', '', 'Čovek mravojed'].map(initials), ['MK', 'PE', '?', 'ČM']);
  const cache = mergeHeroInfo(new Map(), [{ id: 'a' }]);
  mergeHeroInfo(cache, [{ id: 'b' }]);
  assert.deepEqual([...cache.keys()], ['a', 'b']);
  const mem = new Map();
  const store = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  assert.equal(loadPick(store), null);
  savePick('tesla', store);
  assert.equal(loadPick(store), 'tesla');
  mem.set('tda.pick', '<bad>');
  assert.equal(loadPick(store), null);
});
