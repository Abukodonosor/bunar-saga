import hero from '../heroes/biberce.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0,
  order: [0, 1, 2],
  stats: [
    { id: 'brze-noge', name: 'Brze noge', desc: '+0,15 brzine i +30 života.', stats: { speed: 0.15, hp: 30 } },
    {
      id: 'ostar-um',
      name: 'Oštar um',
      desc: '+5 štete napada i 2% kraće hlađenje magija.',
      stats: { dmg: 5, cdr: 0.02 },
    },
  ],
});
