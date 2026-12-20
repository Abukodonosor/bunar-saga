// Matrice delova voxel modela iz animacije (column-major, bez alokacije po pozivu). CISTO; koristi ih Three voxel renderer.
// ---- male matrice (column-major), bez alokacije po pozivu
export const mul = (out, a, b) => {
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return out;
};
const DEG = Math.PI / 180;
// Lokalna matrica dela: T(at + pomeraj) * Ry * Rx * Rz * S(razmera) * T(-pivot)
export function local(out, at, pivot, pose) {
  const ry = (pose?.ry ?? 0) * DEG,
    rx = (pose?.rx ?? 0) * DEG,
    rz = (pose?.rz ?? 0) * DEG;
  const cy = Math.cos(ry),
    sy = Math.sin(ry),
    cx = Math.cos(rx),
    sx = Math.sin(rx),
    cz = Math.cos(rz),
    sz = Math.sin(rz);
  // R = Ry * Rx * Rz
  const r00 = cy * cz + sy * sx * sz,
    r01 = -cy * sz + sy * sx * cz,
    r02 = sy * cx,
    r10 = cx * sz,
    r11 = cx * cz,
    r12 = -sx,
    r20 = -sy * cz + cy * sx * sz,
    r21 = sy * sz + cy * sx * cz,
    r22 = cy * cx;
  const sxv = pose?.sx ?? 1,
    syv = pose?.sy ?? 1,
    szv = pose?.sz ?? 1;
  const tx = at[0] + (pose?.x ?? 0),
    ty = at[1] + (pose?.y ?? 0),
    tz = at[2] + (pose?.z ?? 0);
  const [px, py, pz] = pivot;
  out[0] = r00 * sxv;
  out[1] = r10 * sxv;
  out[2] = r20 * sxv;
  out[3] = 0;
  out[4] = r01 * syv;
  out[5] = r11 * syv;
  out[6] = r21 * syv;
  out[7] = 0;
  out[8] = r02 * szv;
  out[9] = r12 * szv;
  out[10] = r22 * szv;
  out[11] = 0;
  out[12] = tx - (r00 * sxv * px + r01 * syv * py + r02 * szv * pz);
  out[13] = ty - (r10 * sxv * px + r11 * syv * py + r12 * szv * pz);
  out[14] = tz - (r20 * sxv * px + r21 * syv * py + r22 * szv * pz);
  out[15] = 1;
  return out;
}
// Koren pojave: T(x,y,z) * Ry(rot) * S(voxel * scale)
export function root(out, x, y, z, rot, s) {
  const c = Math.cos(rot) * s,
    sn = Math.sin(rot) * s;
  out.fill(0);
  out[0] = c;
  out[2] = -sn;
  out[5] = s;
  out[8] = sn;
  out[10] = c;
  out[12] = x;
  out[13] = y;
  out[14] = z;
  out[15] = 1;
  return out;
}
