// Modeli druzine Predanja: svaki se gradi, ima sve cetiri animacije, visina je u nameri lika, stopala su na tlu
// i broj lica mreze je u budzetu (junaka je malo na ekranu, ali detalj ne sme da bude rasipanje).
import test from 'node:test';
import assert from 'node:assert/strict';
import { modelHeight } from '../public/engine/voxel/builder.js';
import { meshPart } from '../public/engine/voxel/mesh.js';
import { evalPose } from '../public/engine/voxel/anim.js';
import predanja from '../public/content/models/heroes/predanja.js';

// opseg visine (voxeli) po liku: Patuljak i Biberce su namerno niski, Kiklop krupan, preobrazaji veci
const HEIGHT = {
  marko: [32, 36],
  gilgames: [30, 34],
  herkul: [32, 36],
  kamenko: [30, 35],
  kiklop: [34, 37],
  patuljak: [25, 29],
  biberce: [22, 25],
  'marko-t': [34, 38],
  'biberce-t': [22, 26],
};
const MAX_FACES = 6000;

// Ista matrica dela kao u render.js: T(at + pomeraj) * Ry * Rx * Rz * T(-pivot), primenjena na tacku.
const DEG = Math.PI / 180;
function localFn(at, pivot, pose = {}) {
  const [ry, rx, rz] = [pose.ry ?? 0, pose.rx ?? 0, pose.rz ?? 0].map(v => v * DEG);
  const [cy, sy, cx, sx, cz, sz] = [Math.cos(ry), Math.sin(ry), Math.cos(rx), Math.sin(rx), Math.cos(rz), Math.sin(rz)];
  const R = [
    [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx],
    [cx * sz, cx * cz, -sx],
    [-sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx],
  ];
  const t = [at[0] + (pose.x ?? 0), at[1] + (pose.y ?? 0), at[2] + (pose.z ?? 0)];
  return p =>
    R.map((row, i) => row[0] * (p[0] - pivot[0]) + row[1] * (p[1] - pivot[1]) + row[2] * (p[2] - pivot[2]) + t[i]);
}

// Najniza tacka modela (u voxelima) u datoj pozi: donji uglovi svih voxela kroz lanac roditelja.
function lowestY(md, anim, time) {
  const pose = evalPose(md, anim, time),
    byName = new Map(md.parts.map(p => [p.name, p])),
    chain = p => {
      const f = localFn(p.at, p.pivot, pose[p.name]),
        up = p.parent ? chain(byName.get(p.parent)) : q => q;
      return q => up(f(q));
    };
  let lo = Infinity;
  for (const p of md.parts) {
    const f = chain(p),
      [w, h, d] = p.size;
    for (let z = 0; z < d; z++)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (p.get(x, y, z))
            for (const [dx, dz] of [
              [0, 0],
              [1, 0],
              [0, 1],
              [1, 1],
            ])
              lo = Math.min(lo, f([x + dx, y, z + dz])[1]);
  }
  return lo;
}

test('predanja: registar ima sve junake i preobrazaje, svi u grupi junaka', () => {
  assert.deepEqual(predanja.map(md => md.id).sort(), Object.keys(HEIGHT).sort());
  for (const md of predanja) {
    assert.equal(md.meta.group, 'heroes', md.id);
    assert.ok(md.meta.name, `${md.id}: ime za prikaz`);
  }
});

for (const md of predanja) {
  test(`predanja/${md.id}: animacije, visina, tlo, lica`, () => {
    for (const a of ['idle', 'walk', 'attack', 'cast']) assert.ok(md.anims[a], `${md.id}: nema animacije ${a}`);
    assert.ok(md.anims.idle.loop && md.anims.walk.loop, 'idle i walk se ponavljaju');
    for (const a of ['attack', 'cast']) {
      assert.equal(md.anims[a].loop, false, `${a} se ne ponavlja`);
      assert.ok(md.anims[a].hit > 0 && md.anims[a].hit < 1, `${a}: trenutak udarca`);
    }
    const [lo, hi] = HEIGHT[md.id],
      h = modelHeight(md);
    assert.ok(h >= lo && h <= hi, `${md.id}: visina ${h} van [${lo}, ${hi}]`);
    for (const a of ['idle', 'attack', 'cast'])
      assert.ok(Math.abs(lowestY(md, a, 0)) <= 1, `${md.id}/${a}: stopala nisu na tlu na pocetku`);
    // u hodu stopala ne smeju da propadnu kroz tlo
    for (let i = 0; i < 8; i++)
      assert.ok(lowestY(md, 'walk', (i / 8) * md.anims.walk.dur) >= -1, `${md.id}/walk: propada kroz tlo`);
    let faces = 0;
    for (const p of md.parts) faces += meshPart(p, md.palette).faces;
    assert.ok(faces < MAX_FACES, `${md.id}: ${faces} lica`);
  });
}
