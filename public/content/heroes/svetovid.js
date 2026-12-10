// Nacrt junaka (draft): statovi i model su konacni, magije su privremene dok ne dodju na red.
export default {
  id: 'svetovid',
  name: 'Svetovid',
  group: 'bogovi',
  role: 'borac',
  model: 'svetovid',
  draft: true,
  desc: 'Bog sa četiri lica, vidi na sve strane.',
  base: { hp: 650, dmg: 40, armor: 4, speed: 4.0, range: 1.8, atkCd: 1.05, regen: 1.5 },
  grow: { hp: 65, dmg: 4.8, armor: 0.3, regen: 0.2 },
  attack: { kind: 'melee', cleave: 1.2 },
  abilities: [
    {
      id: 'svetovid-mac',
      name: 'Četiri strane',
      desc: 'Udarac na sve četiri strane.',
      cd: 8,
      target: 'self',
      tags: ['aoe'],
      effects: [{ type: 'damage', shape: 'circle', at: 'self', radius: 3, amount: { base: 75, perLevel: 18 }, atk: 1 }],
    },
  ],
};
