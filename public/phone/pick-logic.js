// Ciste pomocne funkcije ekrana izbora junaka (testiraju se u node-u): filteri, nasumican izbor, inicijali i
// spajanje tekstova magija koji stizu jednom (view.heroInfo) sa lakim spiskom koji stize u svakom pogledu.

// filter: group = druzina ili 'all', cls = 'melee' | 'ranged' | 'all'; junak bez podatka prolazi samo 'all'
export const filterHeroes = (heroes, { group = 'all', cls = 'all' } = {}) =>
  (heroes ?? []).filter(h => (group === 'all' || h.group === group) && (cls === 'all' || h.cls === cls));

// nasumicno medju vidljivim (posle filtera) koje niko drugi nije uzeo; bez slobodnih - medju svima; rnd() u [0, 1)
export function randomHero(heroes, rnd = Math.random, current = null) {
  const pool = (heroes ?? []).filter(h => h.takenBy === null || h.takenBy === undefined);
  const from = (pool.length ? pool : (heroes ?? [])).filter(h => h.id !== current);
  const list = from.length ? from : (heroes ?? []);
  return list.length ? list[Math.min(list.length - 1, Math.floor(rnd() * list.length))].id : null;
}

// "Marko Kraljevic" -> "MK", "Perun" -> "PE" (dok portret ne stigne)
export function initials(name) {
  const w = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!w.length) return '?';
  return (w.length > 1 ? w[0][0] + w.at(-1)[0] : w[0].slice(0, 2)).toUpperCase();
}

// tekstovi magija po id-u: novi heroInfo dopunjuje ono sto je telefon vec dobio (Map se menja na mestu)
export function mergeHeroInfo(cache, heroInfo) {
  for (const i of heroInfo ?? []) cache.set(i.id, i);
  return cache;
}
