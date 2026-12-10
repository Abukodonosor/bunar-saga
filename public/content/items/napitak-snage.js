// Napitak snage: privremeno jaci i brzi napadi (buff efekti).
export default {
  id: 'napitak-snage',
  name: 'Napitak snage',
  kind: 'consumable',
  rarity: 'obican',
  icon: 'napitak-snage',
  cost: 110,
  stack: 3,
  use: {
    cd: 20,
    consume: true,
    effects: [
      { type: 'buff', shape: 'self', stat: 'dmg', value: 0.35, dur: 20 },
      { type: 'buff', shape: 'self', stat: 'atkSpeed', value: 0.15, dur: 20 },
    ],
  },
  desc: 'Popij: 20 s udaraš 35% jače i 15% brže. Slaže se do 3.',
};
