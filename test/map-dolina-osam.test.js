import test from 'node:test';
import assert from 'node:assert/strict';
import maps from '../public/content/maps/index.js';
import map from '../public/content/maps/dolina-osam.js';
import props from '../public/content/models/props/index.js';
import { createNav, validateMap, gateCells, MASK_ENEMY } from '../public/engine/world/nav.js';
import { openLanes } from '../public/engine/world/lanes.js';

const propIds = new Set(props.map(p => p.id));

test('dolina-osam je u registru i prolazi validaciju', () => {
  assert.ok(maps.includes(map));
  assert.deepEqual(validateMap(map), []);
});

test('dolina-osam v3: izduzena, tabor gore, trg u sredini, zamak dole, arena iznad i sobe ispod play dela', () => {
  assert.equal(map.layout, 'siege-v3');
  const [px, pz, pw, ph] = map.play;
  assert.ok(pw >= 200 && ph >= 240 && ph > pw, `play ${pw}x${ph}`);
  assert.deepEqual([...new Set(map.regions.map(r => r.theme))].sort(), [
    'dvor',
    'mocvara',
    'planina',
    'polje',
    'rusevine',
    'suma',
    'tabor',
  ]);
  assert.equal(map.lanes.length, 8);
  // kasarne su gore, bunar dole u zamku, trg izmedju
  for (const l of map.lanes) assert.ok(l.barracks.z < map.plaza.z && map.plaza.z < map.well.z);
  const [cx, cz, cw, ch] = map.castle.rect;
  assert.ok(map.well.x > cx && map.well.x < cx + cw && map.well.z > cz && map.well.z < cz + ch);
  assert.equal(map.arenas.length, 1);
  assert.equal(map.arenas[0].pillars.length, 4);
  assert.ok(map.arenas[0].rect[1] + map.arenas[0].rect[3] <= pz, 'arena iznad play dela');
  assert.ok(map.rooms.length >= 8);
  for (const r of map.rooms) assert.ok(r.rect[1] >= pz + ph, `soba ${r.id} ispod play dela`);
  assert.deepEqual([...new Set(map.rooms.map(r => r.kind))].sort(), ['dvoboj', 'farma', 'prezivljavanje', 'retko']);
  assert.ok(px === 0);
});

test('dolina-osam: prodavnice, teleporti, farme, kule i orijentiri', () => {
  const kinds = map.shops.map(s => s.kind).sort();
  assert.deepEqual(kinds, ['knjige', 'napici', 'oklop', 'oruzje', 'retko']);
  const d = s => Math.hypot(s.x - map.well.x, s.z - map.well.z);
  for (const s of map.shops.filter(s => s.kind !== 'retko')) assert.ok(d(s) < 25, `${s.id} uz bunar`);
  assert.ok(d(map.shops.find(s => s.kind === 'retko')) > 80, 'retka prodavnica daleko od bunara');
  assert.ok(map.teleports.length >= 10);
  assert.ok(map.farms.length >= 4);
  assert.deepEqual([...new Set(map.farms.map(f => f.tier))].sort(), [1, 2, 3]);
  assert.ok(map.landmarks.length >= 4);
  assert.equal(map.castle.gates.length, 8);
  assert.ok(map.towers.length >= 8 && map.towers.every(t => t.kind === 'odbrana'));
});

test('dolina-osam: svi modeli koje mapa pominje postoje (props, drvece i ukrasi oblasti)', () => {
  const want = new Set(map.props.map(p => p.model));
  for (const r of map.regions) for (const id of [...(r.trees ?? []), ...(r.edgeTrees ?? [])]) want.add(id);
  for (const r of map.regions) for (const [id] of r.decor ?? []) want.add(id);
  for (const id of ['kapija', 'kula-odbrana-1', 'kula-odbrana-2', 'kula-odbrana-3']) want.add(id);
  const missing = [...want].filter(id => !propIds.has(id));
  assert.deepEqual(missing, []);
});

