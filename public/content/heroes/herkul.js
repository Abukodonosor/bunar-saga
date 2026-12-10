// Nacrt junaka (draft): statovi i model su konacni, magije su privremene dok ne dodju na red.
export default {
  id: 'herkul',
  name: 'Herkules',
  group: 'predanja',
  role: 'tenk',
  model: 'herkul',
  draft: true,
  desc: 'Junak dvanaest podviga.',
  base: { hp: 760, dmg: 40, armor: 5, speed: 3.9, range: 1.7, atkCd: 1.15, regen: 1.5 },
  grow: { hp: 76, dmg: 4.8, armor: 0.3, regen: 0.2 },
  attack: { kind: 'melee', cleave: 1.2 },
  abilities: [
    {
      id: 'herkul-tresak',
      name: 'Tresak',
      desc: 'Udari o zemlju: šteta i omama u krugu.',
      cd: 9,
      target: 'self',
      tags: ['heavy', 'aoe'],
      effects: [
        { type: 'damage', shape: 'circle', at: 'self', radius: 3, amount: { base: 80, perLevel: 18 }, atk: 1 },
        { type: 'status', status: 'stun', shape: 'circle', at: 'self', radius: 3, dur: 0.8 },
      ],
    },
    {
      id: 'herkul-bacanje',
      name: 'Bacanje',
      desc: 'Odbaci sve ispred sebe.',
      cd: 8,
      target: 'aim',
      range: 3,
      effects: [{ type: 'knock', shape: 'cone', radius: 3, angle: 90, dist: 3 }],
    },
  ],
};
