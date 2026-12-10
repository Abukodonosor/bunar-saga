// Kule-prodavnice (ENGINE 7.1), napici i brza mesta (7.2), recepti (7.5): domacin proverava domet BAS te kule,
// ponudu i zlato; stara mapa sa jednom prodavnicom radi kao pre.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siegeCommand, viewFor } from '../public/engine/sim/siege.js';
import { makeSiege, place, run } from './helpers/world.js';

const shopOf = (s, kind) => s.shops.find(x => x.kind === kind);
const at = (h, sh) => place(h, sh.x, sh.z);

test('kule iz mape: ponuda iz sadrzaja, domet, ponuda kule i zlato se proveravaju', () => {
  const s = makeSiege({ v3: true, quiet: true });
  const h = s.players.p1;
  assert.equal(s.shops.length, 5);
  const oruzje = shopOf(s, 'oruzje'),
    napici = shopOf(s, 'napici');
  h.gold = 5000;
  at(h, oruzje);
  // predmet iz druge kule: nije u ponudi ove
  assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'napitak', shop: oruzje.id }).reason, 'notInStock');
  // kula koja ima predmet, ali je daleko
  assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'napitak', shop: napici.id }).reason, 'farFromShop');
  assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'napitak', shop: 'nema-kule' }).reason, 'unknownShop');
  assert.equal(
    siegeCommand(s, 'p1', { kind: 'buy', item: 'napitak' }).reason,
    'farFromShop',
    'bez shop: nijedna u dometu',
  );
  assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'mac', shop: oruzje.id }).ok, true);
  assert.equal(h.gold, 5000 - 450);
  h.gold = 10;
  assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'mac', shop: oruzje.id }).reason, 'noGold');
  // bez `shop` (stari telefon): bira se kula u dometu koja ima predmet
  h.gold = 1000;
  assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'prsten-brzine' }).ok, true);
});

test('pogled: samo kule u dometu, mini-mapa ima sve kule; daleka kula ne radi iz arene ni za mrtve', () => {
  const s = makeSiege({ v3: true, quiet: true });
  const h = s.players.p1;
  place(h, 30, 46);
  let v = viewFor(s, 'p1');
  assert.deepEqual(v.shops, []);
  assert.equal(v.shop.inReach, false);
  assert.equal(v.minimap.shops.length, 5);
  assert.ok(v.minimap.shops.some(p => p[2] === 'retko' && p[3] === 1));
  const retko = shopOf(s, 'retko');
  at(h, retko);
  v = viewFor(s, 'p1');
  assert.equal(v.shops.length, 1);
  assert.equal(v.shops[0].id, retko.id);
  assert.equal(v.shops[0].far, true);
  assert.deepEqual(
    v.shops[0].items.map(i => i.id),
    retko.items,
  );
  // mrtav: sve kule osim daleke
  h.dead = true;
  v = viewFor(s, 'p1');
  assert.equal(v.shops.length, 4);
  assert.ok(!v.shops.some(x => x.far));
  h.gold = 1e5;
  assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'vilin-venac', shop: retko.id }).reason, 'farFromShop');
});

test('stara mapa (map.shop): jedna prodavnica sa ponudom moda, isto kao pre', () => {
  const s = makeSiege({ quiet: true });
  assert.equal(s.shops.length, 1);
  assert.deepEqual(s.shops[0].items, s.mode.shop.items);
  const h = place(s.players.p1, s.map.shop.x, s.map.shop.z);
  h.gold = 500;
  assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'napitak' }).ok, true);
  const v = viewFor(s, 'p1');
  assert.equal(v.shop.inReach, true);
  assert.equal(v.shops.length, 1);
  assert.deepEqual(v.quick, [0]);
});

test('napici: brza mesta, eliksir skracuje hladjenja, napitak snage pojacava napad', () => {
  const s = makeSiege({ v3: true, quiet: true });
  const h = s.players.p1;
  h.gold = 5000;
  at(h, shopOf(s, 'napici'));
  for (const id of ['eliksir-oporavka', 'napitak-snage', 'napitak', 'napitak'])
    assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: id }).ok, true, id);
  at(h, shopOf(s, 'oruzje'));
  siegeCommand(s, 'p1', { kind: 'buy', item: 'mac' });
  const v = viewFor(s, 'p1');
  assert.deepEqual(v.quick, [0, 1, 2], 'mac nije za brzo dugme; napici se slazu');
  h.cds = [10, 8, 0, 60];
  assert.equal(siegeCommand(s, 'p1', { kind: 'item', slot: 0, act: 'use' }).ok, true);
  assert.deepEqual(h.cds, [5, 4, 0, 30]);
  assert.equal(siegeCommand(s, 'p1', { kind: 'item', slot: 1, act: 'use' }).ok, true);
  assert.ok(h.buffs.some(b => b.stat === 'dmg' && b.v > 0.3));
  run(s, 21);
  assert.ok(!h.buffs.some(b => b.stat === 'dmg'), 'snaga je privremena');
});

test('recepti: delovi + doplata = jaci predmet, bez delova ne moze; recept bez doplate se spoji sam', () => {
  const s = makeSiege({ v3: true, quiet: true });
  const h = s.players.p1;
  h.gold = 10000;
  const oruzje = shopOf(s, 'oruzje');
  at(h, oruzje);
  assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'junacki-mac', shop: oruzje.id }).reason, 'missingParts');
  siegeCommand(s, 'p1', { kind: 'buy', item: 'mac' });
  let offer = viewFor(s, 'p1').shops[0].items.find(i => i.id === 'junacki-mac');
  assert.deepEqual(offer.from, [
    { id: 'mac', have: true },
    { id: 'prsten-brzine', have: false },
  ]);
  assert.equal(offer.canAfford, false, 'nedostaje deo');
  siegeCommand(s, 'p1', { kind: 'buy', item: 'prsten-brzine' });
  offer = viewFor(s, 'p1').shops[0].items.find(i => i.id === 'junacki-mac');
  assert.equal(offer.ready, true);
  const g = h.gold,
    dmg = h.dmg;
  assert.equal(siegeCommand(s, 'p1', { kind: 'buy', item: 'junacki-mac', shop: oruzje.id }).ok, true);
  assert.equal(g - h.gold, 350, 'placa se samo doplata');
  assert.deepEqual(
    h.inv.filter(Boolean).map(x => x.id),
    ['junacki-mac'],
  );
  assert.ok(h.dmg > dmg);
  // vilinske cizme: cizme + amajlija, cost 0 => spoje se same pri kupovini drugog dela
  at(h, shopOf(s, 'oklop'));
  siegeCommand(s, 'p1', { kind: 'buy', item: 'cizme' });
  at(h, shopOf(s, 'knjige'));
  siegeCommand(s, 'p1', { kind: 'buy', item: 'amajlija' });
  assert.ok(h.inv.some(x => x && x.id === 'vilinske-cizme'));
  assert.ok(!h.inv.some(x => x && (x.id === 'cizme' || x.id === 'amajlija')));
  // prodaja recepta vraca pola ukupne vrednosti (delovi + doplata)
  const slot = h.inv.findIndex(x => x && x.id === 'junacki-mac');
  const g2 = h.gold;
  siegeCommand(s, 'p1', { kind: 'item', slot, act: 'sell' });
  assert.equal(h.gold - g2, Math.floor((450 + 500 + 350) * 0.5));
});
