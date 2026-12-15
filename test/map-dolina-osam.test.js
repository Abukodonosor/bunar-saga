import test from 'node:test';
import assert from 'node:assert/strict';
import maps from '../public/content/maps/index.js';
import map from '../public/content/maps/dolina-osam.js';
import generate from '../public/content/maps/gen/dolina-osam.gen.js';
import props from '../public/content/models/props/index.js';
import { BUILDING_KINDS } from '../public/content/modes/zgrade.js';
import { createNav, validateMap, gateCells, MASK_ENEMY } from '../public/engine/world/nav.js';
import { openLanes } from '../public/engine/world/lanes.js';

const propIds = new Set(props.map(p => p.id));
const nav = createNav(map);
const inRect = (r, x, z) => x >= r[0] && z >= r[1] && x < r[0] + r[2] && z < r[1] + r[3];
const gateOf = lane => map.castle.gates.find(g => g.id === lane.gate);

// put cudovista od spawn-a do bunara po flow field-u (kapije otvorene): tacke na svakih ~0.15 polja
function walk(lane, mask = MASK_ENEMY) {
  const f = nav.flowToWell(),
    pts = [];
  let p = { ...lane.spawn };
  for (let k = 0; k < 9000 && Math.hypot(p.x - map.well.x, p.z - map.well.z) > 4; k++) {
    const d = nav.dirToWell(f, p.x, p.z);
    p = nav.move(p.x, p.z, d.x * 0.15, d.z * 0.15, 0.35, mask);
    pts.push(p);
  }
  return pts;
}
const len = pts => pts.reduce((a, p, i) => (i ? a + Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) : 0), 0);

test('dolina-osam je u registru, prolazi validaciju i odgovara generatoru', () => {
  assert.ok(maps.includes(map));
  assert.deepEqual(validateMap(map), []);
  const g = generate();
  assert.deepEqual(g.terrain, map.terrain, 'teren: ponovo napravi mapu (gen/build.mjs dolina-osam)');
  assert.deepEqual(
    JSON.parse(JSON.stringify({ ...g, terrain: 0 })),
    JSON.parse(JSON.stringify({ ...map, terrain: 0 })),
  );
});

test('dolina-osam v4: tabor gore, zamak dole sa 2-4 kapije, arena iznad i sobe ispod play dela', () => {
  assert.equal(map.layout, 'siege-v4');
  const [px, pz, pw, ph] = map.play;
  assert.ok(pw >= 200 && ph >= 240 && ph > pw, `play ${pw}x${ph}`);
  assert.equal(px, 0);
  assert.equal(map.lanes.length, 8);
  const gates = map.castle.gates;
  assert.ok(gates.length >= 2 && gates.length <= 4, `${gates.length} kapija`);
  for (const l of map.lanes) {
    assert.ok(l.barracks.z < map.well.z);
    assert.ok(gateOf(l), `${l.id} nema kapiju`);
    assert.ok(gateOf(l).lanes.includes(l.id));
  }
  // kapije sa vise strana zamka (ne sve na severnom zidu)
  assert.ok(new Set(gates.map(g => g.rot)).size >= 3);
  assert.ok(inRect(map.castle.rect, map.well.x, map.well.z));
  assert.equal(map.arenas.length, 1);
  assert.ok(map.arenas[0].rect[1] + map.arenas[0].rect[3] <= pz, 'arena iznad play dela');
  for (const r of map.rooms) assert.ok(r.rect[1] >= pz + ph, `soba ${r.id} ispod play dela`);
  // oblasti sa razlicitim temama (i novim: reka, zgariste)
  const themes = new Set(map.regions.map(r => r.theme));
  for (const t of ['mocvara', 'planina', 'reka', 'suma', 'rusevine', 'polje', 'zgariste', 'dvor', 'tabor'])
    assert.ok(themes.has(t), t);
});

test('dolina-osam: prodavnice, teleporti, farme, orijentiri', () => {
  const kinds = map.shops.map(s => s.kind).sort();
  assert.deepEqual(kinds, ['knjige', 'napici', 'oklop', 'oruzje', 'retko']);
  const d = s => Math.hypot(s.x - map.well.x, s.z - map.well.z);
  for (const s of map.shops.filter(s => s.kind !== 'retko')) assert.ok(d(s) < 25, `${s.id} uz bunar`);
  assert.ok(d(map.shops.find(s => s.kind === 'retko')) > 80, 'retka prodavnica daleko od bunara');
  assert.ok(map.teleports.length >= 10);
  assert.deepEqual([...new Set(map.farms.map(f => f.tier))].sort(), [1, 2, 3]);
  assert.ok(map.landmarks.length >= 6);
  for (const k of ['vodopad', 'osmatracnica', 'kip'])
    assert.ok(
      map.landmarks.some(l => l.kind === k),
      k,
    );
  assert.ok(map.towers.length >= 4 && map.towers.every(t => t.kind === 'odbrana'));
});

