// Kamera koja prati akciju: uklapa sve zive junake (i opcionu tacku fokusa) uz glatko pracenje, najmanji i najveci
// zum i nagib kao fitCamera. CISTO (bez DOM-a): testira se u node-u.
import { lookAt, multiply, perspective } from '../../render/mat4.js';

// opts: pitch (ugao od horizonta), fovy, minView/maxView [sirina, dubina] vidljivog dela u poljima, margin oko
// junaka (polja), smooth (koliko brzo stize, 1/s), bounds [x, z, w, h] (centar ne izlazi iz njega).
export function createCamera(opts = {}) {
  return {
    pitch: opts.pitch ?? 0.95,
    fovy: opts.fovy ?? 0.6,
    minView: opts.minView ?? [22, 16],
    maxView: opts.maxView ?? [100, 72],
    margin: opts.margin ?? 5,
    smooth: opts.smooth ?? 3,
    bounds: opts.bounds ?? null,
    cx: opts.x ?? 0,
    cz: opts.z ?? 0,
    viewW: opts.minView?.[0] ?? 22,
    aspect: 16 / 9,
    vp: null,
    inv: null,
    eye: [0, 0, 0],
    right: [1, 0, 0],
    up: [0, 1, 0],
    started: false,
  };
}

// Cilj kamere za skup tacaka: centar okvira i sirina vidljivog dela (dubina sledi iz odnosa ekrana).
export function cameraTarget(cam, points, focus = null, aspect = cam.aspect) {
  let minX = Infinity,
    minZ = Infinity,
    maxX = -Infinity,
    maxZ = -Infinity;
  const add = (x, z) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  };
  for (const p of points) add(p.x, p.z);
  if (focus) add(focus.x, focus.z);
  if (minX === Infinity) return { x: cam.cx, z: cam.cz, viewW: cam.viewW };
  const m = cam.margin,
    needW = maxX - minX + 2 * m,
    needH = maxZ - minZ + 2 * m,
    [minW, minH] = cam.minView,
    [maxW, maxH] = cam.maxView;
  let viewW = Math.max(needW, needH * aspect, minW, minH * aspect);
  viewW = Math.min(viewW, Math.max(maxW, maxH * aspect));
  return { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, viewW };
}

// Jedan korak pracenja (dt u s) i nove matrice. Prvi poziv skace pravo na cilj.
export function updateCamera(cam, { points = [], focus = null, aspect = cam.aspect, dt = 1 / 60 } = {}) {
  cam.aspect = aspect;
  const t = cameraTarget(cam, points, focus, aspect);
  const k = cam.started ? 1 - Math.exp(-cam.smooth * Math.max(0, dt)) : 1;
  cam.started = true;
  cam.cx += (t.x - cam.cx) * k;
  cam.cz += (t.z - cam.cz) * k;
  cam.viewW += (t.viewW - cam.viewW) * k;
  if (cam.bounds) {
    const [bx, bz, bw, bh] = cam.bounds;
    cam.cx = Math.min(Math.max(cam.cx, bx), bx + bw);
    cam.cz = Math.min(Math.max(cam.cz, bz), bz + bh);
  }
  return frameCamera(cam, cam.cx, cam.cz, cam.viewW, aspect);
}

// Matrice za pogled na pravougaonik (sirina viewW, dubina viewW / aspect) sa centrom (cx, cz); ista geometrija
// kao fitCamera u render/mat4.js, ali za bilo koji centar.
export function frameCamera(cam, cx, cz, viewW, aspect) {
  const { pitch, fovy } = cam,
    w = viewW,
    h = viewW / aspect;
  const half = Math.tan(fovy / 2),
    needW = w / 2 / (half * aspect),
    needH = (h * Math.sin(pitch) + 2 * Math.cos(pitch)) / 2 / half;
  const d = Math.max(needW, needH);
  const eye = [cx, d * Math.sin(pitch), cz + d * Math.cos(pitch)];
  const view = lookAt(eye, [cx, 0, cz]);
  cam.vp = multiply(perspective(fovy, aspect, 0.5, d * 4), view);
  cam.near = 0.5; // za naknadni prolaz (konture) koji linearizuje dubinu
  cam.far = d * 4;
  cam.inv = invert(cam.vp);
  cam.eye = eye;
  cam.right = view.right;
  cam.up = view.up;
  cam.cx = cx;
  cam.cz = cz;
  cam.viewW = viewW;
  cam.aspect = aspect;
  return cam;
}

