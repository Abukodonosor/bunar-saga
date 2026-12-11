// Talent stablo za prikaz (telefon i racunar): spaja tekst stabla (stize jednom) i stanje iz pogleda. CISTO.
// tree: [{ id, branch, type, slot, max, name, desc, icon?, el? }], tal: { p, got: [], can: [], need: [], first, left }
export const BRANCHES = 5;

// stanje cvora: 'done' (uzet do kraja) | 'can' (moze odmah) | 'part' (uzet, moze jos) | 'locked'
export function nodeState(tree, tal, i) {
  const got = tal.got[i] ?? 0;
  if (got >= tree[i].max) return 'done';
  if (tal.can.includes(i)) return 'can';
  return got ? 'part' : 'locked';
}

// grane 0-3 su magije (red: otkljucaj, I, II, III, Moc), 4 je junak; { i } je redni broj cvora u stablu
export function branches(tree, tal) {
  const out = Array.from({ length: BRANCHES }, () => []);
  tree.forEach((n, i) =>
    out[n.branch]?.push({ i, n, got: tal.got[i] ?? 0, need: tal.need[i] ?? 1, state: nodeState(tree, tal, i) }),
  );
  return out;
}

// kratka oznaka na cvoru: rang I/II/III, Moc, ime magije
export function nodeLabel(n) {
  if (n.type === 'rank') return n.name.split(' ').at(-1);
  if (n.type === 'transform') return '★';
  return n.name;
}

// tri magije izmedju kojih se bira prva
export const firstPicks = (tree, tal) =>
  tal?.first ? tree.map((n, i) => ({ n, i })).filter(({ n, i }) => n.type === 'unlock' && tal.can.includes(i)) : [];
