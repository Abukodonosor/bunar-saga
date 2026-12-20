// Modeli kula, cudovista, bosova i projektila, slozeni od prostih oblika. Samo CITA stanje partije.
// Polja koja se citaju: kula {x, y, type, aim, fired, id, owner, rootedUntil?}; cudoviste {x, z, type, id, fly, hp,
// maxHp, slowUntil, at, to, boss?, shieldUntil?}; projektil {x, z, h, kind, tx, tz}. Sve sto fali ima zamenu.
import { hex } from './common.js';
import { TILE_TOP } from './terrain.js';
import { pose, part, mix, shade } from './rig.js';

const T = {
  stone: hex('#a39e94'),
  stoneDark: hex('#7c776e'),
  wood: hex('#8a5a32'),
  woodDark: hex('#5e3c20'),
  leather: hex('#5a3a22'),
  metal: hex('#8f98a6'),
  ice: hex('#9fe3ff'),
  iceDeep: hex('#4aa8d8'),
  frostWhite: hex('#e8fbff'),
  mud: hex('#7b5a3a'),
  mudLight: hex('#a07a52'),
  mudDark: hex('#4e3622'),
  quick: hex('#7fbf3f'),
  quickDark: hex('#4f8a2a'),
  armor: hex('#6f7884'),
  armorTop: hex('#4c5560'),
  horn: hex('#e8dcc0'),
  soot: hex('#4b3a63'),
  wing: hex('#2d2340'),
  queen: hex('#5a8a3e'),
  queenBelly: hex('#a8c070'),
  gold: hex('#f2c14e'),
  gem: hex('#e2453c'),
  bark: hex('#6b4528'),
  barkLight: hex('#d9b98a'),
  leaf: hex('#5aa848'),
  eagle: hex('#5d6b85'),
  eagleDark: hex('#3f4a60'),
  beak: hex('#f2b430'),
  storm: hex('#9fd8ff'),
  bolt: hex('#fff7a8'),
  white: [1, 1, 1],
  black: [0.08, 0.07, 0.1],
  red: hex('#e2453c'),
  green: hex('#67d15a'),
  bossBar: hex('#b04ae0'),
  slowTint: hex('#8fd6ff'),
};

// Oci: belo + zenica, gledaju napred (lokalno +z). glow > 0 za oci koje svetle (cadjavko, panj).
function eyes(oy, oz, spread, size, white = T.white, glow = 0) {
  for (const s of [-1, 1]) {
    part('ball', s * spread, oy - size / 2, oz, size, size, size * 0.8, white, 1, 0, 0, glow);
    if (!glow)
      part('ball', s * spread, oy - size * 0.25, oz + size * 0.3, size * 0.5, size * 0.55, size * 0.5, T.black);
  }
}

// ---------------- kule

function roots(tw, time) {
  // korenje Starog Panja obavija podnozje: kula ne puca dok traje
  const grow = Math.min(1, (tw.rootedUntil - time) * 4);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    part('box', Math.cos(a) * 0.42, -0.02, Math.sin(a) * 0.42, 0.1, 0.55 * grow, 0.1, T.bark, 1, 0, 0.7, 0, -a);
    part(
      'box',
      Math.cos(a) * 0.42,
      -0.02,
      Math.sin(a) * 0.42,
      0.08,
      0.35 * grow,
      0.08,
      shade(T.bark, 0.8),
      1,
      0,
      -0.4,
      0,
      -a + 0.4,
    );
  }
  if (grow > 0.5) part('ball', 0.3, 0.25, 0.3, 0.14, 0.12, 0.14, T.leaf);
}

