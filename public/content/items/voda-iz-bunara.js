// Voda iz bunara: leci tim i bunar.
export default {
  id: 'voda-iz-bunara',
  name: 'Voda iz bunara',
  kind: 'consumable',
  rarity: 'redak',
  icon: 'voda-iz-bunara',
  cost: 150,
  stack: 3,
  use: { cd: 5, consume: true, effects: [{ type: 'heal', shape: 'allies', radius: 6, amount: 150, well: 3 }] },
  desc: 'Prolij kap: leči junake oko sebe za 150 i bunar za 450.',
};
