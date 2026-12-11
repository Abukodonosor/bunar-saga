import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCamera,
  applyView,
  fitView,
  viewLimits,
  clampToRect,
  growToFit,
  pointsInView,
  groundRect,
} from '../public/engine/render/camera.js';
import { createDirector, frameTarget, shakeOffset, TUNING } from '../public/siege/camera-director.js';
// Stalna probna mapa 96x96 (koordinate u testovima su za nju): prava mapa raste i menja oblik, a ovi testovi
// proveravaju pravila kadriranja, ne izgled jedne mape.
const map = { size: [96, 96], play: [0, 0, 96, 96], well: { x: 48, z: 48 } };
import realMap from '../public/content/maps/dolina-osam.js';

const ASPECTS = [1920 / 891, 16 / 9, 4 / 3, 1, 0.6];
const CASES = {
  jedan: [[48.5, 30]],
  zajedno: [
    [47, 47],
    [50, 49],
    [48, 51],
  ],
  staze: [
    [48.5, 18],
    [80, 48.5],
    [48.5, 78],
    [20, 48.5],
  ],
  uglovi: [
    [6, 6],
    [90, 90],
  ],
  ivica: [[1.5, 1.5]],
};
const game = heroes => ({
  area: 'main',
  heroes: heroes.map((p, i) => ({ id: `h${i}`, x: p[0], z: p[1] })),
  enemies: [],
  well: { x: map.well.x, z: map.well.z, hp: 100 },
});
const run = (d, s, aspect, sec, dt = 1 / 60) => {
  for (let i = 0; i < sec / dt; i++) d.game(s, dt, aspect);
};

test('fitView: sve tacke u kadru (safe) za razne odnose', () => {
  const cam = createCamera();
  for (const aspect of ASPECTS)
    for (const [k, pts] of Object.entries(CASES)) {
      const f = fitView(cam, pts, aspect, { safe: 0.8, minW: 10 });
      applyView(cam, f.x, f.z, f.viewW, aspect);
      assert.ok(pointsInView(cam, pts, 0.801), `${k} @ ${aspect.toFixed(2)}`);
    }
});

test('granice zuma se izvode iz mape i rastu sa njom', () => {
  const cam = createCamera();
  const a = viewLimits(cam, [0, 0, 96, 96], 16 / 9);
  const b = viewLimits(cam, [0, 0, 250, 250], 16 / 9);
  assert.ok(a.minW >= 36 && a.minW <= 40, `min ${a.minW}`);
  assert.ok(a.maxW > 96 && b.maxW > a.maxW * 2.4, `max ${a.maxW} -> ${b.maxW}`);
  // najdalji pogled zaista pokriva ceo pravougaonik
  const corners = [
    [0, 0],
    [96, 0],
    [0, 96],
    [96, 96],
  ];
  const f = fitView(cam, corners, 16 / 9, { safe: 1, maxW: a.maxW });
  applyView(cam, f.x, f.z, f.viewW, 16 / 9);
  assert.ok(pointsInView(cam, corners, 1));
});

test('rezija: svi zivi junaci uvek u kadru, zum u granicama (razni odnosi i rasporedi)', () => {
  for (const aspect of ASPECTS)
    for (const [k, pts] of Object.entries(CASES)) {
      const d = createDirector({ map, listen: false });
      run(d, game(pts), aspect, 1);
      const lim = viewLimits(d.cam, map.play, aspect, { minView: TUNING.minView, margin: TUNING.limitMargin });
      assert.ok(pointsInView(d.cam, pts, TUNING.hardSafe), `${k} @ ${aspect.toFixed(2)}`);
      assert.ok(d.cam.viewW >= lim.minW - 1e-6 && d.cam.viewW <= lim.maxW + 1e-6, `${k}: ${d.cam.viewW}`);
    }
});