function sling(tw, since, t, band, id) {
  part('hex', 0, 0, 0, 0.86, 0.1, 0.86, T.stoneDark);
  part('hex', 0, 0.1, 0, 0.78, 0.25, 0.78, T.stone);
  part('hex', 0, 0.35, 0, 0.82, 0.07, 0.82, band);
  part('cyl', 0, 0.42, 0, 0.74, 0.05, 0.74, T.wood);
  // kamencici za municiju
  for (let i = 0; i < 3; i++)
    part('oct', -0.18 + i * 0.07, 0.47, -0.2 + (i % 2) * 0.06, 0.1, 0.08, 0.1, T.stoneDark, 1, 0, 0, 0, i);
  part('box', 0, 0.47, 0, 0.12, 0.42, 0.12, T.wood);
  for (const s of [-1, 1]) part('box', s * 0.05, 0.85, 0, 0.08, 0.34, 0.08, T.wood, 1, 0, -s * 0.45);
  // guma: povucena nazad dok je spremna, posle pucnja skoci napred pa se vrati
  const pull =
    since < 0.08 ? 0.12 : since < 0.3 ? 0.12 - ((since - 0.08) / 0.22) * 0.26 : -0.14 + Math.sin(t * 2 + id) * 0.01;
  part('box', 0, 1.08, pull * 0.5, 0.34, 0.05, 0.05, T.leather, 1, 0, 0, 0);
  for (const s of [-1, 1])
    part('box', s * 0.17, 1.06, 0, 0.04, 0.04, Math.abs(pull) + 0.04, T.leather, 1, 0, 0, 0, s * pull * 0.8);
  part('box', 0, 1.04, pull, 0.12, 0.1, 0.06, T.leather);
  if (since > 0.35) part('oct', 0, 1.05, pull - 0.02, 0.1, 0.1, 0.1, T.stoneDark);
  // zastavica u boji vlasnika (ko je gradio)
  part('box', -0.33, 0.47, -0.3, 0.035, 0.75, 0.035, T.woodDark);
  part('box', -0.33 + 0.12, 1.05, -0.3, 0.22, 0.14, 0.02, band, 1, 0, 0, 0, Math.sin(t * 4 + id) * 0.3);
}

function catapult(tw, since, t, band, id) {
  part('box', 0, 0.05, 0, 0.78, 0.18, 0.86, T.wood);
  part('box', 0, 0.1, 0, 0.8, 0.05, 0.88, band);
  // tockovi: valjci polozeni na bok
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      part('cyl', sx * 0.38 + (sx > 0 ? 0.08 : 0), 0.14, sz * 0.3, 0.3, 0.08, 0.3, T.woodDark, 1, 0, Math.PI / 2);
      part('cyl', sx * 0.38 + (sx > 0 ? 0.09 : 0.01), 0.14, sz * 0.3, 0.1, 0.1, 0.1, T.metal, 1, 0, Math.PI / 2);
    }
  for (const s of [-1, 1]) part('box', s * 0.24, 0.26, 0.05, 0.1, 0.42, 0.1, T.wood, 1, 0, s * 0.12);
  part('box', 0, 0.66, 0.05, 0.6, 0.08, 0.08, T.woodDark);
  // ruka: odmara se zabacena nazad, pri pucnju brzo zamahne napred, pa se polako vraca
  const rest = -1.15,
    fire = 0.45,
    a =
      since < 0.12
        ? rest + (fire - rest) * (since / 0.12)
        : since < 1.2
          ? fire + (rest - fire) * Math.min(1, (since - 0.12) / 1.0) ** 2
          : rest;
  const L = 0.8,
    py = 0.5;
  part('box', 0, py, 0, 0.1, L, 0.1, T.leather, 1, a);
  part('box', 0, py, 0, 0.18, 0.22, 0.18, T.stoneDark, 1, a + Math.PI);
  const ty = py + Math.cos(a) * L,
    tz = Math.sin(a) * L;
  part('cyl', 0, ty - 0.04, tz, 0.28, 0.12, 0.28, T.leather, 1, a);
  if (since > 1.0) part('oct', 0, ty + 0.02, tz, 0.22, 0.22, 0.22, T.stoneDark, 1, 0, 0, 0, id);
}

