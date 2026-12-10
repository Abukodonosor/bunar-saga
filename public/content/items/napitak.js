// Napitak: potrosni, slaze se.
export default {
  id: 'napitak',
  name: 'Napitak',
  kind: 'consumable',
  rarity: 'obican',
  icon: 'napitak',
  cost: 60,
  stack: 5,
  use: { cd: 2, consume: true, effects: [{ type: 'heal', shape: 'self', amount: 250, pct: 0.15 }] },
  desc: 'Popij: leči 250 + 15% života. Slaže se do 5.',
};
