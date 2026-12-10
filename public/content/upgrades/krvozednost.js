// Pasiva: svako ubistvo malo leci.
export default {
  id: 'krvozednost',
  name: 'Krvožednost',
  type: 'passive',
  passive: { on: 'kill', effects: [{ type: 'heal', shape: 'self', amount: 0, pct: 0.02 }] },
  desc: 'Svako ubistvo vraća 2% najvećeg života.',
};
