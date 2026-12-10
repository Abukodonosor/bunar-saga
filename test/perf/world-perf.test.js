import test from 'node:test';
import assert from 'node:assert/strict';
import map from '../../public/content/maps/dolina-osam.js';
import { createNav } from '../../public/engine/world/nav.js';

// 400 cudovista, 300 tikova (10 s igre na 30 tikova/s): smer + pomeraj + visina po cudovistu po tiku.
// Granica je velikodusna (spore CI masine); stvarno vreme se ispisuje.
test('perf: 400 move + dirToWell po tiku, 300 tikova', () => {
  const t0 = performance.now();
  const nav = createNav(map);
  const field = nav.flowToWell();
  const tBuild = performance.now() - t0;
  const mobs = [];
  for (let i = 0; i < 400; i++) {
    const lane = map.lanes[i % map.lanes.length];
    mobs.push({ x: lane.spawn.x + ((i * 7) % 5) * 0.3 - 0.6, z: lane.spawn.z + ((i * 3) % 5) * 0.3 - 0.6 });
  }
  const out = { x: 0, z: 0 };
  let sum = 0;
  const t1 = performance.now();
  for (let tick = 0; tick < 300; tick++)
    for (const m of mobs) {
      const d = nav.dirToWell(field, m.x, m.z, out);
      const p = nav.move(m.x, m.z, d.x * 0.1, d.z * 0.1, 0.35);
      m.x = p.x;
      m.z = p.z;
      sum += nav.height(m.x, m.z);
    }
  const tRun = performance.now() - t1;
  const t2 = performance.now();
  for (let i = 0; i < 20; i++) nav.flowTo(10 + i * 3, 50);
  const tFlow = (performance.now() - t2) / 20;
  console.log(
    `nav perf: createNav+flowToWell ${tBuild.toFixed(1)} ms, 120000 move+dir+height ${tRun.toFixed(1)} ms ` +
      `(${((tRun / 300) * 1000).toFixed(0)} us po tiku), flowTo ${tFlow.toFixed(2)} ms`,
  );
  assert.ok(Number.isFinite(sum));
  assert.ok(tRun < 1500, `presporo: ${tRun.toFixed(0)} ms`);
  assert.ok(tBuild < 1000);
});
