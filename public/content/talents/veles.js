import hero from '../heroes/veles.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0,
  order: [0, 2, 1],
  stats: [
    { id: 'medvedja-koza', name: 'Medveđa koža', desc: '+55 života i +1 oklopa.', stats: { hp: 55, armor: 1 } },
    {
      id: 'zmijska-mudrost',
      name: 'Zmijska mudrost',
      desc: '+3 štete napada i +4% Mudrosti.',
      stats: { dmg: 3, power: 0.04 },
    },
  ],
});
