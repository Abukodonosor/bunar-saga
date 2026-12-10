// Vesnin melem: jak napitak zivota sa duzim hladjenjem.
export default {
  id: 'vesnin-melem',
  name: 'Vesnin melem',
  kind: 'consumable',
  rarity: 'redak',
  icon: 'vesnin-melem',
  cost: 160,
  stack: 3,
  use: { cd: 15, consume: true, effects: [{ type: 'heal', shape: 'self', amount: 400, pct: 0.3 }] },
  desc: 'Namaži: leči 400 + 30% života (hlađenje 15 s). Slaže se do 3.',
};
