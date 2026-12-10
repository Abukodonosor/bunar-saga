// Pasiva: krug stete oko junaka na svake 3 s, raste sa nivoom i Mudroscu.
export default {
  id: 'gnev-predaka',
  name: 'Gnev predaka',
  type: 'passive',
  minLevel: 4,
  passive: {
    on: 'tick',
    every: 3,
    effects: [{ type: 'damage', shape: 'circle', at: 'self', radius: 3, amount: { base: 25, perLevel: 10 } }],
  },
  desc: 'Na svake 3 s udari sve oko sebe (raste sa nivoom i Mudrošću).',
};
