// Mape kao tekst (vidi grid.js): '.' slobodno, '#' stena, 'W' bunar, 'G' kapija.
import { fromAscii } from './grid.js';

export const MAPS = {
  // Dolina bunara: bunar 3x3 u sredini, 4 kapije na sredinama ivica, malo stena za pocetni lavirint.
  dolina: {
    id: 'dolina',
    name: 'Dolina bunara',
    rows: [
      '##.........G.........##',
      '#.....................#',
      '......##.......##......',
      '......#.........#......',
      '.......................',
      '..##...............##..',
      '.......................',
      '..........WWW..........',
      'G.........WWW.........G',
      '..........WWW..........',
      '.......................',
      '..##...............##..',
      '.......................',
      '......#.........#......',
      '......##.......##......',
      '#.....................#',
      '##.........G.........##',
    ],
  },
};

export const loadMap = id => {
  const def = MAPS[id];
  if (!def) throw new Error(`Nepoznata mapa: ${id}`);
  return { ...def, grid: fromAscii(def.rows) };
};
