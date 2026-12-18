// Voxel modeli u Three backendu, ISTI ugovor kao engine/voxel/render.js (createVoxelRenderer): add, warm,
// setMeshBudget, pending, stats. Svaki deo modela je jedna geometrija (isti meshPart), a sve pojave tog dela u frejmu su
// jedan InstancedMesh: matrica dela (ista animacija i ista matematika kao ranije) ide pravo u instanceMatrix. Senke,
// svetla, IBL i magla dolaze iz Three scene, materijal je PBR sa rim svetlom (render/three/materials.js).
import { meshPart, STRIDE } from '../../engine/voxel/mesh.js';
import { evalPoseCached } from '../../engine/voxel/anim.js';
import { mul, local, root } from '../../engine/voxel/render.js';
import { createHeroes } from './hero/index.js';

export function createVoxelRenderer(r) {
  const T = r.three;
  if (!T) throw new Error('Three voxel renderer trazi Three renderer (render/three/renderer.js)');
  const { THREE, scene, shared } = T;
  // glatki 3D likovi (realisticna fantazija) za modele koji imaju graditelja; ostali su jos voxel
  const heroes = createHeroes(T);
  // 'hyper': glatki 3D lik gde postoji (ostali ostaju voxel); 'pixel': svi originalni voxel modeli. Menja se uzivo.
  let style = 'hyper';
  const material = T.patchMaterial(new THREE.MeshStandardMaterial({ roughness: 0.8 }), shared, 'voxel');
  const meshes = new WeakMap(), // deo modela -> { mesh, tint, cap, n, empty }
    active = new Set(); // delovi sa instancama u ovom frejmu
  const scratch = { root: new Float32Array(16), loc: new Float32Array(16) },
    partWorld = new Map();
  let meshCount = 0,
    budgetMs = Infinity,
    budgetFrame = -1,
    spentMs = 0,
    pending = 0,
    pendingFrame = -1,
    lastStats = { meshes: 0, drawCalls: 0, instances: 0 };

  const ready = md => md.parts.every(p => meshes.has(p));
  function canMesh(md) {
    if (budgetMs === Infinity || ready(md)) return true;
    if (budgetFrame !== r.frame) ((budgetFrame = r.frame), (spentMs = 0));
    if (spentMs >= budgetMs) {
      if (pendingFrame !== r.frame) ((pendingFrame = r.frame), (pending = 0));
      pending++;
      return false;
    }
    const t0 = performance.now();
    for (const p of md.parts) meshFor(md, p);
    spentMs += performance.now() - t0;
    return true;
  }

  function instanced(geo, cap) {
    const tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iTint', tint);
    const mesh = new THREE.InstancedMesh(geo, material, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false; // pojave se menjaju svaki frejm
    mesh.visible = false;
    mesh.count = 0;
    scene.add(mesh);
    return { mesh, tint, cap };
  }

  function meshFor(md, part) {
    let m = meshes.get(part);
    if (m) return m;
    const { verts, index } = meshPart(part, md.palette, { glow: md.glow ?? [] });
    if (!index.length) {
      m = { empty: true };
      meshes.set(part, m);
      return m;
    }
    const geo = new THREE.BufferGeometry(),
      ib = new THREE.InterleavedBuffer(verts, STRIDE);
    geo.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
    geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3));
    geo.setAttribute('vcol', new THREE.InterleavedBufferAttribute(ib, 3, 6));
    geo.setAttribute('vglow', new THREE.InterleavedBufferAttribute(ib, 1, 9));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    m = { ...instanced(geo, 16), geo, n: 0, empty: false };
    meshes.set(part, m);
    meshCount++;
    return m;
  }

  function grow(m) {
    const old = m.mesh,
      oldTint = m.tint;
    scene.remove(old);
    old.dispose();
    m.geo.deleteAttribute('iTint');
    Object.assign(m, instanced(m.geo, m.cap * 2));
    m.mesh.instanceMatrix.array.set(old.instanceMatrix.array);
    m.tint.array.set(oldTint.array);
  }

  const NO_TINT = [1, 1, 1, 0];
  function push(m, mat, tint) {
    if (m.empty) return;
    if (m.n >= m.cap) grow(m);
    m.mesh.instanceMatrix.array.set(mat, m.n * 16);
    m.tint.array.set(tint, m.n * 4);
    m.n++;
    active.add(m);
  }

  // Pre crtanja: broj pojava i slanje samo popunjenog dela; posle crtanja: prazne liste za sledeci frejm.
  let shown = new Set();
  T.onBeforeRender(() => {
    let instances = 0;
    for (const m of shown) if (!active.has(m)) ((m.mesh.visible = false), (m.mesh.count = 0));
    for (const m of active) {
      m.mesh.count = m.n;
      m.mesh.visible = true;
      for (const [a, k] of [
        [m.mesh.instanceMatrix, 16],
        [m.tint, 4],
      ]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, m.n * k);
        a.needsUpdate = true;
      }
      instances += m.n;
    }
    lastStats = { meshes: meshCount, drawCalls: active.size, instances };
  });
  T.onAfterRender(() => {
    heroes.endFrame();
    for (const m of active) m.n = 0;
    shown = new Set(active);
    active.clear();
  });

  return {
    add(md, x, y, z, rot, anim, animT, opts = {}) {
      if (style === 'hyper' && heroes.has(md.id)) return heroes.add(md, x, y, z, rot, anim, animT, opts);
      const use = (opts.lod && md.lods[opts.lod]) || md;
      if (!canMesh(use)) return;
      const pose = evalPoseCached(use, anim, animT),
        s = use.voxel * (opts.scale ?? 1),
        rootM = root(scratch.root, x, y, z, rot, s),
        tint = opts.tint ?? NO_TINT;
      for (const part of use.parts) {
        let w = partWorld.get(part.name);
        if (!w) partWorld.set(part.name, (w = new Float32Array(16)));
        const parent = part.parent ? partWorld.get(part.parent) : rootM;
        mul(w, parent, local(scratch.loc, part.at, part.pivot, pose[part.name]));
        push(meshFor(use, part), w, tint);
      }
    },
    setModelStyle(s) {
      style = s === 'pixel' ? 'pixel' : 'hyper';
    },
    get modelStyle() {
      return style;
    },
    warm(md) {
      for (const v of [md, ...Object.values(md.lods)]) for (const p of v.parts) meshFor(v, p);
    },
    setMeshBudget(ms) {
      budgetMs = ms > 0 ? ms : Infinity;
    },
    get pending() {
      return pendingFrame === r.frame ? pending : 0;
    },
    // isti oblik kao stari: pre r.draw (main.js ga cita pre crtanja) vazi tekuci frejm
    stats() {
      let instances = 0;
      for (const m of active) instances += m.n;
      return active.size ? { meshes: meshCount, drawCalls: active.size, instances } : lastStats;
    },
  };
}
