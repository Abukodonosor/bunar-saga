// Nacrt junaka (draft): statovi i model su konacni, magije su privremene dok ne dodju na red.
export default {
  id: 'jarilo',
  name: 'Jarilo',
  group: 'bogovi',
  role: 'borac',
  model: 'jarilo',
  draft: true,
  desc: 'Bog proleća i plodnosti, mlado sunce.',
  base: { hp: 620, dmg: 40, armor: 3, speed: 4.3, range: 1.7, atkCd: 1.0, regen: 1.5 },
  grow: { hp: 62, dmg: 4.8, armor: 0.3, regen: 0.2 },
  attack: { kind: 'melee', cleave: 1.2 },
  abilities: [
    {
      id: 'jarilo-plamen',
      name: 'Mlado sunce',
      desc: 'Pali neprijatelje oko sebe i hrabri tim.',
      cd: 12,
      target: 'self',
      tags: ['fire', 'aoe'],
      effects: [
        {
          type: 'status',
          status: 'burning',
          shape: 'circle',
          at: 'self',
          radius: 3,
          dur: 3,
          value: { base: 25, perLevel: 6 },
        },
        { type: 'buff', shape: 'allies', radius: 8, stat: 'dmg', value: 0.2, dur: 6 },
      ],
    },
  ],
};
