// Talent stablo (docs/TALENTI.md): prva magija po izboru, ostale redom sa praga nivoa, poen po nivou, rangovi i
// preobrazaj kao cvorovi, botovi trose poene, a telefon i domacin se slazu oko istog stabla.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siegeCommand, viewFor } from '../public/engine/sim/siege.js';
import { giveXp, xpToNext, recalc, abilityCd } from '../public/engine/sim/heroes.js';
import { abilityFor } from '../public/engine/sim/abilities.js';
import { passiveFor } from '../public/engine/sim/passives.js';
import { whyNot, autoTalents, treeView } from '../public/engine/sim/talents.js';
import { createBots, botsThink, joinMidMatch } from '../public/engine/sim/bot.js';
import { parsePhoneMsg, parseView } from '../public/engine/net/protocol.js';
import { route, takesControl } from '../public/siege/route.js';
import { toPhoneView } from '../public/siege/phone-view.js';
import { branches, firstPicks, nodeState } from '../public/engine/ui/talents.js';
import { makeSiege, run, dummy, content } from './helpers/world.js';

const game = (heroes = ['marko'], o = {}) => makeSiege({ heroes, quiet: true, talents: true, ...o });
const levelTo = (s, h, L) => {
  while (h.level < L) giveXp(s, h, xpToNext(s, h.level));
};
const take = (s, node, pid = 'p1') => siegeCommand(s, pid, { kind: 'talent', node });
const phone = (s, tree = null) =>
  parseView(
    JSON.parse(JSON.stringify(toPhoneView(viewFor(s, 'p1'), { content, phase: 'play', mapW: s.w, mapH: s.h, tree }))),
  );

test('svih 20 junaka ima stablo iste gradje: 4 magije, po 3 ranga, pasiva, dva svoja cvora i preobrazaj', () => {
  const heroes = content.heroes.filter(h => !h.draft);
  assert.equal(heroes.length, 20);
  const own = new Set();
  for (const h of heroes) {
    const t = content.talent(h.id);
    const n = type => t.nodes.filter(x => x.type === type).length;
    assert.deepEqual(
      [n('unlock'), n('rank'), n('power'), n('passive'), n('stats'), n('transform')],
      [4, 12, 4, 1, 2, 1],
      h.id,
    );
    for (const x of t.nodes) assert.ok(x.desc.length > 3 && !/undefined|NaN|null/.test(x.desc), `${h.id} ${x.id}`);
    for (const x of t.nodes) if (x.type === 'stats') own.add(x.id);
  }
  assert.equal(own.size, 40, 'cvorovi statova su svaki za sebe');
});

test('pocetak: nijedna magija, prvi poen otkljucava jednu od tri; ostale redom sa praga nivoa', () => {
  const s = game(),
    h = s.players.p1;
  dummy(s, h.x + 2, h.z);
  for (let i = 0; i < 4; i++) assert.equal(siegeCommand(s, 'p1', { kind: 'cast', slot: i }).reason, 'locked');
  assert.equal(take(s, 'tvrdoglavost').reason, 'needs', 'prvi poen je uvek magija');
  assert.equal(take(s, 'magija-4').reason, 'level', 'ultimate nije za pocetak');
  assert.ok(take(s, 'magija-2').ok, 'igrac bira koju hoce');
  assert.ok(siegeCommand(s, 'p1', { kind: 'cast', slot: 1 }).ok);
  assert.equal(siegeCommand(s, 'p1', { kind: 'cast', slot: 0 }).reason, 'locked');
  assert.equal(take(s, 'magija-1').reason, 'level', 'druga tek od 2. nivoa');
  levelTo(s, h, 2);
  assert.ok(take(s, 'magija-1').ok);
  levelTo(s, h, 3);
  assert.equal(take(s, 'magija-3').reason, 'level', 'treca od 4');
  levelTo(s, h, 4);
  assert.ok(take(s, 'magija-3').ok);
  levelTo(s, h, 6);
  assert.ok(take(s, 'magija-4').ok, 'ultimate od 6');
  assert.ok(viewFor(s, 'p1').hero.abilities.every(a => !a.locked));
});

test('nivo daje tacno jedan poen; bez poena nema cvora; max i needs se postuju', () => {
  const s = game(),
    h = s.players.p1;
  assert.equal(h.tal.points, 1);
  take(s, 'magija-1');
  assert.equal(h.tal.points, 0);
  assert.equal(take(s, 'tvrdoglavost').reason, 'noPoints');
  levelTo(s, h, 12);
  assert.equal(h.tal.points, 11);
  assert.equal(take(s, 'magija-1-rang-2').reason, 'needs');
  assert.equal(take(s, 'nema-ga').reason, 'badNode');
  for (let i = 0; i < 3; i++) assert.ok(take(s, 'tvrdoglavost').ok);
  assert.equal(take(s, 'tvrdoglavost').reason, 'max');
  assert.equal(h.tal.points, 8);
});

