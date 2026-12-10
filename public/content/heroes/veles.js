// Nacrt junaka (draft): statovi i model su konacni, magije su privremene dok ne dodju na red.
export default {
  id: 'veles',
  name: 'Veles',
  group: 'bogovi',
  role: 'čarobnjak',
  model: 'veles',
  draft: true,
  desc: 'Bog podzemlja, stoke i magije.',
  base: { hp: 500, dmg: 34, armor: 2, speed: 4.0, range: 6, atkCd: 1.1, regen: 1.5 },
  grow: { hp: 50, dmg: 4.1, armor: 0.3, regen: 0.2 },
  attack: { kind: 'ranged', projectile: 'strela', speed: 15 },
  abilities: [
    {
      id: 'veles-vode',
      name: 'Podzemne vode',
      desc: 'Mokri i usporava neprijatelje.',
      cd: 10,
      target: 'point',
      range: 8,
      effects: [
        { type: 'status', status: 'wet', shape: 'circle', radius: 3, dur: 3 },
        { type: 'status', status: 'slow', shape: 'circle', radius: 3, dur: 2 },
      ],
    },
  ],
};
