// Voxel engine: builder, mesher (lica, AO, orijentacija), animacije.
import test from 'node:test';
import assert from 'node:assert/strict';
import { model, modelHeight, shade } from '../public/engine/voxel/builder.js';
import { meshPart, STRIDE } from '../public/engine/voxel/mesh.js';
import { evalPose } from '../public/engine/voxel/anim.js';

const cube = (n = 1) =>
  model('kocka', { palette: { a: '#808080' } }, m => {
    m.part('telo', { size: [n, n, n] }).box(0, 0, 0, n - 1, n - 1, n - 1, 'a');
  });

test('builder: oblici, paleta, ogledalo, greske', () => {
  const md = model('t', { palette: { koza: '#d9cfae' } }, m => {
    const p = m.part('telo', { size: [8, 8, 8] });
    p.sphere(4, 4, 4, 3, 'koza');
    p.box(0, 0, 0, 1, 1, 1, '#ff0000').mirrorX();
    assert.equal(p.get(7, 0, 0), p.get(0, 0, 0), 'ogledalo');
    m.part('ruka', { parent: 'telo', size: [2, 4, 2], at: [8, 6, 4] }).box(0, 0, 0, 1, 3, 1, 'koza');
    m.anim('idle', {
      dur: 1,
      keys: {
        ruka: [
          [0, { rx: 0 }],
          [0.5, { rx: 20 }],
        ],
      },
    });
  });
  assert.equal(md.palette.length, 3);
  assert.ok(md.parts[0].count() > 50);
  assert.throws(() => model('x', {}, m => m.part('a', { size: [0, 1, 1] })), /velicina/);
  assert.throws(() => model('x', {}, m => m.part('a', { size: [1, 1, 1], parent: 'nema' })), /roditelj/);
  assert.throws(() => model('x', {}, m => m.part('a', { size: [1, 1, 1] }).set(0, 0, 0, 'nepoznata')), /boja/);
  assert.throws(
    () => model('x', {}, m => (m.part('a', { size: [1, 1, 1] }), m.anim('idle', { dur: 1, keys: { b: [] } }))),
    /nepoznat deo/,
  );
  assert.equal(shade('#808080', 0.5), '#404040');
  assert.equal(shade('#000000', 2), '#ffffff');
});

test('mesher: jedna kocka = 6 lica, puna 3x3x3 = samo spoljna lica', () => {
  assert.equal(meshPart(cube(1).parts[0], cube(1).palette).faces, 6);
  const big = cube(3);
  assert.equal(meshPart(big.parts[0], big.palette).faces, 6 * 9);
});

test('mesher: trouglovi gledaju napolje (geometrijska normala = normala lica)', () => {
  const md = cube(2),
    { verts, index } = meshPart(md.parts[0], md.palette);
  for (let i = 0; i < index.length; i += 3) {
    const p = [0, 1, 2].map(k => [...verts.subarray(index[i + k] * STRIDE, index[i + k] * STRIDE + 3)]);
    const u = p[1].map((v, j) => v - p[0][j]),
      v = p[2].map((x, j) => x - p[0][j]);
    const g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const n = [...verts.subarray(index[i] * STRIDE + 3, index[i] * STRIDE + 6)];
    assert.ok(g[0] * n[0] + g[1] * n[1] + g[2] * n[2] > 0, `trougao ${i / 3}`);
  }
});

test('mesher: ugao u udubljenju je tamniji (AO), slobodna povrsina nije', () => {
  const md = model('l', { palette: { a: '#ffffff' } }, m => {
    const p = m.part('t', { size: [3, 2, 1] });
    p.box(0, 0, 0, 2, 0, 0, 'a').set(0, 1, 0, 'a');
  });
  const { verts } = meshPart(md.parts[0], md.palette, { tone: 0 });
  // gornje lice voxela (1,0,0): ugao kod zida (x=1, y=1) je tamniji od ugla na x=2
  let dark = 1,
    light = 0;
  for (let i = 0; i < verts.length; i += STRIDE) {
    if (verts[i + 4] !== 1 || verts[i + 1] !== 1) continue;
    if (verts[i] === 1) dark = Math.min(dark, verts[i + 6]);
    if (verts[i] === 3) light = Math.max(light, verts[i + 6]);
  }
  assert.ok(dark < light, `${dark} < ${light}`);
});

test('animacija: interpolacija, petlja bez skoka, nepetlja staje na kraju', () => {
  const md = model('a', { palette: { a: '#ffffff' } }, m => {
    m.part('ruka', { size: [1, 1, 1] }).set(0, 0, 0, 'a');
    m.anim('idle', {
      dur: 2,
      keys: {
        ruka: [
          [0, { rx: 0 }],
          [0.5, { rx: 40 }],
        ],
      },
    });
    m.anim('attack', {
      dur: 1,
      loop: false,
      keys: {
        ruka: [
          [0, { rx: 0 }],
          [1, { rx: 90 }],
        ],
      },
    });
  });
  assert.equal(evalPose(md, 'idle', 0).ruka.rx, 0);
  assert.equal(evalPose(md, 'idle', 1).ruka.rx, 40);
  assert.ok(Math.abs(evalPose(md, 'idle', 0.5).ruka.rx - 20) < 1e-9);
  assert.ok(Math.abs(evalPose(md, 'idle', 1.999).ruka.rx) < 0.01, 'petlja se vraca na pocetak glatko');
  assert.equal(evalPose(md, 'attack', 5).ruka.rx, 90);
  assert.deepEqual(evalPose(md, 'nema', 0), evalPose(md, 'idle', 0));
});

test('modelHeight: visina u voxelima prati roditelje', () => {
  const md = model('h', { palette: { a: '#ffffff' } }, m => {
    m.part('noge', { size: [2, 10, 2] }).box(0, 0, 0, 1, 9, 1, 'a');
    m.part('glava', { parent: 'noge', size: [2, 4, 2], at: [0, 10, 0] }).box(0, 0, 0, 1, 3, 1, 'a');
  });
  assert.equal(modelHeight(md), 14);
});

test('glow: boja koja svetli nema AO ni ton; ostale imaju', () => {
  const md = model('g', { palette: { a: '#808080', iskra: '#ffee88' }, glow: ['iskra'] }, m => {
    const p = m.part('t', { size: [3, 2, 1] });
    p.box(0, 0, 0, 2, 0, 0, 'iskra').set(0, 1, 0, 'a');
  });
  assert.deepEqual(md.glow, [false, true, false]);
  const { verts } = meshPart(md.parts[0], md.palette, { glow: md.glow });
  for (let i = 0; i < verts.length; i += STRIDE)
    if (verts[i + 9] === 1) assert.ok(Math.abs(verts[i + 8] - 0x88 / 255) < 1e-6, 'puna boja, bez AO');
  assert.ok(
    [...verts].some((v, i) => i % STRIDE === 9 && v === 0),
    'obicna boja nije glow',
  );
});

test('animacija: razmera (sx, sy, sz) je 1 kad nije zadata i interpolira se', () => {
  const md = model('s', { palette: { a: '#ffffff' } }, m => {
    m.part('jezik', { size: [1, 1, 1] }).set(0, 0, 0, 'a');
    m.anim('attack', {
      dur: 1,
      loop: false,
      keys: {
        jezik: [
          [0, { sz: 1 }],
          [1, { sz: 5 }],
        ],
      },
    });
    m.anim('idle', { dur: 1, keys: { jezik: [[0, { rx: 10 }]] } });
  });
  assert.equal(evalPose(md, 'attack', 0.5).jezik.sz, 3);
  assert.equal(evalPose(md, 'idle', 0).jezik.sx, 1);
});
