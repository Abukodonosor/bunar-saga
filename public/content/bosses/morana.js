// Morana: nepobediva boginja zime za dogadjaj prezivljavanja. Faze idu po vremenu (`after`), jer joj zivot ne
// pada: prvo mraz i ledenice, pa ledeni zatvor, a na kraju zimski dah koji je prati. Svaki udarac ima upozorenje.
export default {
  id: 'morana',
  name: 'Morana',
  title: 'Boginja zime i smrti',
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
          type: 'delay',
          radius: 3,
          t: 0.9,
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
          effects: [
            {
              type: 'delay',
              shape: 'circle',
              radius: 1.6,
              t: 1,
              effects: [{ type: 'damage', atk: 0.9 }],
            },
          ],
        },
      ],
    },
    // ledeni zatvor: junak zamrzne u mestu
    {
      id: 'morana-zatvor',
      cd: 9,
      target: 'enemy',
      range: 10,
      from: 1,
      effects: [
        {
          type: 'delay',
          radius: 1.8,
          t: 1,
          effects: [
            { type: 'status', status: 'root', dur: 2.5 },
            { type: 'status', status: 'chill', dur: 3 },
            { type: 'damage', atk: 0.6 },
          ],
        },
      ],
    },
    // zimski dah: hladnoca oko nje dok traje
    {
      id: 'morana-dah',
      cd: 20,
      target: 'self',
      when: 'always',
      from: 2,
      effects: [
        {
          type: 'aura',
          radius: 6,
          dur: 15,
          tick: 1,
          model: 'mraz',
          effects: [
            { type: 'status', status: 'chill', dur: 1.2 },
            { type: 'damage', atk: 0.15 },
          ],
        },
      ],
    },
  ],
  phases: [
    { after: 40, name: 'Ledeni zatvor', title: 'Ko stoji, taj se zaledi' },
    { after: 80, name: 'Zimski dah', title: 'Hladnoća je prati', mult: { atkCd: 0.8 }, cast: 3 },
  ],
};
