import hero from '../heroes/ravijojla.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0,
  order: [0, 1, 2],
  stats: [
    { id: 'vilinska-kosa', name: 'Vilinska kosa', desc: '+45 života i +1 obnove.', stats: { hp: 45, regen: 1 } },
    {
      id: 'zategnuta-tetiva',
      name: 'Zategnuta tetiva',
      desc: '+4 štete napada i +4% brzine napada.',
      stats: { dmg: 4, atkSpeed: 0.04 },
    },
  ],
});
