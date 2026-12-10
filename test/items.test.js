// Predmeti kao podatak: dovoljno ih je, svaki ima retkost, ikonicu i citljiv opis sa brojkama, recepti su dostizni
// kroz prodavnice (ili delove sa bosa) i jaci od zbira delova, a pomocnici za prikaz grade stablo recepta.
import test from 'node:test';
import assert from 'node:assert/strict';
import index from '../public/content/index.js';
import { createRegistry } from '../public/engine/content/registry.js';
import { validate } from '../public/engine/content/schema.js';
import { RARITIES } from '../public/engine/ui/icons.js';
import { itemCard, recipeTree, ownedCounts, usedIn, soldAt, byRarity } from '../public/engine/ui/items.js';

const reg = createRegistry(index);

test('predmeti: najmanje 25, svaki ima retkost, postojecu ikonicu i opis sa brojkama', () => {
  assert.ok(reg.items.length >= 25, `samo ${reg.items.length}`);
  for (const it of reg.items) {
    assert.ok(RARITIES.includes(it.rarity), `${it.id}: rarity`);
    assert.ok(reg.icon(it.icon), `${it.id}: ikonica ${it.icon}`);
    assert.ok(it.desc.length > 15 && /\d/.test(it.desc), `${it.id}: opis mora reci tacno sta daje`);
  }
  // svaka retkost postoji, i svaka vrsta (oruzje, oklop, knjige, napici, retki sa bosa)
  for (const r of RARITIES)
    assert.ok(
      reg.items.some(it => it.rarity === r),
      r,
    );
  for (const k of ['item', 'consumable', 'book', 'rare'])
    assert.ok(
      reg.items.some(it => it.kind === k),
      k,
    );
});

test('prodavnice: svaki predmet koji nije retki se negde prodaje; retki samo sa bosa i dogadjaja', () => {
  for (const it of reg.items) {
    const at = soldAt(reg, it.id);
    if (it.kind === 'rare') assert.deepEqual(at, [], `${it.id} ne sme u prodavnicu`);
    else assert.ok(at.length > 0, `${it.id} se ne prodaje nigde`);
  }
});

// dostizan = prodaje se, ili je retki sa bosa/dogadjaja, ili je recept (u prodavnici ili besplatan) od dostiznih delova
function reachable(id, seen = new Set()) {
  if (seen.has(id)) return false;
  seen.add(id);
  const it = reg.item(id);
  if (!it) return false;
  if (it.kind === 'rare') {
    const fromBoss = reg.bosses.some(b => b.drops?.includes(id));
    const fromEvent = reg.modes.some(m => (m.events ?? []).some(ev => ev.reward?.item === id));
    return fromBoss || fromEvent;
  }
  if (it.recipe) {
    const buyable = !(it.cost > 0) || soldAt(reg, id).length > 0;
    return buyable && it.recipe.every(p => reachable(p, new Set(seen)));
  }
  return soldAt(reg, id).length > 0;
}

test('recepti: najmanje 6, delovi postoje, dostizni su i daju bar zbir statova delova', () => {
  const recipes = reg.items.filter(it => it.recipe);
  assert.ok(recipes.length >= 6, `samo ${recipes.length} recepata`);
  assert.ok(
    recipes.some(it => it.recipe.length >= 3),
    'bar jedan recept od tri dela',
  );
  assert.ok(
    recipes.some(it => it.recipe.some(p => reg.item(p)?.recipe)),
    'bar jedan recept drugog reda (deo je i sam recept)',
  );
  for (const it of recipes) {
    for (const p of it.recipe) assert.ok(reg.item(p), `${it.id}: deo ${p}`);
    assert.ok(reachable(it.id), `${it.id} nije dostizan kroz prodavnice`);
    const sum = {};
    for (const p of it.recipe) for (const [k, v] of Object.entries(reg.item(p).stats ?? {})) sum[k] = (sum[k] ?? 0) + v;
    for (const [k, v] of Object.entries(sum))
      assert.ok((it.stats?.[k] ?? 0) >= v - 1e-9, `${it.id}: ${k} ${it.stats?.[k]} < zbir delova ${v}`);
  }
});

test('validator: predmet bez retkosti ili sa nepostojecom ikonicom je greska', () => {
  const bad = {
    ...index,
    items: [
      ...index.items,
      { id: 'bez-retkosti', name: 'X', kind: 'item', cost: 10, icon: 'mac', desc: '+1 štete.' },
      { id: 'bez-ikonice', name: 'Y', kind: 'item', cost: 10, rarity: 'epski', icon: 'nema-je', desc: '+1 štete.' },
    ],
  };
  const errs = validate(bad).join('\n');
  assert.match(errs, /items\/bez-retkosti: rarity mora biti/);
  assert.match(errs, /items\/bez-ikonice: ikonica ne postoji: nema-je/);
});

test('prikaz: kartica, stablo recepta sa delovima u torbi, u sta se spaja', () => {
  const recipe = reg.items.find(it => it.recipe?.some(p => reg.item(p)?.recipe));
  const card = itemCard(reg, recipe.id);
  assert.equal(card.name, recipe.name);
  assert.ok(card.icon && card.icon.rows.length === 16);
  // bez delova: celo stablo do listova, nista nije skupljeno
  const empty = recipeTree(reg, recipe.id);
  assert.equal(empty.parts.length, recipe.recipe.length);
  assert.ok(empty.parts.every(p => !p.have));
  const inner = empty.parts.find(p => p.parts.length);
  assert.ok(inner, 'deo-recept se siri');
  // sa delom-receptom u torbi: taj deo je oznacen i ne siri se
  const owned = ownedCounts([{ id: inner.id, n: 1 }, null]);
  const tree = recipeTree(reg, recipe.id, owned);
  const got = tree.parts.find(p => p.id === inner.id);
  assert.equal(got.have, true);
  assert.equal(got.parts.length, 0);
  assert.ok(usedIn(reg, inner.id).includes(recipe.id));
  assert.equal(itemCard(reg, 'nema-takvog'), null);
  // isti deo dva puta trazi dva komada
  const twice = { item: id => (id === 'a' ? { id: 'a', recipe: ['b', 'b'] } : { id }), icon: () => null };
  const t2 = recipeTree(twice, 'a', ownedCounts([{ id: 'b', n: 1 }]));
  assert.deepEqual(
    t2.parts.map(p => p.have),
    [true, false],
  );
  const sorted = [...reg.items].sort(byRarity);
  assert.equal(sorted[0].rarity, 'obican');
  assert.equal(sorted.at(-1).rarity, 'legendarni');
});
