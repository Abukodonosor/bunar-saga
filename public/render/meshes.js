// Low-poly oblici kao nizovi trouglova [px,py,pz, nx,ny,nz] po temenu, sa normalom po trouglu (flat shading).
// Svi su jedinicni: x i z u [-0.5, 0.5], y u [0, 1] (osnova na tlu), pa se u shaderu samo skaliraju i pomeraju.
// CISTO: testira se u node-u.

const tri = (out, a, b, c) => {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1;
  n = n.map(k => k / l);
  for (const p of [a, b, c]) out.push(p[0], p[1], p[2], n[0], n[1], n[2]);
};
const quad = (out, a, b, c, d) => (tri(out, a, b, c), tri(out, a, c, d));

export function box() {
  const o = [],
    p = (x, y, z) => [x - 0.5, y, z - 0.5];
  quad(o, p(0, 1, 0), p(0, 1, 1), p(1, 1, 1), p(1, 1, 0)); // gore
  quad(o, p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)); // dole
  quad(o, p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)); // napred (+z)
  quad(o, p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)); // nazad
  quad(o, p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)); // desno
  quad(o, p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)); // levo
  return new Float32Array(o);
}

// Prizma sa n strana (valjak), ili kupa kad je top = 0.
export function prism(n = 8, top = 1) {
  const o = [],
    ring = (r, y) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return [Math.cos(a) * r * 0.5, y, Math.sin(a) * r * 0.5];
      });
  const lo = ring(1, 0),
    hi = ring(top, 1);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (top > 0) quad(o, lo[i], hi[i], hi[j], lo[j]);
    else tri(o, lo[i], [0, 1, 0], lo[j]);
    tri(o, [0, 0, 0], lo[i], lo[j]); // dno
    if (top > 0) tri(o, [0, 1, 0], hi[j], hi[i]); // vrh
  }
  return new Float32Array(o);
}
export const cylinder = (n = 8) => prism(n, 1);
export const cone = (n = 8) => prism(n, 0);

// Oktaedar (dijamant) sa centrom na y = 0.5: cudovista, kristali, projektili.
export function octahedron() {
  const o = [],
    t = [0, 1, 0],
    b = [0, 0, 0],
    s = [
      [0.5, 0.5, 0],
      [0, 0.5, -0.5],
      [-0.5, 0.5, 0],
      [0, 0.5, 0.5],
    ];
  for (let i = 0; i < 4; i++) {
    const a = s[i],
      c = s[(i + 1) % 4];
    tri(o, a, c, t);
    tri(o, c, a, b);
  }
  return new Float32Array(o);
}

// Kvadrat u ravni XZ (za tlo), normala gore.
export function plane() {
  const o = [];
  quad(o, [-0.5, 0, -0.5], [-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5]);
  return new Float32Array(o);
}

// Low-poly lopta (UV sfera): tela cudovista, krosnje, oblacici. Polovi na y = 0 i y = 1.
export function ball(lon = 8, lat = 5) {
  const o = [],
    pt = (i, j) => {
      const a = (i / lon) * Math.PI * 2,
        b = (j / lat) * Math.PI,
        r = Math.sin(b) * 0.5;
      return [Math.cos(a) * r, 0.5 - Math.cos(b) * 0.5, Math.sin(a) * r];
    };
  for (let j = 0; j < lat; j++)
    for (let i = 0; i < lon; i++) {
      const a = pt(i, j),
        b = pt(i + 1, j),
        c = pt(i + 1, j + 1),
        d = pt(i, j + 1);
      if (j === 0) tri(o, a, d, c);
      else if (j === lat - 1) tri(o, a, d, b);
      else quad(o, a, d, c, b);
    }
  return new Float32Array(o);
}

// Polulopta sa ravnim dnom (osnova na tlu): blatnjaci, mahovina, kape snega.
export function dome(lon = 8, lat = 3) {
  const o = [],
    pt = (i, j) => {
      const a = (i / lon) * Math.PI * 2,
        b = (j / lat) * (Math.PI / 2),
        r = Math.cos(b) * 0.5;
      return [Math.cos(a) * r, Math.sin(b), Math.sin(a) * r];
    };
  for (let i = 0; i < lon; i++) {
    tri(o, [0, 0, 0], pt(i, 0), pt(i + 1, 0)); // dno
    for (let j = 0; j < lat; j++) {
      const a = pt(i, j),
        b = pt(i + 1, j),
        c = pt(i + 1, j + 1),
        d = pt(i, j + 1);
      if (j === lat - 1) tri(o, a, d, b);
      else quad(o, a, d, c, b);
    }
  }
  return new Float32Array(o);
}

// Trostrana prizma (krov, greben litice): presek je trougao u ravni XY, izvucen duz z.
export function wedge() {
  const o = [],
    l0 = [-0.5, 0, -0.5],
    r0 = [0.5, 0, -0.5],
    t0 = [0, 1, -0.5],
    l1 = [-0.5, 0, 0.5],
    r1 = [0.5, 0, 0.5],
    t1 = [0, 1, 0.5];
  quad(o, l0, l1, t1, t0);
  quad(o, r1, r0, t0, t1);
  quad(o, l0, r0, r1, l1);
  tri(o, l1, r1, t1);
  tri(o, r0, l0, t0);
  return new Float32Array(o);
}

// Zvezda sa 5 krakova, ravna ploca debljine 1 duz y (iskre, sjaj): okrece se nagibom ka kameri.
export function star(points = 5, inner = 0.2) {
  const o = [],
    rim = Array.from({ length: points * 2 }, (_, i) => {
      const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2,
        r = i % 2 ? inner : 0.5;
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
  for (let i = 0; i < rim.length; i++) {
    const [ax, az] = rim[i],
      [bx, bz] = rim[(i + 1) % rim.length];
    tri(o, [0, 1, 0], [bx, 1, bz], [ax, 1, az]);
    tri(o, [0, 0, 0], [ax, 0, az], [bx, 0, bz]);
    quad(o, [ax, 0, az], [ax, 1, az], [bx, 1, bz], [bx, 0, bz]);
  }
  return new Float32Array(o);
}

export const MESHES = {
  box: box(),
  cyl: cylinder(10),
  hex: cylinder(6),
  cone: cone(8),
  pyr: cone(4),
  oct: octahedron(),
  plane: plane(),
  ball: ball(),
  dome: dome(),
  wedge: wedge(),
  star: star(),
};