test('dolina-osam: svi modeli koje mapa pominje postoje (props, zgrade, ruševine, drvece i ukrasi oblasti)', () => {
  const want = new Set(map.props.map(p => p.model));
  for (const r of map.regions) for (const id of [...(r.trees ?? []), ...(r.edgeTrees ?? [])]) want.add(id);
  for (const r of map.regions) for (const [id] of r.decor ?? []) want.add(id);
  for (const b of [...map.outposts, ...map.villages.flatMap(v => v.buildings)]) (want.add(b.model), want.add(b.ruin));
  for (const id of ['kapija', 'kula-odbrana-1', 'kula-odbrana-2', 'kula-odbrana-3']) want.add(id);
  assert.deepEqual(
    [...want].filter(id => !propIds.has(id)),
    [],
  );
});

test('dolina-osam: staze ne idu pravo (put cudovista je bar 12% duzi od prave linije, krivine skrecu)', () => {
  const ratios = [];
  for (const lane of map.lanes) {
    const pts = walk(lane),
      straight = Math.hypot(lane.spawn.x - map.well.x, lane.spawn.z - map.well.z),
      r = len(pts) / straight;
    ratios.push(r);
    assert.ok(r >= 1.12, `${lane.id}: ${r.toFixed(2)}`);
    // najveci bocni otklon od prave linije spawn -> kapija
    const g = gateOf(lane),
      dx = g.x - lane.spawn.x,
      dz = g.z - lane.spawn.z,
      L = Math.hypot(dx, dz);
    const off = Math.max(
      ...pts.filter(p => p.z < g.z - 4).map(p => Math.abs(((p.x - lane.spawn.x) * dz - (p.z - lane.spawn.z) * dx) / L)),
    );
    assert.ok(off >= 8, `${lane.id}: bocni otklon ${off.toFixed(1)}`);
  }
  // razlicite duzine: kratke (rizicne) i duge (sigurnije) staze
  assert.ok(Math.max(...map.lanes.map(l => l.length)) - Math.min(...map.lanes.map(l => l.length)) >= 25);
  // racve: bar dve staze imaju dve grane
  assert.ok(map.lanes.filter(l => l.fork).length >= 2);
});

test('dolina-osam: cudoviste svake staze stize kroz SVOJU kapiju; staze se spajaju tek pred kapijom', () => {
  for (const lane of map.lanes) {
    const g = gateOf(lane),
      pts = walk(lane);
    assert.ok(Math.hypot(pts.at(-1).x - map.well.x, pts.at(-1).z - map.well.z) <= 4.5, `${lane.id} zapela`);
    const into = pts.find(p => inRect(map.castle.rect, p.x, p.z));
    assert.ok(into && Math.hypot(into.x - g.x, into.z - g.z) < g.w, `${lane.id} usla mimo kapije ${g.id}`);
  }
  // pretraga od svake kasarne bez zamka i okoline kapija: nijedna druga staza se ne dostize
  const [W, H] = map.size,
    near = (x, z) =>
      inRect(map.castle.rect, x, z) || map.castle.gates.some(g => Math.hypot(x + 0.5 - g.x, z + 0.5 - g.z) < 21);
  const comp = new Int8Array(W * H).fill(-1);
  map.lanes.forEach((l, i) => {
    const st = Math.floor(l.spawn.z) * W + Math.floor(l.spawn.x),
      q = [st];
    assert.equal(comp[st], -1, `${l.id}: do kasarne se stize sa druge staze`);
    comp[st] = i;
    for (let k = 0; k < q.length; k++) {
      const c = q[k],
        x = c % W,
        z = (c - x) / W;
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const ax = x + dx,
          az = z + dz,
          j = az * W + ax;
        if (ax < 0 || az < 0 || ax >= W || az >= H || comp[j] === i) continue;
        if (!nav.walkable(ax + 0.5, az + 0.5) || near(ax, az) || Math.abs(nav.level[j] - nav.level[c]) > 1) continue;
        assert.equal(comp[j], -1, `${l.id} dodiruje ${map.lanes[comp[j]]?.id} kod ${ax},${az}`);
        comp[j] = i;
        q.push(j);
      }
    }
  });
});

