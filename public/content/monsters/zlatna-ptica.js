// Zlatna ptica: plen dogadjaja lova. Ne napada, leti sa tacke na tacku sobe (perch) i bezi od junaka; ko je uhvati
// dobija zlato. Koristi model ptice dok ne dobije svoj.
export default {
  id: 'zlatna-ptica',
  name: 'Zlatna ptica',
  model: 'ptica',
  role: 'plen',
  desc: 'Bežeći plen iz događaja lova: leti po sobi, a oborena daje zlato.',
  hp: 900,
  dmg: 0,
  armor: 2,
  speed: 5,
  range: 1,
  atkCd: 1,
  gold: 120,
  xp: 80,
  tags: ['flyer', 'key'],
  fly: true,
  behavior: 'flee',
  perch: { scare: 4, react: 0.5, rest: 2.5, speed: 6.5, tired: 0.5, points: 5 },
  radius: 0.45,
};
