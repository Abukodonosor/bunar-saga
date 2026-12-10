// Oklopni div: super-creep (svaki 4. talas staze).
export default {
  id: 'oklopni-div',
  name: 'Oklopni div',
  model: 'oklopni-div',
  role: 'super',
  desc: 'Svaki četvrti talas: ogroman, oklopljen, gazi junake.',
  hp: 1700,
  dmg: 45,
  armor: 10,
  speed: 2.0,
  range: 1.4,
  atkCd: 1.5,
  gold: 110,
  xp: 90,
  tags: ['super'],
  elite: true,
  heavy: true,
  radius: 0.8,
  abilities: [
    {
      id: 'div-gaz',
      cd: 8,
      target: 'self',
      range: 3,
      effects: [
        { type: 'damage', shape: 'circle', at: 'self', radius: 2.5, atk: 1.2 },
        { type: 'status', status: 'stun', shape: 'circle', at: 'self', radius: 2.5, dur: 0.6 },
      ],
    },
  ],
};
