// Zajednicko za bot testove balansa: cela partija sa botovima (ili junacima koji ne rade nista) na PRAVOJ mapi
// dolina-osam (zamak, kapije, kasarne ~200 polja od bunara), sa istim podesavanjima botova kao Auto play u
// pregledacu (povratak i napad). Mala test-mapa je ranije davala dobro trajanje dok se prava partija nije zavrsavala.
import index from '../../public/content/index.js';
import { createRegistry } from '../../public/engine/content/registry.js';
import { createNav } from '../../public/engine/world/nav.js';
import { createSiege } from '../../public/engine/sim/siege.js';
import { playMatch } from './bot.js';

export const HEROES = ['marko', 'perun', 'vesna', 'tesla', 'biberce', 'mravojed', 'marko', 'perun'];
const content = createRegistry(index);
const map = content.map('dolina-osam');

export function botMatch(n, { idle = false, seed = 7, maxMin = 40, difficulty = 1 } = {}) {
  // nav po partiji: kapije ga menjaju tokom igre (blokade), pa se ne deli izmedju partija
  const s = createSiege({
    content,
    nav: createNav(map),
    map,
    mode: 'opsada',
    players: HEROES.slice(0, n).map((heroId, i) => ({ id: 'p' + (i + 1), heroId, color: '#ff0000' })),
    seed,
    difficulty,
  });
  const r = playMatch(s, { idle, maxMin, recall: true, push: true });
  const min = r.t / 60;
  const phases = r.timeline.filter(x => x.e === 'phase').map(x => `${x.kind}@${(x.t / 60).toFixed(1)}`);
  console.log(
    `${n} igrac(a) ${idle ? 'bez akcije' : 'botovi'} (dolina-osam): ${r.over} posle ${min.toFixed(1)} min | ${phases.join(' ')}`,
  );
  return { ...r, min, s };
}
