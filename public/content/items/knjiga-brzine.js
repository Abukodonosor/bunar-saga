// Knjiga brzine: trajno, bez granice.
export default {
  id: 'knjiga-brzine',
  name: 'Knjiga brzine',
  kind: 'book',
  permanent: true,
  cost: 250,
  costGrowth: 0.1,
  stats: { atkSpeed: 0.05, speed: 0.05 },
  desc: 'Trajno +5% brzine napada i malo brže kretanje. Svaka sledeća je 10% skuplja.',
};
