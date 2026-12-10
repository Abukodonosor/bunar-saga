// Tesla: lucni lanci koji skacu s mete na metu, zuto-plava struja, kalem koji zuji i svetli.
const SPARK = ['#ffffff', '#ffe08a', '#8fd0ff'];
export default {
  hero: 'tesla',
  color: '#8fd0ff',
  chain: { color: '#8fd0ff', color2: '#ffffff', w: 0.11 },
  abilities: {
    'tesla-lanac': [
      { fx: 'halo', at: 'self', r: 0.8, h: 1.6, dur: 0.4, color: '#8fd0ff' },
      { fx: 'light', at: 'self', i: 2.5, r: 5, dur: 0.35, flicker: 0.6, y: 1.5 },
      { fx: 'sfx', name: 'zap' },
    ],
    'tesla-kalem': [
      { fx: 'bolt', w: 0.3, h: 11, branches: 2, dur: 0.35, color: '#ffe08a' },
      { fx: 'shock', r: 2.2, w: 0.25, dur: 0.45, color: '#8fd0ff' },
      { fx: 'decal', kind: 'ring', r: 1.2, dur: 1, add: true, color: '#ffe08a' },
      {
        fx: 'burst',
        n: 30,
        mesh: 'box',
        speed: 5,
        up: 4,
        size: 0.07,
        life: 0.6,
        gravity: 8,
        add: true,
        stretch: 0.05,
        color: SPARK,
      },
      { fx: 'light', i: 4, r: 7, dur: 0.5, flicker: 0.5 },
      { fx: 'sfx', name: 'zap' },
    ],
    'tesla-polje': [
      { fx: 'shock', at: 'self', rk: 1, w: 0.2, dur: 0.5, color: '#9fb7ff' },
      { fx: 'halo', at: 'self', r: 1.2, h: 2, dur: 0.6, n: 2, color: '#9fb7ff' },
      { fx: 'sfx', name: 'hum' },
    ],
    // Svetska struja: Tesla se napuni (stub i prsteni), nebo potamni, pa munja preskace celu hordu
    'tesla-oluja': [
      { fx: 'dim', to: 0.45, dur: 1.8 },
      { fx: 'column', at: 'self', r: 1.1, h: 9, dur: 0.8, color: '#8fd0ff' },
      { fx: 'halo', at: 'self', r: 1.4, h: 3.5, dur: 0.9, n: 3, color: '#ffe08a' },
      { fx: 'bolt', at: 'self', w: 0.3, h: 12, branches: 3, dur: 0.4, color: '#ffffff' },
      {
        fx: 'burst',
        at: 'self',
        n: 50,
        mesh: 'box',
        speed: 6,
        up: 5,
        size: 0.07,
        life: 0.8,
        gravity: 6,
        add: true,
        stretch: 0.05,
        color: SPARK,
      },
      { fx: 'light', at: 'self', i: 6, r: 10, dur: 1.2, flicker: 0.7, y: 2.5 },
      { fx: 'shock', at: 'self', r: 5, w: 0.3, dur: 0.6, color: '#8fd0ff' },
      { fx: 'flash', a: 0.3, color: '#dff0ff' },
      { fx: 'shake', amp: 0.45, dur: 0.5 },
      { fx: 'sfx', name: 'ult' },
      { fx: 'sfx', name: 'zap', delay: 0.05 },
    ],
  },
  // lanac posle ove magije: deblji, svaki skok zasvetli
  chainBy: {
    'tesla-oluja': { color: '#8fd0ff', color2: '#ffffff', w: 0.2, light: 3.5, step: 0.035 },
  },
  zones: {
    'magnetno-polje': {
      color: '#9fb7ff',
      color2: '#ffffff',
      fill: 0.14,
      edge: 'dash',
      spin: 1.2,
      emit: { rate: 22, mesh: 'box', size: 0.06, life: 0.5, up: 0.6, add: true, inward: 3, color: SPARK },
      light: { i: 1.2, r: 5, flicker: 0.6 },
      every: { t: 0.22, steps: [{ fx: 'arc', from: 'center', w: 0.06, dur: 0.14, color: '#cfe0ff' }] },
    },
  },
  // kalem: zuji, svetli i iskri dok stoji
  summons: {
    coil: { light: { i: 1.6, r: 4.5, flicker: 0.5, y: 1.6 }, color: '#8fd0ff', spark: 6, ring: true },
  },
  transform: [
    { fx: 'bolt', at: 'self', w: 0.35, h: 14, branches: 3, dur: 0.5, count: 4, spread: 2.2, color: '#ffe08a' },
    {
      fx: 'swirl',
      at: 'self',
      n: 20,
      r: 2,
      mesh: 'box',
      size: 0.1,
      dur: 1.4,
      rise: 3,
      spin: 3,
      color: SPARK,
      add: true,
    },
  ],
};
