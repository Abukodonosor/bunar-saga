import hero from '../heroes/perun.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0,
  order: [0, 1, 2],
  stats: [
    { id: 'munja-u-oku', name: 'Munja u oku', desc: '+5% Mudrosti.', stats: { power: 0.05 } },
    { id: 'hrastova-kora', name: 'Hrastova kora', desc: '+50 života i +1 oklopa.', stats: { hp: 50, armor: 1 } },
  ],
});
