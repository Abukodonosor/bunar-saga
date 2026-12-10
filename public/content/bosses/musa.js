// Musa Kesedzija: predvodi finalni talas (dva napada, besni na pola zivota).
export default {
  id: 'musa',
  name: 'Musa Kesedžija',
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
        { type: 'damage', shape: 'cone', radius: 3.5, angle: 120, atk: 1.6 },
        { type: 'knock', shape: 'cone', radius: 3.5, angle: 120, dist: 2 },
      ],
    },
    {
      id: 'musa-juris',
      cd: 12,
      target: 'enemy',
      range: 8,
      effects: [
        { type: 'damage', shape: 'line', length: 7, width: 2, atk: 1.4 },
        { type: 'dash', dist: 6 },
      ],
    },
  ],
  phases: [{ below: 0.5, mult: { dmg: 1.3, atkCd: 0.8 } }],
  drops: ['musin-buzdovan'],
};
