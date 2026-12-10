import test from 'node:test';
import assert from 'node:assert/strict';
import { createCamera, updateCamera, pickGround, groundRect, cameraTarget } from '../public/engine/render/camera.js';
import { transformPoint, multiply } from '../public/render/mat4.js';

const near = (a, b, eps = 1e-3) => Math.abs(a - b) < eps;

test('invert: M * inv(M) = I', () => {
  const cam = updateCamera(createCamera(), { points: [{ x: 10, z: 20 }], aspect: 1.6 });
  const id = multiply(cam.vp, cam.inv);
  for (let i = 0; i < 16; i++) assert.ok(near(id[i], i % 5 === 0 ? 1 : 0, 1e-3), `${i}: ${id[i]}`);
});

test('kamera uklapa sve junake u ekran (sa marginom), bez obzira na odnos', () => {
  for (const aspect of [16 / 9, 4 / 3, 0.6]) {
    const pts = [
      { x: 10, z: 10 },
      { x: 60, z: 30 },
      { x: 30, z: 70 },
    ];
    const cam = updateCamera(createCamera({ maxView: [400, 400] }), { points: pts, aspect });
    for (const p of pts) {
      const [x, y] = transformPoint(cam.vp, [p.x, 0, p.z]);
      assert.ok(Math.abs(x) <= 1 && Math.abs(y) <= 1, `${aspect}: (${p.x},${p.z}) -> ${x.toFixed(2)},${y.toFixed(2)}`);
    }
  }
});

test('najmanji i najveci zum', () => {
  const cam = createCamera({ minView: [22, 16], maxView: [80, 60] });
  assert.equal(cameraTarget(cam, [{ x: 5, z: 5 }], null, 2).viewW, 32); // 16 * 2 > 22
  assert.equal(cameraTarget(cam, [{ x: 5, z: 5 }], null, 1).viewW, 22);
  const far = cameraTarget(
    cam,
    [
      { x: 0, z: 0 },
      { x: 500, z: 0 },
    ],
    null,
    1,
  );
  assert.equal(far.viewW, 80);
});

test('glatko pracenje: prvi frejm skace, posle se priblizava cilju', () => {
  const cam = createCamera({ smooth: 3 });
  updateCamera(cam, { points: [{ x: 10, z: 10 }], aspect: 1.5 });
  assert.ok(near(cam.cx, 10) && near(cam.cz, 10));
  updateCamera(cam, { points: [{ x: 40, z: 10 }], aspect: 1.5, dt: 1 / 60 });
  assert.ok(cam.cx > 10 && cam.cx < 12, `pomak ${cam.cx}`);
  for (let i = 0; i < 600; i++) updateCamera(cam, { points: [{ x: 40, z: 10 }], aspect: 1.5, dt: 1 / 60 });
  assert.ok(near(cam.cx, 40, 0.01));
});

test('pickGround: tacka projektovana na ekran vraca se ista, i sa visinom terena', () => {
  const cam = updateCamera(createCamera(), { points: [{ x: 30, z: 30 }], aspect: 1.6 });
  for (const [x, z] of [
    [30, 30],
    [25, 34],
    [36, 27],
  ]) {
    const [nx, ny] = transformPoint(cam.vp, [x, 0, z]);
    const p = pickGround(cam, nx, ny);
    assert.ok(near(p.x, x, 1e-2) && near(p.z, z, 1e-2), `${x},${z} -> ${p.x},${p.z}`);
    // brdo visine 1.5: tacka na vrhu brda
    const hf = () => 1.5;
    const [hx, hy] = transformPoint(cam.vp, [x, 1.5, z]);
    const q = pickGround(cam, hx, hy, hf);
    assert.ok(near(q.x, x, 1e-2) && near(q.z, z, 1e-2), `brdo ${x},${z} -> ${q.x},${q.z}`);
  }
});

test('groundRect pokriva vidljivi deo oko centra', () => {
  const cam = updateCamera(createCamera(), { points: [{ x: 50, z: 50 }], aspect: 1.6 });
  const [x0, z0, x1, z1] = groundRect(cam);
  assert.ok(x0 < 40 && x1 > 60 && z0 < 44 && z1 > 56, `${x0},${z0},${x1},${z1}`);
  assert.ok(x1 - x0 < 80, 'ne crta celu mapu kad je zum blizu');
});
