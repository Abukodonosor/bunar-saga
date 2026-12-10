// Eliksir oporavka: skracuje preostala hladjenja magija (use.refresh), za kratku seriju magija.
export default {
  id: 'eliksir-oporavka',
  name: 'Eliksir oporavka',
  kind: 'consumable',
  rarity: 'redak',
  icon: 'eliksir-oporavka',
  cost: 140,
  stack: 3,
  use: { cd: 25, consume: true, refresh: 0.5 },
  desc: 'Popij: preostala hlađenja svih magija su odmah upola kraća. Slaže se do 3.',
};