test('dolina-osam: cudoviste svake staze ide svojim hodnikom, kroz svoju kapiju, do bunara', () => {
  const nav = createNav(map),
    f = nav.flowToWell(),
    wallZ = map.castle.rect[1] + 1;
  for (const lane of map.lanes) {
    const gate = map.castle.gates.find(g => g.lane === lane.id);
    let p = { ...lane.spawn },
      steps = 0,
      gx = null;
    for (; steps < 6000 && Math.hypot(p.x - map.well.x, p.z - map.well.z) > 4; steps++) {
      const d = nav.dirToWell(f, p.x, p.z);
      const q = nav.move(p.x, p.z, d.x * 0.15, d.z * 0.15, 0.35, MASK_ENEMY);
      if (p.z < wallZ && q.z >= wallZ) gx = q.x;
      // u hodnicima cudoviste ostaje u svom hodniku
      if (p.z > lane.corridor[0][1] && p.z < lane.corridor[1][1] + lane.corridor[1][3])
        assert.ok(Math.abs(p.x - gate.x) < 6, `${lane.id} skrenulo na ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
      p = q;
    }
    assert.ok(steps < 6000, `staza ${lane.id} zapela na ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
    assert.ok(Math.abs(gx - gate.x) < gate.w / 2, `${lane.id} prosla kroz ${gx} umesto ${gate.x}`);
  }
});

test('dolina-osam: ziva kapija zaustavlja cudovista, junaci prolaze; srusena pusta sve', () => {
  const nav = createNav(map),
    f = nav.flowToWell();
  const g = map.castle.gates[2];
  nav.setBlock(g.id, gateCells(g), MASK_ENEMY);
  const walk = mask => {
    let p = { x: g.x, z: g.z - 6 };
    for (let k = 0; k < 200; k++) {
      const d = nav.dirToWell(f, p.x, p.z);
      p = nav.move(p.x, p.z, d.x * 0.15, d.z * 0.15, 0.35, mask);
    }
    return p;
  };
  const stopped = walk(MASK_ENEMY);
  assert.ok(stopped.z < g.z - 0.9, `neprijatelj prosao kroz kapiju: ${stopped.z}`);
  assert.ok(stopped.z > g.z - 2.5, 'neprijatelj stoji ispred kapije');
  assert.ok(walk(2).z > g.z + 2, 'junak prolazi kroz zivu kapiju');
  nav.clearBlock(g.id);
  assert.ok(walk(MASK_ENEMY).z > g.z + 2, 'srusena kapija pusta neprijatelje');
});

test('dolina-osam: staze se otvaraju ravnomerno (najmanji razmak hodnika) za svaki broj igraca', () => {
  const xs = k =>
    openLanes(map, k)
      .map(l => l.spawn.x)
      .sort((a, b) => a - b);
  const gap = k =>
    Math.min(
      ...xs(k)
        .slice(1)
        .map((x, i) => x - xs(k)[i]),
    );
  assert.equal(openLanes(map, 1).length, 2);
  const pitch = map.lanes[1].spawn.x - map.lanes[0].spawn.x;
  assert.ok(gap(2) >= 3 * pitch, `2 igraca: ${gap(2)}`);
  assert.ok(gap(3) >= 2 * pitch && gap(4) >= 2 * pitch, `3-4 igraca: ${gap(3)} ${gap(4)}`);
  for (let k = 5; k <= 8; k++) assert.equal(openLanes(map, k).length, k);
});

test('dolina-osam: arena i sobe su zatvorene, samo teleportom', () => {
  const nav = createNav(map),
    well = nav.flowToWell();
  for (const a of [...map.arenas, ...map.rooms]) {
    assert.equal(nav.distTo(well, a.entry.x, a.entry.z), Infinity, a.id);
    assert.equal(nav.regionAt(a.entry.x, a.entry.z), a.id);
  }
});