test('rezija: junak koji bezi ne izlazi iz kadra ni u jednom frejmu (brzo udaljavanje)', () => {
  const d = createDirector({ map, listen: false });
  const s = game([
    [48, 48],
    [48, 48],
  ]);
  run(d, s, 16 / 9, 2);
  const w0 = d.cam.viewW;
  for (let i = 0; i < 240; i++) {
    s.heroes[1].x = Math.min(92, 48 + i * 0.25); // 15 polja/s, brze od svakog junaka
    s.heroes[1].z = Math.min(92, 48 + i * 0.2);
    d.game(s, 1 / 60, 16 / 9);
    const pts = s.heroes.map(h => [h.x, h.z]);
    assert.ok(pointsInView(d.cam, pts, TUNING.hardSafe + 1e-6), `frejm ${i}`);
  }
  assert.ok(d.cam.viewW > w0 * 1.5);
});

test('rezija: kad se okupe, kamera se glatko priblizi i smiri (konvergencija)', () => {
  const d = createDirector({ map, listen: false });
  const s = game(CASES.uglovi);
  run(d, s, 16 / 9, 2);
  const far = d.cam.viewW;
  s.heroes[0].x = s.heroes[1].x = 40;
  s.heroes[0].z = s.heroes[1].z = 40;
  d.game(s, 1 / 60, 16 / 9);
  const step1 = far - d.cam.viewW;
  assert.ok(step1 > 0 && step1 < far * 0.05, `bez skoka unutra: ${step1}`);
  run(d, s, 16 / 9, 8);
  const tg = frameTarget(d.cam, {
    heroes: s.heroes.map(h => [h.x, h.z]),
    rect: map.play,
    aspect: 16 / 9,
  });
  assert.ok(Math.abs(d.cam.viewW - tg.viewW) < 0.05, `${d.cam.viewW} vs ${tg.viewW}`);
  assert.ok(Math.hypot(d.cam.cx - tg.x, d.cam.cz - tg.z) < 0.05);
});

test('kadar ne pokazuje mnogo van mape', () => {
  const d = createDirector({ map, listen: false });
  run(d, game(CASES.ivica), 16 / 9, 2);
  const [x0, z0] = groundRect(d.cam, 0, 0);
  // daleki ugao trapeza je najsiri; blizi rub drzi marginu
  assert.ok(x0 > -TUNING.edgeMargin - 4 && z0 > -TUNING.edgeMargin - 1, `${x0}, ${z0}`);
  const c = clampToRect(d.cam, -50, -50, 40, 16 / 9, [0, 0, 96, 96], 4);
  assert.ok(c.x > 0 && c.z > 0);
});

test('growToFit prosiruje dok tacke ne stanu', () => {
  const cam = createCamera();
  const pts = [
    [0, 0],
    [60, 40],
  ];
  const g = growToFit(cam, 30, 20, 10, 16 / 9, pts, { safe: 0.9 });
  applyView(cam, g.x, g.z, g.viewW, 16 / 9);
  assert.ok(pointsInView(cam, pts, 0.9 + 1e-6) && g.viewW > 10);
});

test('pretnja (bos blizu) ulazi u kadar, a daleka ne siri pogled', () => {
  const d = createDirector({ map, listen: false });
  const s = game([[48, 30]]);
  s.enemies.push({ id: 'b', boss: true, x: 62, z: 30, area: 'main' });
  run(d, s, 16 / 9, 3);
  assert.ok(pointsInView(d.cam, [[62, 30]], 1), 'bos u kadru');
  const d2 = createDirector({ map, listen: false });
  const s2 = game([[48, 30]]);
  s2.enemies.push({ id: 'b', boss: true, x: 90, z: 90, area: 'main' });
  run(d2, s2, 16 / 9, 3);
  assert.ok(!pointsInView(d2.cam, [[90, 90]], 1), 'daleki bos se ne juri');
});

