// Nacrt junaka (draft): statovi i model su konacni, magije su privremene dok ne dodju na red.
export default {
  id: 'ravijojla',
  name: 'Vila Ravijojla',
  group: 'bogovi',
  role: 'podrška',
  model: 'ravijojla',
  draft: true,
  desc: 'Vila sa planine, Markova posestrima.',
  base: { hp: 460, dmg: 30, armor: 2, speed: 4.4, range: 6, atkCd: 1.0, regen: 1.5 },
  grow: { hp: 46, dmg: 3.6, armor: 0.3, regen: 0.2 },
  attack: { kind: 'ranged', projectile: 'strela', speed: 15 },
  abilities: [
    {
      id: 'ravijojla-lek',
      name: 'Vilinsko bilje',
      desc: 'Leči junake u blizini.',
      cd: 10,
      target: 'self',
      effects: [{ type: 'heal', shape: 'allies', radius: 8, amount: { base: 100, perLevel: 24 } }],
    },
    {
      id: 'ravijojla-strela',
      name: 'Vilinska strela',
      desc: 'Strela usporava sve u liniji.',
      cd: 8,
      target: 'aim',
      range: 9,
      effects: [
        { type: 'damage', shape: 'line', length: 9, width: 1.2, amount: { base: 70, perLevel: 18 } },
        { type: 'status', status: 'slow', shape: 'line', length: 9, width: 1.2, dur: 2 },
      ],
    },
  ],
};