function frost(tw, since, t, band, id) {
  part('cyl', 0, 0, 0, 0.88, 0.12, 0.88, T.stoneDark);
  part('cyl', 0, 0.12, 0, 0.82, 0.15, 0.82, T.stone);
  part('cyl', 0, 0.27, 0, 0.86, 0.06, 0.86, band);
  part('cyl', 0, 0.33, 0, 0.66, 0.08, 0.66, T.frostWhite);
  part('cyl', 0, 0.35, 0, 0.56, 0.07, 0.56, T.iceDeep, 1, 0, 0, 0.25);
  const pulse = since < 0.3 ? 1 + (0.3 - since) * 1.2 : 1,
    glow = since < 0.3 ? 0.9 : 0.35 + Math.sin(t * 3 + id) * 0.1,
    bob = Math.sin(t * 2 + id) * 0.05;
  part('oct', 0, 0.42 + bob, 0, 0.32 * pulse, 0.78 * pulse, 0.32 * pulse, T.ice, 1, 0, 0, glow, t * 0.5);
  for (const s of [-1, 1])
    part('oct', s * 0.17, 0.38, 0.05 * s, 0.16, 0.4, 0.16, mix(T.ice, T.iceDeep, 0.3), 1, 0, -s * 0.5, glow * 0.5);
  // ledene krhotine kruze oko kristala
  for (let i = 0; i < 3; i++) {
    const a = t * 1.6 + (i / 3) * Math.PI * 2 + id;
    part(
      'oct',
      Math.cos(a) * 0.36 * pulse,
      0.75 + Math.sin(a * 2) * 0.06,
      Math.sin(a) * 0.36 * pulse,
      0.08,
      0.14,
      0.08,
      T.frostWhite,
      1,
      0,
      0,
      0.7,
      a,
    );
  }
}

const TOWER_MODELS = { sling, catapult, frost };

export function drawTowers(r, state, t, colors) {
  for (const tw of state.towers ?? []) {
    const x = tw.x + 0.5,
      z = tw.y + 0.5,
      since = t - (tw.fired ?? -9),
      owner = state.players?.get?.(tw.owner),
      band = owner ? hex(colors[owner.color % colors.length]) : T.stoneDark;
    r.blob(x, z, 0.55, 0.35, TILE_TOP + 0.01);
    pose(r, x, TILE_TOP, z, tw.type === 'frost' ? 0 : (tw.aim ?? 0));
    (TOWER_MODELS[tw.type] ?? sling)(tw, since, t, band, Number.isFinite(tw.id) ? tw.id : 0);
    if (t < tw.rootedUntil) {
      pose(r, x, TILE_TOP, z, 0);
      roots(tw, t);
    }
  }
}

// ---------------- cudovista

// Skok: h 0 na tlu, 1 u vazduhu; pri dodiru tla telo se spljosti, u vazduhu izduzi (zapremina otprilike ista).
function hop(t, rate, seed) {
  const h = Math.abs(Math.sin(t * rate + seed)),
    land = (1 - h) ** 4,
    ky = 1 + 0.14 * h - 0.24 * land;
  return { h, ky, kx: 1 / Math.sqrt(ky) };
}

function mud(m, t, tint, x, y, z, face, id) {
  const { h, kx, ky } = hop(t, 7, id * 1.7);
  pose(r0, x, y + h * 0.12, z, face, kx, ky);
  const body = tint(T.mud);
  part('dome', 0, 0, 0, 0.78, 0.62, 0.74, body);
  part('dome', 0, 0, 0.05, 0.62, 0.42, 0.62, tint(T.mudLight), 1, 0.15);
  part('ball', -0.15, 0.42, 0.12, 0.14, 0.08, 0.14, shade(body, 1.35), 1, 0, 0, 0.3);
  part('dome', 0.22, 0.5, -0.1, 0.16, 0.1, 0.16, tint(T.mudDark));
  eyes(0.5, 0.28, 0.13, 0.17);
  const step = Math.sin(t * 7 + id * 1.7) * 0.06;
  for (const s of [-1, 1]) part('dome', s * 0.2, -0.01, 0.12 + s * step, 0.18, 0.1, 0.22, tint(T.mudDark));
  return 0.68;
}

function quick(m, t, tint, x, y, z, face, id) {
  const { h, kx, ky } = hop(t, 13, id * 1.3);
  pose(r0, x, y + 0.08 + h * 0.08, z, face, kx, ky);
  const body = tint(T.quick);
  part('cone', 0, 0.08, 0, 0.48, 0.62, 0.48, body, 1, 0.25);
  part('ball', 0, 0.1, 0.02, 0.44, 0.36, 0.44, body);
  for (const s of [-1, 1]) part('pyr', s * 0.12, 0.42, -0.02, 0.1, 0.36, 0.06, tint(T.quickDark), 1, -0.25, -s * 0.45);
  eyes(0.4, 0.2, 0.09, 0.13);
  const run = Math.sin(t * 13 + id * 1.3) * 0.7;
  for (const s of [-1, 1]) part('box', s * 0.1, 0.12, 0, 0.06, 0.16, 0.06, T.quickDark, 1, Math.PI + run * s);
  return 0.72;
}

