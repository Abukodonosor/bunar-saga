// Nacrt junaka (draft): statovi i model su konacni, magije su privremene dok ne dodju na red.
export default {
  id: 'russell',
  name: 'Walter Russell',
  group: 'vizionari',
  role: 'čarobnjak',
  model: 'russell',
  draft: true,
  desc: 'Vizionar svetlosti i talasa.',
  base: { hp: 460, dmg: 34, armor: 2, speed: 4.0, range: 6.5, atkCd: 1.05, regen: 1.5 },
  grow: { hp: 46, dmg: 4.1, armor: 0.3, regen: 0.2 },
  attack: { kind: 'ranged', projectile: 'strela', speed: 15 },
  abilities: [
    {
      id: 'russell-talas',
      name: 'Talas svetlosti',
      desc: 'Talas svetlosti u kupi ispred sebe.',
      cd: 7,
      target: 'aim',
      range: 6,
      tags: ['light', 'aoe'],
      effects: [{ type: 'damage', shape: 'cone', radius: 6, angle: 70, amount: { base: 85, perLevel: 20 } }],
    },
    {
      id: 'russell-ritam',
      name: 'Ritam svetlosti',
      desc: 'Tri talasa svetlosti oko njega.',
      cd: 14,
      target: 'self',
      tags: ['light', 'aoe'],
      effects: [
        {
          type: 'barrage',
          at: 'self',
          count: 3,
          interval: 0.5,
          spread: 0.1,
          radius: 4,
          effects: [{ type: 'damage', amount: { base: 60, perLevel: 14 } }],
        },
      ],
    },
  ],
};
