// Pocetne tacke junaka (docs/TD-REDIZAJN.md odeljak 2.1): mapa ih sme zadati (`heroStarts`, samo mesta, bez vlasnika),
// igraci se rasporedjuju redom, a pocetak ne daje ni pravo ni ogranicenje gradnje: junaci sa razlicitih strana grade
// na istom mestu, i svako gradi bilo gde gde stigne.
import test from 'node:test';
import assert from 'node:assert/strict';
import { index, makeTd, buildAt, spots } from './helpers/td.js';
import { createRegistry } from '../public/engine/content/registry.js';
import { validateMap } from '../public/engine/world/nav.js';
import { siegeCommand } from '../public/engine/sim/siege.js';

const clone = o => JSON.parse(JSON.stringify(o));
// td-centar sa cetiri pocetne tacke na razlicitim stranama prstena
function withStarts() {
  const maps = index.maps.map(m => {
    if (m.id !== 'td-centar') return m;
    const c = clone(m);
    c.heroStarts = [
      { x: 88, z: 40 },
      { x: 136, z: 88 },
      { x: 88, z: 136 },
      { x: 40, z: 88 },
    ];
    return c;
  });
  return createRegistry({ ...index, maps });
}

test('mapa sme da zada pocetne tacke; igraci se rasporedjuju redom, bez njih je krug oko Bunara', () => {
  const reg = withStarts();
  assert.deepEqual(validateMap(reg.map('td-centar')), []);
  const s = makeTd({ n: 5, registry: reg });
  assert.deepEqual(
    s.heroes.slice(0, 4).map(h => [h.x, h.z]),
    reg.map('td-centar').heroStarts.map(p => [p.x, p.z]),
  );
  assert.ok(Math.hypot(s.heroes[4].x - 88, s.heroes[4].z - 40) < 2, 'peti deli prvu tacku, malo pomeren');
  const d = makeTd({ n: 3 });
  for (const h of d.heroes) assert.ok(Math.hypot(h.x - d.well.x, h.z - d.well.z) < 6, 'podrazumevano oko Bunara');
});

test('junaci sa razlicitih pocetnih tacaka grade na ISTOM mestu, i svako bilo gde', () => {
  const s = makeTd({ n: 4, registry: withStarts(), gold: 1e6 });
  const [a, b] = spots(s, { gap: 3 });
  // prvi gradi, pa proda; drugi (sa suprotne strane mape) gradi na istom mestu
  const r1 = buildAt(s, 'p1', 'zid', a);
  assert.ok(r1.ok, r1.reason);
  const h1 = s.players.p1;
  assert.ok(siegeCommand(s, 'p1', { kind: 'sell', tower: r1.id }).ok);
  assert.ok(buildAt(s, 'p3', 'zid', a).ok, 'isto mesto, drugi pocetak');
  // svaki od cetiri junaka gradi i daleko od svog pocetka (na mestu b, istom za sve), redom posle prodaje
  for (const pid of ['p2', 'p4', 'p1']) {
    const r = buildAt(s, pid, 'strelara', b);
    assert.ok(r.ok, `${pid}: ${r.reason}`);
    const h = s.players[pid];
    assert.ok(siegeCommand(s, pid, { kind: 'sell', tower: r.id }).ok);
    void h;
  }
  void h1;
});
