import hero from '../heroes/tesla.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0,
  order: [0, 1, 2],
  stats: [
    { id: 'visoki-napon', name: 'Visoki napon', desc: '+5% Mudrosti.', stats: { power: 0.05 } },
    {
      id: 'besane-noci',
      name: 'Besane noći',
      desc: '3% kraće hlađenje magija i +30 života.',
      stats: { cdr: 0.03, hp: 30 },
    },
  ],
});
