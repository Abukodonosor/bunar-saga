import hero from '../heroes/herkul.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 1,
  order: [1, 0, 2],
  stats: [
    { id: 'lavlja-koza', name: 'Lavlja koža', desc: '+65 života i +1 oklopa.', stats: { hp: 65, armor: 1 } },
    {
      id: 'maslinova-toljaga',
      name: 'Maslinova toljaga',
      desc: '+5 štete napada i +3% brzine napada.',
      stats: { dmg: 5, atkSpeed: 0.03 },
    },
  ],
});
