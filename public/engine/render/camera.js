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
  for (const p of points) add(px(p), pz(p)); // {x, z} ili [x, z]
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

// ---------------- precizno uokvirivanje (rezija kamere): radi nad stvarnom projekcijom, ne nad pravougaonikom,
// jer je pogled pod uglom trapez (blizi rub uzi od daljeg) pa obicna matematika ume da odseče junaka u uglu.

const px = p => (Array.isArray(p) ? p[0] : p.x);
const pz = p => (Array.isArray(p) ? p[1] : p.z);
// visine koje se proveravaju za svaku tacku: tlo i vrh junaka na brdu (teren ide do 2, junak ~1,6)
const HEIGHTS = [0, 3.5];

// Pomocna kamera za racunanje (da se prava kamera ne dira dok se trazi okvir).
const scratch = cam => ({ pitch: cam.pitch, fovy: cam.fovy });

// Postavi matrice na (cx, cz, viewW) uz pomeraj (ox, oz) za drmanje, a cx/cz/viewW ostaju bez pomeraja
// (pracenje i drmanje se ne mesaju).
export function applyView(cam, cx, cz, viewW, aspect, ox = 0, oz = 0) {
  frameCamera(cam, cx + ox, cz + oz, viewW, aspect);
  cam.cx = cx;
  cam.cz = cz;
  return cam;
}

// NDC okvir tacaka za kameru { vp }: [x0, y0, x1, y1].
export function ndcBox(cam, points) {
  const v = cam.vp;
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const p of points) {
    const x = px(p),
      z = pz(p);
    for (const y of HEIGHTS) {
      const w = v[3] * x + v[7] * y + v[11] * z + v[15],
        nx = (v[0] * x + v[4] * y + v[8] * z + v[12]) / w,
        ny = (v[1] * x + v[5] * y + v[9] * z + v[13]) / w;
      if (nx < x0) x0 = nx;
      if (nx > x1) x1 = nx;
      if (ny < y0) y0 = ny;
      if (ny > y1) y1 = ny;
    }
  }
  return [x0, y0, x1, y1];
}

// Da li su sve tacke unutar dela ekrana |ndc| <= safe.
export function pointsInView(cam, points, safe = 1) {
  if (!points.length) return true;
  const [x0, y0, x1, y1] = ndcBox(cam, points);
  return Math.max(-x0, x1, -y0, y1) <= safe + 1e-9;
}

// Okvir { x, z, viewW } u kom sve tacke staju u |ndc| <= safe, ogranicen na [minW, maxW]. Nekoliko koraka:
// centar se pomeri na tlo ispod sredine NDC okvira, a sirina se skalira koliko okvir izlazi iz `safe`.
export function fitView(cam, points, aspect, { safe = 0.8, minW = 1, maxW = Infinity } = {}) {
  if (!points.length) return { x: cam.cx, z: cam.cz, viewW: Math.min(Math.max(cam.viewW, minW), maxW) };
  let ax = Infinity,
    az = Infinity,
    bx = -Infinity,
    bz = -Infinity;
  for (const p of points) {
    ax = Math.min(ax, px(p));
    bx = Math.max(bx, px(p));
    az = Math.min(az, pz(p));
    bz = Math.max(bz, pz(p));
  }
  let x = (ax + bx) / 2,
    z = (az + bz) / 2,
    w = Math.min(Math.max(bx - ax + 4, (bz - az + 4) * aspect, minW), maxW);
  const c = scratch(cam);
  for (let i = 0; i < 12; i++) {
    frameCamera(c, x, z, w, aspect);
    const [x0, y0, x1, y1] = ndcBox(c, points);
    const mid = pickGround(c, (x0 + x1) / 2, (y0 + y1) / 2) ?? { x, z };
    const ext = Math.max(x1 - x0, y1 - y0) / 2 / safe;
    const nw = Math.min(Math.max(w * ext, minW), maxW);
    const moved = Math.hypot(mid.x - x, mid.z - z);
    x = mid.x;
    z = mid.z;
    const dw = Math.abs(nw - w);
    w = nw;
    if (moved < 0.01 && dw < 0.01) break;
  }
  // iteracija je priblizna: zavrsni korak samo siri, da garancija bude tacna
  return { x, z, viewW: growW(c, x, z, w, aspect, points, safe, maxW) };
}

