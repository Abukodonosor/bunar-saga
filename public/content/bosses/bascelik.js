// Bas Celik: finalni boss. Snaga mu je u ptici: dok je ptica ziva, gvozdeni oklop ga cini neranjivim
// (invulnerableWhile); ptica bezi po areni (perch), junaci je obore i tek onda mogu da ga rane. Lanci, udarac u kupi
// i (u gnevu) procep u liniji imaju upozorenje na tlu.
export default {
  id: 'bascelik',
  name: 'Baš Čelik',
  title: 'Gospodar Čelične tvrđave',
  model: 'bascelik',
  boss: true,
  desc: 'Gospodar Čelične tvrđave. Snaga mu je u ptici: dok je ptica živa, ne može se raniti.',
  hp: 120000,
  dmg: 320,
  armor: 14,
  speed: 3.0,
  range: 2.0,
  atkCd: 1.4,
  gold: 600,
  xp: 2000,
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
        {
          type: 'delay',
          at: 'self',
          radius: 7,
          t: 1,
          hold: true,
          effects: [
            { type: 'pull', dist: 4 },
            { type: 'damage', shape: 'circle', radius: 3, atk: 0.8 },
          ],
        },
      ],
    },
    {
      id: 'bascelik-udar',
      cd: 7,
      target: 'enemy',
      range: 3,
      effects: [
        {
          type: 'delay',
          at: 'self',
          shape: 'cone',
          radius: 3.5,
          angle: 100,
          t: 0.8,
          hold: true,
          effects: [
            { type: 'damage', atk: 1.6 },
            { type: 'status', status: 'stun', dur: 0.8 },
          ],
        },
      ],
    },
    // gnev: gvozdeni procep kroz arenu
    {
      id: 'bascelik-procep',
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
            { type: 'damage', atk: 1.4 },
            { type: 'knock', dist: 2 },
          ],
        },
      ],
    },
  ],
  phases: [{ below: 0.5, name: 'Gvozdeni gnev', title: 'Lanci i procep', mult: { dmg: 1.3, speed: 1.2 }, cast: 0 }],
};
