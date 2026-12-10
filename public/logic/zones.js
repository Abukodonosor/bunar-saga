// Zone kampanje: mapa, talasi, boss i tema za crtanje. CISTO. Dolina je slobodna igra (10 talasa, bez bosa);
// Mocvara -> Suma -> Planina se otkljucavaju redom (campaign.js). Poslednji talas svake zone dovodi bosa.
import { WAVES } from './waves.js';

const g = (type, count, gap, delay, gate = 'all') => ({ type, count, gap, delay, gate });

export const ZONES = {
  dolina: { id: 'dolina', map: 'dolina', theme: 'dolina', boss: null, waves: WAVES },
  mocvara: {
    id: 'mocvara',
    map: 'mocvara',
    theme: 'mocvara',
    boss: 'queen',
    waves: [
      [g('mud', 6, 1.5, 0)],
      [g('mud', 6, 1.1, 0), g('quick', 4, 0.9, 5)],
      [g('soot', 5, 1.2, 0), g('mud', 6, 1.0, 3)],
      [g('armor', 2, 3, 0), g('mud', 8, 0.8, 2)],
      [g('quick', 10, 0.5, 0), g('soot', 5, 1.0, 5)],
      [g('queen', 1, 1, 0, 0), g('mud', 8, 1.0, 3), g('soot', 5, 1.2, 10)],
    ],
  },
  suma: {
    id: 'suma',
    map: 'suma',
    theme: 'suma',
    boss: 'stump',
    waves: [
      [g('mud', 5, 1.4, 0)],
      [g('quick', 6, 0.8, 0), g('mud', 4, 1.2, 4)],
      [g('armor', 2, 3, 0), g('quick', 5, 0.7, 3)],
      [g('soot', 6, 1.0, 0), g('mud', 6, 0.9, 2)],
      [g('armor', 3, 2.5, 0), g('soot', 5, 0.9, 4)],
      [g('quick', 12, 0.4, 0), g('armor', 3, 2, 5)],
      [g('stump', 1, 1, 0, 0), g('armor', 3, 2.5, 4), g('quick', 8, 0.6, 8), g('soot', 6, 1, 12)],
    ],
  },
  planina: {
    id: 'planina',
    map: 'planina',
    theme: 'planina',
    boss: 'eagle',
    waves: [
      [g('mud', 5, 1.4, 0)],
      [g('soot', 4, 1.2, 0), g('mud', 5, 1.0, 3)],
      [g('quick', 8, 0.6, 0), g('soot', 4, 1.0, 4)],
      [g('armor', 3, 2.5, 0), g('mud', 6, 0.8, 2)],
      [g('soot', 8, 0.8, 0), g('quick', 8, 0.5, 4)],
      [g('armor', 4, 2, 0), g('soot', 6, 0.8, 3)],
      [g('quick', 12, 0.4, 0), g('armor', 4, 1.8, 3), g('soot', 8, 0.7, 6)],
      [g('eagle', 1, 1, 0, 0), g('soot', 10, 0.8, 3), g('armor', 4, 2, 6), g('quick', 10, 0.5, 10)],
    ],
  },
};
export const CAMPAIGN = ['mocvara', 'suma', 'planina'];
export const zoneOf = id => ZONES[id] ?? null;
