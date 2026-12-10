// Fizika cestica bez WebGL-a: gravitacija, otpor, tlo, starenje i fiksni bazen.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createParticles,
  emit,
  updateParticles,
  particleAt,
  drawParticles,
  PARTICLE_MESHES,
} from '../public/render/particles.js';
import { MESHES } from '../public/render/meshes.js';

const near = (a, b, eps = 1e-4) => Math.abs(a - b) < eps;
const run = (p, seconds, dt = 1 / 60) => {
  let n = 0;
  for (let t = 0; t < seconds - 1e-9; t += dt) n = updateParticles(p, dt);
  return n;
};

test('cestice: bez sila idu pravo, gravitacija ih vuce nadole', () => {
  const p = createParticles(8, { floor: -100 });
  emit(p, { x: 1, y: 5, z: 2, vx: 2, vz: -1, life: 10 });
  emit(p, { y: 5, vy: 0, gravity: 10, life: 10 });
  run(p, 0.5);
  const a = particleAt(p, 0),
    b = particleAt(p, 1);
  assert.ok(near(a.x, 2) && near(a.y, 5) && near(a.z, 1.5), JSON.stringify(a));
  // poluimplicitni Euler: blizu 5 - g t^2 / 2, nikad iznad
  assert.ok(b.y < 5 - 1.1 && b.y > 5 - 1.4, `y=${b.y}`);
  assert.ok(near(b.vy, -5, 1e-3));
});

test('cestice: otpor usporava, tlo zaustavlja pad i odbija slabije', () => {
  const p = createParticles(4, { floor: 0.1 });
  emit(p, { vx: 4, drag: 3, y: 1, life: 10 });
  emit(p, { y: 1, vy: -3, gravity: 10, life: 10 });
  run(p, 1);
  assert.ok(particleAt(p, 0).vx < 4 * 0.1);
  const b = particleAt(p, 1);
  assert.ok(b.y >= 0.1 - 1e-6, `ispod tla: ${b.y}`);
  run(p, 3);
  assert.ok(Math.abs(particleAt(p, 1).vy) < 0.5, 'smirila se na tlu');
});

test('cestice: umiru posle zivota, velicina i providnost se menjaju ka kraju', () => {
  const p = createParticles(4);
  emit(p, { life: 1, size: 0.2, size1: 0.6, alpha: 0.8 });
  emit(p, { life: 1, size: 0.2, size1: 0, fade: false });
  const start = particleAt(p, 0);
  assert.ok(near(start.size, 0.2) && near(start.alpha, 0.8));
  run(p, 0.9);
  const late = particleAt(p, 0);
  assert.ok(late.size > 0.5 && late.alpha < 0.3, JSON.stringify(late));
  assert.equal(particleAt(p, 1).alpha, 1, 'puna cestica ne bledi, samo se smanjuje');
  assert.equal(run(p, 0.2), 0);
  assert.equal(particleAt(p, 0), null);
});

test('cestice: pun bazen zamenjuje najstarije, niz nikad ne raste', () => {
  const p = createParticles(5),
    len = p.data.length;
  for (let i = 0; i < 12; i++) emit(p, { x: i, life: 5 });
  assert.equal(p.data.length, len);
  assert.equal(updateParticles(p, 0), 5);
  const xs = [0, 1, 2, 3, 4].map(i => particleAt(p, i).x).sort((a, b) => a - b);
  assert.deepEqual(xs, [7, 8, 9, 10, 11]);
});

test('cestice: crtaju se postojecim oblicima, samo zive', () => {
  for (const m of PARTICLE_MESHES) assert.ok(MESHES[m], m);
  const p = createParticles(6),
    seen = [];
  emit(p, { mesh: 'star', x: 1, y: 2, z: 3, size: 0.4, life: 1, color: [1, 0.5, 0] });
  emit(p, { mesh: 'nema-ga', life: 1 });
  drawParticles(p, { shape: (name, x, y, z, s, _sy, _sz, _r, c, a) => seen.push({ name, x, y, z, s, c: [...c], a }) });
  assert.equal(seen.length, 2);
  assert.equal(seen[0].name, 'star');
  assert.ok(near(seen[0].y, 1.8), 'pozicija je centar cestice');
  assert.deepEqual(seen[0].c, [1, 0.5, 0]);
  assert.equal(seen[1].name, 'ball', 'nepoznat oblik postaje lopta');
});

test('cestice: sjaj (add) ide u r.glow, varnica (stretch) se izduzi u pravcu brzine', () => {
  const p = createParticles(4),
    glow = [],
    solid = [];
  emit(p, { mesh: 'box', x: 0, y: 1, z: 0, vx: 4, life: 1, size: 0.1, add: true, stretch: 0.1 });
  emit(p, { mesh: 'oct', life: 1, size: 0.2 });
  const r = {
    glow: (name, x, y, z, sx, sy) => glow.push({ name, sy }),
    shape: name => solid.push(name),
  };
  drawParticles(p, r);
  assert.equal(glow.length, 1);
  assert.equal(solid.length, 1);
  assert.ok(glow[0].sy > 0.3, 'duzina = velicina + brzina * stretch');
});
