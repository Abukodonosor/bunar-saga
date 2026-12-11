// TD (mod 'Odbrana kulama', mapa td-hodnici): cela partija sa botovima se dobija (svih 20 talasa, ~15-25 min),
// a junaci koji ne grade i ne bore se izgube (cudovista procure do bunara). Botovi su isti kao Auto play.
import test from 'node:test';
import assert from 'node:assert/strict';
import index from '../public/content/index.js';
import { createRegistry } from '../public/engine/content/registry.js';
import { createNav } from '../public/engine/world/nav.js';
import { createSiege, takeEvents } from '../public/engine/sim/siege.js';
import { playMatch } from '../public/engine/sim/bot.js';

const content = createRegistry(index);
const map = content.map('td-hodnici');
const HEROES = ['marko', 'perun', 'vesna', 'tesla'];

function tdMatch(n, { idle = false, seed = 3 } = {}) {
  const s = createSiege({
    content,
    nav: createNav(map),
    map,
    mode: 'td',
    players: HEROES.slice(0, n).map((heroId, i) => ({ id: `p${i + 1}`, heroId, color: '#ffffff', slot: i })),
    seed,
  });
  takeEvents(s);
  const r = playMatch(s, { idle, maxMin: 40, recall: true, push: true });
  const min = r.t / 60;
  console.log(
    `TD ${n} igrac(a) ${idle ? 'bez akcije' : 'botovi'}: ${r.over} posle ${min.toFixed(1)} min, talas ${s.td.wave}`,
  );
  return { ...r, min, s };
}

for (const n of [1, 4])
  test(`TD ${n} igrac(a): botovi grade kule i pobede posle svih talasa za 15-25 min`, () => {
    const r = tdMatch(n);
    assert.equal(r.over, 'won');
    assert.equal(r.s.td.wave, r.s.mode.td.waves.count);
    assert.ok(r.min >= 15 && r.min <= 25, `${r.min.toFixed(1)} min`);
    assert.ok(r.s.td.towers.length >= 10 * n, `kula: ${r.s.td.towers.length}`);
  });

test('TD: junaci bez akcije izgube (bunar padne pre poslednjeg talasa)', () => {
  const r = tdMatch(2, { idle: true });
  assert.equal(r.over, 'lost');
  assert.ok(r.s.td.wave < r.s.mode.td.waves.count, `talas ${r.s.td.wave}`);
});
