import hero from '../heroes/kiklop.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0,
  order: [0, 1, 2],
  stats: [
    {
      id: 'orlovsko-oko',
      name: 'Jedno dobro oko',
      desc: '+4 štete napada i +0,15 dometa.',
      stats: { dmg: 4, range: 0.15 },
    },
    { id: 'ovcji-sir', name: 'Ovčji sir', desc: '+50 života i +1 obnove.', stats: { hp: 50, regen: 1 } },
  ],
});
