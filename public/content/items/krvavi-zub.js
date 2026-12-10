// Recept: Vampirski zub + Mac + doplata = Krvavi zub.
export default {
  id: 'krvavi-zub',
  name: 'Krvavi zub',
  kind: 'item',
  rarity: 'epski',
  icon: 'krvavi-zub',
  recipe: ['zub-vampira', 'mac'],
  cost: 400,
  stats: { dmg: 40, lifesteal: 0.22 },
  desc: '+40 štete; svaki udarac vraća 22% štete kao život. Spoji Vampirski zub i Mač uz doplatu.',
};
