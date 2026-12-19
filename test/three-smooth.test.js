// Glatki mesher voxela (render/three/smooth.js, jos ISKLJUCEN u igri) i imena boja palete u voxel modelu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { smoothPart, classOf, CLS, SMOOTH_STRIDE } from '../public/render/three/smooth.js';
import { model } from '../public/engine/voxel/builder.js';

const cube = () =>
  model('kocka', { palette: { skin: '#e0a080', iron: '#9aa0a8' } }, m => {
    const p = m.part('telo', { size: [3, 3, 3] });
    p.box(0, 0, 0, 2, 2, 2, 'skin').set(1, 1, 1, 'iron');
  });

test('builder: names prate paletu (kljuc po boji)', () => {
  const md = cube();
  assert.equal(md.names.length, md.palette.length);
  assert.deepEqual(md.names.slice(1).sort(), ['iron', 'skin']);
});

test('smoothPart: zatvorena zaobljena povrs u granicama dela, normale napolje', () => {
  const md = cube(),
    part = md.parts[0],
    { verts, index, quads } = smoothPart(part, md.palette, { glow: md.glow, names: md.names });
  assert.ok(quads > 0 && index.length === quads * 6);
  const n = verts.length / SMOOTH_STRIDE;
  for (let i = 0; i < n; i++) {
    const o = i * SMOOTH_STRIDE,
      [x, y, z] = [verts[o], verts[o + 1], verts[o + 2]];
    assert.ok(x >= 0 && x <= 3 && y >= 0 && y <= 3 && z >= 0 && z <= 3, `teme van dela: ${x},${y},${z}`);
    // normala gleda od centra kocke (1.5) napolje
    const d = (x - 1.5) * verts[o + 3] + (y - 1.5) * verts[o + 4] + (z - 1.5) * verts[o + 5];
    assert.ok(d > 0, 'normala gleda unutra');
  }
});

test('classOf: materijal iz imena boje', () => {
  assert.equal(classOf('skinL'), CLS.skin);
  assert.equal(classOf('ironD'), CLS.metal);
  assert.equal(classOf('beard'), CLS.hair);
  assert.equal(classOf('tunic'), CLS.cloth);
  assert.equal(classOf('anything', true), CLS.glow);
});
