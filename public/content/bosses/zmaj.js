// Troglavi zmaj: cuvar retkih predmeta (svaka glava je jedna magija, besni u dve faze).
export default {
  id: 'zmaj',
  name: 'Troglavi zmaj',
  model: 'zmaj',
  boss: true,
  desc: 'Tri glave, tri muke: plamen, kiša žara i rep.',
  hp: 20000,
  dmg: 100,
  armor: 12,
  speed: 2.6,
  range: 3.0,
  atkCd: 1.5,
  gold: 400,
  xp: 1400,
  tags: ['boss', 'fire'],
  radius: 1.3,
  abilities: [
    {
      id: 'zmaj-plamen',
      cd: 6,
      target: 'enemy',
      range: 5,
      effects: [
        { type: 'damage', shape: 'cone', radius: 5, angle: 70, atk: 1.0 },
        { type: 'status', status: 'burning', shape: 'cone', radius: 5, angle: 70, dur: 3, value: 30 },
      ],
    },
    {
      id: 'zmaj-zar',
      cd: 10,
      target: 'point',
      range: 9,
      effects: [
        { type: 'barrage', count: 8, interval: 0.25, spread: 4, radius: 1.6, effects: [{ type: 'damage', atk: 0.8 }] },
      ],
    },
    {
      id: 'zmaj-rep',
      cd: 9,
      target: 'self',
      range: 3.5,
      effects: [
        { type: 'damage', shape: 'circle', at: 'self', radius: 3.5, atk: 1.1 },
        { type: 'knock', shape: 'circle', at: 'self', radius: 3.5, dist: 2.5 },
      ],
    },
  ],
  phases: [
    { below: 0.66, mult: { dmg: 1.15 } },
    { below: 0.33, mult: { dmg: 1.25, atkCd: 0.8 } },
  ],
};
