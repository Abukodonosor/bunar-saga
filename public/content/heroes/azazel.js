// Nacrt junaka (draft): statovi i model su konacni, magije su privremene dok ne dodju na red.
export default {
  id: 'azazel',
  name: 'Azazel',
  group: 'cudni',
  role: 'borac',
  model: 'azazel',
  draft: true,
  desc: 'Pali, troši sopstveni život za razornu štetu.',
  base: { hp: 700, dmg: 40, armor: 3, speed: 4.2, range: 1.6, atkCd: 1.0, regen: 1.5 },
  grow: { hp: 70, dmg: 4.8, armor: 0.3, regen: 0.2 },
  attack: { kind: 'melee', cleave: 1.2 },
  abilities: [
    {
      id: 'azazel-krv',
      name: 'Krvavi krug',
      desc: 'Troši deo svog života i pali sve oko sebe.',
      cd: 6,
      target: 'self',
      tags: ['aoe'],
      effects: [{ type: 'drain', shape: 'circle', at: 'self', radius: 3, cost: 0.12, ratio: 3 }],
    },
    {
      id: 'azazel-zrtva',
      name: 'Žrtva',
      desc: 'Troši život za snažan udar u liniji.',
      cd: 9,
      target: 'aim',
      range: 7,
      effects: [{ type: 'drain', shape: 'line', length: 7, width: 1.6, cost: 0.18, ratio: 4 }],
    },
  ],
};
