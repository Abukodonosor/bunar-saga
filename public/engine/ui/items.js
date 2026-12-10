// Ciste pomocne funkcije za prikaz predmeta (prodavnica, torba, galerija): kartica predmeta iz sadrzaja, stablo
// recepta sa oznakom delova koje junak vec ima, gde se predmet prodaje i u sta se spaja. Bez DOM-a (testovi u node-u).
// `content` je registar (createRegistry); engine ne zna nijedan konkretan predmet.
import { rarityRank } from './icons.js';

// Sve sto prikaz treba o predmetu; null ako ga nema u sadrzaju.
export function itemCard(content, id) {
  const it = content?.item?.(id);
  if (!it) return null;
  return {
    id: it.id,
    name: it.name ?? it.id,
    desc: it.desc ?? '',
    kind: it.kind,
    rarity: it.rarity ?? 'obican',
    icon: content.icon?.(it.icon) ?? null,
    cost: it.cost ?? 0,
    value: it.value,
    book: !!it.permanent,
    recipe: it.recipe ?? null,
  };
}

// Brojac predmeta u torbi iz pogleda (inventory: [{ id, n } | null]) -> Map(id -> komada).
export function ownedCounts(inventory = []) {
  const m = new Map();
  for (const x of inventory || []) if (x && x.id) m.set(x.id, (m.get(x.id) || 0) + (x.n || 1));
  return m;
}

// Stablo recepta: { id, name, rarity, icon, have, parts: [stablo...] }. `owned` (Map) se trosi redom kao u simulaciji:
// isti deo dva puta trazi dva komada. Deo koji junak ima se ne siri dalje (vec je skupljen). depth cuva od petlji.
export function recipeTree(content, id, owned = new Map(), depth = 0) {
  const card = itemCard(content, id);
  if (!card) return null;
  const left = owned instanceof Map ? owned : new Map();
  const node = { id, name: card.name, rarity: card.rarity, icon: card.icon, cost: card.cost, have: false, parts: [] };
  if (depth > 0 && (left.get(id) || 0) > 0) {
    left.set(id, left.get(id) - 1);
    node.have = true;
    return node;
  }
  if (card.recipe && depth < 4)
    node.parts = card.recipe.map(p => recipeTree(content, p, left, depth + 1)).filter(Boolean);
  return node;
}

// Recepti u koje predmet ulazi kao deo (za „deo za: ...").
export const usedIn = (content, id) => (content?.items ?? []).filter(it => it.recipe?.includes(id)).map(it => it.id);

// Vrste prodavnica (content/shops) koje drze predmet.
export const soldAt = (content, id) => (content?.shops ?? []).filter(sh => sh.items?.includes(id)).map(sh => sh.id);

// Poredak za galeriju: po retkosti pa po ceni.
export const byRarity = (a, b) =>
  rarityRank(a.rarity) - rarityRank(b.rarity) || (a.cost ?? a.value ?? 0) - (b.cost ?? b.value ?? 0);
