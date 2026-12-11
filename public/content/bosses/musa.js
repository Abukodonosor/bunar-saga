// Musa Kesedzija: predvodi finalni talas. Ima tri srca (iz pesme): svako novo srce je nova faza. Svaki veliki
// udarac ima upozorenje na tlu (delay): zamah u kupi, juris u liniji, vihor oko sebe, bacen buzdovan.
export default {
  id: 'musa',
  name: 'Musa Kesedžija',
  title: 'Drumski silnik sa tri srca',
  model: 'musa',
  boss: true,
  desc: 'Drumski silnik sa tri srca; predvodi finalni talas.',
  hp: 40000,
  dmg: 180,
  armor: 8,
  speed: 2.8,
  range: 1.8,
  atkCd: 1.4,
  gold: 250,
  xp: 700,
  tags: ['boss'],
  radius: 1.0,
  abilities: [
    {
      id: 'musa-zamah',
      cd: 6,
      target: 'enemy',
      range: 3,
      effects: [
        {
          type: 'delay',
          at: 'self',
          shape: 'cone',
          radius: 3.5,
          angle: 120,
          t: 0.8,
          hold: true,
          effects: [
            { type: 'damage', atk: 1.6 },
            { type: 'knock', dist: 2 },
          ],
        },
      ],
    },
    {
      id: 'musa-juris',
      cd: 11,
      target: 'enemy',
      range: 9,
      effects: [
        {
          type: 'delay',
          at: 'self',
          shape: 'line',
          length: 8,
          width: 2,
          t: 1,
          hold: true,
          effects: [
            {
              type: 'dash',
              dist: 7,
              width: 2,
              effects: [
                { type: 'damage', atk: 1.4 },
                { type: 'status', status: 'stun', dur: 0.5 },
              ],
            },
          ],
        },
      ],
    },
    // drugo srce: vihor buzdovana oko sebe
    {
      id: 'musa-vihor',
      cd: 9,
      target: 'self',
      range: 3.5,
      from: 1,
      effects: [
        {
          type: 'delay',
          at: 'self',
          radius: 3.5,
          t: 0.9,
          hold: true,
          effects: [
            { type: 'damage', atk: 1.2 },
            { type: 'knock', dist: 2.5 },
          ],
        },
      ],
    },
    // trece srce: baca buzdovan na daljinu
    {
      id: 'musa-buzdovan',
      cd: 7,
      target: 'enemy',
      range: 10,
      from: 2,
      effects: [
        {
          type: 'delay',
          radius: 2.2,
          t: 1,
          effects: [
            { type: 'damage', atk: 1.5 },
            { type: 'status', status: 'stun', dur: 0.6 },
          ],
        },
      ],
    },
  ],
  phases: [
    { below: 0.66, name: 'Drugo srce', title: 'Musa vrti buzdovan oko sebe', mult: { dmg: 1.15 }, cast: 2 },
    { below: 0.33, name: 'Treće srce', title: 'Buzdovan leti preko bojišta', mult: { dmg: 1.2, atkCd: 0.8 }, cast: 3 },
  ],
  drops: ['musin-buzdovan'],
};
