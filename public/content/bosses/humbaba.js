// Humbaba: boss prve arene, cuvar Kedrove sume. Korenje i rika od pocetka; u drugoj fazi kedrove iglice u liniji,
// a kad ga razbesne (Gnev sume) sumu oko sebe pretvara u zamku od korenja. Svaki udarac ima upozorenje na tlu.
export default {
  id: 'humbaba',
  name: 'Humbaba',
  title: 'Čuvar Kedrove šume',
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
      range: 9,
      effects: [
        {
          type: 'delay',
          radius: 3,
          t: 1,
          effects: [
            { type: 'status', status: 'root', dur: 1.5 },
            { type: 'damage', atk: 1.0 },
          ],
        },
      ],
    },
    {
      id: 'humbaba-rika',
      cd: 11,
      target: 'self',
      range: 4,
      effects: [
        {
          type: 'delay',
          at: 'self',
          radius: 4,
          t: 1.1,
          hold: true,
          effects: [
            { type: 'damage', atk: 1.2 },
            { type: 'knock', dist: 3 },
          ],
        },
      ],
    },
    // druga faza: kedrove iglice iz zemlje u liniji
    {
      id: 'humbaba-iglice',
      cd: 8,
      target: 'enemy',
      range: 10,
      from: 1,
      effects: [
        {
          type: 'delay',
          at: 'self',
          shape: 'line',
          length: 10,
          width: 2,
          t: 1,
          hold: true,
          effects: [
            { type: 'damage', atk: 1.3 },
            { type: 'status', status: 'slow', dur: 2 },
          ],
        },
      ],
    },
    // gnev sume: korenje izbija svuda oko njega, svako sa svojim upozorenjem
    {
      id: 'humbaba-suma',
      cd: 13,
      target: 'self',
      range: 8,
      from: 2,
      effects: [
        {
          type: 'barrage',
          at: 'self',
          count: 6,
          interval: 0.3,
          spread: 6,
          effects: [
            {
              type: 'delay',
              shape: 'circle',
              radius: 1.6,
              t: 0.9,
              effects: [
                { type: 'status', status: 'root', dur: 1 },
                { type: 'damage', atk: 0.8 },
              ],
            },
          ],
        },
      ],
    },
  ],
  phases: [
    { below: 0.7, name: 'Kedrove iglice', title: 'Iglice izbijaju iz zemlje', mult: { dmg: 1.1 }, cast: 2 },
    { below: 0.4, name: 'Gnev šume', title: 'Korenje je svuda', mult: { dmg: 1.25, speed: 1.2 }, cast: 3 },
  ],
  drops: ['kedrova-kora'],
};
