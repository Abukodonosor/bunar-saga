import hero from '../heroes/kamenko.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 1,
  order: [1, 2, 0],
  stats: [
    { id: 'granit', name: 'Granit', desc: '+60 života i +2 oklopa.', stats: { hp: 60, armor: 2 } },
    { id: 'kamena-pesnica', name: 'Kamena pesnica', desc: '+5 štete napada.', stats: { dmg: 5 } },
  ],
});
