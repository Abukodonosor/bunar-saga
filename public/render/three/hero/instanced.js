// Instancirani glatki likovi za horde (cudovista): lik se izgradi JEDNOM (isti graditelj kao junaci), pa se njegove
// mreze ispeku po zglobu i materijalu u nekoliko InstancedMesh-eva. Po frejmu se za svaku pojavu racunaju samo
// matrice zglobova iz animacije (iste poze kao voxel model), pa 300 cudovista = jedan poziv crtanja po zglobu i
// materijalu, a ne 300 likova. Bljesak pogotka i boja statusa su atribut instance (iTint).
import { evalPoseCached } from '../../../engine/voxel/anim.js';
import { merge } from './kit.js';

const DEG = Math.PI / 180;

export function createInstancedChars(T, builders) {
  const { THREE, scene, shared } = T;
  const templates = new Map(); // id modela -> sablon
  const used = new Set(); // sabloni sa pojavama u ovom frejmu
  let shown = new Set();
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(0, 0, 0, 'YXZ'),
    v = new THREE.Vector3(),
    s = new THREE.Vector3(),
    rootM = new THREE.Matrix4();

  function build(md) {
    const rig = builders[md.id](THREE, shared, md, { instanced: true });
    rig.root.updateMatrixWorld(true);
    // zglobovi redom (roditelj pre deteta): ime, roditelj (indeks), mirovanje
    const joints = [],
      index = new Map();
    rig.root.traverse(o => {
      if (o === rig.root || !o.userData.rest) return;
      let p = o.parent;
      while (p && p !== rig.root && !p.userData.rest) p = p.parent;
      index.set(o, joints.length);
      joints.push({
        name: o.name,
        parent: p && p !== rig.root ? index.get(p) : -1,
        rest: o.userData.rest,
        world: new THREE.Matrix4(),
      });
    });
    // mreze ispecene u prostor svog zgloba, grupisane po (zglob, materijal)
    const groups = new Map();
    const inv = new THREE.Matrix4();
    rig.root.traverse(o => {
      if (!o.isMesh) return;
      let j = o.parent;
      while (j && j !== rig.root && !j.userData.rest) j = j.parent;
      const ji = j && j !== rig.root ? index.get(j) : -1;
      inv.copy(j && j !== rig.root ? j.matrixWorld : rig.root.matrixWorld).invert();
      const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      const key = `${ji}|${o.material.uuid}`;
      if (!groups.has(key)) groups.set(key, { ji, material: o.material, geos: [] });
      groups.get(key).geos.push(g);
    });
    const parts = [...groups.values()].map(gr => {
      const geo = merge(THREE, gr.geos);
      return { ji: gr.ji, geo, material: gr.material, ...instanced(geo, gr.material, 32) };
    });
    return { joints, parts, n: 0, fit: rig.fitScale ?? 1 };
  }

  function instanced(geo, material, cap) {
    const tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iTint', tint);
    const mesh = new THREE.InstancedMesh(geo, material, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.count = 0;
    scene.add(mesh);
    return { mesh, tint, cap };
  }
  function grow(t) {
    for (const p of t.parts) {
      const old = p.mesh,
        oldTint = p.tint;
      scene.remove(old);
      old.dispose();
      p.geo.deleteAttribute('iTint');
      Object.assign(p, instanced(p.geo, p.material, p.cap * 2));
      p.mesh.instanceMatrix.array.set(old.instanceMatrix.array);
      p.tint.array.set(oldTint.array);
    }
  }

  return {
    has: id => !!builders[id],
    add(md, x, y, z, rot, anim, animT, opts = {}) {
      let t = templates.get(md.id);
      if (!t) templates.set(md.id, (t = build(md)));
      if (t.n >= t.parts[0].cap) grow(t);
      const pose = evalPoseCached(md, anim, animT),
        vs = md.voxel;
      rootM.compose(v.set(x, y, z), q.setFromEuler(e.set(0, rot, 0)), s.setScalar((opts.scale ?? 1) * t.fit));
      for (const j of t.joints) {
        const k = pose[j.name],
          r = j.rest;
        v.set(r[0] + (k?.x ?? 0) * vs, r[1] + (k?.y ?? 0) * vs, r[2] + (k?.z ?? 0) * vs);
        q.setFromEuler(e.set((k?.rx ?? 0) * DEG, (k?.ry ?? 0) * DEG, (k?.rz ?? 0) * DEG));
        s.set(k?.sx ?? 1, k?.sy ?? 1, k?.sz ?? 1);
        m4.compose(v, q, s);
        j.world.multiplyMatrices(j.parent < 0 ? rootM : t.joints[j.parent].world, m4);
      }
      const tint = opts.tint ?? [1, 1, 1, 0],
        i = t.n++;
      for (const p of t.parts) {
        (p.ji < 0 ? rootM : t.joints[p.ji].world).toArray(p.mesh.instanceMatrix.array, i * 16);
        p.tint.array.set(tint, i * 4);
      }
      used.add(t);
    },
    beforeRender() {
      for (const t of shown) if (!used.has(t)) for (const p of t.parts) ((p.mesh.visible = false), (p.mesh.count = 0));
      for (const t of used)
        for (const p of t.parts) {
          p.mesh.count = t.n;
          p.mesh.visible = true;
          for (const [a, k] of [
            [p.mesh.instanceMatrix, 16],
            [p.tint, 4],
          ]) {
            a.clearUpdateRanges();
            a.addUpdateRange(0, t.n * k);
            a.needsUpdate = true;
          }
        }
    },
    afterRender() {
      for (const t of used) t.n = 0;
      shown = new Set(used);
      used.clear();
    },
  };
}