function armor(m, t, tint, x, y, z, face, id) {
  const { h, kx, ky } = hop(t, 4.5, id);
  pose(r0, x, y + 0.1 + h * 0.03, z, face, kx, ky);
  const step = Math.sin(t * 4.5 + id) * 0.4;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      part('box', sx * 0.27, 0.12, sz * 0.22, 0.16, 0.18, 0.18, tint(T.armorTop), 1, Math.PI + step * sx * sz);
  part('box', 0, 0.06, 0, 0.82, 0.5, 0.74, tint(T.armor));
  part('box', 0, 0.12, 0.02, 0.86, 0.12, 0.78, tint(T.armorTop));
  for (const s of [-1, 1]) part('ball', s * 0.3, 0.42, 0.37, 0.07, 0.07, 0.04, T.metal);
  part('dome', 0, 0.55, -0.02, 0.7, 0.32, 0.66, tint(T.armorTop));
  part('cone', 0, 0.75, 0.15, 0.13, 0.28, 0.13, T.horn, 1, 0.5);
  part('box', 0, 0.36, 0.37, 0.5, 0.12, 0.04, T.black);
  for (const s of [-1, 1]) part('ball', s * 0.12, 0.37, 0.39, 0.09, 0.09, 0.04, T.white);
  return 0.95;
}

function soot(m, t, tint, x, y, z, face, id) {
  const fy = 1.05 + Math.sin(t * 3 + id) * 0.12;
  pose(r0, x, fy, z, face);
  // trag dima iza: oblacici koji zaostaju i blede
  for (let i = 0; i < 3; i++) {
    const k = (t * 2 + i / 3 + id * 0.31) % 1;
    part(
      'ball',
      Math.sin(i * 2 + id) * 0.1,
      0.15 + k * 0.2,
      -0.35 - k * 0.5,
      0.25 * (1 - k * 0.5),
      0.25 * (1 - k * 0.5),
      0.25 * (1 - k * 0.5),
      [0.32, 0.28, 0.36],
      0.55 * (1 - k),
    );
  }
  part('ball', 0, 0, 0, 0.62, 0.6, 0.62, tint(T.soot));
  for (let i = 0; i < 4; i++)
    part(
      'pyr',
      Math.cos(i * 1.6) * 0.15,
      0.48,
      -0.1 + Math.sin(i * 1.6) * 0.1,
      0.14,
      0.18,
      0.14,
      tint(T.soot),
      1,
      -0.3,
      (i - 1.5) * 0.4,
    );
  const flap = Math.sin(t * 14 + id) * 0.55;
  for (const s of [-1, 1]) {
    part('box', s * 0.24, 0.32, 0, 0.06, 0.45, 0.3, T.wing, 1, 0, -s * (1.3 + flap));
    part('pyr', s * 0.24, 0.32, -0.1, 0.05, 0.4, 0.12, T.wing, 1, 0, -s * (1.5 + flap));
  }
  eyes(0.42, 0.26, 0.12, 0.13, [1, 0.85, 0.3], 1);
  for (const s of [-1, 1]) part('box', s * 0.1, -0.1, 0, 0.04, 0.14, 0.04, T.wing);
  return fy + 0.62;
}

// ---- bosovi

