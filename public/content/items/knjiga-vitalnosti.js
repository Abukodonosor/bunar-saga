// Knjiga vitalnosti: trajno, bez granice.
export default {
  id: 'knjiga-vitalnosti',
  name: 'Knjiga vitalnosti',
  kind: 'book',
  rarity: 'obican',
  icon: 'knjiga-vitalnosti',
  permanent: true,
  cost: 200,
  costGrowth: 0.1,
  stats: { hp: 120, regen: 0.5 },
  desc: 'Trajno +120 života i +0,5 obnove. Svaka sledeća je 10% skuplja.',
};
