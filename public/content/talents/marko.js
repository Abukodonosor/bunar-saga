import hero from '../heroes/marko.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0,
  order: [0, 1, 2],
  stats: [
    { id: 'tvrdoglavost', name: 'Marko se ne savija', desc: '+70 života i +1 oklopa.', stats: { hp: 70, armor: 1 } },
    {
      id: 'teska-ruka',
      name: 'Teška ruka',
      desc: '+5 štete napada i +4% brzine napada.',
      stats: { dmg: 5, atkSpeed: 0.04 },
    },
  ],
});
