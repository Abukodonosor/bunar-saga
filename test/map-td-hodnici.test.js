// TD mapa "Hodnici osam zastava" (docs/MAPA.md, odeljak 10): graf puteva sa racvanjem i spajanjem, zone igraca,
// pocetne tacke i pravilo gradnje (put do bunara se nikad ne zatvara).
import test from 'node:test';
import assert from 'node:assert/strict';
import maps from '../public/content/maps/index.js';
import map from '../public/content/maps/td-hodnici.js';
import generate from '../public/content/maps/gen/td-hodnici.gen.js';
import { createNav, validateMap, gateCells } from '../public/engine/world/nav.js';
import {
  routeFor,
  allRoutes,
  pickBranch,
  createTdGrid,
  canBuild,
  build,
  unbuild,
  allSpawnsReach,
} from '../public/engine/world/td.js';
import { openLanes } from '../public/engine/world/lanes.js';
import { PLAYER_COLORS } from '../public/logic/chars.js';

const clone = o => JSON.parse(JSON.stringify(o));
const inRect = (r, x, z) => x >= r[0] && z >= r[1] && x < r[0] + r[2] && z < r[1] + r[3];

test('td-hodnici je u registru, prolazi validaciju i odgovara generatoru', () => {
  assert.ok(maps.includes(map));
  assert.deepEqual(validateMap(map), []);
  assert.equal(map.mode, 'td');
  assert.equal(map.layout, 'td-v1');
  assert.deepEqual(clone(generate()), clone(map), 'mapa je napravljena poslednjom verzijom generatora');
});

test('td-hodnici: 8 staza, svaka pripada jednom slotu u boji igraca, start je u njegovoj zoni', () => {
  assert.equal(map.lanes.length, 8);
  assert.deepEqual(map.lanes.map(l => l.owner).sort(), [0, 1, 2, 3, 4, 5, 6, 7]);
  for (const l of map.lanes) {
    assert.equal(l.color, PLAYER_COLORS[l.owner]);
    const s = map.starts.find(q => q.slot === l.owner);
    assert.ok(s && l.build.some(r => inRect(r, s.x, s.z)), `start slota ${l.owner}`);
    // soba za lavirint: grane su siroke 7-14 polja
    const widths = l.build.slice(1, -1).map(r => r[2]);
    assert.ok(widths.length >= 2 && widths.every(v => v >= 7 && v <= 14), `${l.id}: ${widths}`);
  }
  // raspored kao uzor: tri sobe gore, levo i desno na sredini, dve dole pored baze, baza dole u sredini
  const room = l => l.corridor[0];
  const top = map.lanes.filter(l => room(l)[1] < 40),
    mid = map.lanes.filter(l => room(l)[1] >= 40 && room(l)[1] < 150),
    low = map.lanes.filter(l => room(l)[1] >= 150);
  assert.deepEqual([top.length, mid.length, low.length], [3, 3, 2]);
  const [bx, bz, bw] = map.castle.rect;
  assert.ok(Math.abs(bx + bw / 2 - map.size[0] / 2) < 1 && bz > map.size[1] * 0.55, 'baza dole u sredini');
});

test('td-hodnici: svaka staza se racva (2-3 grane) i spaja; svaka ruta je prohodna i zavrsava kod bunara', () => {
  const nav = createNav(map);
  for (const l of map.lanes) {
    const routes = allRoutes(map, l.id);
    assert.ok(routes.length >= 2 && routes.length <= 3, `${l.id}: ${routes.length} ruta`);
    // spajanje: sve rute dele isti poslednji deo (izlaz) i isti prvi (ulaz)
    assert.equal(new Set(routes.map(r => r[r.length - 1])).size, 1);
    assert.equal(new Set(routes.map(r => r[0])).size, 1);
    for (let k = 0; k < routes.length; k++) {
      const { points } = routeFor(map, l.id, k);
      const [x0, z0] = points[0],
        [x1, z1] = points[points.length - 1];
      assert.ok(Math.hypot(x0 - l.spawn.x, z0 - l.spawn.z) < 1.5);
      assert.ok(Math.hypot(x1 - map.well.x, z1 - map.well.z) <= 6);
      let len = 0;
      for (let i = 1; i < points.length; i++)
        len += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
      assert.ok(len > 180 && len < 340, `${l.id} ruta ${k}: duzina ${len.toFixed(0)}`);
      // ruta prolazi kroz kapiju svoje staze
      const gate = map.castle.gates.find(g => g.lane === l.id),
        cells = new Set(gateCells(gate).map(([x, z]) => `${x},${z}`));
      assert.ok(
        points.some(([x, z]) => cells.has(`${Math.floor(x)},${Math.floor(z)}`)),
        `${l.id} kroz kapiju`,
      );
      for (const [x, z] of points) assert.ok(nav.walkable(x, z), `${l.id}: (${x}, ${z})`);
    }
  }
});

