// Recept: Cizme brzine + Sarceva potkovica + doplata = Sarcev trk.
export default {
  id: 'sarcev-trk',
  name: 'Šarčev trk',
  kind: 'item',
  rarity: 'epski',
  icon: 'sarcev-trk',
  recipe: ['cizme', 'sarceva-potkovica'],
  cost: 250,
  stats: { speed: 1.5, armor: 5, hp: 200, atkSpeed: 0.1 },
  desc: '+1,5 brzine, +5 oklopa, +200 života i +10% brzine napada. Spoji Čizme brzine i Šarčevu potkovicu uz doplatu.',
};
