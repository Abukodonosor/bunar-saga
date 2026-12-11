// Junak: nivoi i preobrazaj, zlato, prodavnica, inventar (6 mesta, slaganje, prodaja), knjige, glasanje za zelje.
import test from 'node:test';
import assert from 'node:assert/strict';
import { realSec } from '../public/engine/sim/tempo.js';
import { siegeCommand, viewFor } from '../public/engine/sim/siege.js';
import { giveXp, xpToNext } from '../public/engine/sim/heroes.js';
import { closeVote } from '../public/engine/sim/director.js';
import { kill } from '../public/engine/sim/units.js';
import { makeSiege, run, place, spawn } from './helpers/world.js';

const atShop = s => {
  for (const h of s.heroes) place(h, s.map.shop.x, s.map.shop.z);
};

test('iskustvo podize nivo, statovi rastu po podacima, nivo 30 je kraj', () => {
  const s = makeSiege({ heroes: ['marko'], quiet: true });
  const h = s.players.p1,
    d = h.def;
  assert.equal(h.level, 1);
  giveXp(s, h, xpToNext(s, 1));
  assert.equal(h.level, 2);
  assert.equal(h.maxHp, d.base.hp + d.grow.hp);
  assert.equal(h.hp, h.maxHp, 'novi zivot odmah pun');
  for (let i = 0; i < 200; i++) giveXp(s, h, 1e5);
  assert.equal(h.level, 30);
});

test('preobrazaj na 10. nivou: zastavica, drugi model, mnozioci i pojacane magije', () => {
  const s = makeSiege({ heroes: ['marko'], quiet: true });
  const h = s.players.p1,
    tr = h.def.transform;
  const evs = [];
  while (h.level < 9) giveXp(s, h, xpToNext(s, h.level));
  assert.equal(h.transformed, false);
  const dmg9 = h.dmg;
  giveXp(s, h, xpToNext(s, 9));
  evs.push(...run(s, 0.05));
  assert.equal(h.transformed, true);
  assert.equal(h.model, tr.model);
  assert.ok(evs.some(e => e.e === 'transform' && e.model === 'marko-t'));
  const dmg10 = (h.def.base.dmg + h.def.grow.dmg * 9) * tr.mult.dmg;
  assert.ok(Math.abs(h.dmg - dmg10) < 1e-6 && h.dmg > dmg9);
  // Sarcev juris: rang na 7. nivou (cd 7.5) i krace hladjenje iz upgrades preobrazaja (x0.7)
  const v = viewFor(s, 'p1');
  assert.equal(v.hero.abilities[0].cdMax, Math.round(realSec(7.5 * 0.7) * 10) / 10);
  assert.equal(v.hero.transformed, true);
});

test('zlato: ubica dobija pun iznos, ostali 25%; iskustvo dele junaci u blizini', () => {
  const s = makeSiege({ heroes: ['marko', 'perun', 'vesna'], quiet: true });
  const [a, b, c] = s.heroes;
  place(a, 32, 20);
  place(b, 33, 20);
  place(c, 32, 60); // daleko: zlato da, iskustvo ne
  const g0 = s.heroes.map(h => h.gold);
  const e = spawn(s, 'vukodlak', 32, 21);
  kill(s, e, a);
  assert.equal(a.gold - g0[0], e.gold);
  assert.equal(b.gold - g0[1], e.gold * 0.25);
  assert.equal(c.gold - g0[2], e.gold * 0.25);
  assert.equal(a.xp, e.xp * 0.7);
  assert.equal(b.xp, e.xp * 0.7);
  assert.equal(c.xp, 0);
  assert.equal(s.kills, 1);
  assert.equal(a.kills, 1);
});

test('prodavnica: samo u dometu, zlato se oduzima, 6 mesta, potrosni se slazu', () => {
  const s = makeSiege({ heroes: ['marko'], quiet: true });
  const h = place(s.players.p1, 32, 10);
  h.gold = 10000;
  assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'mac' }).reason, 'farFromShop');
  assert.equal(viewFor(s, 'p1').shop.inReach, false);
  atShop(s);
  assert.equal(viewFor(s, 'p1').shop.inReach, true);
  const dmg0 = h.dmg;
  assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'mac' }).ok, true);
  assert.equal(h.gold, 10000 - 450);
  assert.equal(h.dmg, dmg0 + 18);
  for (let i = 0; i < 5; i++) assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'napitak' }).ok, true);
  assert.deepEqual(h.inv[1], { id: 'napitak', n: 5, cd: 0 }, 'napici u jednom mestu');
  siegeCommand(s, 'p1', { kind: 'buy', item: 'napitak' }); // 6. ide u novo mesto (stack 5)
  for (const id of ['srce', 'oklop', 'cizme']) siegeCommand(s, 'p1', { kind: 'buy', item: id });
  assert.equal(h.inv.filter(Boolean).length, 6);
  assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'prsten-brzine' }).reason, 'full');
  h.gold = 10;
  assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'napitak' }).reason, 'noGold');
  assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'krilo-rode' }).reason, 'unknownItem', 'retko se ne kupuje');
});

