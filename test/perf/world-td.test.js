import test from 'node:test';
import assert from 'node:assert/strict';
import map from '../../public/content/maps/td-hodnici.js';
import { createNav } from '../../public/engine/world/nav.js';
import { routeFor, createTdGrid, canBuild } from '../../public/engine/world/td.js';
import { buildTerrain } from '../../public/engine/render/terrain.js';

// TD mapa: 400 cudovista prate svoje rute (racvanje po indeksu), 300 tikova: smer ka sledecoj tacki rute +
// pomeraj + visina. Granice su iste kao za opsadu (world-perf); stvarno vreme se ispisuje.
test('perf TD: 400 cudovista po rutama, 300 tikova; provera gradnje; gradnja terena', () => {
  const nav = createNav(map);
  const mobs = [];
  for (let i = 0; i < 400; i++) {
    const lane = map.lanes[i % map.lanes.length];
    const r = routeFor(map, lane.id, Math.floor(i / map.lanes.length));
    mobs.push({ x: r.points[0][0], z: r.points[0][1], pts: r.points, k: 1 });
  }
  let sum = 0;
  const t1 = performance.now();
  for (let tick = 0; tick < 300; tick++)
    for (const m of mobs) {
      const [tx, tz] = m.pts[Math.min(m.k, m.pts.length - 1)];
      const dx = tx - m.x,
        dz = tz - m.z,
        d = Math.hypot(dx, dz) || 1;
      if (d < 0.6 && m.k < m.pts.length - 1) m.k++;
      const p = nav.move(m.x, m.z, (dx / d) * 0.3, (dz / d) * 0.3, 0.35);
      m.x = p.x;
      m.z = p.z;
      sum += nav.height(m.x, m.z);
    }
  const tRun = performance.now() - t1;
  // svako cudoviste je napredovalo po ruti (nije zaglavljeno u zidu): 300 tikova x 0,3 = 90 polja
  const stuck = mobs.filter(m => Math.hypot(m.x - m.pts[0][0], m.z - m.pts[0][1]) < 60).length;
  assert.equal(stuck, 0, 'cudovista prate rute (posle 300 tikova svako je bar 60 polja od portala)');

  const g = createTdGrid(map),
    lane = map.lanes[0],
    [rx, rz] = lane.build[1];
  const t2 = performance.now();
  for (let i = 0; i < 50; i++) canBuild(g, rx + (i % 5), rz + Math.floor(i / 5));
  const tCan = (performance.now() - t2) / 50;

  const t3 = performance.now();
  const T = buildTerrain(map);
  const tTer = performance.now() - t3;
  let near = 0,
    far = 0;
  for (const c of T.chunks) near += c.n;
  for (const c of T.far) far += c.n;
  console.log(
    `TD perf: 120000 move+height po rutama ${tRun.toFixed(1)} ms (${((tRun / 300) * 1000).toFixed(0)} us po tiku), ` +
      `canBuild ${tCan.toFixed(2)} ms, teren ${tTer.toFixed(0)} ms (blizu ${near}, daleko ${far} kocki)`,
  );
  assert.ok(Number.isFinite(sum));
  assert.ok(tRun < 1500, `presporo: ${tRun.toFixed(0)} ms`);
  assert.ok(tCan < 20, `canBuild ${tCan.toFixed(1)} ms`);
  assert.ok(tTer < 8000 && far < near && far < 90000, `teren ${tTer.toFixed(0)} ms, ${far}/${near}`);
});
