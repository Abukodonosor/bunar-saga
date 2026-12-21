// Koliko oruzje (svaki deo zakacen ispod ruke) zaklanja lice junaka, CISTO (node). Poza iz animacije, delovi u svetu
// istom matematikom kao render (engine/voxel/pose.js), opciono kao u WC3 stilu. Pogled je spreda (0) ili odozgo
// spreda pod uglom `pitch` (kamera igre gleda odozgo), zaokrenut za `yaw`. Rezultat: deo piksela lica (glava, vidljiva strana) ispred kojih
// je voxel oruzja, 0..1.
import { evalPose } from '../../public/engine/voxel/anim.js';
import { mul, local } from '../../public/engine/voxel/pose.js';
import { heldOf, wc3Pose } from '../../public/render/model-style.js';

const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export const heldParts = md => heldOf(md).held;

// svet (u voxelima modela) za svaki deo: isti redosled kao render/three/voxel.js add
// wc3: poza kao u WC3 stilu (wc3Pose), inace kao pixel
export function partWorlds(md, anim, t, wc3 = false) {
  const pose = evalPose(md, anim, t),
    out = new Map();
  for (const part of md.parts) {
    const p = wc3 ? wc3Pose(md, anim, part.name, pose[part.name], {}) : pose[part.name];
    const w = new Float32Array(16);
    mul(w, part.parent ? out.get(part.parent) : ID, local(new Float32Array(16), part.at, part.pivot, p));
    out.set(part.name, w);
  }
  return out;
}

export function faceCover(md, anim, t, { wc3 = false, pitch = 0, yaw = 0, cell = 0.5 } = {}) {
  const worlds = partWorlds(md, anim, t, wc3),
    held = heldParts(md),
    c = Math.cos(pitch),
    s = Math.sin(pitch),
    cy = Math.cos(yaw),
    sy = Math.sin(yaw);
  // pogled: kamera ispred (+z), zaokrenuta oko junaka za `yaw` i podignuta za `pitch`; u = vodoravno na ekranu,
  // v = visina na ekranu, dubina = blizina kameri
  const proj = (x, y, z) => {
    const X = x * cy - z * sy,
      Z = x * sy + z * cy;
    return [X, y * c - Z * s, Z * c + y * s];
  };
  const face = new Map(), // piksel -> najbliza dubina glave
    weapon = new Map(); // piksel -> najbliza dubina oruzja
  for (const part of md.parts) {
    const isHead = part.name === 'head',
      isHeld = held.has(part.name);
    if (!isHead && !isHeld) continue;
    const m = worlds.get(part.name),
      [w, h, d] = part.size,
      target = isHead ? face : weapon;
    for (let z = 0; z < d; z++)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (!part.data[x + w * (y + h * z)]) continue;
          const X = x + 0.5,
            Y = y + 0.5,
            Z = z + 0.5;
          const wx = m[0] * X + m[4] * Y + m[8] * Z + m[12],
            wy = m[1] * X + m[5] * Y + m[9] * Z + m[13],
            wz = m[2] * X + m[6] * Y + m[10] * Z + m[14];
          const [u, v, depth] = proj(wx, wy, wz),
            key = `${Math.round(u / cell)},${Math.round(v / cell)}`;
          if (!(target.get(key) >= depth)) target.set(key, depth);
        }
  }
  let covered = 0;
  for (const [key, dz] of face) if (weapon.get(key) > dz) covered++;
  return face.size ? covered / face.size : 0;
}
