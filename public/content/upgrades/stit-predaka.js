// Pasiva: povremeni stit.
export default {
  id: 'stit-predaka',
  name: 'Štit predaka',
  type: 'passive',
  minLevel: 8,
  passive: {
    on: 'tick',
    every: 12,
    effects: [{ type: 'shield', shape: 'self', amount: { base: 100, perLevel: 25 }, dur: 5 }],
  },
  desc: 'Na svakih 12 s dobijaš štit koji raste sa nivoom.',
};
