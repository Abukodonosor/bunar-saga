// Zajednicko za bot testove balansa: cela partija sa botovima ili sa junacima koji ne rade nista.
import { makeSiege } from './world.js';
import { playMatch } from './bot.js';

export const HEROES = ['marko', 'perun', 'vesna', 'tesla', 'biberce', 'mravojed', 'marko', 'perun'];

export function botMatch(n, { idle = false, seed = 7, maxMin = 40 } = {}) {
  const s = makeSiege({ heroes: HEROES.slice(0, n), seed });
  const r = playMatch(s, { idle, maxMin });
  const min = r.t / 60;
  const phases = r.timeline.filter(x => x.e === 'phase').map(x => `${x.kind}@${(x.t / 60).toFixed(1)}`);
  console.log(
    `${n} igrac(a) ${idle ? 'bez akcije' : 'botovi'}: ${r.over} posle ${min.toFixed(1)} min | ${phases.join(' ')}`,
  );
  return { ...r, min, s };
}
