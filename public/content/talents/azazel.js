import hero from '../heroes/azazel.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0,
  order: [0, 2, 1],
  stats: [
    {
      id: 'jarecja-krv',
      name: 'Jareća krv',
      desc: '+60 života i +2% krađe života.',
      stats: { hp: 60, lifesteal: 0.02 },
    },
    { id: 'crno-gvozdje', name: 'Crno gvožđe', desc: '+6 štete napada.', stats: { dmg: 6 } },
  ],
});