function queen(m, t, tint, x, y, z, face, id) {
  const { h, kx, ky } = hop(t, 3, id);
  pose(r0, x, y + h * 0.08, z, face, kx * 1.6, ky * 1.6);
  const body = tint(T.queen);
  part('dome', 0, 0, 0, 1.05, 0.82, 1.0, body);
  part('dome', 0, 0, 0.12, 0.8, 0.55, 0.8, tint(T.queenBelly), 1, 0.2);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3 + 0.4;
    part(
      'dome',
      Math.cos(a) * 0.38,
      0.3 + (i % 2) * 0.2,
      Math.sin(a) * 0.3 - 0.1,
      0.16,
      0.08,
      0.16,
      shade(body, 0.75),
      1,
      0,
      0,
      0,
      a,
    );
  }
  // usta i oci sa kapcima
  part('box', 0, 0.3, 0.47, 0.42, 0.05, 0.05, shade(body, 0.4));
  eyes(0.7, 0.33, 0.2, 0.22);
  for (const s of [-1, 1]) part('dome', s * 0.2, 0.62, 0.32, 0.24, 0.1, 0.18, shade(body, 0.85), 1, -0.5);
  // kruna: zlatni obruc i zupci sa draguljima koji svetlucaju
  part('cyl', 0, 0.76, -0.02, 0.4, 0.1, 0.4, T.gold, 1, 0, 0, 0.2);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    part('pyr', Math.cos(a) * 0.16, 0.84, Math.sin(a) * 0.16 - 0.02, 0.1, 0.18, 0.1, T.gold, 1, 0, 0, 0.2, a);
  }
  part('ball', 0, 0.8, 0.18, 0.08, 0.08, 0.05, T.gem, 1, 0, 0, 0.6 + Math.sin(t * 5) * 0.3);
  // lokvanj na ramenu i kapi blata koje cure
  part('cyl', -0.38, 0.55, -0.1, 0.28, 0.03, 0.28, [0.36, 0.62, 0.3], 1, 0, 0.5);
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.8 + i / 3) % 1;
    part('ball', -0.35 + i * 0.35, 0.3 - k * 0.3, 0.35 - (i === 1) * 0.1, 0.07, 0.1, 0.07, shade(body, 0.6));
  }
  return 1.6 * 0.9 * ky;
}

function stump(m, t, tint, x, y, z, face, id) {
  const sway = Math.sin(t * 3 + id) * 0.06;
  pose(r0, x, y + 0.15 + Math.abs(Math.sin(t * 3 + id)) * 0.05, z, face, 1.4, 1.4);
  // korenje kao noge: naizmenicno iskoracuje
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4,
      step = Math.sin(t * 3 + id + i * Math.PI) * 0.35;
    part(
      'box',
      Math.cos(a) * 0.24,
      0.15,
      Math.sin(a) * 0.24,
      0.1,
      0.32,
      0.1,
      tint(shade(T.bark, 0.8)),
      1,
      step,
      Math.PI * 0.75,
      0,
      -a + Math.PI / 2,
    );
  }
  const bark = tint(T.bark);
  part('cyl', 0, 0, 0, 0.66, 0.72, 0.66, bark, 1, sway * 0.3, sway);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    part(
      'box',
      Math.cos(a) * 0.31,
      0,
      Math.sin(a) * 0.31,
      0.06,
      0.66 + (i % 2) * 0.06,
      0.06,
      shade(bark, 0.75),
      1,
      0,
      0,
      0,
      -a,
    );
  }
  part('cyl', 0, 0.72, 0, 0.62, 0.03, 0.62, T.barkLight);
  part('cyl', 0, 0.735, 0, 0.36, 0.02, 0.36, shade(T.barkLight, 0.82));
  part('cyl', 0, 0.745, 0, 0.12, 0.02, 0.12, shade(T.barkLight, 0.7));
  part('box', 0.08, 0.74, -0.05, 0.03, 0.16, 0.03, T.leaf);
  part('ball', 0.08, 0.86, -0.05, 0.12, 0.1, 0.12, T.leaf);
  part('dome', -0.2, 0.55, 0.22, 0.22, 0.1, 0.12, [0.38, 0.6, 0.3], 1, 0.8);
  // ruke-grane mlataraju
  for (const s of [-1, 1]) {
    const wave = Math.sin(t * 3 + id + s) * 0.3;
    part('box', s * 0.3, 0.45, 0, 0.08, 0.42, 0.08, bark, 1, 0, -s * (1.1 + wave));
    part('box', s * 0.58, 0.55 + wave * 0.2, 0, 0.05, 0.18, 0.05, bark, 1, 0, -s * 0.3);
  }
  // sobe ociju: tamna udubljenja i zuto svetlo
  for (const s of [-1, 1]) {
    part('box', s * 0.12, 0.42, 0.3, 0.14, 0.12, 0.06, T.black);
    part('ball', s * 0.12, 0.43, 0.32, 0.08, 0.08, 0.04, [1, 0.85, 0.3], 1, 0, 0, 1);
  }
  part('box', 0, 0.26, 0.31, 0.22, 0.05, 0.04, T.black);
  return 1.4 * 0.95 + 0.15;
}

