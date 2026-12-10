// Rusalka: iscelitelj (leci cudovista oko sebe).
export default {
  id: 'rusalka',
  name: 'Rusalka',
  model: 'rusalka',
  role: 'iscelitelj',
  desc: 'Vodena vila koja leči ostala čudovišta.',
  hp: 140,
  dmg: 8,
  armor: 1,
  speed: 2.6,
  range: 4.5,
  atkCd: 1.5,
  gold: 18,
  xp: 15,
  tags: ['healer', 'ranged'],
  projectile: 'kap',
  abilities: [
    {
      id: 'rusalka-lek',
      cd: 4,
      target: 'self',
      range: 6,
      when: 'always',
      effects: [{ type: 'heal', shape: 'allies', radius: 5, amount: 20, pct: 0.08 }],
    },
  ],
};
