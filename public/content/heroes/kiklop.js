// Nacrt junaka (draft): statovi i model su konacni, magije su privremene dok ne dodju na red.
export default {
  id: 'kiklop',
  name: 'Kiklop',
  group: 'predanja',
  role: 'strelac',
  model: 'kiklop',
  draft: true,
  desc: 'Div sa jednim okom koji baca stene.',
  base: { hp: 620, dmg: 42, armor: 3, speed: 3.7, range: 5.5, atkCd: 1.3, regen: 1.5 },
  grow: { hp: 62, dmg: 5.0, armor: 0.3, regen: 0.2 },
  attack: { kind: 'ranged', projectile: 'strela', speed: 15 },
  abilities: [
    {
      id: 'kiklop-pogled',
      name: 'Pogled jednookog',
      desc: 'Zrak iz oka probija liniju.',
      cd: 8,
      target: 'aim',
      range: 9,
      effects: [{ type: 'damage', shape: 'line', length: 9, width: 1.2, amount: { base: 90, perLevel: 20 } }],
    },
    {
      id: 'kiklop-stena',
      name: 'Bačena stena',
      desc: 'Stena pada na tačku i omamljuje.',
      cd: 10,
      target: 'point',
      range: 8,
      tags: ['heavy', 'aoe'],
      effects: [
        { type: 'damage', shape: 'circle', radius: 2, amount: { base: 90, perLevel: 20 } },
        { type: 'status', status: 'stun', shape: 'circle', radius: 2, dur: 0.7 },
      ],
    },
  ],
};