function eagle(m, t, tint, x, y, z, face, id) {
  const fy = 1.5 + Math.sin(t * 2.2 + id) * 0.15,
    flap = Math.sin(t * 6 + id);
  pose(r0, x, fy - flap * 0.06, z, face, 1.25, 1.25);
  const body = tint(T.eagle);
  part('ball', 0, 0, 0, 0.5, 0.45, 0.7, body);
  part('ball', 0, 0.02, 0.12, 0.36, 0.3, 0.4, shade(body, 1.25));
  part('ball', 0, 0.28, 0.32, 0.32, 0.3, 0.32, T.white);
  part('pyr', 0, 0.37, 0.45, 0.1, 0.2, 0.08, T.beak, 1, Math.PI / 2 + 0.3);
  for (const s of [-1, 1]) {
    part('ball', s * 0.09, 0.4, 0.44, 0.08, 0.08, 0.06, T.black);
    part('box', s * 0.09, 0.48, 0.42, 0.1, 0.03, 0.03, T.eagleDark, 1, 0, s * 0.4);
  }
  // krila: unutrasnji i spoljni deo, spoljni kasni za unutrasnjim (mekse mahanje)
  for (const s of [-1, 1]) {
    const a1 = -s * (1.35 + flap * 0.55),
      a2 = -s * (1.35 + Math.sin(t * 6 + id - 0.6) * 0.75);
    part('box', s * 0.15, 0.2, 0, 0.05, 0.55, 0.42, tint(T.eagleDark), 1, 0, a1);
    const ex = s * 0.15 - Math.sin(a1) * 0.55,
      ey = 0.2 + Math.cos(a1) * 0.55;
    part('box', ex, ey, -0.04, 0.04, 0.45, 0.34, tint(T.eagle), 1, 0, a2);
    part('pyr', ex - Math.sin(a2) * 0.43, ey + Math.cos(a2) * 0.43, -0.04, 0.04, 0.22, 0.3, T.white, 1, 0, a2);
  }
  part('box', 0, 0.05, -0.3, 0.32, 0.04, 0.35, tint(T.eagleDark), 1, -1.7 + Math.sin(t * 3) * 0.1);
  for (const s of [-1, 1]) part('box', s * 0.1, -0.14, 0.05, 0.04, 0.12, 0.04, T.beak);
  return fy + 0.75;
}

function unknown(m, t, tint, x, y, z, face, id) {
  const { h, kx, ky } = hop(t, 6, id);
  pose(r0, x, y + h * 0.1, z, face, kx, ky);
  part('dome', 0, 0, 0, 0.7, 0.6, 0.7, tint([0.6, 0.4, 0.7]));
  eyes(0.48, 0.26, 0.12, 0.15);
  return 0.65;
}

const MOB_MODELS = { mud, quick, armor, soot, queen, stump, eagle };
const BOSS_SIZE = { queen: 1.6, stump: 1.4, eagle: 1.5 };
const MOB_SIZE = { mud: 0.75, quick: 0.55, armor: 0.95, soot: 0.65 };
let r0 = null;

function shield(x, y, z, t, id) {
  // oluja oko Gromoorla: providni mehur + munje koje skacu (menjaju se 10 puta u sekundi)
  const s = 2.6 + Math.sin(t * 8) * 0.08;
  r0.shape('ball', x, y - s / 2, z, s, s, s, 0, T.storm, 0.3, 0, 0, 0.6);
  const seed = Math.floor(t * 10) + id * 7;
  for (let i = 0; i < 4; i++) {
    const a = ((seed * 37 + i * 101) % 628) / 100;
    const pz = z + Math.sin(a) * 1.1;
    let px = x + Math.cos(a) * 1.1,
      py = y + 0.9;
    for (let j = 0; j < 3; j++) {
      const tilt = (((seed + i * 13 + j * 7) % 9) - 4) * 0.18;
      r0.shape('box', px, py - 0.5, pz, 0.06, 0.5, 0.06, a, T.bolt, 1, 0, tilt, 1);
      px += Math.sin(tilt) * 0.5;
      py -= Math.cos(tilt) * 0.5 + 0.02;
    }
  }
}