test('dolina-osam: zgrade nikad ne zatvaraju stazu (put je ceo prohodan, svaki spawn stize do bunara)', () => {
  const f = nav.flowToWell();
  for (const l of map.lanes) {
    assert.ok(Number.isFinite(nav.distTo(f, l.spawn.x, l.spawn.z)), l.id);
    for (const [x, z] of l.path) assert.ok(nav.walkable(x, z), `${l.id}: put zatvoren kod ${x},${z}`);
  }
  // otisak svake zgrade koja zatvara polja je zaista prepreka, a nijedna nije na putu
  for (const v of map.villages)
    for (const b of v.buildings) {
      const K = BUILDING_KINDS[b.kind];
      assert.ok(K, b.kind);
      const x0 = Math.round(b.x - b.w / 2),
        z0 = Math.round(b.z - b.d / 2);
      for (let z = z0; z < z0 + b.d; z++)
        for (let x = x0; x < x0 + b.w; x++)
          assert.equal(nav.walkable(x + 0.5, z + 0.5), !K.blocks, `${b.id} ${x},${z}`);
    }
  for (const o of map.outposts) assert.equal(nav.walkable(o.x - 0.5, o.z - 0.5), false, o.id);
});

test('dolina-osam: 2-4 predstraze uz svaku stazu, sela uz staze, sve dostupno peske', () => {
  const f = nav.flowToWell();
  for (const l of map.lanes) {
    const n = map.outposts.filter(o => o.lane === l.id).length;
    assert.ok(n >= 2 && n <= 4, `${l.id}: ${n} predstraza`);
  }
  for (const o of map.outposts) {
    const p = l => Math.min(...l.path.map(([x, z]) => Math.hypot(x - o.x, z - o.z)));
    assert.ok(p(map.lanes.find(l => l.id === o.lane)) < 9, `${o.id} daleko od staze`);
    assert.ok(o.name, o.id);
  }
  assert.ok(map.villages.length >= 6);
  for (const v of map.villages) {
    assert.ok(v.buildings.length >= 2, `${v.id}: ${v.buildings.length} kuca`);
    let reach = false;
    for (let z = v.z - 3; z <= v.z + 3 && !reach; z++)
      for (let x = v.x - 3; x <= v.x + 3 && !reach; x++) reach = Number.isFinite(nav.distTo(f, x, z));
    assert.ok(reach, `do sela ${v.id} se ne stize`);
  }
  assert.ok(map.villages.some(v => v.calm) && map.villages.some(v => !v.calm));
});

test('dolina-osam: ziva kapija zaustavlja cudovista, junaci prolaze; srusena pusta sve', () => {
  const nv = createNav(map),
    f = nv.flowToWell();
  const g = map.castle.gates.find(q => q.rot > 3); // severna kapija
  nv.setBlock(g.id, gateCells(g), MASK_ENEMY);
  const go = mask => {
    let p = { x: g.x, z: g.z - 6 };
    for (let k = 0; k < 200; k++) {
      const d = nv.dirToWell(f, p.x, p.z);
      p = nv.move(p.x, p.z, d.x * 0.15, d.z * 0.15, 0.35, mask);
    }
    return p;
  };
  const stopped = go(MASK_ENEMY);
  assert.ok(stopped.z < g.z - 0.9, `neprijatelj prosao kroz kapiju: ${stopped.z}`);
  assert.ok(go(2).z > g.z + 2, 'junak prolazi kroz zivu kapiju');
  nv.clearBlock(g.id);
  assert.ok(go(MASK_ENEMY).z > g.z + 2, 'srusena kapija pusta neprijatelje');
});

test('dolina-osam: staze se otvaraju ravnomerno, prve dve na razlicitim kapijama', () => {
  assert.equal(openLanes(map, 1).length, 2);
  const [a, b] = openLanes(map, 2);
  assert.notEqual(a.gate, b.gate);
  assert.equal(new Set(openLanes(map, 4).map(l => l.gate)).size, 4, '4 staze = sve 4 kapije');
  for (let k = 5; k <= 8; k++) assert.equal(openLanes(map, k).length, k);
});

test('dolina-osam: arena i sobe su zatvorene, samo teleportom', () => {
  const well = nav.flowToWell();
  for (const a of [...map.arenas, ...map.rooms]) {
    assert.equal(nav.distTo(well, a.entry.x, a.entry.z), Infinity, a.id);
    assert.equal(nav.regionAt(a.entry.x, a.entry.z), a.id);
  }
});