// Zrak kroz tacku ekrana (NDC, -1..1, y nagore): pocetak i smer u svetu.
export function screenRay(cam, ndcX, ndcY) {
  const a = unproject(cam.inv, ndcX, ndcY, -1),
    b = unproject(cam.inv, ndcX, ndcY, 1);
  return { o: a, d: [b[0] - a[0], b[1] - a[1], b[2] - a[2]] };
}

// Tacka na tlu ispod kursora/prsta. heightFn(x, z) je visina terena (nav.height); bez nje tlo je ravno y = 0.
// Nekoliko iteracija: preseci ravan na visini, procitaj visinu tamo, ponovi (dovoljno za blage stepenike).
// Vraca { x, z } ili null ako zrak ne gleda ka tlu.
export function pickGround(cam, ndcX, ndcY, heightFn = null) {
  const { o, d } = screenRay(cam, ndcX, ndcY);
  if (d[1] > -1e-6) return null;
  let y = 0,
    x = 0,
    z = 0;
  for (let i = 0; i < (heightFn ? 6 : 1); i++) {
    const t = (y - o[1]) / d[1];
    x = o[0] + d[0] * t;
    z = o[2] + d[2] * t;
    if (!heightFn) break;
    const ny = heightFn(x, z);
    if (Math.abs(ny - y) < 1e-4) break;
    y = ny;
  }
  return { x, z };
}

// Deo tla koji se vidi (za crtanje samo vidljivih komada mape): [minX, minZ, maxX, maxZ] izmedju ravni y0 i y1.
export function groundRect(cam, y0 = 0, y1 = 3) {
  let minX = Infinity,
    minZ = Infinity,
    maxX = -Infinity,
    maxZ = -Infinity;
  for (const [nx, ny] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const { o, d } = screenRay(cam, nx, ny);
    for (const y of [y0, y1]) {
      // zrak iznad horizonta: uzmi daleku tacku (do far ravni)
      const t = d[1] < -1e-6 ? Math.min(1, (y - o[1]) / d[1]) : 1;
      const x = o[0] + d[0] * t,
        z = o[2] + d[2] * t;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }
  return [minX, minZ, maxX, maxZ];
}

function unproject(inv, x, y, z) {
  const w = inv[3] * x + inv[7] * y + inv[11] * z + inv[15];
  return [
    (inv[0] * x + inv[4] * y + inv[8] * z + inv[12]) / w,
    (inv[1] * x + inv[5] * y + inv[9] * z + inv[13]) / w,
    (inv[2] * x + inv[6] * y + inv[10] * z + inv[14]) / w,
  ];
}

// Inverz 4x4 (column-major), Gaus-Jordan sa izborom pivota.
export function invert(m) {
  const a = Array.from({ length: 4 }, (_, r) => [
    m[r],
    m[4 + r],
    m[8 + r],
    m[12 + r],
    ...[0, 1, 2, 3].map(c => +(c === r)),
  ]);
  for (let c = 0; c < 4; c++) {
    let p = c;
    for (let r = c + 1; r < 4; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    [a[c], a[p]] = [a[p], a[c]];
    const piv = a[c][c] || 1e-12;
    for (let k = 0; k < 8; k++) a[c][k] /= piv;
    for (let r = 0; r < 4; r++) {
      if (r === c) continue;
      const f = a[r][c];
      if (f) for (let k = 0; k < 8; k++) a[r][k] -= f * a[c][k];
    }
  }
  const out = new Float32Array(16);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) out[c * 4 + r] = a[r][4 + c];
  return out;
}
