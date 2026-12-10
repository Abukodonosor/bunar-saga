// Modeli druzine Bogovi i vile: svaki se gradi, ima sve animacije junaka, pravu visinu, stoji na zemlji i
// ostaje u budzetu lica (mnogo junaka je na ekranu odjednom).
import test from 'node:test';
import assert from 'node:assert/strict';
import { modelHeight } from '../public/engine/voxel/builder.js';
import { meshPart } from '../public/engine/voxel/mesh.js';
import { evalPose } from '../public/engine/voxel/anim.js';
import bogovi from '../public/content/models/heroes/bogovi.js';

const IDS = [
  'perun',
  'perun-t',
  'dazbog',
  'vesna',
  'vesna-t',
  'ravijojla',
  'veles',
  'svetovid',
  'stribog',
  'mokos',
  'jarilo',
];
const MAX_FACES = 6000;

// Najniza tacka modela u mirovanju (delovi bez rotacije), u voxelima.
function minY(md) {
  const byName = new Map(md.parts.map(p => [p.name, p]));
  const baseY = p => (p ? baseY(byName.get(p.parent)) + p.at[1] - p.pivot[1] : 0);
  let low = Infinity;
  for (const p of md.parts)
    for (let y = 0; y < p.size[1] && y + baseY(p) < low; y++)
      for (let z = 0; z < p.size[2]; z++)
        for (let x = 0; x < p.size[0]; x++) if (p.get(x, y, z)) low = Math.min(low, baseY(p) + y);
  return low;
}

test('bogovi: registar ima sve modele druzine, jedinstvene id-jeve i meta', () => {
  const ids = bogovi.map(md => md.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(IDS.includes(id), id);
  for (const md of bogovi) {
    assert.equal(md.meta.group, 'heroes', md.id);
    assert.ok(md.meta.name?.length > 2, `${md.id}: ime`);
  }
});

for (const md of bogovi)
  test(`bogovi: ${md.id} (animacije, visina, stopala, lica)`, () => {
    for (const a of ['idle', 'walk']) assert.ok(md.anims[a]?.loop, `${md.id}.${a} petlja`);
    for (const a of ['attack', 'cast']) {
      assert.equal(md.anims[a]?.loop, false, `${md.id}.${a} nije petlja`);
      assert.ok(md.anims[a].hit > 0 && md.anims[a].hit < 1, `${md.id}.${a} hit`);
    }
    // svaka animacija daje konacne poze u celom trajanju
    for (const [name, a] of Object.entries(md.anims))
      for (let k = 0; k <= 8; k++)
        for (const [part, p] of Object.entries(evalPose(md, name, (a.dur * k) / 8)))
          assert.ok(Object.values(p).every(Number.isFinite), `${md.id}.${name}.${part}`);
    const h = modelHeight(md);
    assert.ok(h >= 30 && h <= 39, `${md.id}: visina ${h}`);
    assert.ok(Math.abs(minY(md)) <= 0.5, `${md.id}: stopala na ${minY(md)}`);
    const faces = md.parts.reduce((n, p) => n + meshPart(p, md.palette).faces, 0);
    assert.ok(faces < MAX_FACES, `${md.id}: ${faces} lica`);
  });
