import hero from '../heroes/stribog.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0,
  order: [0, 2, 1],
  stats: [
    { id: 'lak-kao-pero', name: 'Lak kao pero', desc: '+0,1 brzine i +35 života.', stats: { speed: 0.1, hp: 35 } },
    { id: 'oluja-u-grudima', name: 'Oluja u grudima', desc: '+5% Mudrosti.', stats: { power: 0.05 } },
  ],
});
