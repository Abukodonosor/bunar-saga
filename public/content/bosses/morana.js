// Morana: nepobediva boginja zime za dogadjaj prezivljavanja.
export default {
  id: 'morana',
  name: 'Morana',
  model: 'morana',
  boss: true,
  invulnerable: true,
  desc: 'Boginja zime. Ne može se pobediti, samo preživeti.',
  hp: 50000,
  dmg: 150,
  armor: 20,
  speed: 2.4,
  range: 2.0,
  atkCd: 1.5,
  gold: 0,
  xp: 0,
  tags: ['boss', 'winter'],
  radius: 1.0,
  abilities: [
    {
      id: 'morana-mraz',
      cd: 7,
      target: 'point',
      range: 10,
      effects: [
        {
          type: 'zone',
          radius: 3,
          dur: 5,
          tick: 0.5,
          model: 'mraz',
          effects: [
            { type: 'damage', atk: 0.3 },
            { type: 'status', status: 'chill', dur: 1.5 },
          ],
        },
      ],
    },
    {
      id: 'morana-ledenice',
      cd: 10,
      target: 'self',
      range: 12,
      effects: [
        {
          type: 'barrage',
          at: 'self',
          count: 10,
          interval: 0.2,
          spread: 7,
          radius: 1.6,
          effects: [{ type: 'damage', atk: 0.9 }],
        },
      ],
    },
  ],
};
