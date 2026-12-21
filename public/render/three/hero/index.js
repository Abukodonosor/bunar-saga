// Glatki 3D likovi u Three backendu: kad sadrzaj trazi model koji ovde ima graditelja (npr. 'marko'), voxel renderer
// umesto kockica crta ovaj lik. Isti poziv (vox.add), iste animacije: poza dela iz engine/voxel/anim.js postavlja
// zglob istog imena. Likovi se cuvaju u bazenu po modelu (pojava u frejmu = jedan lik iz bazena), visak se sakrije.
import { evalPoseCached } from '../../../engine/voxel/anim.js';
import { buildMarko } from './marko.js';
import { buildGeneric } from './generic.js';
import { SPECS } from './specs.js';
import { buildPerun } from './perun.js';

// id modela -> graditelj(THREE, shared, md). Marko je rucno radjen, ostali iz opisa (hero/specs.js).
export const BUILDERS = { marko: buildMarko };
for (const [id, spec] of Object.entries(SPECS)) BUILDERS[id] = (T, sh, md) => buildGeneric(T, sh, md, spec);
// prototip herojske fantazije (docs/REALISTICNI-MODELI.md): samo Perun, ostali junaci jos iz opisa
BUILDERS.perun = buildPerun;

const DEG = Math.PI / 180;

export function createHeroes(T) {
  const { THREE, scene, shared } = T;
  const pools = new Map(); // id modela -> { rigs: [], used }
  const touched = new Set();

  function make(md) {
    const b = BUILDERS[md.id](THREE, shared, md);
    const joints = new Map();
    b.root.traverse(o => o.userData.rest && joints.set(o.name, o));
    b.joints = joints;
    scene.add(b.root);
    return b;
  }

  // Postavi pozu: rotacija (stepeni, Ry*Rx*Rz), pomeraj (voxeli modela -> svet) i razmera po zglobu.
  function pose(rig, md, anim, t) {
    const p = evalPoseCached(md, anim, t),
      vs = md.voxel;
    for (const [name, j] of rig.joints) {
      const k = p[name],
        r = j.userData.rest;
      if (!k) {
        j.position.set(r[0], r[1], r[2]);
        j.rotation.set(0, 0, 0);
        j.scale.set(1, 1, 1);
        continue;
      }
      j.position.set(r[0] + (k.x ?? 0) * vs, r[1] + (k.y ?? 0) * vs, r[2] + (k.z ?? 0) * vs);
      j.rotation.set((k.rx ?? 0) * DEG, (k.ry ?? 0) * DEG, (k.rz ?? 0) * DEG);
      j.scale.set(k.sx ?? 1, k.sy ?? 1, k.sz ?? 1);
    }
  }

  return {
    has: id => !!BUILDERS[id],
    add(md, x, y, z, rot, anim, animT, opts = {}) {
      let pool = pools.get(md.id);
      if (!pool) pools.set(md.id, (pool = { rigs: [], used: 0 }));
      if (pool.used >= pool.rigs.length) pool.rigs.push(make(md));
      const rig = pool.rigs[pool.used++];
      touched.add(pool);
      rig.root.visible = true;
      rig.root.position.set(x, y, z);
      rig.root.rotation.set(0, rot, 0);
      rig.root.scale.setScalar((opts.scale ?? 1) * (rig.fitScale ?? 1));
      const tint = opts.tint ?? [1, 1, 1, 0];
      rig.uniforms.uTint.value.set(tint[0], tint[1], tint[2], tint[3]);
      pose(rig, md, anim, animT);
    },
    // posle crtanja: sledeci frejm pocinje od nule, likovi koji nisu trazeni se sakriju
    endFrame() {
      for (const pool of pools.values()) {
        for (let i = pool.used; i < pool.rigs.length; i++) pool.rigs[i].root.visible = false;
        pool.used = 0;
      }
      touched.clear();
    },
    get count() {
      let n = 0;
      for (const p of pools.values()) n += p.rigs.length;
      return n;
    },
  };
}
