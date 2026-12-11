import hero from '../heroes/dazbog.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0,
  order: [0, 2, 1],
  stats: [
    { id: 'suncev-zar', name: 'Sunčev žar', desc: '+5% Mudrosti.', stats: { power: 0.05 } },
    { id: 'zlatni-stit', name: 'Zlatni štit', desc: '+45 života i +1 oklopa.', stats: { hp: 45, armor: 1 } },
  ],
});
