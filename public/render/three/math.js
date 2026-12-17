// Ciste matrice Three backenda (bez Three-a i DOM-a, testiraju se u node-u). Column-major, kao Three i stari renderer.

// Matrica instance oblika, isti redosled kao LIT_VS starog renderera: T(x,y,z) * Ry(rot) * Rx(rx) * Rz(rz) * S.
// Pise 16 brojeva u `out` od `o`, bez alokacije (zove se za svaku instancu svakog frejma).
export function shapeMatrix(out, o, x, y, z, rot, sx, sy, sz, rx = 0, rz = 0) {
  const cy = Math.cos(rot),
    sy_ = Math.sin(rot),
    cx = Math.cos(rx),
    sx_ = Math.sin(rx),
    cz = Math.cos(rz),
    sz_ = Math.sin(rz);
  // R = Ry * Rx * Rz
  const r00 = cy * cz + sy_ * sx_ * sz_,
    r01 = -cy * sz_ + sy_ * sx_ * cz,
    r02 = sy_ * cx,
    r10 = cx * sz_,
    r11 = cx * cz,
    r12 = -sx_,
    r20 = -sy_ * cz + cy * sx_ * sz_,
    r21 = sy_ * sz_ + cy * sx_ * cz,
    r22 = cy * cx;
  out[o] = r00 * sx;
  out[o + 1] = r10 * sx;
  out[o + 2] = r20 * sx;
  out[o + 3] = 0;
  out[o + 4] = r01 * sy;
  out[o + 5] = r11 * sy;
  out[o + 6] = r21 * sy;
  out[o + 7] = 0;
  out[o + 8] = r02 * sz;
  out[o + 9] = r12 * sz;
  out[o + 10] = r22 * sz;
  out[o + 11] = 0;
  out[o + 12] = x;
  out[o + 13] = y;
  out[o + 14] = z;
  out[o + 15] = 1;
  return out;
}

// out = a * b (4x4)
export function mul4(out, a, b) {
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return out;
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Kamera igre { vp, eye, right, up } -> matrice za Three: world (polozaj i osa kamere), view (inverz) i proj tako da
// proj * view == vp. Radi za svaku postojecu kameru (perspektiva, lobi, telefon) jer ne pretpostavlja fov ni near/far.
export function cameraMatrices(cam, out = { world: new Float32Array(16), view: new Float32Array(16), proj: null }) {
  const e = cam.eye ?? [0, 10, 10],
    x = cam.right ?? [1, 0, 0],
    y = cam.up ?? [0, 1, 0],
    z = cross(x, y); // nazad (od mete ka kameri), kao lookAt
  const w = out.world,
    v = out.view;
  w.set([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, e[0], e[1], e[2], 1]);
  v.set([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
  out.proj = mul4(out.proj ?? new Float32Array(16), cam.vp, w); // vp * view^-1
  return out;
}

// Kvadrat senke oko onoga sto kamera vidi (kao stari renderer): poluprecnik i centar poravnat na teksele, da senke ne
// trepere kad se kamera pomera.
export function shadowBox(cam, size) {
  const viewW = cam.viewW > 0 ? cam.viewW : 30,
    R = viewW * 0.72 + 4,
    step = (2 * R) / size;
  return {
    R,
    cx: Math.round((cam.cx ?? 0) / step) * step,
    cz: Math.round(((cam.cz ?? 0) - viewW * 0.08) / step) * step,
  };
}
