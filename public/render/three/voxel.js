// Voxel modeli u Three engine-u (createVoxelRenderer): add, warm,
// setMeshBudget, pending, stats. Svaki deo modela je jedna geometrija (isti meshPart), a sve pojave tog dela u frejmu su
// jedan InstancedMesh: matrica dela (ista animacija i ista matematika kao ranije) ide pravo u instanceMatrix. Senke,
// svetla, IBL i magla dolaze iz Three scene, materijal je PBR sa rim svetlom (render/three/materials.js).
import { meshPart, STRIDE } from '../../engine/voxel/mesh.js';
import { evalPoseCached } from '../../engine/voxel/anim.js';
import { mul, local, root } from '../../engine/voxel/pose.js';
import { createHeroes } from './hero/index.js';
import { smoothPart, SMOOTH_STRIDE } from './smooth.js';
import { createInstancedChars } from './hero/instanced.js';
import { buildGeneric } from './hero/generic.js';
import { MONSTER_SPECS } from './hero/monsters.js';
import { parseModelStyle, planFor, WC3_SHAPE } from '../model-style.js';
import { lowPolyPart, LOWPOLY_STRIDE } from './lowpoly.js';

export function createVoxelRenderer(r) {
  const T = r.three;
  if (!T) throw new Error('Three voxel renderer trazi Three renderer (render/three/renderer.js)');
  const { THREE, scene, shared } = T;
  // glatki 3D likovi (realisticna fantazija) za modele koji imaju graditelja; ostali su jos voxel
  const heroes = createHeroes(T);
  // hyper cudovista: isti graditelj kao junaci, ali instancirano (horde)
  const monsters = createInstancedChars(
    T,
    Object.fromEntries(
      Object.entries(MONSTER_SPECS).map(([id, sp]) => [id, (TT, sh, md, o) => buildGeneric(TT, sh, md, sp, o)]),
    ),
  );
  // stil modela (render/model-style.js): planFor bira put crtanja po modelu; menja se uzivo
  let style = 'pixel';
  const has = { rig: id => heroes.has(id), inst: id => monsters.has(id) };
  const material = T.patchMaterial(new THREE.MeshStandardMaterial({ roughness: 0.8 }), shared, 'voxel');
  // realistic: zagladjeni voxel (surface nets), i dalje instanciran (horda od 300+ ostaje jeftina); klasa materijala
  // po temenu bira hrapavost, metal i sitan reljef u lokalnim koordinatama (ne "pliva" u animaciji)
  const smoothMaterial = T.patchMaterial(new THREE.MeshStandardMaterial({ roughness: 0.8 }), shared, 'voxel', {
    key: 'smooth',
    vertexPars: 'attribute float vcls;\nvarying float vCls;\nvarying vec3 vLp;',
    fragmentPars: 'varying float vCls;\nvarying vec3 vLp;',
    vertex: 'vCls = vcls;\nvLp = position;',
    fragment: `{
  int c = int(vCls + 0.5);
  vec3 lp = vLp;
  // lp je u voxelima dela (1 voxel ~ 5 cm): sitan reljef najvise ~1 talas po voxelu, blag (bez moare tacaka)
  if (c == 0) { pbrRough = 0.85; pbrH = vnoise(lp.xy * 1.2 + lp.z) * 0.08; }
  else if (c == 1) { pbrRough = 0.55; pbrH = 0.0; }
  else if (c == 2) { pbrRough = 0.5; pbrH = fbm(lp.xz * 0.7 + lp.y * 0.3) * 0.15; }
  else if (c == 3) { pbrRough = 0.95; pbrH = vnoise(vec2(lp.x * 1.4 + lp.z * 0.9, lp.y * 0.3)) * 0.3; }
  else if (c == 4) { pbrRough = 0.6; pbrH = vnoise(vec2(lp.x * 1.6, lp.y * 0.25)) * 0.15; }
  else if (c == 5) { pbrRough = 0.32; pbrMetal = 0.9; pbrH = 0.0; }
  else if (c == 6) { pbrRough = 0.28; pbrMetal = 1.0; pbrH = 0.0; }
  else if (c == 7) { pbrRough = 0.7; pbrH = sin(lp.y * 1.5 + vnoise(lp.xz * 0.5) * 3.0) * 0.12; }
  else if (c == 8) { pbrRough = 0.9; pbrH = fbm(lp.xy * 0.4 + lp.z * 0.2) * 0.3; }
  else if (c == 9) { pbrRough = 0.08; }
  else if (c == 11) { pbrRough = 0.7; pbrH = vnoise(lp.xz * 2.0) * 0.4; }
}`,
  });
  // vrsta mreze ('voxel' | 'smooth') -> (deo modela -> { mesh, tint, cap, n, empty }); svaki stil ima svoje mreze
  const caches = { voxel: new WeakMap(), smooth: new WeakMap(), wc3: new WeakMap() },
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

  const ready = (md, kind) => md.parts.every(p => caches[kind].has(p));
  function canMesh(md, kind) {
    if (budgetMs === Infinity || ready(md, kind)) return true;
    if (budgetFrame !== r.frame) ((budgetFrame = r.frame), (spentMs = 0));
    if (spentMs >= budgetMs) {
      if (pendingFrame !== r.frame) ((pendingFrame = r.frame), (pending = 0));
      pending++;
      return false;
    }
    const t0 = performance.now();
    for (const p of md.parts) meshFor(md, p, kind);
    spentMs += performance.now() - t0;
    return true;
  }

  function instanced(geo, cap, mat = material) {
    const tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iTint', tint);
    const mesh = new THREE.InstancedMesh(geo, mat, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false; // pojave se menjaju svaki frejm
    mesh.visible = false;
    mesh.count = 0;
    scene.add(mesh);
    return { mesh, tint, cap };
  }

  function meshFor(md, part, kind = 'voxel') {
    const m = caches[kind].get(part);
    if (m) return m;
    return MESHERS[kind](md, part);
  }
  function voxelFor(md, part) {
    let m;
    const { verts, index } = meshPart(part, md.palette, { glow: md.glow ?? [] });
    if (!index.length) {
      m = { empty: true };
      caches.voxel.set(part, m);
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
    caches.voxel.set(part, m);
    meshCount++;
    return m;
  }

  function smoothFor(md, part) {
    const { verts, index } = smoothPart(part, md.palette, { glow: md.glow ?? [], names: md.names ?? [], relax: 5 });
    let m;
    if (!index.length) m = { empty: true };
    else {
      const geo = new THREE.BufferGeometry(),
        ib = new THREE.InterleavedBuffer(verts, SMOOTH_STRIDE);
      geo.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
      geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3));
      geo.setAttribute('vcol', new THREE.InterleavedBufferAttribute(ib, 3, 6));
      geo.setAttribute('vglow', new THREE.InterleavedBufferAttribute(ib, 1, 9));
      geo.setAttribute('vcls', new THREE.InterleavedBufferAttribute(ib, 1, 10));
      geo.setIndex(new THREE.BufferAttribute(index, 1));
      m = { ...instanced(geo, 16, smoothMaterial), geo, n: 0, empty: false, mat: smoothMaterial };
      meshCount++;
    }
    caches.smooth.set(part, m);
    return m;
  }
  // WC3: fasetirana low-poly mreza (lowpoly.js), isti voxel materijal i isti atributi kao voxel mreza
  function wc3For(md, part) {
    const { verts, index } = lowPolyPart(part, md.palette, { glow: md.glow ?? [] });
    let m;
    if (!index.length) m = { empty: true };
    else {
      const geo = new THREE.BufferGeometry(),
        ib = new THREE.InterleavedBuffer(verts, LOWPOLY_STRIDE);
      geo.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
      geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3));
      geo.setAttribute('vcol', new THREE.InterleavedBufferAttribute(ib, 3, 6));
      geo.setAttribute('vglow', new THREE.InterleavedBufferAttribute(ib, 1, 9));
      geo.setIndex(new THREE.BufferAttribute(index, 1));
      m = { ...instanced(geo, 16), geo, n: 0, empty: false };
      meshCount++;
    }
    caches.wc3.set(part, m);
    return m;
  }
  const MESHERS = { voxel: voxelFor, smooth: smoothFor, wc3: wc3For };
  // poza dela sa WC3 proporcijama (razmera iz animacije * razmera dela); jedan objekat za sve pozive, bez alokacije
  const shaped = { rx: 0, ry: 0, rz: 0, x: 0, y: 0, z: 0, sx: 1, sy: 1, sz: 1 };
  function shapePose(p, k) {
    shaped.rx = p?.rx ?? 0;
    shaped.ry = p?.ry ?? 0;
    shaped.rz = p?.rz ?? 0;
    shaped.x = p?.x ?? 0;
    shaped.y = p?.y ?? 0;
    shaped.z = p?.z ?? 0;
    shaped.sx = (p?.sx ?? 1) * k[0];
    shaped.sy = (p?.sy ?? 1) * k[1];
    shaped.sz = (p?.sz ?? 1) * k[2];
    return shaped;
  }

  function grow(m) {
    const old = m.mesh,
      oldTint = m.tint;
    scene.remove(old);
    old.dispose();
    m.geo.deleteAttribute('iTint');
    Object.assign(m, instanced(m.geo, m.cap * 2, m.mat ?? material));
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
    monsters.beforeRender();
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
    monsters.afterRender();
    for (const m of active) m.n = 0;
    shown = new Set(active);
    active.clear();
  });

  return {
    add(md, x, y, z, rot, anim, animT, opts = {}) {
      const kind = planFor(style, md, has);
      if (kind === 'rig') return heroes.add(md, x, y, z, rot, anim, animT, opts);
      // instancirano glatko cudoviste: pun model i za hordu (LOD ne treba jer je instancirano)
      if (kind === 'inst') return monsters.add(md, x, y, z, rot, anim, animT, opts);
      const use = (opts.lod && md.lods[opts.lod]) || md;
      if (!canMesh(use, kind)) return;
      const pose = evalPoseCached(use, anim, animT),
        s = use.voxel * (opts.scale ?? 1),
        rootM = root(scratch.root, x, y, z, rot, s),
        tint = opts.tint ?? NO_TINT;
      for (const part of use.parts) {
        let w = partWorld.get(part.name);
        if (!w) partWorld.set(part.name, (w = new Float32Array(16)));
        const parent = part.parent ? partWorld.get(part.parent) : rootM;
        const k = kind === 'wc3' && WC3_SHAPE[part.name],
          pp = k ? shapePose(pose[part.name], k) : pose[part.name];
        mul(w, parent, local(scratch.loc, part.at, part.pivot, pp));
        push(meshFor(use, part, kind), w, tint);
      }
    },
    // stil iz render/model-style.js (staro 'hyper' = 'realistic')
    setModelStyle(s) {
      style = parseModelStyle(s);
    },
    get modelStyle() {
      return style;
    },
    // mreze modela unapred, za stil koji je sada izabran (3D likovi se prave pri prvom crtanju)
    warm(md) {
      const kind = planFor(style, md, has);
      if (!caches[kind]) return;
      for (const v of [md, ...Object.values(md.lods)]) for (const p of v.parts) meshFor(v, p, kind);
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
