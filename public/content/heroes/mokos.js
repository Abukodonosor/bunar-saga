// Nacrt junaka (draft): statovi i model su konacni, magije su privremene dok ne dodju na red.
export default {
  id: 'mokos',
  name: 'Mokoš',
  group: 'bogovi',
  role: 'podrška',
  model: 'mokos',
  draft: true,
  desc: 'Boginja zemlje, predenja i sudbine.',
  base: { hp: 480, dmg: 28, armor: 2, speed: 4.0, range: 6, atkCd: 1.0, regen: 1.5 },
  grow: { hp: 48, dmg: 3.4, armor: 0.3, regen: 0.2 },
  attack: { kind: 'ranged', projectile: 'strela', speed: 15 },
  abilities: [
    {
      id: 'mokos-nit',
      name: 'Nit sudbine',
      desc: 'Štit svim junacima u blizini.',
      cd: 14,
      target: 'self',
      effects: [{ type: 'shield', shape: 'allies', radius: 8, amount: { base: 110, perLevel: 26 }, dur: 5 }],
    },
  ],
};
