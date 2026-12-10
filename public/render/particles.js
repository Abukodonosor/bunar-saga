// Cestice: fiksni bazen u jednom Float32Array (bez rasta i alokacije po frejmu). Kad je pun, nova cestica
// zamenjuje najstariju po redu (kruzno). updateParticles je CISTA fizika nad bazenom: testira se u node-u.
export const PARTICLE_MESHES = ['ball', 'oct', 'box', 'star', 'pyr', 'dome', 'cyl', 'cone'];
const MESH_ID = Object.fromEntries(PARTICLE_MESHES.map((m, i) => [m, i]));

// raspored polja jedne cestice u nizu
const X = 0,
  Y = 1,
  Z = 2,
  VX = 3,
  VY = 4,
  VZ = 5,
  AGE = 6,
  LIFE = 7,
  S0 = 8,
  S1 = 9,
  ROT = 10,
  SPIN = 11,
  GRAV = 12,
  DRAG = 13,
  R = 14,
  G = 15,
  B = 16,
  A = 17,
  MESH = 18,
  GLOW = 19,
  FADE = 20,
  FLOOR = 21,
  TILT = 22,
  ADD = 23,
  STRETCH = 24;
export const STRIDE = 25;

export function createParticles(max = 768, { floor = 0 } = {}) {
  return { max, data: new Float32Array(max * STRIDE), next: 0, floor };
}

// Nova cestica. o: {x,y,z, vx,vy,vz, life, size, size1 (na kraju), spin, gravity, drag, color [r,g,b], alpha,
// mesh, glow 0-1, fade (true: providna i bledi; false: ostaje puna i samo se smanjuje), floor (visina tla), tilt,
// add (svetlo koje se sabira sa slikom: iskre, plamen), stretch (izduzi u pravcu brzine: varnice i tragovi)}.
// Za mnogo cestica po frejmu prosledi ISTI objekat iznova (pozivalac ga menja), da nema alokacije.
export function emit(p, o) {
  const i = p.next * STRIDE,
    d = p.data,
    c = o.color ?? [1, 1, 1];
  p.next = (p.next + 1) % p.max;
  d[i + X] = o.x ?? 0;
  d[i + Y] = o.y ?? 0;
  d[i + Z] = o.z ?? 0;
  d[i + VX] = o.vx ?? 0;
  d[i + VY] = o.vy ?? 0;
  d[i + VZ] = o.vz ?? 0;
  d[i + AGE] = 0;
  d[i + LIFE] = Math.max(1e-3, o.life ?? 1);
  d[i + S0] = o.size ?? 0.1;
  d[i + S1] = o.size1 ?? o.size ?? 0.1;
  d[i + ROT] = o.rot ?? 0;
  d[i + SPIN] = o.spin ?? 0;
  d[i + GRAV] = o.gravity ?? 0;
  d[i + DRAG] = o.drag ?? 0;
  d[i + R] = c[0];
  d[i + G] = c[1];
  d[i + B] = c[2];
  d[i + A] = o.alpha ?? 1;
  d[i + MESH] = MESH_ID[o.mesh] ?? 0;
  d[i + GLOW] = o.glow ?? 0;
  d[i + FADE] = o.fade === false ? 0 : 1;
  d[i + FLOOR] = o.floor ?? p.floor;
  d[i + TILT] = o.tilt ?? 0;
  d[i + ADD] = o.add ? 1 : 0;
  d[i + STRETCH] = o.stretch ?? 0;
}

// Broj zivih cestica (za budzet: efekti stede kad je bazen skoro pun).
export function liveCount(p) {
  const d = p.data;
  let n = 0;
  for (let i = 0; i < d.length; i += STRIDE) if (d[i + AGE] < d[i + LIFE]) n++;
  return n;
}

const alive = (d, i) => d[i + AGE] < d[i + LIFE];

