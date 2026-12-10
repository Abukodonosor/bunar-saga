// Bas Celik: finalni boss. Nepobediv dok je ptica ziva (invulnerableWhile), ptica dolazi kao pratilac.
export default {
  id: 'bascelik',
  name: 'Baš Čelik',
  model: 'bascelik',
  boss: true,
  desc: 'Gospodar Čelične tvrđave. Snaga mu je u ptici: dok je ptica živa, ne može se raniti.',
  hp: 120000,
  dmg: 320,
  armor: 14,
  speed: 3.0,
  range: 2.0,
  atkCd: 1.4,
  gold: 0,
  xp: 0,
  tags: ['boss', 'final'],
  radius: 1.1,
  invulnerableWhile: { alive: 'ptica' },
  minions: [{ unit: 'ptica', count: 1, at: 'random' }],
  abilities: [
    {
      id: 'bascelik-lanci',
      cd: 10,
      target: 'self',
      range: 7,
      effects: [
        { type: 'pull', shape: 'circle', at: 'self', radius: 7, dist: 4 },
        { type: 'damage', shape: 'circle', at: 'self', radius: 3, atk: 0.8 },
      ],
    },
    {
      id: 'bascelik-udar',
      cd: 7,
      target: 'enemy',
      range: 3,
      effects: [
        { type: 'damage', shape: 'cone', radius: 3.5, angle: 100, atk: 1.6 },
        { type: 'status', status: 'stun', shape: 'cone', radius: 3.5, angle: 100, dur: 0.8 },
      ],
    },
  ],
  phases: [{ below: 0.5, mult: { dmg: 1.3, speed: 1.2 } }],
};