// Sirina (>= w, <= maxW) pri kojoj tacke staju u |ndc| <= safe oko datog centra.
function growW(c, x, z, w, aspect, points, safe, maxW) {
  for (let i = 0; i < 16; i++) {
    frameCamera(c, x, z, w, aspect);
    const [x0, y0, x1, y1] = ndcBox(c, points);
    const ext = Math.max(-x0, x1, -y0, y1) / safe;
    if (ext <= 1 || w >= maxW) break;
    w = Math.min(maxW, w * Math.max(ext, 1.001) * 1.002);
  }
  return w;
}

// Granice zuma za pravougaonik bojista [x, z, w, h]: min = minView [sirina, dubina] po odnosu ekrana,
// max = ceo pravougaonik (sa marginom) u kadru. Izvodi se iz mape, ne iz brojeva (mapa ce rasti).
export function viewLimits(cam, rect, aspect, { minView = [38, 21], margin = 2 } = {}) {
  const [rx, rz, rw, rh] = rect;
  const corners = [
    [rx - margin, rz - margin],
    [rx + rw + margin, rz - margin],
    [rx - margin, rz + rh + margin],
    [rx + rw + margin, rz + rh + margin],
  ];
  const maxW = fitView(cam, corners, aspect, { safe: 1 }).viewW;
  const minW = Math.min(maxW, Math.max(minView[0], minView[1] * aspect));
  return { minW, maxW };
}

// Centar pomeren tako da se van pravougaonika (rect) ne vidi vise od `margin` polja; ako je pogled veci od
// pravougaonika na nekoj osi, centrira se na toj osi.
export function clampToRect(cam, x, z, viewW, aspect, rect, margin = 4) {
  const c = scratch(cam);
  frameCamera(c, x, z, viewW, aspect);
  const [gx0, gz0, gx1, gz1] = groundRect(c, 0, 0);
  const [rx, rz, rw, rh] = rect;
  const axis = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.min(Math.max(v, lo), hi));
  return {
    x: axis(x, rx - margin - (gx0 - x), rx + rw + margin - (gx1 - x)),
    z: axis(z, rz - margin - (gz0 - z), rz + rh + margin - (gz1 - z)),
    viewW,
  };
}

// Prosiri pogled (centar ostaje) dok sve tacke ne stanu u |ndc| <= safe; ako ni maxW nije dovoljno, centar se
// pomera ka tackama. Ovo je tvrda garancija da nijedan junak ne izlazi iz kadra.
export function growToFit(cam, x, z, viewW, aspect, points, { safe = 0.9, maxW = Infinity } = {}) {
  if (!points.length) return { x, z, viewW };
  const c = scratch(cam);
  const w = growW(c, x, z, viewW, aspect, points, safe, maxW);
  if (pointsInView(c, points, safe)) return { x, z, viewW: w };
  // ni najveci pogled ne pokriva sve oko ovog centra: uokviri tacke bez ogranicenja centra
  return fitView(cam, points, aspect, { safe, minW: w, maxW });
}

// Zrak kroz tacku ekrana (NDC, -1..1, y nagore): pocetak i smer u svetu.
// Kamera jos bez matrice (pre prvog kadra) ili singularna matrica: nema zraka (null), umesto izuzetka.
export function screenRay(cam, ndcX, ndcY) {
  if (!cam?.inv) return null;
  const a = unproject(cam.inv, ndcX, ndcY, -1),
    b = unproject(cam.inv, ndcX, ndcY, 1);
  return { o: a, d: [b[0] - a[0], b[1] - a[1], b[2] - a[2]] };
}

// Tacka na tlu ispod kursora/prsta. heightFn(x, z) je visina terena (nav.height); bez nje tlo je ravno y = 0.
// Nekoliko iteracija: preseci ravan na visini, procitaj visinu tamo, ponovi (dovoljno za blage stepenike).
// Vraca { x, z } ili null ako zrak ne gleda ka tlu.
export function pickGround(cam, ndcX, ndcY, heightFn = null) {
  const ray = screenRay(cam, ndcX, ndcY);
  if (!ray) return null;
  const { o, d } = ray;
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
  if (!cam?.inv) return [cam?.cx ?? 0, cam?.cz ?? 0, cam?.cx ?? 0, cam?.cz ?? 0]; // pre prvog kadra: tacka, ne izuzetak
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
