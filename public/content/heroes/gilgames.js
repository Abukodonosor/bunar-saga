// Nacrt junaka (draft): statovi i model su konacni, magije su privremene dok ne dodju na red.
export default {
  id: 'gilgames',
  name: 'Gilgameš',
  group: 'predanja',
  role: 'borac',
  model: 'gilgames',
  draft: true,
  desc: 'Kralj Uruka, polubog snažnih ruku.',
  base: { hp: 680, dmg: 44, armor: 3, speed: 4.1, range: 1.7, atkCd: 1.05, regen: 1.5 },
  grow: { hp: 68, dmg: 5.3, armor: 0.3, regen: 0.2 },
  attack: { kind: 'melee', cleave: 1.2 },
  abilities: [
    {
      id: 'gilgames-udar',
      name: 'Kraljevski udarac',
      desc: 'Udarac u kupi ispred sebe.',
      cd: 7,
      target: 'aim',
      range: 4,
      tags: ['heavy', 'aoe'],
      effects: [{ type: 'damage', shape: 'cone', radius: 3, angle: 100, amount: { base: 70, perLevel: 18 }, atk: 1 }],
    },
    {
      id: 'gilgames-snaga',
      name: 'Snaga poluboga',
      desc: 'Kratko jači napadi.',
      cd: 16,
      target: 'self',
      effects: [{ type: 'buff', shape: 'self', stat: 'dmg', value: 0.4, dur: 6 }],
    },
  ],
};
