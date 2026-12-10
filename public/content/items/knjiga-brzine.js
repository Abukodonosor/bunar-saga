// Knjiga brzine: trajno, bez granice.
export default {
  id: 'knjiga-brzine',
  name: 'Knjiga brzine',
  kind: 'book',
  permanent: true,
  cost: 200,
  costGrowth: 0.1,
  stats: { atkSpeed: 0.06, speed: 0.05 },
  desc: 'Trajno +6% brzine napada i malo brže kretanje. Svaka sledeća je 10% skuplja.',
};
