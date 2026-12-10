// Recept bez doplate (cost 0): Cizme brzine + Amajlija se spoje sami cim su oba u torbi.
export default {
  id: 'vilinske-cizme',
  name: 'Vilinske čizme',
  kind: 'item',
  rarity: 'epski',
  icon: 'vilinske-cizme',
  recipe: ['cizme', 'amajlija'],
  cost: 0,
  stats: { speed: 1.2, power: 0.25, cdr: 0.12 },
  desc: '+1,2 brzine, +25% snage magija, 12% brže hlađenje. Čizme brzine i Amajlija se spoje same.',
};