test('routeFor: deterministicki; even deli tacno ravnomerno, weights po tezinama, ugnjezdena racvanja ravnomerno', () => {
  const lane = map.lanes.find(l => l.id === 'staza-srce');
  assert.deepEqual(routeFor(map, lane.id, 17), routeFor(map, lane.id, 17));
  const count = (m, id, n) => {
    const c = new Map();
    for (let k = 0; k < n; k++) {
      const key = routeFor(m, id, k).ids.join('>');
      c.set(key, (c.get(key) ?? 0) + 1);
    }
    return [...c.values()];
  };
  assert.deepEqual(count(map, lane.id, 300), [100, 100, 100]);
  const weighted = map.lanes.find(l => map.paths.find(p => p.id === l.path).split === 'weights');
  const trunk = map.paths.find(p => p.id === weighted.path);
  const got = count(map, weighted.id, 1000),
    sum = trunk.weights.reduce((s, v) => s + v, 0);
  trunk.weights.forEach((wt, i) => assert.ok(Math.abs(got[i] / 1000 - wt / sum) < 0.02, `${got} vs ${trunk.weights}`));
  // ugnjezdeno: a -> (b | c), b i c -> (d | e) -> kraj: 4 rute po 25%
  const fake = {
    lanes: [{ id: 's', path: 'a' }],
    paths: [
      {
        id: 'a',
        lane: 's',
        points: [
          [0, 0],
          [1, 0],
        ],
        next: ['b', 'c'],
      },
      {
        id: 'b',
        lane: 's',
        points: [
          [1, 0],
          [2, 0],
        ],
        next: ['d', 'e'],
      },
      {
        id: 'c',
        lane: 's',
        points: [
          [1, 0],
          [2, 1],
        ],
        next: ['d', 'e'],
      },
      {
        id: 'd',
        lane: 's',
        points: [
          [2, 0],
          [3, 0],
        ],
        next: ['f'],
      },
      {
        id: 'e',
        lane: 's',
        points: [
          [2, 0],
          [3, 1],
        ],
        next: ['f'],
      },
      {
        id: 'f',
        lane: 's',
        points: [
          [3, 0],
          [4, 0],
        ],
      },
    ],
  };
  assert.deepEqual(count(fake, 's', 400), [100, 100, 100, 100]);
  assert.equal(pickBranch({ id: 'x', next: ['a'] }, 5), 0);
  assert.deepEqual(routeFor(fake, 'nema', 0), { ids: [], points: [] });
});

test('gradnja: samo u zoni (i svojoj), nikad ne zatvara sve grane; jedna grana sme da se zatvori', () => {
  const g = createTdGrid(map);
  const lane = map.lanes.find(l => l.id === 'staza-zapad-gore');
  const other = map.lanes.find(l => l.id === 'staza-istok-gore');
  assert.equal(canBuild(g, 0, 0).reason, 'zone');
  assert.equal(canBuild(g, Math.floor(map.well.x), Math.floor(map.well.z) - 8).reason, 'zone', 'dvoriste nije zona');
  const [ox, oz] = other.build[0];
  assert.equal(canBuild(g, ox, oz, { owner: lane.owner }).reason, 'owner');
  assert.equal(canBuild(g, ox, oz, { owner: other.owner }).ok, true);
  // zatvori celu levu granu (red preko kolone grane): dozvoljeno, desna grana ostaje
  const [lx, lz, lw] = lane.build[1],
    [rx, rz, rw] = lane.build[2];
  for (let x = lx; x < lx + lw; x++) assert.equal(build(g, x, lz + 5, { owner: lane.owner }).ok, true, `levo ${x}`);
  assert.ok(allSpawnsReach(g));
  for (let x = rx; x < rx + rw - 1; x++)
    assert.equal(build(g, x, rz + 5, { owner: lane.owner }).ok, true, `desno ${x}`);
  // poslednje polje desne grane bi zatvorilo sve puteve
  assert.deepEqual(canBuild(g, rx + rw - 1, rz + 5), { ok: false, reason: 'blocks' });
  assert.equal(canBuild(g, lx, lz + 5).reason, 'occupied');
  // cudoviste stoji na polju: tu se ne gradi; i iza zatvorene grane mora i dalje da stigne
  const mob = (lz + 3) * g.w + lx;
  assert.equal(canBuild(g, lx, lz + 3, { occupied: [mob] }).reason, 'mob');
  assert.ok(unbuild(g, lx, lz + 5) && !unbuild(g, lx, lz + 5));
  assert.equal(canBuild(g, rx + rw - 1, rz + 5).ok, true, 'leva grana opet otvorena');
});