test('rucni zum (bias) i drmanje: ograniceni, drmanje se gasi i iskljucuje', () => {
  const d = createDirector({ map, listen: false });
  const s = game([[48, 40]]);
  run(d, s, 16 / 9, 1);
  const w = d.cam.viewW;
  d.zoomBy(1);
  run(d, s, 16 / 9, 6);
  assert.ok(d.cam.viewW > w * 1.6, 'dalje');
  d.zoomBy(99);
  assert.equal(d.bias, TUNING.biasMax);
  d.setBias(-99);
  assert.equal(d.bias, TUNING.biasMin);
  // drmanje
  assert.deepEqual(shakeOffset([], 1), [0, 0]);
  const ks = [{ amp: 50, dur: 1, t0: 0 }];
  for (let t = 0; t < 1; t += 0.01) {
    const [x, z] = shakeOffset(ks, t);
    assert.ok(Math.hypot(x, z) <= TUNING.maxShake * Math.SQRT2 + 1e-9);
  }
  assert.deepEqual(shakeOffset(ks, 1.2), [0, 0]);
  d.setBias(0);
  run(d, s, 16 / 9, 6);
  // eye[0] = centar + pomeraj drmanja (pogled je duz z), cam.cx je osnova pracenja
  d.shake(1, 0.5);
  let moved = 0;
  for (let i = 0; i < 10; i++) {
    d.game(s, 0.02, 16 / 9);
    moved = Math.max(moved, Math.abs(d.cam.eye[0] - d.cam.cx));
  }
  assert.ok(moved > 0.05 && moved < TUNING.maxShake * 3, `drma: ${moved}`);
  run(d, s, 16 / 9, 1);
  assert.ok(Math.abs(d.cam.eye[0] - d.cam.cx) < 1e-6, 'drmanje se ugasilo');
  d.setReduced(true);
  d.shake(1, 0.5);
  d.game(s, 0.02, 16 / 9);
  assert.ok(Math.abs(d.cam.eye[0] - d.cam.cx) < 1e-6, 'manje efekata: bez drmanja');
});

test('rez pri prelasku u arenu: kamera skace u arenu i ostaje u njoj', () => {
  const d = createDirector({ map: realMap, listen: false });
  const s = game([[realMap.well.x, realMap.well.z]]);
  run(d, s, 16 / 9, 1);
  const ar = realMap.arenas[0];
  s.area = ar.id;
  s.areaRect = ar.rect;
  s.heroes[0].x = ar.entry.x;
  s.heroes[0].z = ar.entry.z;
  s.heroes[0].area = ar.id;
  d.game(s, 1 / 60, 16 / 9);
  assert.ok(Math.abs(d.cam.cx - ar.entry.x) < 15, `${d.cam.cx}`);
  assert.ok(pointsInView(d.cam, [[ar.entry.x, ar.entry.z]], TUNING.hardSafe));
});

test('izduzena mapa (baza dole, arena gore): krajnji junaci u kadru, najdalji pogled = cela mapa', () => {
  const tall = { size: [110, 330], play: [0, 0, 110, 330], well: { x: 55, z: 290 } };
  for (const aspect of [1920 / 891, 16 / 9]) {
    const pts = [
      [10, 20],
      [100, 315],
      [55, 160],
    ];
    const d = createDirector({ map: tall, listen: false });
    run(d, game(pts), aspect, 1);
    const lim = viewLimits(d.cam, tall.play, aspect, { minView: TUNING.minView, margin: TUNING.limitMargin });
    assert.ok(pointsInView(d.cam, pts, TUNING.hardSafe), `${aspect}`);
    assert.ok(d.cam.viewW <= lim.maxW + 1e-6);
    // jedan junak u bazi: blizak pogled, ne cela mapa
    const d1 = createDirector({ map: tall, listen: false });
    run(d1, game([[55, 300]]), aspect, 1);
    assert.ok(d1.cam.viewW < lim.maxW / 3, `${d1.cam.viewW} / ${lim.maxW}`);
  }
});

test('klik pre prvog kadra ne puca: kamera bez matrice nema tacku na tlu (regresija)', async () => {
  const { pickGround: pg, screenRay: sr } = await import('../public/engine/render/camera.js');
  const cam = createCamera();
  assert.equal(cam.inv, null);
  assert.equal(
    pg(cam, 0, 0, () => 0),
    null,
  );
  assert.equal(sr(cam, 0, 0), null);
});

test('mini-mapa i okvir tla pre prvog kadra ne pucaju (regresija)', async () => {
  const { groundRect: gr } = await import('../public/engine/render/camera.js');
  const cam = createCamera({ x: 5, z: 7 });
  assert.deepEqual(gr(cam, 0, 0), [5, 7, 5, 7]);
});
