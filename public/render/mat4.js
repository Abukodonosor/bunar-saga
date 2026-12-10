// Matrice 4x4 (column-major, kao sto ih WebGL ocekuje). CISTO: testira se u node-u.

export const identity = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

// out = a * b
export function multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      out[c * 4 + r] = s;
    }
  return out;
}

export function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2),
    nf = 1 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) * nf;
  m[11] = -1;
  m[14] = 2 * far * near * nf;
  return m;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const normalize = a => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

// Pogled iz `eye` ka `target`. Vraca i osnovne vektore kamere (za billboard sprite-ove).
export function lookAt(eye, target, up = [0, 1, 0]) {
  const z = normalize(sub(eye, target)),
    x = normalize(cross(up, z)),
    y = cross(z, x);
  const m = new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot(x, eye), -dot(y, eye), -dot(z, eye), 1,
  ]); // prettier-ignore
  m.right = x;
  m.up = y;
  return m;
}

// Tacka kroz matricu, sa deljenjem sa w (clip -> NDC).
export function transformPoint(m, p) {
  const [x, y, z] = p,
    w = m[3] * x + m[7] * y + m[11] * z + m[15];
  return [
    (m[0] * x + m[4] * y + m[8] * z + m[12]) / w,
    (m[1] * x + m[5] * y + m[9] * z + m[13]) / w,
    (m[2] * x + m[6] * y + m[10] * z + m[14]) / w,
  ];
}

// Kamera pod uglom koja uklapa pravougaonik mape (w x h polja, centar u (w/2, h/2)) u ekran datog odnosa.
// pitch: ugao od horizonta (rad). Vraca { vp, eye, right, up }.
export function fitCamera({ w, h, aspect, pitch = 0.95, fovy = 0.6, margin = 1.08 }) {
  const cx = w / 2,
    cz = h / 2;
  // Dovoljna udaljenost: sirina mora da stane horizontalno, dubina (skracena nagibom) vertikalno.
  const half = Math.tan(fovy / 2),
    needW = (w * margin) / 2 / (half * aspect),
    needH = ((h * Math.sin(pitch) + 2 * Math.cos(pitch)) * margin) / 2 / half;
  const d = Math.max(needW, needH) + h * 0.5 * Math.cos(pitch);
  const eye = [cx, d * Math.sin(pitch), cz + d * Math.cos(pitch)],
    target = [cx, 0, cz];
  const view = lookAt(eye, target);
  return {
    vp: multiply(perspective(fovy, aspect, 0.5, d * 3), view),
    eye,
    right: view.right,
    up: view.up,
    near: 0.5,
    far: d * 3,
  };
}
