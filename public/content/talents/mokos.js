import hero from '../heroes/mokos.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0,
  order: [0, 1, 2],
  stats: [
    { id: 'gusto-tkanje', name: 'Gusto tkanje', desc: '+45 života i +1 oklopa.', stats: { hp: 45, armor: 1 } },
    { id: 'zlatna-nit', name: 'Zlatna nit', desc: '+5% Mudrosti.', stats: { power: 0.05 } },
  ],
});
