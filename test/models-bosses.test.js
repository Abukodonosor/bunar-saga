// Voxel modeli bosova: svaki se gradi, ima obavezne animacije, visinu iz opisa, ogranicen broj lica i stoji na tlu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { modelHeight } from '../public/engine/voxel/builder.js';
import { meshPart } from '../public/engine/voxel/mesh.js';
import bosses from '../public/content/models/bosses/index.js';

// Opseg velicine u voxelima (visina; za zmaja i pticu najveca dimenzija, jer su siri nego visi).
const SPEC = {
  musa: { height: [56, 64] },
  humbaba: { height: [60, 70] },
  babaroga: { height: [50, 56] },
  morana: { height: [56, 64] },
  zmaj: { extent: [70, 80], height: [48, 80] },
  bascelik: { height: [70, 80], extra: ['stagger'] },
  ptica: { extent: [14, 18], fly: true },
  // ala iz talasa sa duplo vecim voxelom (0,1): u voxelima je mala, u svetu je velika kao zmaj
  'ala-oluja': { extent: [44, 50], fly: true },
};
const MAX_FACES = 15000;

// Granice modela u mirovanju (bez animacije), u voxelima.
function bounds(md) {
  const byName = new Map(md.parts.map(p => [p.name, p]));
  const origin = p => (p ? origin(byName.get(p.parent)).map((v, i) => v + p.at[i] - p.pivot[i]) : [0, 0, 0]);
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (const p of md.parts) {
    const o = origin(p);
    for (let z = 0; z < p.size[2]; z++)
      for (let y = 0; y < p.size[1]; y++)
        for (let x = 0; x < p.size[0]; x++)
          if (p.get(x, y, z))
            [x, y, z].forEach((v, i) => {
              lo[i] = Math.min(lo[i], o[i] + v);
              hi[i] = Math.max(hi[i], o[i] + v + 1);
            });
  }
  return { lo, size: hi.map((v, i) => v - lo[i]) };
}

test('bosovi: registar ima sve bosove iz SVET.md, jedinstveni id-jevi, grupa i ime', () => {
  assert.deepEqual(bosses.map(md => md.id).sort(), Object.keys(SPEC).sort());
  for (const md of bosses) {
    assert.equal(md.meta.group, 'bosses', md.id);
    assert.ok(md.meta.name?.length > 2, md.id);
  }
});

for (const md of bosses) {
  const spec = SPEC[md.id];
  test(`boss ${md.id}: animacije, visina, lica, tlo`, () => {
    for (const a of ['idle', 'walk', 'attack', 'cast', ...(spec.extra ?? [])]) assert.ok(md.anims[a], `${md.id}.${a}`);
    assert.equal(md.anims.idle.loop, true);
    assert.equal(md.anims.walk.loop, true);
    for (const a of ['attack', 'cast', ...(spec.extra ?? [])]) assert.equal(md.anims[a].loop, false, `${md.id}.${a}`);
    const hit = md.anims.attack.hit;
    assert.ok(hit > 0 && hit < 1, `${md.id}: attack.hit u (0,1)`);
    // svaka animacija stvarno pomera vise delova (nema "mrtvih" poza)
    for (const [name, a] of Object.entries(md.anims)) assert.ok(Object.keys(a.keys).length >= 3, `${md.id}.${name}`);

    const { lo, size } = bounds(md);
    const h = modelHeight(md);
    if (spec.height) assert.ok(h >= spec.height[0] && h <= spec.height[1], `${md.id}: visina ${h}`);
    if (spec.extent) {
      const e = Math.max(...size);
      assert.ok(e >= spec.extent[0] && e <= spec.extent[1], `${md.id}: najveca dimenzija ${e}`);
    }
    if (spec.fly) assert.ok(lo[1] > 2, `${md.id}: leti iznad tla (${lo[1]})`);
    else assert.ok(Math.abs(lo[1]) <= 0.5, `${md.id}: stopala na y=0 (${lo[1]})`);

    const faces = md.parts.reduce((s, p) => s + meshPart(p, md.palette).faces, 0);
    assert.ok(faces > 300 && faces < MAX_FACES, `${md.id}: ${faces} lica`);
  });
}
