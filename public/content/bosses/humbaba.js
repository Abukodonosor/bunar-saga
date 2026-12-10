// Humbaba: boss prve arene (korenje i rika).
export default {
  id: 'humbaba',
  name: 'Humbaba',
  model: 'humbaba',
  boss: true,
  desc: 'Čuvar Kedrove šume; korenje ga sluša.',
  hp: 70000,
  dmg: 250,
  armor: 10,
  speed: 2.4,
  range: 2.0,
  atkCd: 1.5,
  gold: 350,
  xp: 1200,
  tags: ['boss'],
  radius: 1.1,
  abilities: [
    {
      id: 'humbaba-koren',
      cd: 9,
      target: 'point',
      range: 8,
      effects: [
        { type: 'status', status: 'root', shape: 'circle', radius: 3, dur: 1.5 },
        { type: 'damage', shape: 'circle', radius: 3, atk: 1.0 },
      ],
    },
    {
      id: 'humbaba-rika',
      cd: 11,
      target: 'self',
      range: 4,
      effects: [
        { type: 'damage', shape: 'circle', at: 'self', radius: 4, atk: 1.2 },
        { type: 'knock', shape: 'circle', at: 'self', radius: 4, dist: 3 },
      ],
    },
  ],
  phases: [{ below: 0.4, mult: { dmg: 1.4, speed: 1.2 }, cast: 1 }],
  drops: ['kedrova-kora'],
};
