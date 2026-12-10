// Ciste matematicke osnove rendera: matrice i oblici (bez WebGL-a).
import test from 'node:test';
import assert from 'node:assert/strict';
import { identity, multiply, perspective, lookAt, transformPoint, fitCamera } from '../public/render/mat4.js';
import { MESHES } from '../public/render/meshes.js';

const near = (a, b, eps = 1e-5) => Math.abs(a - b) < eps;

test('mat4: identitet je neutralan za mnozenje', () => {
  const p = perspective(1, 1.5, 0.1, 100);
  assert.deepEqual([...multiply(identity(), p)], [...p]);
  assert.deepEqual([...multiply(p, identity())], [...p]);
});

test('lookAt: tacka ispred kamere ima negativno z u prostoru kamere; vektori su ortonormirani', () => {
  const v = lookAt([0, 10, 10], [0, 0, 0]);
  const [, , z] = transformPoint(v, [0, 0, 0]);
  assert.ok(z < 0);
  assert.ok(near(Math.hypot(...v.right), 1) && near(Math.hypot(...v.up), 1));
  assert.ok(near(v.right[0] * v.up[0] + v.right[1] * v.up[1] + v.right[2] * v.up[2], 0));
});

test('fitCamera: svi uglovi mape su na ekranu za sirok i uzan ekran', () => {
  for (const aspect of [16 / 9, 4 / 3, 1, 0.6])
    for (const [w, h] of [
      [23, 17],
      [10, 30],
    ]) {
      const { vp } = fitCamera({ w, h, aspect });
      for (const [x, y, z] of [
        [0, 0, 0],
        [w, 0, 0],
        [0, 0, h],
        [w, 0, h],
        [w / 2, 1.5, 0],
      ]) {
        const [nx, ny, nz] = transformPoint(vp, [x, y, z]);
        assert.ok(
          Math.abs(nx) <= 1 && Math.abs(ny) <= 1 && Math.abs(nz) <= 1,
          `${aspect} ${w}x${h} (${x},${y},${z}) -> ${nx},${ny},${nz}`,
        );
      }
    }
});

test('oblici: celi trouglovi, jedinicne normale okrenute napolje, u jedinicnoj kutiji', () => {
  for (const [name, m] of Object.entries(MESHES)) {
    assert.equal(m.length % 18, 0, name);
    for (let t = 0; t < m.length; t += 18) {
      const c = [0, 1, 2].map(k => (m[t + k] + m[t + 6 + k] + m[t + 12 + k]) / 3);
      const n = [m[t + 3], m[t + 4], m[t + 5]];
      assert.ok(near(Math.hypot(...n), 1), `${name}: normala`);
      if (name !== 'plane') {
        const out = c[0] * n[0] + (c[1] - 0.5) * n[1] + c[2] * n[2];
        assert.ok(out > 0, `${name}: trougao ${t / 18} gleda unutra`);
      } else assert.ok(n[1] > 0.99, 'tlo gleda gore');
    }
    for (let i = 0; i < m.length; i += 6) {
      assert.ok(Math.abs(m[i]) <= 0.5 + 1e-6 && Math.abs(m[i + 2]) <= 0.5 + 1e-6, `${name}: x/z`);
      assert.ok(m[i + 1] >= -1e-6 && m[i + 1] <= 1 + 1e-6, `${name}: y`);
    }
  }
});

test('novi oblici (lopta, kupola, klin, zvezda): dno na tlu, vrh na 1, dovoljno trouglova', () => {
  for (const name of ['ball', 'dome', 'wedge', 'star']) {
    const m = MESHES[name];
    assert.ok(m && m.length >= 18 * 8, name);
    let lo = Infinity,
      hi = -Infinity;
    for (let i = 1; i < m.length; i += 6) ((lo = Math.min(lo, m[i])), (hi = Math.max(hi, m[i])));
    assert.ok(near(lo, 0) && near(hi, 1), `${name}: y od ${lo} do ${hi}`);
  }
});
