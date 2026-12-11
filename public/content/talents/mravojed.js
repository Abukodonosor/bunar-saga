import hero from '../heroes/mravojed.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0,
  order: [0, 2, 1],
  stats: [
    { id: 'debelo-krzno', name: 'Debelo krzno', desc: '+60 života i +1 oklopa.', stats: { hp: 60, armor: 1 } },
    {
      id: 'duge-kandze',
      name: 'Duge kandže',
      desc: '+5 štete napada i +2% krađe života.',
      stats: { dmg: 5, lifesteal: 0.02 },
    },
  ],
});
