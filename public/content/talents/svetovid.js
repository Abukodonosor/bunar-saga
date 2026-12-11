import hero from '../heroes/svetovid.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0,
  order: [0, 2, 1],
  stats: [
    { id: 'cetiri-straze', name: 'Četiri straže', desc: '+55 života i +1 oklopa.', stats: { hp: 55, armor: 1 } },
    {
      id: 'ratni-mac',
      name: 'Ratni mač',
      desc: '+5 štete napada i +3% brzine napada.',
      stats: { dmg: 5, atkSpeed: 0.03 },
    },
  ],
});
