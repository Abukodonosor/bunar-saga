import hero from '../heroes/vesna.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0,
  order: [0, 1, 2],
  stats: [
    { id: 'mlado-lisce', name: 'Mlado lišće', desc: '+45 života i +1 obnove.', stats: { hp: 45, regen: 1 } },
    { id: 'sok-zemlje', name: 'Sok zemlje', desc: '+5% Mudrosti.', stats: { power: 0.05 } },
  ],
});
