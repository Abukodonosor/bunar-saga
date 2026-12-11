import hero from '../heroes/patuljak.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0,
  order: [0, 1, 2],
  stats: [
    { id: 'kovana-brada', name: 'Kovana brada', desc: '+55 života i +1 oklopa.', stats: { hp: 55, armor: 1 } },
    {
      id: 'naostren-kramp',
      name: 'Naoštren kramp',
      desc: '+5 štete napada i +4% brzine napada.',
      stats: { dmg: 5, atkSpeed: 0.04 },
    },
  ],
});
