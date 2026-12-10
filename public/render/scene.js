// Stanje -> instance za renderer. Samo CITA podatke (mreza, kasnije partija), nikad ih ne menja.
import { WELL, GATE, ROCK, cellsOf, flowField, pathFrom, xy } from '../logic/grid.js';
import { hex } from './gl.js';

const C = {
  soil: hex('#6b4a2f'),
  grassA: hex('#6fae55'),
  grassB: hex('#66a44e'),
  path: hex('#d9c28a'),
  rock: hex('#8a8f98'),
  stone: hex('#b9b2a4'),
  water: hex('#4aa3df'),
  wood: hex('#7a5232'),
  roof: hex('#b8483a'),
  gate: hex('#9b8f7d'),
  leaf: hex('#3f8a4a'),
};
export const TILE_TOP = 0.12;

// Deterministicki "slucaj" po polju (dekor ne treperi izmedju frejmova).
const hash = (a, b) => {
  let n = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

// Polja kojima trenutno idu cudovista od kapija (svetlija staza): igraci vide svoj lavirint.
export function pathCells(g, field = flowField(g)) {
  const on = new Set();
  for (const gi of cellsOf(g, GATE)) {
    const { x, y } = xy(g, gi);
    for (const p of pathFrom(g, field, x, y)) on.add(p.y * g.w + p.x);
  }
  return on;
}

// Teren: tlo ispod mape, polja (razmak izmedju njih je mreza), stene, drvece oko ivice.
export function drawTerrain(r, g, path) {
  r.shape('box', g.w / 2, -0.6, g.h / 2, g.w + 1.6, 0.6, g.h + 1.6, 0, C.soil);
  r.shape('box', g.w / 2, -0.62, g.h / 2, g.w + 14, 0.6, g.h + 10, 0, hex('#4f8a42'));
  for (let y = 0; y < g.h; y++)
    for (let x = 0; x < g.w; x++) {
      const t = g.cells[y * g.w + x];
      if (t === WELL) continue;
      const col = path.has(y * g.w + x) || t === GATE ? C.path : (x + y) % 2 ? C.grassA : C.grassB;
      r.shape('box', x + 0.5, 0, y + 0.5, 0.94, TILE_TOP, 0.94, 0, col);
      if (t === ROCK) {
        const k = hash(x, y);
        r.shape('oct', x + 0.5, TILE_TOP - 0.1, y + 0.5, 0.95, 0.7 + k * 0.5, 0.9, k * 3, C.rock);
      }
    }
  // drvece van mape (okvir), ne zavisi od stanja
  for (let i = 0; i < 40; i++) {
    const side = i % 4,
      k = hash(i, 3),
      along = k * (side < 2 ? g.w : g.h);
    const x = side === 0 || side === 1 ? along : side === 2 ? -1.5 - hash(i, 5) * 2 : g.w + 1.5 + hash(i, 5) * 2;
    const z = side === 2 || side === 3 ? along : side === 0 ? -1.5 - hash(i, 6) * 2 : g.h + 1.5 + hash(i, 6) * 2;
    const s = 0.8 + hash(i, 9) * 0.6;
    r.shape('cyl', x, -0.1, z, 0.25 * s, 0.5 * s, 0.25 * s, 0, C.wood);
    r.shape('cone', x, 0.35 * s, z, 1.1 * s, 1.6 * s, 1.1 * s, k, C.leaf);
    r.blob(x, z, 0.7 * s, 0.25, -0.3);
  }
}

// Bunar: kameni prsten, voda (nivo pokazuje cistocu 0-1), drveni stubovi i krov.
export function drawWell(r, g, cleanness = 1, t = 0) {
  const cells = cellsOf(g, WELL).map(i => xy(g, i));
  const cx = cells.reduce((s, c) => s + c.x + 0.5, 0) / cells.length,
    cz = cells.reduce((s, c) => s + c.y + 0.5, 0) / cells.length;
  r.shape('box', cx, 0, cz, 3, TILE_TOP, 3, 0, C.path);
  r.shape('cyl', cx, 0, cz, 2.4, 0.8, 2.4, 0, C.stone);
  const muddy = [0.45, 0.35, 0.22];
  const w = C.water.map((v, k) => v * cleanness + muddy[k] * (1 - cleanness));
  r.shape('cyl', cx, 0.05, cz, 1.9, 0.78 + Math.sin(t * 2) * 0.015, 1.9, 0, w);
  for (const s of [-1, 1]) r.shape('box', cx + s * 1.05, 0.8, cz, 0.18, 1.5, 0.18, 0, C.wood);
  r.shape('box', cx, 2.2, cz, 2.4, 0.12, 0.14, 0, C.wood);
  r.shape('pyr', cx, 2.3, cz, 3.3, 0.9, 2.2, Math.PI / 4, C.roof);
  r.blob(cx, cz, 1.9, 0.3, TILE_TOP + 0.01);
  return { x: cx, z: cz };
}

// Kapije: dva stuba i greda, okrenute niz ivicu na kojoj su.
export function drawGates(r, g) {
  for (const gi of cellsOf(g, GATE)) {
    const { x, y } = xy(g, gi),
      alongX = y === 0 || y === g.h - 1;
    const ox = alongX ? 0 : x === 0 ? -0.4 : 0.4,
      oz = alongX ? (y === 0 ? -0.4 : 0.4) : 0;
    const px = x + 0.5 + ox,
      pz = y + 0.5 + oz;
    for (const s of [-0.55, 0.55])
      r.shape('box', px + (alongX ? s : 0), 0, pz + (alongX ? 0 : s), 0.25, 1.4, 0.25, 0, C.gate);
    r.shape('box', px, 1.4, pz, alongX ? 1.5 : 0.3, 0.25, alongX ? 0.3 : 1.5, 0, C.gate);
  }
}

// ---- partija: kule, cudovista, projektili, kursori, efekti ----
const T = {
  stone: hex('#a39e94'),
  stoneDark: hex('#7c776e'),
  wood: hex('#8a5a32'),
  leather: hex('#5a3a22'),
  ice: hex('#9fe3ff'),
  iceDeep: hex('#4aa8d8'),
  mud: hex('#7b5a3a'),
  quick: hex('#7fbf3f'),
  armor: hex('#6f7884'),
  armorTop: hex('#4c5560'),
  soot: hex('#4b3a63'),
  wing: hex('#2d2340'),
  white: [1, 1, 1],
  red: hex('#e2453c'),
  green: hex('#67d15a'),
  slowTint: hex('#8fd6ff'),
};
const mix = (a, b, k) => a.map((v, i) => v * (1 - k) + b[i] * k);

export function drawTowers(r, state, t, colors) {
  const top = TILE_TOP;
  for (const tw of state.towers) {
    const x = tw.x + 0.5,
      z = tw.y + 0.5,
      since = t - tw.fired,
      owner = state.players.get(tw.owner),
      band = owner ? hex(colors[owner.color % colors.length]) : T.stoneDark;
    r.blob(x, z, 0.5, 0.3, top + 0.01);
    if (tw.type === 'sling') {
      r.shape('hex', x, top, z, 0.8, 0.35, 0.8, 0, T.stone);
      r.shape('hex', x, top + 0.35, z, 0.82, 0.08, 0.82, 0, band);
      r.shape('box', x, top + 0.43, z, 0.14, 0.55, 0.14, tw.aim, T.wood);
      const kick = since < 0.15 ? 0.1 : 0;
      for (const s of [-1, 1]) {
        const ox = Math.cos(tw.aim) * 0.16 * s,
          oz = -Math.sin(tw.aim) * 0.16 * s;
        r.shape('box', x + ox, top + 0.95 - kick, z + oz, 0.09, 0.35, 0.09, tw.aim, T.wood);
      }
      r.shape('box', x, top + 1.08 - kick, z, 0.36, 0.06, 0.06, tw.aim, T.leather);
    } else if (tw.type === 'catapult') {
      r.shape('box', x, top, z, 0.85, 0.3, 0.85, tw.aim, T.wood);
      r.shape('box', x, top + 0.3, z, 0.87, 0.07, 0.87, tw.aim, band);
      const lift = since < 0.4 ? 0.45 : 0;
      const ax = Math.sin(tw.aim) * (0.2 - lift),
        az = Math.cos(tw.aim) * (0.2 - lift);
      r.shape('box', x - ax, top + 0.37, z - az, 0.14, 0.6 + lift, 0.14, tw.aim, T.leather);
      r.shape('cyl', x - ax * 1.6, top + 0.9 + lift, z - az * 1.6, 0.3, 0.16, 0.3, 0, T.leather);
      if (since > 0.6) r.shape('oct', x - ax * 1.6, top + 0.98 + lift, z - az * 1.6, 0.22, 0.22, 0.22, 0, T.stoneDark);
    } else {
      r.shape('cyl', x, top, z, 0.85, 0.25, 0.85, 0, T.stone);
      r.shape('cyl', x, top + 0.25, z, 0.87, 0.07, 0.87, 0, band);
      r.shape('cyl', x, top + 0.32, z, 0.62, 0.12, 0.62, 0, T.iceDeep);
      const pulse = since < 0.3 ? 1 + (0.3 - since) : 1;
      r.shape(
        'oct',
        x,
        top + 0.45 + Math.sin(t * 2 + tw.id) * 0.05,
        z,
        0.35 * pulse,
        0.7 * pulse,
        0.35 * pulse,
        t,
        T.ice,
      );
    }
  }
}

export function drawMobs(r, state, t, sprite) {
  for (const m of state.mobs) {
    const slowed = t < m.slowUntil ? 0.45 : 0,
      size = { mud: 0.75, quick: 0.55, armor: 0.95, soot: 0.65 }[m.type],
      hop = Math.abs(Math.sin(t * 8 + m.id)) * 0.08;
    let y = TILE_TOP,
      top;
    r.blob(m.x, m.z, size * 0.55, m.fly ? 0.18 : 0.35, TILE_TOP + 0.01);
    const face = Math.atan2(state.well.x - m.x, state.well.z - m.z);
    if (m.type === 'mud') {
      r.shape('oct', m.x, y + hop, m.z, size, size * 0.8, size, t * 0.5 + m.id, mix(T.mud, T.slowTint, slowed));
      top = y + hop + size * 0.8;
    } else if (m.type === 'quick') {
      r.shape('pyr', m.x, y + hop, m.z, size, size * 1.3, size, t * 6 + m.id, mix(T.quick, T.slowTint, slowed));
      top = y + hop + size * 1.3;
    } else if (m.type === 'armor') {
      r.shape('box', m.x, y, m.z, size, size * 0.7, size, face, mix(T.armor, T.slowTint, slowed));
      r.shape('box', m.x, y + size * 0.7, m.z, size * 0.8, size * 0.18, size * 0.8, face, T.armorTop);
      top = y + size * 0.9;
    } else {
      y = 1.1 + Math.sin(t * 3 + m.id) * 0.12;
      r.shape('oct', m.x, y, m.z, size, size, size, t + m.id, mix(T.soot, T.slowTint, slowed));
      const flap = Math.sin(t * 14 + m.id) * 0.25;
      for (const s of [-1, 1])
        r.shape(
          'box',
          m.x + Math.cos(face) * 0.4 * s,
          y + 0.45 + flap,
          m.z - Math.sin(face) * 0.4 * s,
          0.35,
          0.05,
          0.2,
          face,
          T.wing,
        );
      top = y + size;
    }
    // oci gledaju ka bunaru
    for (const s of [-1, 1]) {
      const ex = m.x + Math.sin(face) * size * 0.42 + Math.cos(face) * 0.1 * s,
        ez = m.z + Math.cos(face) * size * 0.42 - Math.sin(face) * 0.1 * s;
      r.shape('box', ex, top - size * 0.45, ez, 0.08, 0.1, 0.08, face, T.white);
    }
    if (m.hp < m.maxHp) {
      const k = Math.max(0, m.hp / m.maxHp);
      r.sprite(m.x, top + 0.25, m.z, 0.7, 0.1, sprite.WHITE, [0.15, 0.1, 0.12, 1]);
      r.sprite(m.x - 0.35 * (1 - k) * 0.999, top + 0.26, m.z, 0.68 * k, 0.08, sprite.WHITE, [
        ...(k > 0.4 ? T.green : T.red),
        1,
      ]);
    }
  }
}

export function drawShots(r, state) {
  for (const s of state.shots) {
    const big = s.kind === 'catapult',
      size = big ? 0.28 : 0.12;
    r.shape('oct', s.x, TILE_TOP + 0.6 + s.h, s.z, size, size, size, s.x * 3, big ? T.stoneDark : T.stone);
    r.blob(s.x, s.z, size * 0.8, 0.25, TILE_TOP + 0.01);
  }
}

// Kursor: okvir u boji igraca, cuvar stoji na polju; na kuli pokazuje domet.
export function drawCursors(r, state, t, colors, sprite, rangeOf) {
  let k = 0;
  for (const p of state.players.values()) {
    const c = hex(colors[p.color % colors.length]),
      x = p.x + 0.5,
      z = p.y + 0.5,
      y = TILE_TOP + 0.02,
      s = 0.5 + Math.sin(t * 5) * 0.02;
    r.shape('box', x, y, z - s, 1.0, 0.06, 0.08, 0, c);
    r.shape('box', x, y, z + s, 1.0, 0.06, 0.08, 0, c);
    r.shape('box', x - s, y, z, 0.08, 0.06, 1.0, 0, c);
    r.shape('box', x + s, y, z, 0.08, 0.06, 1.0, 0, c);
    const range = rangeOf(p);
    if (range) r.ring(x, z, range, c, 0.7, TILE_TOP + 0.02);
    const bob = Math.abs(Math.sin(t * 3 + k)) * 0.08,
      onTower = state.towers.some(tw => tw.x === p.x && tw.y === p.y);
    r.blob(x, z, 0.32, 0.35, TILE_TOP + 0.015);
    r.sprite(x, (onTower ? 1.3 : TILE_TOP) + bob, z, 0.9, 1.125, sprite.charRect(p.ch));
    k++;
  }
}
