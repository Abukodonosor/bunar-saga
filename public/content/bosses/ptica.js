// Ptica Bas Celika: leti sa tacke na tacku arene i bezi od junaka (behavior: flee + perch); dok je ziva, Bas Celik je
// neranjiv. Ranjena je sporija i duze odmara; vezivanje i omama je obore. Nagrada ide celom timu (share: 'team').
export default {
  id: 'ptica',
  name: 'Ptica Baš Čelika',
  model: 'ptica',
  boss: false,
  elite: true,
  desc: 'U njoj je snaga Baš Čelika. Beži po areni; nađi je i obori.',
  hp: 12000,
  dmg: 0,
  armor: 4,
  speed: 4.0,
  range: 1,
  atkCd: 1,
  gold: 300,
  xp: 600,
  share: 'team',
  tags: ['flyer', 'key'],
  fly: true,
  behavior: 'flee',
  perch: { scare: 4.5, react: 0.7, rest: 3, speed: 7, tired: 0.55, points: 6 },
  radius: 0.5,
};
