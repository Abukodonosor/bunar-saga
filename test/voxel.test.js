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

// Three voxel renderer bez WebGL-a: prava Three scena i materijali (shaderi se ne prevode dok nema crtanja), a
// onBeforeRender pozivi se cuvaju da test moze da "nacrta" frejm.
async function threeR() {
  const THREE = await import('../public/vendor/three/three.module.js');
  const { createShared, patchMaterial } = await import('../public/render/three/materials.js');
  const before = [];
  const r = {
    frame: 0,
    three: {
      THREE,
      scene: new THREE.Scene(),
      shared: createShared(),
      patchMaterial,
      level: () => ({}),
      onBeforeRender: fn => before.push(fn),
      onAfterRender() {},
    },
    render: () => before.forEach(fn => fn()),
  };
  return r;
}
// pravi voxeli (Three ne pravi mrezu za prazan deo)
const testModel = id =>
  model(id, { palette: { a: '#887766' } }, m => {
    m.part('telo', { size: [6, 8, 4] }).box(0, 0, 0, 5, 7, 3, 'a');
  });

test('voxel: budzet mreza po frejmu - prvi frejm ne pravi sve modele odjednom, ostali stizu u sledecim', async () => {
  const { createVoxelRenderer } = await import('../public/render/three/voxel.js');
  const r = await threeR(),
    vox = createVoxelRenderer(r);
  const models = Array.from({ length: 40 }, (_, i) => testModel(`b${i}`));
  vox.setMeshBudget(0.000001); // posle prvog modela budzet je potrosen
  let frames = 0;
  do {
    r.frame++;
    for (const md of models) vox.add(md, 0, 0, 0, 0, 'idle', 0);
    r.render();
    frames++;
  } while (vox.pending && frames < 100);
  assert.ok(frames > 1, 'mreze su rasporedjene na vise frejmova');
  assert.equal(vox.pending, 0, 'na kraju su svi modeli gotovi');
  assert.equal(vox.stats().meshes, 40);
  // bez budzeta (alati, testovi): sve odmah, nista ne ceka
  const r2 = await threeR(),
    all = createVoxelRenderer(r2);
  for (const md of models) all.add(md, 0, 0, 0, 0, 'idle', 0);
  r2.render();
  assert.equal(all.pending, 0);
  assert.equal(all.stats().meshes, 40);
});

test('voxel: kesirana poza je ista kao evalPose u zaokruzenom trenutku i deli se izmedju istih modela', async () => {
  const { evalPoseCached } = await import('../public/engine/voxel/anim.js');
  const md = model('kes', { palette: { a: '#887766' } }, m => {
    m.part('telo', { size: [4, 6, 4], fill: 'a' });
    m.anim('idle', {
      dur: 1,
      keys: {
        telo: [
          [0, { ry: 0 }],
          [0.5, { ry: 90 }],
        ],
      },
    });
  });
  const a = evalPoseCached(md, 'idle', 0.25),
    b = evalPoseCached(md, 'idle', 1.2501); // isti korak u sledecem ciklusu
  assert.equal(a, b, 'isti objekat (kes)');
  assert.deepEqual(a, evalPose(md, 'idle', 0.25));
  const c = evalPoseCached(md, 'idle', 0.26);
  assert.ok(Math.abs(c.telo.ry - evalPose(md, 'idle', 0.26).telo.ry) < 6, 'greska zaokruzivanja je mala');
  assert.deepEqual(evalPoseCached(md, 'nema', 0.1), evalPoseCached(md, 'idle', 0.1), 'nepoznata animacija = idle');
});

test('voxel: budzet se meri po delu, pa velik model (boss, WC3) stize kroz vise frejmova i crta se tek ceo', async () => {
  const { createVoxelRenderer } = await import('../public/render/three/voxel.js');
  const r = await threeR(),
    vox = createVoxelRenderer(r);
  const big = model('veliki', { palette: { a: '#887766' } }, m => {
    for (let i = 0; i < 12; i++) m.part(`d${i}`, { size: [6, 8, 4] }).box(0, 0, 0, 5, 7, 3, 'a');
  });
  vox.setMeshBudget(0.000001); // posle svakog dela budzet je potrosen
  let frames = 0;
  do {
    r.frame++;
    vox.add(big, 0, 0, 0, 0, 'idle', 0);
    r.render();
    frames++;
    if (vox.pending) assert.equal(vox.stats().instances, 0, 'nedovrsen model se ne crta');
  } while (vox.pending && frames < 50);
  assert.ok(frames >= 12, `delovi su rasporedjeni na frejmove (${frames})`);
  assert.equal(vox.stats().meshes, 12);
});

test('horda 300 u WC3 stilu: isti broj poziva crtanja i instanci kao pixel (instancirano), ne vise trouglova', async () => {
  const { createVoxelRenderer } = await import('../public/render/three/voxel.js');
  const { default: monsters } = await import('../public/content/models/monsters/index.js');
  const kinds = monsters.filter(md => md.lods.horde);
  const run = async style => {
    const r = await threeR(),
      vox = createVoxelRenderer(r);
    vox.setModelStyle(style);
    r.frame++;
    for (let i = 0; i < 300; i++)
      vox.add(kinds[i % kinds.length], i % 20, 0, (i / 20) | 0, 0, 'walk', i * 0.1, { lod: 'horde' });
    const st = vox.stats();
    let tris = 0;
    r.render();
    r.three.scene.traverse(o => {
      if (o.isInstancedMesh && o.visible) tris += (o.geometry.index.count / 3) * o.count;
    });
    return { ...st, tris };
  };
  const px = await run('pixel'),
    wc3 = await run('wc3');
  assert.equal(px.instances, wc3.instances);
  assert.equal(wc3.drawCalls, px.drawCalls, 'jedan poziv po delu i vrsti, kao pixel');
  assert.ok(wc3.tris <= px.tris, `trouglova ${wc3.tris} <= ${px.tris}`);
});