test('inventar: korisceni napitak leci i trosi se; prodaja vraca pola cene; pogled pokazuje opis i vrednost', () => {
  const s = makeSiege({ heroes: ['marko'], quiet: true });
  const h = s.players.p1;
  atShop(s);
  h.gold = 1000;
  siegeCommand(s, 'p1', { kind: 'buy', item: 'napitak' });
  siegeCommand(s, 'p1', { kind: 'buy', item: 'napitak' });
  siegeCommand(s, 'p1', { kind: 'buy', item: 'mac' });
  h.hp = 100;
  assert.equal(siegeCommand(s, 'p1', { kind: 'item', slot: 0, act: 'use' }).ok, true);
  assert.equal(Math.round(h.hp), Math.round(100 + 250 + 0.15 * h.maxHp));
  assert.equal(h.inv[0].n, 1);
  assert.equal(siegeCommand(s, 'p1', { kind: 'item', slot: 0, act: 'use' }).reason, 'cooldown');
  const v = viewFor(s, 'p1');
  assert.equal(v.inventory[1].id, 'mac');
  assert.equal(v.inventory[1].sell, 225);
  assert.ok(v.inventory[1].desc.length > 5);
  assert.equal(v.inventory[1].usable, false);
  const g = h.gold;
  assert.equal(siegeCommand(s, 'p1', { kind: 'item', slot: 1, act: 'sell' }).ok, true);
  assert.equal(h.gold, g + 225);
  assert.equal(h.inv[1], null);
  assert.equal(siegeCommand(s, 'p1', { kind: 'item', slot: 1, act: 'sell' }).reason, 'empty');
  assert.equal(siegeCommand(s, 'p1', { kind: 'item', slot: 5, act: 'use' }).reason, 'empty');
});

test('knjige: trajni statovi bez granice, ne zauzimaju mesto, cena raste 10% po kupovini', () => {
  const s = makeSiege({ heroes: ['perun'], quiet: true });
  const h = s.players.p1;
  atShop(s);
  h.gold = 1e6;
  const dmg0 = h.dmg,
    power0 = h.power;
  const costs = [];
  for (let i = 0; i < 25; i++) {
    costs.push(viewFor(s, 'p1').shop.items.find(x => x.id === 'knjiga-snage').cost);
    assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'knjiga-snage' }).ok, true);
  }
  const book = s.content.item('knjiga-snage');
  assert.equal(h.books['knjiga-snage'], 25);
  assert.equal(h.dmg, dmg0 + 25 * book.stats.dmg);
  assert.equal(costs[0], book.cost);
  assert.equal(costs[1], Math.round(book.cost * 1.1));
  assert.equal(costs[10], book.cost * 2);
  assert.equal(h.inv.filter(Boolean).length, 0);
  siegeCommand(s, 'p1', { kind: 'buy', item: 'knjiga-mudrosti' });
  assert.ok(Math.abs(h.power - (power0 + s.content.item('knjiga-mudrosti').stats.power)) < 1e-9);
  // knjige ostaju i posle smrti
  kill(s, h, null);
  assert.equal(h.books['knjiga-snage'], 25);
});

test('smrt i ponovno radjanje kod bunara posle 3 s + 0,5 s po nivou', () => {
  const s = makeSiege({ heroes: ['marko'], quiet: true });
  const h = place(s.players.p1, 32, 10);
  h.level = 4;
  kill(s, h, null);
  assert.equal(h.dead, true);
  assert.equal(h.anim, 'death');
  assert.equal(siegeCommand(s, 'p1', { kind: 'cast', slot: 1 }).reason, 'dead');
  run(s, 4.9);
  assert.equal(h.dead, true);
  run(s, 0.2);
  assert.equal(h.dead, false);
  assert.ok(Math.hypot(h.x - s.well.x, h.z - s.well.z) < 4);
  assert.equal(h.hp, h.maxHp);
});

test('zelje: bunar nudi 3, glasa se 15 s (igre), vecina pobedjuje, pojacanje je trajno za ceo tim', () => {
  const s = makeSiege({ heroes: ['marko', 'perun', 'vesna'], quiet: true });
  s.dir.wishT = 0.01;
  const ev = run(s, 0.1);
  assert.ok(ev.some(e => e.e === 'event' && e.kind === 'vote'));
  const v = viewFor(s, 'p1').vote;
  assert.equal(v.options.length, 3);
  assert.ok(v.t > realSec(14));
  const pick = s.vote.options[2];
  assert.equal(siegeCommand(s, 'p1', { kind: 'vote', option: 2 }).ok, true);
  assert.equal(siegeCommand(s, 'p2', { kind: 'vote', option: pick }).ok, true);
  assert.equal(siegeCommand(s, 'p3', { kind: 'vote', option: 0 }).ok, true);
  assert.equal(siegeCommand(s, 'p3', { kind: 'vote', option: 7 }).reason, 'badOption');
  assert.equal(viewFor(s, 'p1').vote.mine, 2);
  const before = s.heroes.map(h => ({ dmg: h.dmg, hp: h.maxHp }));
  const wellMax = s.well.maxHp;
  run(s, 15.1);
  assert.equal(s.vote, null);
  assert.deepEqual(s.wishes, [pick]);
  const w = s.mode.wishes.pool.find(x => x.id === pick);
  if (w.stats?.dmg) s.heroes.forEach((h, i) => assert.ok(Math.abs(h.dmg - before[i].dmg * (1 + w.stats.dmg)) < 1e-6));
  if (w.well) assert.equal(s.well.maxHp, wellMax + w.well.maxHp);
  assert.equal(siegeCommand(s, 'p1', { kind: 'vote', option: 0 }).reason, 'noVote');
});

test('zelje: nereseno odlucuje seed RNG (isti seed = ista odluka)', () => {
  const pickWith = seed => {
    const s = makeSiege({ heroes: ['marko', 'perun'], quiet: true, seed });
    s.dir.wishT = 0.01;
    run(s, 0.1);
    siegeCommand(s, 'p1', { kind: 'vote', option: 0 });
    siegeCommand(s, 'p2', { kind: 'vote', option: 1 });
    const opts = [...s.vote.options];
    closeVote(s);
    assert.ok(s.wishes[0] === opts[0] || s.wishes[0] === opts[1]);
    return s.wishes[0];
  };
  assert.equal(pickWith(5), pickWith(5));
});
