// Nacrt junaka (draft): statovi i model su konacni, magije su privremene dok ne dodju na red.
export default {
  id: 'patuljak',
  name: 'Patuljak',
  group: 'predanja',
  role: 'borac',
  model: 'patuljak',
  draft: true,
  desc: 'Mali kovač sa velikim čekićem.',
  base: { hp: 600, dmg: 40, armor: 4, speed: 4.0, range: 1.4, atkCd: 0.95, regen: 1.5 },
  grow: { hp: 60, dmg: 4.8, armor: 0.3, regen: 0.2 },
  attack: { kind: 'melee', cleave: 1.2 },
  abilities: [
    {
      id: 'patuljak-cekic',
      name: 'Čekić',
      desc: 'Udarac čekićem omamljuje metu.',
      cd: 7,
      target: 'enemy',
      range: 2.5,
      tags: ['heavy'],
      effects: [
        { type: 'damage', shape: 'target', amount: { base: 80, perLevel: 20 }, atk: 1 },
        { type: 'status', status: 'stun', shape: 'target', dur: 1.2 },
      ],
    },
    {
      id: 'patuljak-kovanje',
      name: 'Kovanje',
      desc: 'Kratko jači oklop.',
      cd: 15,
      target: 'self',
      effects: [{ type: 'buff', shape: 'self', stat: 'armor', value: 8, dur: 6 }],
    },
  ],
};
