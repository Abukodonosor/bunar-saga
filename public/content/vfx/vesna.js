// Vesna: korenje probija tlo, latice i lisce kruze, meko zeleno-zlatno svetlo proleca.
const PETALS = ['#ffb3d1', '#ffd6e6', '#ffffff', '#ffe08a'];
const LEAVES = ['#7fd35a', '#5aa83a', '#a8e070'];
const ROOTS = ['#6b4528', '#7a5232', '#5a3a20', '#4f7a2a'];
export default {
  hero: 'vesna',
  color: '#8bd45c',
  abilities: {
    // trnje: zid od korenja i trnja izbije poprecno na nisan (zid crta `walls.trnje`)
    'vesna-trnje': [
      { fx: 'crack', n: 7, rk: 1, r: 3, dur: 1.8, color: '#5a3a20', dark: true },
      { fx: 'burst', n: 26, mesh: 'oct', speed: 3, up: 4, size: 0.12, life: 1, gravity: 4, color: LEAVES },
      {
        fx: 'burst',
        n: 16,
        mesh: 'ball',
        speed: 2,
        up: 1,
        size: 0.3,
        size1: 0.6,
        life: 0.7,
        color: '#8a6a48',
        alpha: 0.6,
      },
      { fx: 'light', i: 2, r: 6, dur: 0.6, color: '#a8ff8a' },
      { fx: 'sfx', name: 'roots' },
    ],
    'vesna-lek': [
      { fx: 'shock', at: 'self', r: 9, w: 0.12, dur: 0.9, color: '#9dff8a' },
      { fx: 'halo', at: 'self', r: 1.3, h: 2.6, dur: 1, n: 3, color: '#9dff8a' },
      { fx: 'swirl', at: 'self', n: 22, r: 1.6, mesh: 'star', size: 0.18, dur: 1.4, rise: 2.4, spin: 2, color: PETALS },
      { fx: 'light', at: 'self', i: 2.2, r: 7, dur: 0.9, color: '#b8ff9a' },
      { fx: 'sfx', name: 'chime' },
    ],
    'vesna-cvet': [
      { fx: 'shock', at: 'self', r: 8, w: 0.12, dur: 0.8, color: '#ffb3d1' },
      { fx: 'dome', at: 'self', r: 1.3, dur: 1.3, color: '#ffb3d1' },
      { fx: 'swirl', at: 'self', n: 26, r: 1.4, mesh: 'star', size: 0.2, dur: 1.6, rise: 0.8, spin: 3, color: PETALS },
      { fx: 'light', at: 'self', i: 1.6, r: 5, dur: 0.8, color: '#ffc0e0' },
      { fx: 'sfx', name: 'chime' },
    ],
    // Budjenje proleca: tlo procveta - koren i cvece niču u celom krugu, vrtlog latica, toplo svetlo
    'vesna-budjenje': [
      { fx: 'dim', to: 0.62, dur: 1.6 },
      { fx: 'flash', a: 0.22, color: '#fff4c0' },
      { fx: 'shake', amp: 0.3, dur: 0.4 },
      { fx: 'shock', rk: 1.1, w: 0.35, dur: 0.7, color: '#c8ff8a' },
      { fx: 'shock', rk: 1.4, w: 0.2, dur: 0.9, color: '#ffb3d1', delay: 0.15 },
      { fx: 'spikes', rk: 1, n: 30, mesh: 'cone', h: 1.4, dur: 2.2, color: ROOTS },
      {
        fx: 'spikes',
        rk: 0.95,
        n: 26,
        mesh: 'star',
        h: 0.5,
        dur: 7,
        color: PETALS,
        fill: true,
        delay: 0.2,
        flower: true,
      },
      { fx: 'swirl', rk: 0.9, n: 50, mesh: 'star', size: 0.22, dur: 2.4, rise: 3, spin: 1.4, color: PETALS },
      { fx: 'burst', n: 40, mesh: 'oct', speed: 4, up: 5, size: 0.13, life: 1.4, gravity: 3, color: LEAVES },
      { fx: 'light', i: 4, r: 11, dur: 1.6, y: 3, color: '#d8ffa0' },
      { fx: 'sfx', name: 'ult' },
      { fx: 'sfx', name: 'roots', delay: 0.05 },
    ],
  },
  walls: {
    trnje: { mesh: 'cone', color: ROOTS, h: 1.4, glow: 0, thorns: '#8bd45c' },
  },
  zones: {
    prolece: {
      color: '#9dff8a',
      color2: '#ffb3d1',
      fill: 0.08,
      edge: 'ring',
      spin: 0.4,
      emit: { rate: 10, mesh: 'star', size: 0.12, life: 1.3, up: 1, color: PETALS, float: true },
      light: { i: 0.9, r: 6, flicker: 0.1, color: '#b8ff9a' },
    },
    livada: {
      color: '#8bd45c',
      color2: '#ffb3d1',
      fill: 0.22,
      edge: 'dash',
      spin: 0.15,
      emit: { rate: 18, mesh: 'star', size: 0.14, life: 1.4, up: 1.2, color: PETALS, float: true },
      light: { i: 1.2, r: 6, flicker: 0.1, color: '#c8ff9a' },
    },
  },
  transform: [
    { fx: 'spikes', at: 'self', r: 3, n: 24, mesh: 'star', h: 0.5, dur: 3, color: PETALS, fill: true, flower: true },
    { fx: 'swirl', at: 'self', n: 40, r: 2.2, mesh: 'star', size: 0.22, dur: 1.8, rise: 4, spin: 2, color: PETALS },
  ],
};
