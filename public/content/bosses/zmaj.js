// Troglavi zmaj: cuvar retkih predmeta. Tri glave su tri daha u kupi (vatra, led, otrov), svaki sa upozorenjem
// na tlu. Na pragovima zivota junaci mu odseku glavu (magija te glave prestaje: `until`): prvo otrovnu, pa ledenu;
// ostaje vatrena, a umesto glava dolazi kisa zara.
export default {
  id: 'zmaj',
  name: 'Troglavi zmaj',
  title: 'Tri glave, tri muke',
  model: 'zmaj',
  boss: true,
  desc: 'Tri glave, tri muke: vatra, led i otrov.',
  hp: 50000, // tri glave udaraju jace nego ranije (vise daha), pa je borba kraca po zivotu da partija traje isto
  dmg: 260,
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
      range: 6,
      effects: [
        {
          type: 'delay',
          at: 'self',
          shape: 'cone',
          radius: 5.5,
          angle: 70,
          t: 1,
          hold: true,
          effects: [
            { type: 'damage', atk: 1.0 },
            { type: 'status', status: 'burning', dur: 3, value: 30 },
          ],
        },
      ],
    },
    // ledena glava (odsecena na trecini zivota)
    {
      id: 'zmaj-led',
      cd: 8,
      target: 'enemy',
      range: 6,
      until: 2,
      effects: [
        {
          type: 'delay',
          at: 'self',
          shape: 'cone',
          radius: 5.5,
          angle: 60,
          t: 1,
          hold: true,
          effects: [
            { type: 'damage', atk: 0.8 },
            { type: 'status', status: 'chill', dur: 2.5 },
          ],
        },
      ],
    },
    // otrovna glava (prva odsecena)
    {
      id: 'zmaj-otrov',
      cd: 8,
      target: 'enemy',
      range: 6,
      until: 1,
      effects: [
        {
          type: 'delay',
          at: 'self',
          shape: 'cone',
          radius: 5.5,
          angle: 60,
          t: 1,
          hold: true,
          effects: [
            { type: 'damage', atk: 0.6 },
            { type: 'status', status: 'poison', dur: 4, value: 40 },
          ],
        },
      ],
    },
    // kisa zara: posle prve odsecene glave
    {
      id: 'zmaj-zar',
      cd: 10,
      target: 'point',
      range: 9,
      from: 1,
      effects: [
        {
          type: 'barrage',
          count: 8,
          interval: 0.25,
          spread: 4,
          effects: [
            {
              type: 'delay',
              shape: 'circle',
              radius: 1.6,
              t: 0.9,
              effects: [{ type: 'damage', atk: 0.8 }],
            },
          ],
        },
      ],
    },
    {
      id: 'zmaj-rep',
      cd: 9,
      target: 'self',
      range: 3.5,
      effects: [
        {
          type: 'delay',
          at: 'self',
          radius: 3.5,
          t: 0.9,
          effects: [
            { type: 'damage', atk: 1.1 },
            { type: 'knock', dist: 2.5 },
          ],
        },
      ],
    },
  ],
  phases: [
    { below: 0.66, name: 'Odsečena otrovna glava', title: 'Pada kiša žara', mult: { dmg: 1.15 }, cast: 3 },
    { below: 0.33, name: 'Odsečena ledena glava', title: 'Ostala je samo vatra', mult: { dmg: 1.25, atkCd: 0.8 } },
  ],
};
