// Three backend: izbor backenda i ciste matrice moraju da daju isto sto i stari renderer (bez WebGL-a).
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickBackend, DEFAULT_BACKEND } from '../public/render/backend.js';
import { shapeMatrix, cameraMatrices, mul4, shadowBox } from '../public/render/three/math.js';
import { createCamera, frameCamera } from '../public/engine/render/camera.js';
import { transformPoint } from '../public/render/mat4.js';

const near = (a, b, eps = 1e-4) => Math.abs(a - b) < eps;

test('backend: adresa ima prednost, pa zapamcen izbor, pa podrazumevani', () => {
  assert.equal(pickBackend('?r=three', 'gl'), 'three');
  assert.equal(pickBackend('?r=gl', 'three'), 'gl');
  assert.equal(pickBackend('', 'three'), 'three');
  assert.equal(pickBackend('?r=nesto', 'pogresno'), DEFAULT_BACKEND);
  assert.equal(pickBackend(), DEFAULT_BACKEND);
});

// Stari LIT_VS: p = tilt(a_pos * scale) (Rz pa Rx), pa rotacija oko Y, pa pomeraj.
function oldShader(p, [x, y, z, rot, sx, sy, sz, rx, rz]) {
  let q = [p[0] * sx, p[1] * sy, p[2] * sz];
  let c = Math.cos(rz),
    s = Math.sin(rz);
  q = [c * q[0] - s * q[1], s * q[0] + c * q[1], q[2]];
  c = Math.cos(rx);
  s = Math.sin(rx);
  q = [q[0], c * q[1] - s * q[2], s * q[1] + c * q[2]];
  c = Math.cos(rot);
  s = Math.sin(rot);
  q = [c * q[0] + s * q[2], q[1], -s * q[0] + c * q[2]];
  return [q[0] + x, q[1] + y, q[2] + z];
}

test('shapeMatrix: ista tacka kao vertex shader starog renderera (pomeraj, okret, nagib, razmera)', () => {
  const args = [3, 0.5, -2, 0.7, 1.5, 2, 0.5, 0.3, -0.4];
  const m = shapeMatrix(new Float32Array(20), 2, ...args).subarray(2, 18);
  for (const p of [
    [0.5, 1, -0.5],
    [-0.5, 0, 0.5],
    [0.1, 0.4, 0.2],
  ]) {
    const want = oldShader(p, args),
      got = transformPoint(m, p);
    for (let i = 0; i < 3; i++) assert.ok(near(got[i], want[i]), `${got} != ${want}`);
  }
});

test('cameraMatrices: proj * view daje istu vp matricu kao kamera igre', () => {
  const cam = createCamera({ pitch: 0.85, fovy: 0.6 });
  frameCamera(cam, 40, 60, 30, 16 / 9);
  const { view, proj, world } = cameraMatrices(cam);
  const vp = mul4(new Float32Array(16), proj, view);
  for (let i = 0; i < 16; i++) assert.ok(near(vp[i], cam.vp[i]), `vp[${i}] ${vp[i]} != ${cam.vp[i]}`);
  // world je inverz view-a: oko kamere je u koordinatnom pocetku prostora kamere
  const e = transformPoint(view, cam.eye);
  assert.ok(e.every(v => near(v, 0)));
  assert.deepEqual(
    [world[12], world[13], world[14]].map(v => Math.round(v * 1e3)),
    cam.eye.map(v => Math.round(v * 1e3)),
  );
});

test('shadowBox: kvadrat pokriva pogled i centar je poravnat na teksel', () => {
  const b = shadowBox({ viewW: 30, cx: 10.37, cz: 20.11 }, 2048);
  assert.ok(b.R > 15);
  const step = (2 * b.R) / 2048;
  assert.ok(near(b.cx / step, Math.round(b.cx / step)));
  assert.ok(Math.abs(b.cx - 10.37) <= step);
});
