// Napitak gvozdene koze: privremeni stit koji upija stetu.
export default {
  id: 'napitak-gvozda',
  name: 'Napitak gvozdene kože',
  kind: 'consumable',
  rarity: 'obican',
  icon: 'napitak-gvozda',
  cost: 100,
  stack: 3,
  use: { cd: 20, consume: true, effects: [{ type: 'shield', shape: 'self', amount: 350, dur: 12 }] },
  desc: 'Popij: 12 s štit koji upija 350 štete. Slaže se do 3.',
};
