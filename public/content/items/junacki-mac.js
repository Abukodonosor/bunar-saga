// Recept: Mac + Prsten brzine + doplata = Junacki mac.
export default {
  id: 'junacki-mac',
  name: 'Junački mač',
  kind: 'item',
  rarity: 'epski',
  icon: 'junacki-mac',
  recipe: ['mac', 'prsten-brzine'],
  cost: 350, // doplata; delovi se trose
  stats: { dmg: 45, atkSpeed: 0.35 },
  desc: '+45 štete i +35% brzine napada. Spoji Mač i Prsten brzine uz doplatu.',
};
