// Todorac: zaletac (magija iz podataka: udarac + odbacivanje).
export default {
  id: 'todorac',
  name: 'Todorac',
  model: 'todorac',
  role: 'jurišnik',
  desc: 'Konjoliki demon: zaleti se i odbaci junaka.',
  hp: 230,
  dmg: 20,
  armor: 3,
  speed: 4.2,
  range: 1.1,
  atkCd: 1.3,
  gold: 20,
  xp: 18,
  tags: ['charger'],
  abilities: [
    {
      id: 'todorac-trk',
      cd: 7,
      target: 'enemy',
      range: 4,
      effects: [
        { type: 'damage', shape: 'target', atk: 1.5 },
        { type: 'knock', shape: 'target', dist: 1.5 },
      ],
    },
  ],
};
