// Registar sadrzaja: od indeksa (public/content/index.js) pravi pretragu po id-u. Engine dobija registar kao
// podatak i nikad ne uvozi sadrzaj po imenu.
export const KINDS = [
  'heroes',
  'monsters',
  'bosses',
  'items',
  'maps',
  'modes',
  'levels',
  'talents',
  'models',
  'shops',
  'upgrades',
  'icons',
];

export function createRegistry(index = {}) {
  const lists = {},
    byId = {};
  for (const k of KINDS) {
    lists[k] = Array.isArray(index[k]) ? index[k].filter(x => x && typeof x === 'object') : [];
    byId[k] = new Map();
    // prvi sa istim id-em pobedjuje; duplikate prijavljuje validate()
    for (const x of lists[k]) if (typeof x.id === 'string' && !byId[k].has(x.id)) byId[k].set(x.id, x);
  }
  const get = (kind, id) => byId[kind]?.get(id) || null;
  return {
    ...lists,
    get,
    has: (kind, id) => !!byId[kind]?.has(id),
    hero: id => get('heroes', id),
    monster: id => get('monsters', id),
    boss: id => get('bosses', id),
    // cudoviste ili boss (talasi, prizivanje, pratioci bosa koriste isti mehanizam)
    unit: id => get('monsters', id) || get('bosses', id),
    item: id => get('items', id),
    map: id => get('maps', id),
    mode: id => get('modes', id),
    // talent stablo junaka (isti id)
    talent: heroId => get('talents', heroId),
    // tezina po broju (1 = referenca); nepoznat broj = prva
    level: n => lists.levels.find(L => L.n === n) || lists.levels[0] || null,
    model: id => get('models', id),
    // vrsta prodavnice (kula na mapi) i poboljsanje koje se nudi na nivou
    shop: id => get('shops', id),
    upgrade: id => get('upgrades', id),
    // pixel ikonica (predmeti; engine/ui/icons.js je crta)
    icon: id => get('icons', id),
  };
}
