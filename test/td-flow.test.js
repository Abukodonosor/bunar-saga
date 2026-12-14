// Polje puta kroz lavirint (engine/world/td-flow.js): zid produzava put, zatvoren put ide kroz najslabiju i najblizu
// kulu, rusenje ga otvara, a preracunavanje samo izmenjenog dela daje isto sto i racunanje iz pocetka.
import test from 'node:test';
import assert from 'node:assert/strict';
import map from '../public/content/maps/td-centar.js';
import { createTdGrid } from '../public/engine/world/td.js';
import { createFlow, tracePath, turns, BLOCK } from '../public/engine/world/td-flow.js';

// mala mapa: hodnik sirok `W` polja, Bunar dole
function corridor(W = 7, H = 30) {
  const n = W * H;
  return { w: W, h: H, walk: new Uint8Array(n).fill(1), level: new Uint8Array(n), well: { x: W / 2, z: H - 1 } };
}
const at = (g, x, z) => z * g.w + x;
const row = (g, z, from, to, c) => Array.from({ length: to - from + 1 }, (_, k) => [at(g, from + k, z), c]);
const TOWER = BLOCK + 10;

test('zid sa jednim prolazom produzava put; naizmenicni prolazi prave cik-cak', () => {
  const g = corridor(),
    f = createFlow(g),
    from = at(g, 3, 0);
  const free = tracePath(f, from).len;
  f.update(row(g, 6, 0, 5, TOWER));
  const one = tracePath(f, from).len;
  f.update(row(g, 10, 1, 6, TOWER));
  f.update(row(g, 14, 0, 5, TOWER));
  const p = tracePath(f, from);
  assert.ok(one > free + 1 && p.len > one + 5 && p.open, `${free} ${one} ${p.len}`);
  assert.ok(
    p.cells.every(i => !f.toll[i]),
    'put ne ide kroz kule dok ima slobodnog',
  );
  assert.ok(turns(f, p.cells).length >= 6 && turns(f, p.cells).length < p.cells.length);
});

test('zatvoren put: najslabija kula u redu, a od jednakih najbliza; rusenje otvara put', () => {
  const g = corridor(),
    f = createFlow(g);
  f.update(row(g, 10, 0, 6, BLOCK + 200));
  f.update([[at(g, 5, 10), BLOCK + 5]]);
  let p = tracePath(f, at(g, 1, 0));
  assert.equal(p.open, false);
  assert.equal(p.wall, at(g, 5, 10), 'slabija iako je dalja');
  f.update([[at(g, 5, 10), BLOCK + 200]]);
  p = tracePath(f, at(g, 1, 0));
  assert.equal(p.wall, at(g, 1, 10), 'jednake: pravo ispred');
  // dva reda ili jedan: bira mesto gde je samo jedna kula debljina
  f.update(row(g, 11, 0, 4, BLOCK));
  assert.ok([at(g, 5, 10), at(g, 6, 10)].includes(tracePath(f, at(g, 1, 0)).wall));
  f.update([[at(g, 6, 10), 0]]);
  p = tracePath(f, at(g, 1, 0));
  assert.ok(p.open && p.cells.includes(at(g, 6, 10)));
});

test('delimicno preracunavanje = racunanje iz pocetka, posle 300 nasumicnih izmena na pravoj mapi', () => {
  const g = createTdGrid(map),
    f = createFlow(g);
  const cells = [];
  for (let i = 0; i < g.walk.length; i++) if (g.walk[i]) cells.push(i);
  let s = 99,
    most = 0;
  const rnd = k => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0), (s >>> 8) % k);
  const state = new Map();
  for (let k = 0; k < 300; k++) {
    const c = cells[rnd(cells.length)],
      v = state.get(c) ? 0 : BLOCK + rnd(300);
    const ch = [c, c + 1, c + g.w, c + g.w + 1].filter(i => g.walk[i]).map(i => [i, v]);
    for (const [i] of ch) state.set(i, v);
    f.update(ch);
    most = Math.max(most, f.stats.cells);
    if (k % 60 !== 59) continue;
    const full = createFlow(g);
    full.update([...state]);
    assert.deepEqual(f.cost, full.cost, `cena posle ${k + 1} izmena`);
    assert.deepEqual(f.dirX, full.dirX);
    assert.deepEqual(f.dirZ, full.dirZ);
  }
  assert.ok(most < cells.length, `najvise dirnutih ${most} od ${cells.length}`);
});

test('brzina: jedna kula na putu se uracuna za nekoliko milisekundi', () => {
  const f = createFlow(createTdGrid(map)),
    p = tracePath(f, 8 * map.size[0] + 88);
  const t0 = performance.now();
  let sum = 0;
  for (let k = 0; k < 40; k++) {
    const c = p.cells[10 + k];
    f.update([[c, BLOCK]]);
    sum += f.stats.cells;
    f.update([[c, 0]]);
  }
  const ms = (performance.now() - t0) / 80;
  console.log(`td-flow: izmena ${ms.toFixed(2)} ms, prosecno ${Math.round(sum / 40)} polja`);
  assert.ok(ms < 15, `${ms}`);
});