test('gradnja: nasumicnih 3000 pokusaja u svim zonama nikad ne zatvori put nijednom spawn-u', () => {
  const g = createTdGrid(map);
  let s = 12345,
    built = 0;
  const rnd = n => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0), s % n);
  const rects = map.lanes.flatMap(l => l.build.map(r => [l, r]));
  for (let k = 0; k < 3000; k++) {
    const [l, r] = rects[rnd(rects.length)];
    if (build(g, r[0] + rnd(r[2]), r[1] + rnd(r[3]), { owner: l.owner }).ok) built++;
  }
  assert.ok(built > 1500, `${built}`);
  assert.ok(allSpawnsReach(g));
});

test('td-hodnici: staze su odvojene zidovima (do tudje sobe se ne stize mimo dvorista baze)', () => {
  const nav = createNav(map);
  const shut = clone(map);
  // sve kapije zatvorene kao zid: iz svake sobe se stize samo do svog spawn-a
  const rows = shut.terrain.ground.map(r => r.split(''));
  for (const g of map.castle.gates) for (const [x, z] of gateCells(g)) rows[z][x] = 'Z';
  shut.terrain.ground = rows.map(r => r.join(''));
  const n2 = createNav(shut);
  for (const l of map.lanes) {
    const f = n2.flowTo(l.spawn.x, l.spawn.z);
    for (const o of map.lanes) {
      const reach = Number.isFinite(n2.distTo(f, o.spawn.x, o.spawn.z));
      assert.equal(reach, o === l, `${l.id} -> ${o.id}`);
    }
  }
  assert.ok(nav.walkable(map.starts[0].x, map.starts[0].z));
});

test('td-hodnici: staze se otvaraju ravnomerno za 2-8 igraca', () => {
  for (let p = 1; p <= 8; p++) {
    const open = openLanes(map, p);
    assert.equal(open.length, Math.max(2, p));
    // portali su svi gore: ravnomernost se meri po sredinama soba (gde igrac gradi)
    const mid = l => [l.corridor[0][0] + l.corridor[0][2] / 2, l.corridor[0][1] + l.corridor[0][3] / 2];
    let minD = Infinity;
    for (const a of open)
      for (const b of open)
        if (a !== b) minD = Math.min(minD, Math.hypot(mid(a)[0] - mid(b)[0], mid(a)[1] - mid(b)[1]));
    const want = { 2: 120, 3: 100, 4: 100, 5: 55, 6: 55, 7: 45, 8: 40 }[open.length];
    assert.ok(minD >= want, `${p} igraca: najmanji razmak soba ${minD.toFixed(0)}`);
  }
});

test('validator TD: hvata los put, petlju, tezine, start van zone, preklopljene zone i dupli slot', () => {
  const bad = (fn, re) => {
    const m = clone(map);
    fn(m);
    const errs = validateMap(m);
    assert.ok(
      errs.some(e => re.test(e)),
      `${re}: ${errs.join(' | ')}`,
    );
  };
  bad(m => (m.paths[1].points[1] = [0.5, 0.5]), /neprohodno polje/);
  bad(m => (m.paths.find(p => p.id === 'staza-srce-izlaz').next = ['staza-srce-ulaz']), /petlju|ne pocinje/);
  bad(m => (m.paths.find(p => p.split === 'weights').weights = [1]), /weights/);
  bad(m => (m.starts[0].x = 1.5), /nije u zoni/);
  bad(m => m.lanes[1].build.push(m.lanes[0].build[0]), /se preklapaju/);
  bad(m => (m.lanes[1].owner = m.lanes[0].owner), /vec ima stazu/);
  bad(m => (m.lanes[0].path = 'nema'), /nema put/);
  bad(m => (m.paths.find(p => p.id === 'staza-srce-ulaz').next = ['staza-srce-izlaz']), /nema racvanje|ne pocinje/);
  bad(m => (m.lanes[0].build = [[0, 0, 3, 3]]), /nije prohodno/);
});
