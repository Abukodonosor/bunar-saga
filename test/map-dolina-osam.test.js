import test from 'node:test';
import assert from 'node:assert/strict';
import maps from '../public/content/maps/index.js';
import map from '../public/content/maps/dolina-osam.js';
import { createNav, validateMap } from '../public/engine/world/nav.js';
import { openLanes, minLaneGap } from '../public/engine/world/lanes.js';

test('dolina-osam je u registru i prolazi validaciju', () => {
  assert.ok(maps.includes(map));
  assert.deepEqual(validateMap(map), []);
});

test('dolina-osam: velika, 4 tematske oblasti, 8 staza, 4+ arene, trg sa prodavnicom', () => {
  const [, , pw, ph] = map.play;
  assert.ok(pw >= 90 && ph >= 90, `play ${pw}x${ph}`);
  assert.deepEqual(map.regions.map(r => r.theme).sort(), ['mocvara', 'planina', 'polje', 'suma']);
  assert.equal(map.lanes.length, 8);
  assert.ok(map.arenas.length >= 4);
  assert.ok(Math.hypot(map.well.x - pw / 2, map.well.z - ph / 2) < 2, 'bunar u sredini');
  assert.ok(Math.hypot(map.shop.x - map.well.x, map.shop.z - map.well.z) < 12, 'prodavnica na trgu');
  const nav = createNav(map);
  const levels = new Set(nav.level),
    kinds = new Set(map.terrain.ground.join(''));
  for (const l of [0, 1, 2, 3, 4]) assert.ok(levels.has(l), `nivo ${l}`);
  for (const k of ['~', 's', 'T', '#', 'B', 'R', 'b', ',']) assert.ok(kinds.has(k), `vrsta tla '${k}'`);
});

test('dolina-osam: cudoviste sa svake staze stigne do bunara (dirToWell + move)', () => {
  const nav = createNav(map),
    f = nav.flowToWell();
  for (const lane of map.lanes) {
    let p = { ...lane.spawn },
      steps = 0;
    for (; steps < 3000 && Math.hypot(p.x - map.well.x, p.z - map.well.z) > 4; steps++) {
      const d = nav.dirToWell(f, p.x, p.z);
      p = nav.move(p.x, p.z, d.x * 0.12, d.z * 0.12, 0.35);
    }
    assert.ok(steps < 3000, `staza ${lane.id} zapela na ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
    // put nije mnogo duzi od prave linije: staze su prave, cudovista ne lutaju
    const straight = Math.hypot(lane.spawn.x - map.well.x, lane.spawn.z - map.well.z) - 4;
    assert.ok(
      steps * 0.12 < straight * 1.35,
      `staza ${lane.id}: ${(steps * 0.12).toFixed(0)} vs ${straight.toFixed(0)}`,
    );
  }
});

test('dolina-osam: otvorene staze su ravnomerno rasporedjene za svaki broj igraca', () => {
  // najbolji moguci najmanji razmak sa 8 pravaca (na 45 stepeni) za k staza
  const best = { 2: 180, 3: 90, 4: 90, 5: 45, 6: 45, 7: 45, 8: 45 };
  assert.equal(openLanes(map, 1).length, 2);
  for (let k = 2; k <= 8; k++) {
    const open = openLanes(map, k);
    assert.equal(open.length, k);
    assert.ok(minLaneGap(map, open) >= best[k] - 3, `${k} igraca: razmak ${minLaneGap(map, open).toFixed(0)}`);
  }
});

test('dolina-osam: arene su zatvorene i van doline', () => {
  const nav = createNav(map),
    well = nav.flowToWell();
  for (const a of map.arenas) {
    assert.equal(nav.distTo(well, a.entry.x, a.entry.z), Infinity);
    assert.ok(a.rect[0] >= map.play[0] + map.play[2], `arena ${a.id} desno od doline`);
    assert.ok(nav.regionAt(a.entry.x, a.entry.z) === a.id);
  }
});