test('rang, moc, pasiva i statovi stvarno menjaju brojke; sam nivo ne daje rang ni preobrazaj', () => {
  const s = game(),
    h = s.players.p1,
    ab = h.def.abilities[0];
  take(s, 'magija-1');
  levelTo(s, h, 12);
  assert.equal(abilityFor(h, ab).range, 7, 'nivo ne daje rang');
  assert.equal(h.transformed, false);
  take(s, 'magija-1-rang-1');
  assert.equal(abilityFor(h, ab).range, 8);
  take(s, 'magija-1-rang-2');
  assert.equal(abilityCd(h, ab), 7.5);
  const cd = viewFor(s, 'p1').hero.abilities[0].cdMax;
  take(s, 'magija-1-moc');
  assert.ok(viewFor(s, 'p1').hero.abilities[0].cdMax < cd, 'moc krati hladjenje');
  assert.equal(passiveFor(h).every, 5);
  take(s, 'pasiva-1');
  assert.equal(passiveFor(h).every, 4);
  const hp = h.maxHp;
  take(s, 'tvrdoglavost');
  assert.ok(Math.abs(h.maxHp - hp - 70) < 1e-6);
  recalc(s, h);
  assert.ok(Math.abs(h.maxHp - hp - 70) < 1e-6, 'trajno');
  take(s, 'preobrazaj');
  assert.equal(h.transformed, true);
  assert.equal(h.model, 'marko-t');
  assert.ok(s.events.some(e => e.e === 'transform') && s.events.some(e => e.e === 'talent'));
});

test('ko ne izabere prvu magiju dobija preporucenu posle `first` s; igra za to vreme tece', () => {
  const s = game(['gilgames']);
  run(s, s.mode.talents.first - 1);
  assert.ok(viewFor(s, 'p1').talents.first);
  run(s, 1.2);
  const t = content.talent('gilgames');
  assert.equal(s.players.p1.tal.open[t.first], true);
  assert.equal(s.players.p1.tal.open.filter(Boolean).length, 1);
});

test('botovi potrose sve poene na svakom nivou, za svakog junaka; na 30. su sve magije na punom rangu', () => {
  for (const def of content.heroes.filter(h => !h.draft)) {
    const s = game([def.id]),
      h = s.players.p1,
      bots = createBots(s, ['p1']);
    for (const L of [1, 2, 5, 10, 20, 30]) {
      levelTo(s, h, L);
      botsThink(s, bots);
      const left = h.tal.tree.nodes.filter(n => !whyNot(h, n)).length;
      assert.ok(h.tal.points === 0 || left === 0, `${def.id} nivo ${L}: ${h.tal.points}`);
    }
    assert.deepEqual(h.tal.rank, [3, 3, 3, 3], def.id);
    assert.ok(h.transformed, def.id);
  }
});

test('ulazak usred partije: poena koliko i nivo tima; Auto ih odmah trosi', () => {
  const s = game(['marko', 'perun']);
  for (const h of s.heroes) levelTo(s, h, 9);
  const h = joinMidMatch(s, { id: 'host', heroId: 'vesna', color: '#fff' });
  assert.equal(h.tal.points, 9);
  autoTalents(s, h);
  assert.equal(h.tal.points, 0);
});

test('mod ili partija bez stabla: po starom, sve otkljucano i preobrazaj sam na 10', () => {
  const s = makeSiege({ quiet: true, talents: false }),
    h = s.players.p1;
  assert.equal(h.tal, undefined);
  assert.equal(viewFor(s, 'p1').talents, null);
  assert.equal(take(s, 'magija-1').reason, 'noTalents');
  levelTo(s, h, 10);
  assert.ok(h.transformed);
});

test('telefon: poruka, pogled i tekst stabla; stablo ide samo kad ga domacin prilozi', () => {
  const m = parsePhoneMsg({ k: 'talent', node: 'magija-3' });
  assert.deepEqual(m, { k: 'talent', node: 'magija-3' });
  assert.equal(parsePhoneMsg({ k: 'talent', node: '<x>' }), null);
  assert.deepEqual(route(m).cmd, { kind: 'talent', node: 'magija-3' });
  assert.equal(takesControl(route(m)), false, 'talenat ne gasi Auto');

  const s = game(),
    h = s.players.p1;
  const v = phone(s, treeView(h));
  assert.equal(v.tree.length, h.tal.tree.nodes.length);
  assert.deepEqual(
    firstPicks(v.tree, v.tal).map(x => x.n.slot),
    [0, 1, 2],
  );
  assert.ok(v.abil.every(a => a.lock && !a.on));
  assert.ok(JSON.stringify(v.tree).length < 9000, `${JSON.stringify(v.tree).length} bajtova`);
  assert.equal(phone(s).tree, null);
  const bad = parseView({ k: 'view', tree: [{ id: 'a' }, { id: '<' }], tal: { p: 1e9, got: ['x'], can: 5 } });
  assert.equal(bad.tree, null);
  assert.deepEqual([bad.tal.p, bad.tal.got, bad.tal.can], [99, [0], []]);

  siegeCommand(s, 'p1', route(m).cmd);
  levelTo(s, h, 3);
  const w = phone(s).tal;
  const b = branches(v.tree, w);
  assert.equal(b.length, 5);
  assert.equal(b[2][0].state, 'done');
  assert.equal(
    nodeState(
      v.tree,
      w,
      v.tree.findIndex(n => n.id === 'magija-3-rang-1'),
    ),
    'can',
  );
  assert.equal(
    nodeState(
      v.tree,
      w,
      v.tree.findIndex(n => n.id === 'preobrazaj'),
    ),
    'locked',
  );
});
