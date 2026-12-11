// Baba Roga: boss druge arene, vestica iz Mracne gore. Priziva drekavce i kuva otrov; posle uzjase metlu i
// skace na junake, a pred kraj baca kotlove otrova. Svaki udarac ima upozorenje na tlu.
export default {
  id: 'babaroga',
  name: 'Baba Roga',
  title: 'Veštica iz Mračne gore',
  model: 'babaroga',
  boss: true,
  desc: 'Veštica iz Mračne gore; priziva drekavce i kuva otrov.',
  hp: 85000,
  dmg: 220,
  armor: 9,
  speed: 2.6,
  range: 5,
  atkCd: 1.4,
  gold: 450,
  xp: 1600,
  tags: ['boss'],
  radius: 1.0,
  projectile: 'kletva',
  abilities: [
    {
      id: 'babaroga-deca',
      cd: 12,
      target: 'self',
      range: 10,
      effects: [{ type: 'summon', monster: 'drekavac', count: 5 }],
    },
    {
      id: 'babaroga-kazan',
      cd: 8,
      target: 'point',
      range: 8,
      effects: [
        {
          type: 'delay',
          radius: 2.8,
          t: 0.9,
          effects: [
            {
              type: 'zone',
              radius: 2.8,
              dur: 4,
              tick: 0.5,
              model: 'kazan',
              effects: [
                { type: 'damage', atk: 0.35 },
                { type: 'status', status: 'slow', dur: 1 },
              ],
            },
          ],
        },
      ],
    },
    // metla: skok na junaka (upozorenje je mesto doskoka)
    {
      id: 'babaroga-metla',
      cd: 10,
      target: 'enemy',
      range: 12,
      from: 1,
      effects: [
        {
          type: 'delay',
          radius: 3,
          t: 1.1,
          hold: true,
          effects: [
            {
              type: 'leap',
              dist: 12,
              radius: 3,
              effects: [
                { type: 'damage', atk: 1.5 },
                { type: 'knock', dist: 2 },
              ],
            },
          ],
        },
      ],
    },
    // gnev: kotlovi otrova padaju jedan za drugim
    {
      id: 'babaroga-kotao',
      cd: 7,
      target: 'point',
      range: 12,
      from: 2,
      effects: [
        {
          type: 'barrage',
          count: 3,
          interval: 0.4,
          spread: 3,
          effects: [
            {
              type: 'delay',
              shape: 'circle',
              radius: 2,
              t: 1,
              effects: [
                { type: 'damage', atk: 1.1 },
                { type: 'status', status: 'poison', dur: 3, value: 40 },
              ],
            },
          ],
        },
      ],
    },
  ],
  phases: [
    { below: 0.6, name: 'Metla', title: 'Baba Roga leti na metli', cast: 2 },
    { below: 0.3, name: 'Gnev Babe Roge', title: 'Kotlovi otrova', mult: { atkCd: 0.7 }, cast: [0, 3] },
  ],
  drops: ['metla-babe-roge'],
};
