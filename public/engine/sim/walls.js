// Zidovi: privremene duzi (sa debljinom) koje jedinice suprotne strane ne mogu da prodju. Letaci prelecu.
// Provera je posle svakog koraka kretanja: ako je jedinica usla u zid ili presla njegovu liniju, vraca se na stranu
// sa koje je dosla (klizi duz zida). Bez zidova nema nikakvog troska; sa zidovima je par mnozenja po jedinici.

// Geometrija zida: centar (x, z), jedinicni smer duzi (ux, uz), normala (nx, nz), pola duzine, pola debljine.
export function wallGeom(x, z, dx, dz, length, width) {
  const l = Math.hypot(dx, dz) || 1,
    ux = dx / l,
    uz = dz / l,
    half = length / 2;
  return {
    x,
    z,
    ux,
    uz,
    nx: -uz,
    nz: ux,
    half,
    th: width / 2,
    ax: x - ux * half,
    az: z - uz * half,
    bx: x + ux * half,
    bz: z + uz * half,
  };
}

// Posle pomeranja jedinice sa (ox, oz) na (u.x, u.z): ako je zid zaustavlja, vrati je na ivicu zida.
// nav (opciono): ako bi ivica bila u steni, jedinica ostaje gde je bila.
export function blockByWalls(s, u, ox, oz) {
  const ws = s.walls;
  if (!ws || !ws.length || u.fly) return false;
  let blocked = false;
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i];
    if (w.side === u.side || w.area !== u.area) continue;
    const rad = w.th + (u.r || 0.4);
    const px = u.x - w.x,
      pz = u.z - w.z,
      along = px * w.ux + pz * w.uz;
    if (along > w.half + rad || along < -w.half - rad) continue;
    const dn = px * w.nx + pz * w.nz,
      dOld = (ox - w.x) * w.nx + (oz - w.z) * w.nz;
    const crossed = (dn > 0 && dOld < 0) || (dn < 0 && dOld > 0);
    if (!crossed && Math.abs(dn) >= rad) continue;
    const side = dOld > 0 ? 1 : dOld < 0 ? -1 : dn >= 0 ? 1 : -1;
    const nx = w.x + w.ux * along + w.nx * side * rad,
      nz = w.z + w.uz * along + w.nz * side * rad;
    if (s.nav.walkable(nx, nz)) {
      u.x = nx;
      u.z = nz;
    } else {
      u.x = ox;
      u.z = oz;
    }
    blocked = true;
  }
  return blocked;
}
