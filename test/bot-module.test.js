// Mozak bota u engine-u (public/engine/sim/bot.js): plan kupovine iz oblika sadrzaja, izbor junaka za Auto play,
// Auto preuzima junaka igraca (hoda i baca magije bez unosa), svaki pravi unos vraca kontrolu (route.takesControl),
// ulazak usred partije sa prosecnim nivoom i zlatom, povratak kad je daleko.
import test from 'node:test';
import assert from 'node:assert/strict';
import { botPlan, createBots, botsThink, pickBotHeroes, joinMidMatch, THINK_EVERY } from '../public/engine/sim/bot.js';
import { siegeTick, siegeInput } from '../public/engine/sim/siege.js';
import { route, takesControl } from '../public/siege/route.js';
import { makeSiege, spawn, content } from './helpers/world.js';

const rng = seed => () => (seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32;

test('botPlan: izveden iz vrste, statova i cene (bez id-jeva u kodu bota)', () => {
  const plan = botPlan(content);
  assert.equal(plan.potion, 'napitak', 'najjeftiniji potrosni koji leci');
  assert.deepEqual(
    plan.items,
    ['mac', 'srce', 'prsten-brzine', 'amajlija', 'oklop'],
    'dmg, hp, atkSpeed, power, armor',
  );
  assert.deepEqual([...plan.books].sort(), ['knjiga-brzine', 'knjiga-mudrosti', 'knjiga-snage', 'knjiga-vitalnosti']);
  assert.deepEqual(botPlan({ items: [] }), { potion: null, items: [], books: [] });
});

test('pickBotHeroes: razliciti, prvo neuzeti, ponavljanje tek kad se svi potrose', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  const p = pickBotHeroes(ids, new Set(['a', 'b']), 3, rng(3));
  assert.equal(new Set(p).size, 3);
  assert.ok(!p.includes('a') && !p.includes('b'), p.join());
  const all = pickBotHeroes(ids, new Set(), 7, rng(4));
  assert.equal(all.length, 7);
  assert.equal(new Set(all.slice(0, 5)).size, 5);
  assert.notDeepEqual(pickBotHeroes(ids, new Set(), 5, rng(1)), pickBotHeroes(ids, new Set(), 5, rng(2)));
  assert.deepEqual(pickBotHeroes([], new Set(), 3), []);
});

test('Auto: bot vodi junaka bez ikakvog unosa (hoda ka neprijatelju i baca magije); drugi junak stoji', () => {
  const s = makeSiege({ heroes: ['marko', 'perun'], seed: 3, quiet: true });
  const me = s.players.p1,
    other = s.players.p2;
  const x0 = me.x,
    z0 = me.z,
    ox = other.x;
  const e = spawn(s, 'drekavac', me.x + 7, me.z);
  e.hp = e.maxHp = 1e6;
  const bots = createBots(s, ['p1'], { recall: true, push: true });
  for (let i = 0; i < 90; i++) {
    if (i % THINK_EVERY === 0) botsThink(s, bots, { fieldBudget: 2 });
    siegeTick(s, 1 / 30);
  }
  assert.ok(Math.hypot(me.x - x0, me.z - z0) > 1, 'junak se pomerio');
  assert.ok(
    me.cds.some(c => c > 0),
    'bar jedna magija bacena',
  );
  assert.equal(other.x, ox, 'junak bez Auto-a ne radi nista');
});

test('Auto se gasi na pravi unos (palica, nisan, magija, kupovina, predmet), ne na glas, izbor ili nulti in', () => {
  const ctl = m => takesControl(route(m));
  assert.equal(ctl({ k: 'in', mx: 0.5, my: 0, seq: 1 }), true);
  assert.equal(ctl({ k: 'in', mx: 0, my: 0, ax: 1, ay: 0, seq: 2 }), true);
  assert.equal(ctl({ k: 'in', mx: 0, my: 0, seq: 3 }), false, 'pusten palac / ponovno slanje');
  for (const m of [
    { k: 'cast', slot: 0 },
    { k: 'buy', item: 'mac' },
    { k: 'item', slot: 0, act: 'use' },
    { k: 'target', id: 5 },
    { k: 'recall' },
  ])
    assert.equal(ctl(m), true, m.k);
  assert.equal(ctl({ k: 'vote', option: 1 }), false);
  assert.equal(ctl({ k: 'choose', option: 0 }), false);
  assert.deepEqual(route({ k: 'auto', v: true }), { auto: true });
  assert.deepEqual(route({ k: 'auto', v: false }), { auto: false });
  assert.equal(ctl({ k: 'auto', v: true }), false);
});

test('Auto pa preuzimanje: posle praznog unosa junak stoji (bot ga vise ne vodi)', () => {
  const s = makeSiege({ heroes: ['marko'], seed: 5, quiet: true });
  const h = s.players.p1;
  spawn(s, 'drekavac', h.x + 9, h.z).hp = 1e6;
  let bots = createBots(s, ['p1']);
  for (let i = 0; i < 30; i++) (i % THINK_EVERY === 0 && botsThink(s, bots), siegeTick(s, 1 / 30));
  // igrac dodirne palicu: main.js gasi Auto (prazan spisak botova) i nulira unos pre poruke igraca
  bots = createBots(s, []);
  siegeInput(s, 'p1', { mx: 0, my: 0 });
  const x = h.x;
  for (let i = 0; i < 30; i++) (i % THINK_EVERY === 0 && botsThink(s, bots), siegeTick(s, 1 / 30));
  assert.ok(Math.abs(h.x - x) < 0.3, `junak stoji (${x.toFixed(2)} -> ${h.x.toFixed(2)})`);
});

test('joinMidMatch: kod bunara, prosecan nivo i zlato tima, ponude poboljsanja za predjene nivoe', () => {
  const s = makeSiege({ heroes: ['marko', 'perun'], seed: 2, quiet: true });
  Object.assign(s.players.p1, { gold: 1000 });
  Object.assign(s.players.p2, { gold: 3000 });
  s.players.p1.level = 6;
  s.players.p2.level = 10;
  const h = joinMidMatch(s, { id: 'host', heroId: 'vesna', color: '#fff' });
  assert.equal(s.players.host, h);
  assert.equal(s.heroes.length, 3);
  assert.equal(h.level, 8);
  assert.equal(h.gold, 2000);
  assert.equal(h.hp, h.maxHp);
  assert.ok(Math.hypot(h.x - s.well.x, h.z - s.well.z) < s.well.r + 2, 'kod bunara');
  assert.equal(joinMidMatch(s, { id: 'host', heroId: 'marko' }), h, 'isti igrac ne ulazi dvaput');
  siegeTick(s, 0.2); // tickUpgrades: ponude za predjene nivoe
  assert.ok(Array.isArray(h.choices));
});

test('recall: bot daleko od bunara koji krene u kupovinu kanalise povratak i stoji', () => {
  const s = makeSiege({ heroes: ['marko'], seed: 4, quiet: true });
  if (!s.mode.recall) return; // mod bez povratka: nema sta da se proveri
  const h = s.players.p1;
  h.x = s.well.x + 35;
  h.z = s.well.z;
  h.gold = 5000;
  const bots = createBots(s, ['p1'], { recall: true });
  botsThink(s, bots);
  assert.equal(bots[0].mode, 'shop');
  assert.ok(h.recall, 'povratak pokrenut');
  assert.deepEqual([h.input.mx, h.input.my], [0, 0]);
  const off = createBots(s, ['p1']);
  h.recall = null;
  h.recallCd = 0;
  botsThink(s, off);
  assert.equal(h.recall, null, 'bez opcije (testovi balansa) nema povratka');
});
