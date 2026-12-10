// Modeli junaka druzina Vizionari i Cudni i pali: svaki se gradi, ima sve animacije, visinu junaka, stoji na tlu
// i ostaje u budzetu lica (svaki junak se crta vise puta na ekranu).
import test from 'node:test';
import assert from 'node:assert/strict';
import vizionari from '../public/content/models/heroes/vizionari.js';
import { modelHeight } from '../public/engine/voxel/builder.js';
import { meshPart } from '../public/engine/voxel/mesh.js';
import { evalPose } from '../public/engine/voxel/anim.js';

const IDS = ['tesla', 'tesla-t', 'russell', 'azazel', 'mravojed', 'mravojed-t'];
const MAX_FACES = 6000;
const byId = new Map(vizionari.map(md => [md.id, md]));

// Najniza tacka modela (u voxelima) u pozi: lanac matrica delova kao u render.js (T(at + pomeraj) Ry Rx Rz T(-pivot)).
function lowestY(md, anim, time) {
  const pose = evalPose(md, anim, time),
    parts = new Map(md.parts.map(p => [p.name, p])),
    D = Math.PI / 180;
  const local = p => {
    const s = pose[p.name] ?? {};
    const [cy, sy, cx, sx, cz, sz] = [s.ry, s.ry, s.rx, s.rx, s.rz, s.rz].map((a, i) =>
      i % 2 ? Math.sin((a ?? 0) * D) : Math.cos((a ?? 0) * D),
    );
    const R = [
      [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx],
      [cx * sz, cx * cz, -sx],
      [-sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx],
    ];
    const t = [p.at[0] + (s.x ?? 0), p.at[1] + (s.y ?? 0), p.at[2] + (s.z ?? 0)];
    return v =>
      R.map((r, i) => r[0] * (v[0] - p.pivot[0]) + r[1] * (v[1] - p.pivot[1]) + r[2] * (v[2] - p.pivot[2]) + t[i]);
  };
  const world = p => {
    const f = local(p),
      up = p.parent ? world(parts.get(p.parent)) : v => v;
    return v => up(f(v));
  };
  let low = Infinity;
  for (const p of md.parts) {
    const f = world(p),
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
              low = Math.min(low, f([x + dx, y, z + dz])[1]);
  }
  return low;
}

test('vizionari: registar sadrzi sve junake i varijante, sa imenom i grupom', () => {
  assert.deepEqual([...byId.keys()].sort(), [...IDS].sort());
  for (const md of vizionari) {
    assert.equal(md.meta.group, 'heroes', md.id);
    assert.ok(md.meta.name?.length > 2, md.id);
  }
  assert.match(byId.get('mravojed').meta.name, /Čovek/);
});

for (const id of IDS) {
  test(`${id}: animacije, visina, stopala na tlu, budzet lica`, () => {
    const md = byId.get(id);
    for (const a of ['idle', 'walk', 'attack', 'cast']) assert.ok(md.anims[a], `${id} nema ${a}`);
    assert.ok(md.anims.idle.loop && md.anims.walk.loop, 'idle i walk se vrte u petlji');
    for (const a of ['attack', 'cast']) {
      assert.equal(md.anims[a].loop, false, `${a} nije petlja`);
      assert.ok(md.anims[a].hit > 0 && md.anims[a].hit < 1, `${a} ima trenutak udarca`);
    }
    const h = modelHeight(md);
    assert.ok(h >= 30 && h <= 40, `visina ${h}`);
    assert.ok(Math.abs(lowestY(md, 'idle', 0)) < 0.01, 'stopala na y=0 u mirovanju');
    const faces = md.parts.reduce((s, p) => s + meshPart(p, md.palette).faces, 0);
    assert.ok(faces > 1000 && faces < MAX_FACES, `lica ${faces}`);
  });
}

test('petlje se zatvaraju bez skoka (kraj ciklusa = pocetak)', () => {
  for (const md of vizionari)
    for (const a of ['idle', 'walk']) {
      const dur = md.anims[a].dur,
        p0 = evalPose(md, a, 0),
        p1 = evalPose(md, a, dur - 1e-4);
      for (const [part, v] of Object.entries(p0))
        for (const ch of ['rx', 'ry', 'rz', 'x', 'y', 'z']) {
          const r = (((v[ch] - p1[part][ch]) % 360) + 360) % 360,
            d = Math.min(r, 360 - r); // ugao: pun krug (360) je isto sto i 0
          assert.ok(ch[0] === 'r' ? d < 0.5 : Math.abs(v[ch] - p1[part][ch]) < 0.05, `${md.id}.${a}.${part}.${ch}`);
        }
    }
});

test('varijante su vece i imaju svoje delove', () => {
  assert.ok(byId.get('tesla-t').voxel > byId.get('tesla').voxel);
  assert.ok(byId.get('mravojed-t').voxel > byId.get('mravojed').voxel);
  const names = md => new Set(md.parts.map(p => p.name));
  for (const p of ['shoulderL', 'shoulderR', 'aura']) assert.ok(names(byId.get('tesla-t')).has(p), p);
  assert.ok(names(byId.get('mravojed-t')).has('cape'));
});

test('mravojed: jezik je sakriven u mirovanju, a u napadu izleti daleko napred', () => {
  for (const id of ['mravojed', 'mravojed-t']) {
    const md = byId.get(id),
      a = md.anims.attack;
    assert.equal(evalPose(md, 'idle', 0).tongue.z, 0);
    assert.ok(evalPose(md, 'attack', a.hit * a.dur).tongue.z >= 12);
  }
});