// Ugao kretanja: zemaljsko gleda ka sledecem polju, letece (i bez podataka) ka bunaru.
function facing(state, m) {
  const g = state.grid;
  if (g && !m.fly && m.to >= 0 && m.at >= 0 && m.to !== m.at) {
    const dx = (m.to % g.w) - (m.at % g.w),
      dz = Math.floor(m.to / g.w) - Math.floor(m.at / g.w);
    return Math.atan2(dx, dz);
  }
  const w = state.well;
  return w && Number.isFinite(w.x) ? Math.atan2(w.x - m.x, w.z - m.z) : 0;
}

export function drawMobs(r, state, t, sprite) {
  r0 = r;
  for (const m of state.mobs ?? []) {
    if (!Number.isFinite(m.x) || !Number.isFinite(m.z)) continue;
    const slowed = t < m.slowUntil ? 0.45 : 0,
      tint = slowed ? c => mix(c, T.slowTint, slowed) : c => c,
      size = BOSS_SIZE[m.type] ?? MOB_SIZE[m.type] ?? 0.7,
      face = facing(state, m),
      model = MOB_MODELS[m.type] ?? unknown;
    r.blob(m.x, m.z, size * 0.55, m.fly ? 0.18 : 0.38, TILE_TOP + 0.01);
    const id = Number.isFinite(m.id) ? m.id : 0,
      top = model(m, t, tint, m.x, TILE_TOP, m.z, face, id);
    if (m.boss && m.type === 'eagle' && t < m.shieldUntil) shield(m.x, top - 0.8, m.z, t, id);
    if (slowed)
      for (let i = 0; i < 2; i++) {
        const a = t * 2 + i * Math.PI + id;
        r.shape(
          'oct',
          m.x + Math.cos(a) * size * 0.45,
          top - 0.1,
          m.z + Math.sin(a) * size * 0.45,
          0.08,
          0.12,
          0.08,
          a,
          T.frostWhite,
          1,
          0,
          0,
          0.8,
        );
      }
    if (!(m.maxHp > 0) || !Number.isFinite(m.hp)) continue;
    const k = Math.max(0, Math.min(1, m.hp / m.maxHp));
    if (m.boss) {
      // bos: sira traka uvek vidljiva, ljubicasta da se razlikuje od obicnih
      const w = 1.7;
      r.sprite(m.x, top + 0.35, m.z, w + 0.08, 0.2, sprite.WHITE, [0.12, 0.08, 0.12, 1]);
      r.sprite(m.x - (w / 2) * (1 - k), top + 0.37, m.z, w * k, 0.16, sprite.WHITE, [...T.bossBar, 1]);
    } else if (m.hp < m.maxHp) {
      r.sprite(m.x, top + 0.25, m.z, 0.7, 0.1, sprite.WHITE, [0.15, 0.1, 0.12, 1]);
      r.sprite(m.x - 0.35 * (1 - k) * 0.999, top + 0.26, m.z, 0.68 * k, 0.08, sprite.WHITE, [
        ...(k > 0.4 ? T.green : T.red),
        1,
      ]);
    }
  }
}

export function drawShots(r, state) {
  for (const s of state.shots ?? []) {
    const big = s.kind === 'catapult',
      size = big ? 0.28 : 0.12,
      y = TILE_TOP + 0.6 + (s.h ?? 0),
      spin = (s.x + s.z) * 4;
    r.shape('oct', s.x, y, s.z, size, size, size, spin, big ? T.stoneDark : T.stone, 1, spin * 0.7);
    // trag: dva bleda oblacica iza projektila
    const dx = (s.tx ?? s.x) - s.x,
      dz = (s.tz ?? s.z) - s.z,
      d = Math.hypot(dx, dz) || 1;
    for (let i = 1; i <= 2; i++) {
      const b = size * (1 - i * 0.25);
      r.shape(
        'ball',
        s.x - (dx / d) * i * size * 1.2,
        y + size * 0.5 - b / 2,
        s.z - (dz / d) * i * size * 1.2,
        b,
        b,
        b,
        0,
        [0.9, 0.88, 0.82],
        0.35 - i * 0.12,
      );
    }
    r.blob(s.x, s.z, size * 0.8, 0.25, TILE_TOP + 0.01);
  }
}
