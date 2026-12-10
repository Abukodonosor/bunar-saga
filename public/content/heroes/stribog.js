// Nacrt junaka (draft): statovi i model su konacni, magije su privremene dok ne dodju na red.
export default {
  id: 'stribog',
  name: 'Stribog',
  group: 'bogovi',
  role: 'čarobnjak',
  model: 'stribog',
  draft: true,
  desc: 'Bog vetrova.',
  base: { hp: 460, dmg: 33, armor: 2, speed: 4.5, range: 6.5, atkCd: 1.0, regen: 1.5 },
  grow: { hp: 46, dmg: 4.0, armor: 0.3, regen: 0.2 },
  attack: { kind: 'ranged', projectile: 'strela', speed: 15 },
  abilities: [
    {
      id: 'stribog-vihor',
      name: 'Vihor',
      desc: 'Vetar odbacuje neprijatelje u kupi.',
      cd: 9,
      target: 'aim',
      range: 5,
      tags: ['wind'],
      effects: [
        { type: 'knock', shape: 'cone', radius: 5, angle: 80, dist: 3 },
        { type: 'damage', shape: 'cone', radius: 5, angle: 80, amount: { base: 60, perLevel: 15 } },
      ],
    },
  ],
};