// Fizika jednog koraka: starenje, gravitacija, otpor vazduha, okretanje, odskok od tla (gubi brzinu).
// Vraca broj zivih cestica.
export function updateParticles(p, dt) {
  const d = p.data;
  let n = 0;
  if (!(dt > 0)) {
    for (let i = 0; i < d.length; i += STRIDE) if (alive(d, i)) n++;
    return n;
  }
  for (let i = 0; i < d.length; i += STRIDE) {
    if (!alive(d, i)) continue;
    d[i + AGE] += dt;
    if (!alive(d, i)) continue;
    n++;
    d[i + VY] -= d[i + GRAV] * dt;
    const k = Math.max(0, 1 - d[i + DRAG] * dt);
    d[i + VX] *= k;
    d[i + VY] *= k;
    d[i + VZ] *= k;
    d[i + X] += d[i + VX] * dt;
    d[i + Y] += d[i + VY] * dt;
    d[i + Z] += d[i + VZ] * dt;
    d[i + ROT] += d[i + SPIN] * dt;
    if (d[i + Y] < d[i + FLOOR] && d[i + VY] < 0) {
      d[i + Y] = d[i + FLOOR];
      d[i + VY] *= -0.35;
      d[i + VX] *= 0.6;
      d[i + VZ] *= 0.6;
      d[i + SPIN] *= 0.5;
    }
  }
  return n;
}

// Pogled na jednu cesticu (za testove i otklanjanje gresaka); null ako nije ziva.
export function particleAt(p, n) {
  const d = p.data,
    i = n * STRIDE;
  if (!alive(d, i)) return null;
  const k = d[i + AGE] / d[i + LIFE];
  return {
    x: d[i + X],
    y: d[i + Y],
    z: d[i + Z],
    vx: d[i + VX],
    vy: d[i + VY],
    vz: d[i + VZ],
    age: d[i + AGE],
    life: d[i + LIFE],
    rot: d[i + ROT],
    size: d[i + S0] + (d[i + S1] - d[i + S0]) * k,
    alpha: d[i + FADE] ? d[i + A] * Math.min(1, (1 - k) / 0.4) : 1,
    mesh: PARTICLE_MESHES[d[i + MESH]],
  };
}

// Crta zive cestice kao instance oblika (pozicija je centar cestice). `scale` uvecava sve (kamera daleko: efekti
// moraju da ostanu vidljivi). Cestice sa `add` idu u r.glow (sabiraju svetlo), ako renderer to ume.
const col = [0, 0, 0];
export function drawParticles(p, r, scale = 1) {
  const d = p.data,
    glow = typeof r.glow === 'function';
  for (let i = 0; i < d.length; i += STRIDE) {
    if (!alive(d, i)) continue;
    const k = d[i + AGE] / d[i + LIFE],
      s = (d[i + S0] + (d[i + S1] - d[i + S0]) * k) * scale;
    if (s <= 0.002) continue;
    const add = d[i + ADD] > 0;
    const a = d[i + FADE] || add ? Math.min(add ? 1 : 0.99, d[i + A] * Math.min(1, (1 - k) / (add ? 0.6 : 0.4))) : 1;
    col[0] = d[i + R];
    col[1] = d[i + G];
    col[2] = d[i + B];
    const rot = d[i + ROT],
      st = d[i + STRETCH];
    if (st > 0) {
      // varnica: tanak stub od tacke unazad niz brzinu (rot oko Y + nagib oko X kao kod munje)
      const vx = d[i + VX],
        vy = d[i + VY],
        vz = d[i + VZ],
        v = Math.hypot(vx, vy, vz);
      if (v > 0.05) {
        const len = s + v * st * scale,
          ux = -vx / v,
          uy = -vy / v,
          uz = -vz / v;
        (add && glow ? r.glow : r.shape).call(
          r,
          PARTICLE_MESHES[d[i + MESH]],
          d[i + X],
          d[i + Y],
          d[i + Z],
          s,
          len,
          s,
          Math.atan2(ux, uz),
          col,
          a,
          Math.acos(Math.max(-1, Math.min(1, uy))),
          0,
          1,
        );
        continue;
      }
    }
    if (add && glow) {
      r.glow(PARTICLE_MESHES[d[i + MESH]], d[i + X], d[i + Y] - s / 2, d[i + Z], s, s, s, rot, col, a, rot * 0.7, 0);
      continue;
    }
    r.shape(
      PARTICLE_MESHES[d[i + MESH]],
      d[i + X],
      d[i + Y] - s / 2,
      d[i + Z],
      s,
      s,
      s,
      rot,
      col,
      a,
      d[i + TILT] || rot * 0.7,
      0,
      d[i + GLOW],
    );
  }
}
