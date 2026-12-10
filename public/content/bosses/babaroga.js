// Baba Roga: boss druge arene (prizivanje i otrovni kazan).
export default {
  id: 'babaroga',
  name: 'Baba Roga',
  model: 'babaroga',
  boss: true,
  desc: 'Veštica iz Mračne gore; priziva drekavce i kuva otrov.',
  hp: 85000,
  dmg: 220,
  armor: 9,
  speed: 2.6,
  range: 5,
  atkCd: 1.4,
  gold: 450,
  xp: 1600,
  tags: ['boss'],
  radius: 1.0,
  projectile: 'kletva',
  abilities: [
    {
      id: 'babaroga-deca',
      cd: 12,
      target: 'self',
      range: 10,
      effects: [{ type: 'summon', monster: 'drekavac', count: 5 }],
    },
    {
      id: 'babaroga-kazan',
      cd: 8,
      target: 'point',
      range: 8,
      effects: [
        {
          type: 'zone',
          radius: 2.8,
          dur: 4,
          tick: 0.5,
          model: 'kazan',
          effects: [
            { type: 'damage', atk: 0.35 },
            { type: 'status', status: 'slow', dur: 1 },
          ],
        },
      ],
    },
  ],
  phases: [{ below: 0.5, mult: { atkCd: 0.7 }, cast: 0 }],
  drops: ['metla-babe-roge'],
};
