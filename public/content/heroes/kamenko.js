// Nacrt junaka (draft): statovi i model su konacni, magije su privremene dok ne dodju na red.
export default {
  id: 'kamenko',
  name: 'Kamenko',
  group: 'predanja',
  role: 'tenk',
  model: 'kamenko',
  draft: true,
  desc: 'Kameni junak, tvrd kao stena.',
  base: { hp: 800, dmg: 36, armor: 7, speed: 3.6, range: 1.6, atkCd: 1.2, regen: 1.5 },
  grow: { hp: 80, dmg: 4.3, armor: 0.3, regen: 0.2 },
  attack: { kind: 'melee', cleave: 1.2 },
  abilities: [
    {
      id: 'kamenko-koza',
      name: 'Kamena koža',
      desc: 'Štit od kamena.',
      cd: 14,
      target: 'self',
      effects: [{ type: 'shield', shape: 'self', amount: { base: 200, perLevel: 40 }, dur: 6 }],
    },
    {
      id: 'kamenko-stena',
      name: 'Kotrljanje stene',
      desc: 'Stena se kotrlja u liniji.',
      cd: 9,
      target: 'aim',
      range: 8,
      tags: ['heavy'],
      effects: [{ type: 'damage', shape: 'line', length: 8, width: 1.6, amount: { base: 80, perLevel: 18 } }],
    },
  ],
};
