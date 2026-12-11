import hero from '../heroes/jarilo.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0,
  order: [0, 2, 1],
  stats: [
    { id: 'prolecna-krv', name: 'Prolećna krv', desc: '+50 života i +1 obnove.', stats: { hp: 50, regen: 1 } },
    {
      id: 'ostar-srp',
      name: 'Oštar srp',
      desc: '+5 štete napada i +3% brzine napada.',
      stats: { dmg: 5, atkSpeed: 0.03 },
    },
  ],
});
