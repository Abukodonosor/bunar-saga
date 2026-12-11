import hero from '../heroes/gilgames.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 1,
  order: [1, 0, 2],
  stats: [
    { id: 'zidine-uruka', name: 'Zidine Uruka', desc: '+55 života i +1 oklopa.', stats: { hp: 55, armor: 1 } },
    { id: 'kraljevski-mac', name: 'Kraljevski mač', desc: '+6 štete napada.', stats: { dmg: 6 } },
  ],
});
