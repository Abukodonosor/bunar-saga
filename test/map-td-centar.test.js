// Zajednicka TD mapa "Bunar u sredini" (docs/MAPA.md, odeljak 11): Bunar i junaci u centru, 8 ulaza na rubu, rute koje
// se dvaput racvaju i spajaju, gradnja uz sve puteve bez zona, put koji kula ne moze da zatvori.
import test from 'node:test';
import assert from 'node:assert/strict';
import map from '../public/content/maps/td-centar.js';
import generate from '../public/content/maps/gen/td-centar.gen.js';
import { createNav, validateMap } from '../public/engine/world/nav.js';
import {
  routeFor,
  allRoutes,
  createTdGrid,
  canBuildCells,
  laneCorridors,
  routeField,
} from '../public/engine/world/td.js';

const clone = o => JSON.parse(JSON.stringify(o));
const [W, H] = map.size;

test('mapa je ispravna, odgovara generatoru, Bunar je u sredini i nema zona po igracu', () => {
  assert.deepEqual(validateMap(map), []);
  assert.deepEqual(clone(generate()), clone(map), 'mapa je napravljena poslednjom verzijom generatora');
  assert.deepEqual([map.well.x, map.well.z], [W / 2, H / 2]);
  assert.equal(map.lanes.length, 8);
  assert.ok(map.lanes.every(l => l.owner === undefined && l.build === undefined && l.color === undefined));
  assert.equal(map.starts, undefined);
  // ulazi su oko celog ruba: svaki drugi ugao od 45 stepeni
  const deg = map.lanes.map(
    l => Math.round((Math.atan2(l.spawn.z - H / 2, l.spawn.x - W / 2) * 180) / Math.PI + 360) % 360,
  );
  assert.deepEqual(
    [...deg].sort((a, b) => a - b),
    [0, 45, 90, 135, 180, 225, 270, 315],
  );
});

test('svaki ulaz ima 4 rute slicne duzine koje se racvaju, spajaju i zavrsavaju kod Bunara', () => {
  const nav = createNav(map);
  for (const l of map.lanes) {
    const routes = allRoutes(map, l.id);
    assert.equal(routes.length, 4, l.id);
    const ends = routes.map(r => r.at(-1));
    assert.equal(new Set(ends).size, 3, `${l.id}: dve rute dele poslednji deo (spajanje)`);
    for (let k = 0; k < 4; k++) {
      const { points } = routeFor(map, l.id, k);
      let len = 0;
      for (let i = 1; i < points.length; i++)
        len += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
      assert.ok(len > 100 && len < 135, `${l.id}: ${len.toFixed(0)}`);
      for (const [x, z] of points.slice(0, -1)) assert.ok(nav.walkable(x, z), `${l.id} (${x}, ${z})`);
    }
  }
  // susedni ulazi dele prolaze: isti odsecak puta u vise staza
  const key = p => [p.points.at(0), p.points.at(-1)].map(String).sort().join('|');
  const ends = map.paths.filter(p => !p.next.length).map(key);
  assert.equal(new Set(ends).size, 8, '24 zavrsna dela idu kroz 8 istih prolaza');
});

test('gradnja: uz put sme, na putu i u kamenom krugu ne; ni sa svim poljima zauzetim put se ne zatvara', () => {
  const g = createTdGrid(map),
    at = (x, z) => z * W + x;
  const cx = W / 2;
  assert.equal(g.path[at(cx, 62)], 1, 'sredina severnog puta');
  assert.equal(g.zone[at(cx + 3, 60)], 1, 'pored puta se gradi');
  assert.equal(g.zone[at(cx + 8, cx)], 0, 'kameni krug je slobodan');
  let n = 0;
  for (let i = 0; i < g.zone.length; i++) if (g.zone[i] && !g.path[i]) ((g.blocked[i] = 1), n++);
  assert.ok(n > 5000, `${n} polja za gradnju`);
  for (const l of map.lanes) {
    const { deny } = laneCorridors(map, g, l.id),
      i = at(Math.floor(l.spawn.x), Math.floor(l.spawn.z));
    for (const d of deny) assert.ok(Number.isFinite(routeField(g, d).dist[i]), l.id);
  }
  assert.equal(
    canBuildCells(createTdGrid(map), [
      [cx + 3, 60],
      [cx + 4, 60],
    ]).ok,
    true,
  );
});

test('validator: zajednicka mapa ne sme da ima vlasnike, a build mora da ostavi mesta', () => {
  const bad = (fn, re) => {
    const m = clone(map);
    fn(m);
    assert.ok(
      validateMap(m).some(e => re.test(e)),
      `${re}`,
    );
  };
  bad(m => (m.lanes[0].owner = 0), /nema owner/);
  bad(m => (m.build = { near: 3, clear: 2, keep: 0 }), /near >= clear/);
});
