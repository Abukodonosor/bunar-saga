// Delovi modela u lokalnom prostoru (x desno, y gore, z napred) oko jedne tacke i ugla. Jedno deljeno stanje
// umesto objekta po modelu: modeli se crtaju jedan po jedan, pa nema alokacije po frejmu.
// kx/ky: razvlacenje celog modela (squash-and-stretch skoka), primenjuje se i na pomeraje i na velicine.
const P = { r: null, x: 0, y: 0, z: 0, c: 1, s: 0, yaw: 0, kx: 1, ky: 1 };

export function pose(r, x, y, z, yaw = 0, kx = 1, ky = 1) {
  P.r = r;
  P.x = x;
  P.y = y;
  P.z = z;
  P.yaw = yaw;
  P.c = Math.cos(yaw);
  P.s = Math.sin(yaw);
  P.kx = kx;
  P.ky = ky;
}

// Deo: oblik, pomeraj osnove (lokalno), velicina, boja; opciono providnost, nagib oko x/z (oko osnove), sjaj,
// i dodatni ugao oko y (u odnosu na model).
export function part(mesh, ox, oy, oz, sx, sy, sz, c, a = 1, rx = 0, rz = 0, glow = 0, yaw = 0) {
  const lx = ox * P.kx,
    lz = oz * P.kx;
  P.r.shape(
    mesh,
    P.x + P.c * lx + P.s * lz,
    P.y + oy * P.ky,
    P.z - P.s * lx + P.c * lz,
    sx * P.kx,
    sy * P.ky,
    sz * P.kx,
    P.yaw + yaw,
    c,
    a,
    rx,
    rz,
    glow,
  );
}

// Lokalna tacka -> svet (za senke, trake zivota).
export const world = (ox, oz) => [P.x + P.c * ox * P.kx + P.s * oz * P.kx, P.z - P.s * ox * P.kx + P.c * oz * P.kx];

// Deterministicki "slucaj" po celobrojnom paru (dekor ne treperi izmedju frejmova).
export const hash = (a, b) => {
  let n = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

export const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const shade = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
