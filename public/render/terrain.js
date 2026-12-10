// Teren po temi: polja, voda, drvece, litice, stene, dekor oko mape, bunar i kapije. Samo CITA mrezu.
// Mreza zna samo za stenu; `rows` (ASCII mape) kaze sta je ta stena na crtezu: '~' voda, 't' drvo, '^' litica.
import { WELL, GATE, ROCK, FREE, cellsOf, xy } from '../logic/grid.js';
import { THEMES } from './themes.js';
import { pose, part, hash, mix, shade } from './rig.js';

export const TILE_TOP = 0.12;
const now = () => (globalThis.performance?.now() ?? 0) / 1000;
const WHITE = [1, 1, 1];

// ---- dekor (svaki crta oko tacke x,z na visini y; s = velicina, k = slucaj 0-1 za varijacije)

function pine(r, x, y, z, s, th, k, t) {
  pose(r, x, y, z, k * 6);
  part('cyl', 0, 0, 0, 0.18 * s, 0.4 * s, 0.18 * s, th.trunk);
  const sway = Math.sin(t * 1.1 + k * 20) * 0.03;
  for (let i = 0; i < 3; i++) {
    const w = (0.95 - i * 0.22) * s,
      col = i % 2 ? th.leaf2 : th.leaf;
    part('cone', 0, (0.3 + i * 0.36) * s, 0, w, 0.62 * s, w, col, 1, 0, sway * i, 0, i * 0.4);
    if (th.snow) part('cone', 0, (0.62 + i * 0.36) * s, 0, w * 0.45, 0.3 * s, w * 0.45, th.snow, 1, 0, sway * i);
  }
}

function round(r, x, y, z, s, th, k, t) {
  pose(r, x, y, z, k * 6);
  part('cyl', 0, 0, 0, 0.2 * s, 0.55 * s, 0.2 * s, th.trunk);
  const sway = Math.sin(t * 0.9 + k * 20) * 0.025;
  part('ball', 0, 0.42 * s, 0, 0.95 * s, 0.85 * s, 0.95 * s, th.leaf, 1, sway, sway);
  part('ball', 0.18 * s, 0.75 * s, 0.1 * s, 0.55 * s, 0.5 * s, 0.55 * s, th.leaf2, 1, sway, sway);
  if (k > 0.6) part('ball', -0.25 * s, 0.6 * s, 0.25 * s, 0.12 * s, 0.12 * s, 0.12 * s, [0.85, 0.25, 0.2]);
}

function willow(r, x, y, z, s, th, k, t) {
  pose(r, x, y, z, k * 6);
  part('cyl', 0, 0, 0, 0.22 * s, 0.7 * s, 0.22 * s, th.trunk, 1, 0, (k - 0.5) * 0.3);
  const sway = Math.sin(t * 0.8 + k * 20) * 0.04;
  part('dome', 0, 0.55 * s, 0, 1.1 * s, 0.6 * s, 1.1 * s, th.leaf, 1, sway, sway);
  // grane koje vise: tanke kupe okrenute nadole oko krosnje
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + k;
    part(
      'box',
      Math.cos(a) * 0.42 * s,
      0.18 * s,
      Math.sin(a) * 0.42 * s,
      0.08 * s,
      0.45 * s,
      0.08 * s,
      th.leaf2,
      1,
      sway,
    );
  }
}

function dead(r, x, y, z, s, th, k) {
  pose(r, x, y, z, k * 6);
  const wood = shade(th.trunk, 0.8);
  part('cyl', 0, 0, 0, 0.16 * s, 0.9 * s, 0.16 * s, wood, 1, 0, (k - 0.5) * 0.2);
  part('box', 0, 0.55 * s, 0, 0.07 * s, 0.4 * s, 0.07 * s, wood, 1, 0, -0.8);
  part('box', 0, 0.7 * s, 0, 0.06 * s, 0.32 * s, 0.06 * s, wood, 1, 0, 0.9);
}

function bush(r, x, y, z, s, th, k) {
  pose(r, x, y, z, k * 6);
  part('ball', 0, -0.05 * s, 0, 0.6 * s, 0.45 * s, 0.6 * s, th.leaf2);
  part('ball', 0.22 * s, -0.05 * s, 0.1 * s, 0.4 * s, 0.35 * s, 0.4 * s, th.leaf);
  if (th.flowers.length && k > 0.5)
    part(
      'ball',
      -0.1 * s,
      0.3 * s,
      0.15 * s,
      0.1 * s,
      0.1 * s,
      0.1 * s,
      th.flowers[Math.floor(k * 97) % th.flowers.length],
    );
}

function boulder(r, x, y, z, s, th, k) {
  pose(r, x, y, z, k * 6);
  part('oct', 0, -0.15 * s, 0, 0.9 * s, 0.75 * s, 0.8 * s, th.rock, 1, 0, 0, 0, k);
  part('oct', 0.35 * s, -0.1 * s, 0.2 * s, 0.45 * s, 0.4 * s, 0.4 * s, th.rockDark, 1, 0, 0, 0, k * 2);
  if (th.snow) part('dome', 0, 0.38 * s, 0, 0.45 * s, 0.12 * s, 0.4 * s, th.snow);
  else if (th.moss) part('dome', -0.05 * s, 0.32 * s, 0, 0.45 * s, 0.1 * s, 0.4 * s, th.moss);
}

function peak(r, x, y, z, s, th, k) {
  pose(r, x, y, z, k * 6);
  part('pyr', 0, -0.2, 0, 2.2 * s, 2.6 * s, 2.2 * s, th.cliff);
  part('pyr', 0.6 * s, -0.2, 0.4 * s, 1.4 * s, 1.7 * s, 1.4 * s, th.rockDark, 1, 0, 0, 0, 0.5);
  const snow = th.snow ?? WHITE;
  part('pyr', 0, 1.47 * s - 0.2, 0, 0.78 * s, 0.93 * s, 0.78 * s, snow);
  part('pyr', 0.6 * s, 1.05 * s - 0.2, 0.4 * s, 0.53 * s, 0.65 * s, 0.53 * s, snow, 1, 0, 0, 0, 0.5);
}

function reeds(r, x, y, z, s, th, k, t) {
  pose(r, x, y, z, k * 6);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.9 + k * 5,
      h = (0.5 + hash(i, Math.floor(k * 1e4)) * 0.35) * s,
      sway = Math.sin(t * 1.6 + k * 10 + i) * 0.07;
    const ox = Math.cos(a) * 0.12 * s,
      oz = Math.sin(a) * 0.12 * s;
    part('box', ox, 0, oz, 0.035 * s, h, 0.035 * s, th.tuft, 1, sway * 0.5, sway);
    if (i % 2 === 0)
      part(
        'cyl',
        ox - Math.sin(sway) * h,
        h * 0.92,
        oz,
        0.07 * s,
        0.16 * s,
        0.07 * s,
        [0.42, 0.27, 0.15],
        1,
        sway * 0.5,
        sway,
      );
  }
}

function pool(r, x, y, z, s, th, k, t) {
  pose(r, x, y, z, k * 6);
  part('cyl', 0, -0.03, 0, 1.6 * s, 0.05, 1.1 * s, mix(th.waterDeep, th.foam, 0.1 + Math.sin(t + k * 9) * 0.05));
  part('cyl', 0.3 * s, 0.025, 0.1 * s, 0.38 * s, 0.02, 0.38 * s, [0.36, 0.6, 0.3]);
}

function mushroom(r, x, y, z, s, th, k) {
  pose(r, x, y, z, k * 6);
  for (let i = 0; i < 2; i++) {
    const ox = i * 0.2 * s,
      m = i ? 0.6 : 1;
    part('cyl', ox, 0, i * 0.1 * s, 0.1 * s * m, 0.22 * s * m, 0.1 * s * m, [0.95, 0.92, 0.84]);
    part('dome', ox, 0.2 * s * m, i * 0.1 * s, 0.32 * s * m, 0.18 * s * m, 0.32 * s * m, [0.85, 0.22, 0.18]);
    part('ball', ox + 0.06 * s * m, 0.31 * s * m, i * 0.1 * s, 0.06 * s * m, 0.05 * s * m, 0.06 * s * m, WHITE);
  }
}

function flowers(r, x, y, z, s, th, k, t) {
  pose(r, x, y, z, k * 6);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + k * 7,
      d = (0.1 + (i % 3) * 0.15) * s,
      sway = Math.sin(t * 2 + i + k * 10) * 0.08;
    const ox = Math.cos(a) * d,
      oz = Math.sin(a) * d;
    part('box', ox, 0, oz, 0.025, 0.16 * s, 0.025, th.tuft, 1, 0, sway);
    part(
      'ball',
      ox - sway * 0.16 * s,
      0.15 * s,
      oz,
      0.09 * s,
      0.07 * s,
      0.09 * s,
      th.flowers[(i + Math.floor(k * 13)) % th.flowers.length],
    );
  }
}

const DECOR = { pine, round, willow, dead, bush, boulder, peak, reed: reeds, pool, mushroom, flowers };
// Visoki dekor ne ide ispred mape (blizu kamere), da ne zaklanja donje redove.
const TALL = new Set(['pine', 'round', 'willow', 'dead', 'peak']);

// Prsten dekora oko mape: racuna se jednom po (mapa, tema), crta svaki frejm.
const ringCache = new Map();
function ringItems(g, th) {
  const key = `${g.w}x${g.h}:${th.id}:${g.cells.length}`;
  if (ringCache.has(key)) return ringCache.get(key);
  const gates = cellsOf(g, GATE).map(i => xy(g, i)),
    kinds = th.ring.kinds,
    items = [];
  for (let i = 0, tries = 0; items.length < th.ring.count && tries < th.ring.count * 20; tries++, i++) {
    const side = i % 4,
      k = hash(i, 3 + th.id.length),
      far = hash(i, 5);
    const x = side < 2 ? -3 + k * (g.w + 6) : side === 2 ? -1 - far * 4.5 : g.w + 1 + far * 4.5;
    const z = side >= 2 ? -2 + k * (g.h + 4) : side === 0 ? -1 - far * 4 : g.h + 1 + far * 1.6;
    let kind = kinds[Math.floor(hash(i, 11) * kinds.length)];
    if (side === 1 && TALL.has(kind)) kind = kind === 'peak' ? 'boulder' : 'bush';
    if (gates.some(gt => Math.hypot(gt.x + 0.5 - x, gt.y + 0.5 - z) < 1.8)) continue;
    if (items.some(o => Math.hypot(o.x - x, o.z - z) < (kind === 'peak' ? 2.2 : 0.8))) continue;
    items.push({ kind, x, z, s: kind === 'peak' ? 0.8 + far * 0.6 : 0.8 + hash(i, 9) * 0.6, k: hash(i, 13) });
  }
  ringCache.set(key, items);
  return items;
}

// ---- polja

function waterTile(r, x, y, th, t, k, rowsAt) {
  const cx = x + 0.5,
    cz = y + 0.5,
    wave = Math.sin(t * 1.4 + x * 0.9 + y * 1.3) * 0.5 + 0.5;
  r.shape('box', cx, 0, cz, 1, 0.045 + wave * 0.01, 1, 0, mix(th.waterDeep, th.water, 0.55 + wave * 0.3));
  // svetlucanje: kratki beli odsjaj koji putuje preko vode
  const glint = Math.sin(t * 0.7 + k * 30);
  if (glint > 0.85)
    r.shape(
      'box',
      cx + (k - 0.5) * 0.5,
      0.055,
      cz + (hash(x, y + 9) - 0.5) * 0.5,
      0.18,
      0.01,
      0.05,
      0,
      th.foam,
      0.8,
      0,
      0,
      1,
    );
  if (th.lily && k < 0.35) {
    const a = k * 40 + Math.sin(t * 0.4 + k * 9) * 0.2;
    r.shape('cyl', cx + (k - 0.17) * 1.4, 0.05, cz + (hash(y, x) - 0.5) * 0.5, 0.36, 0.025, 0.36, a, [0.36, 0.62, 0.3]);
    if (k < 0.12)
      r.shape(
        'ball',
        cx + (k - 0.17) * 1.4,
        0.07,
        cz + (hash(y, x) - 0.5) * 0.5,
        0.11,
        0.08,
        0.11,
        0,
        [0.96, 0.7, 0.82],
      );
  }
  // trska uz obalu (polje vode pored kopna)
  if (th.reeds && k > 0.55) {
    const land = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].find(([dx, dy]) => rowsAt(x + dx, y + dy) !== '~');
    if (land) reeds(r, cx + land[0] * 0.33, 0.04, cz + land[1] * 0.33, 0.9, th, k, t);
  }
}

function treeTile(r, cx, cz, th, k, t) {
  const style = th.tree === 'mixed' ? (k < 0.5 ? 'pine' : 'round') : th.tree;
  const s = 0.75 + k * 0.25;
  DECOR[style](r, cx + (k - 0.5) * 0.15, TILE_TOP, cz, s, th, k, t);
  if (th.mushrooms && k > 0.6) mushroom(r, cx + 0.3, TILE_TOP, cz + 0.28, 0.7, th, k);
}

function cliffTile(r, cx, cz, th, k) {
  // litica kao visoravan: susedna polja se spajaju u zid, sloj tamnijeg kamena, kapa (sneg/mahovina) i poneki vrh
  const h = 0.7 + k * 0.35,
    cap = th.snow ?? th.moss ?? shade(th.cliff, 1.12);
  r.shape('box', cx, 0, cz, 1, h, 1, 0, th.cliff);
  r.shape('box', cx, h * 0.4, cz, 1.02, 0.07, 1.02, 0, th.rockDark);
  r.shape('box', cx, h, cz, 0.92, 0.05, 0.92, 0, cap);
  if (k > 0.5) {
    pose(r, cx + (k - 0.75) * 0.5, h, cz + (hash(cz, cx) - 0.5) * 0.3, k * 9);
    part('pyr', 0, 0, 0, 0.6, 0.35 + k * 0.4, 0.6, shade(th.cliff, 1.05));
    if (th.snow) part('pyr', 0, (0.35 + k * 0.4) * 0.55, 0, 0.27, (0.35 + k * 0.4) * 0.45, 0.27, th.snow);
  }
}

function rockTile(r, cx, cz, th, k) {
  pose(r, cx, TILE_TOP - 0.08, cz, k * 3);
  part('oct', 0, 0, 0, 0.9, 0.62 + k * 0.4, 0.82, th.rock);
  part('oct', 0.28, 0, 0.25, 0.4, 0.32, 0.36, th.rockDark, 1, 0, 0, 0, 0.7);
  if (k > 0.5) part('oct', -0.3, 0, 0.28, 0.3, 0.24, 0.28, shade(th.rock, 1.1), 1, 0, 0, 0, 1.4);
  const top = 0.62 + k * 0.4;
  if (th.snow) part('pyr', 0, top * 0.62, 0, 0.5, top * 0.38, 0.47, th.snow);
  else if (th.moss) part('dome', 0, top * 0.45, 0, 0.6, 0.18, 0.55, th.moss);
}

function grassDecor(r, x, y, th, k, t) {
  const cx = x + 0.5,
    cz = y + 0.5;
  if (k < th.tufts) {
    // vlati trave u uglu polja (ne smetaju kulama ni cudovistima)
    const ox = (hash(x, y + 3) > 0.5 ? 0.3 : -0.3) + (k - 0.15) * 0.1,
      oz = hash(y, x + 5) > 0.5 ? 0.3 : -0.3,
      sway = Math.sin(t * 1.8 + x * 0.7 + y * 0.4) * 0.12;
    for (let i = -1; i <= 1; i++)
      r.shape(
        'pyr',
        cx + ox + i * 0.05,
        TILE_TOP,
        cz + oz,
        0.05,
        0.16 + (i === 0) * 0.06,
        0.05,
        i,
        th.tuft,
        1,
        0,
        sway + i * 0.35,
      );
  } else if (k > 1 - th.flowerRate) {
    const c = th.flowers[Math.floor(hash(x + 7, y) * th.flowers.length)];
    const ox = (hash(x, y + 1) - 0.5) * 0.6,
      oz = (hash(y, x + 1) - 0.5) * 0.6;
    r.shape('box', cx + ox, TILE_TOP, cz + oz, 0.02, 0.12, 0.02, 0, th.tuft);
    r.shape('ball', cx + ox, TILE_TOP + 0.1, cz + oz, 0.09, 0.06, 0.09, 0, c);
  }
}

// Teren: tlo ispod mape, polja (razmak izmedju njih je mreza), voda/drvece/litice/stene, dekor oko ivice.
// theme: iz THEMES; rows: ASCII redovi mape (bez njih je svaka stena kamen); t: vreme za animaciju (s).
export function drawTerrain(r, g, path, { theme = THEMES.dolina, rows = null, t = now() } = {}) {
  const th = theme;
  r.setLook?.(th.look, g);
  r.shape('box', g.w / 2, -0.6, g.h / 2, g.w + 1.6, 0.6, g.h + 1.6, 0, th.soil);
  r.shape('box', g.w / 2, -0.9, g.h / 2, g.w + 1.7, 0.5, g.h + 1.7, 0, th.soilDark);
  r.shape('box', g.w / 2, -0.62, g.h / 2, g.w + 60, 0.6, g.h + 40, 0, th.outer);
  const rowsAt = (x, y) => (x < 0 || y < 0 || x >= g.w || y >= g.h ? '.' : (rows?.[y]?.[x] ?? '.'));
  for (let y = 0; y < g.h; y++)
    for (let x = 0; x < g.w; x++) {
      const i = y * g.w + x,
        type = g.cells[i],
        k = hash(x, y),
        cx = x + 0.5,
        cz = y + 0.5;
      if (type === WELL) continue;
      const ch = type === ROCK ? rowsAt(x, y) : '.';
      if (ch === '~') {
        waterTile(r, x, y, th, t, k, rowsAt);
        continue;
      }
      if (ch === '^') {
        cliffTile(r, cx, cz, th, k);
        continue;
      }
      const onPath = path.has(i) || type === GATE,
        base = onPath ? th.path : (x + y) % 2 ? th.grassA : th.grassB;
      r.shape('box', cx, 0, cz, 0.94, TILE_TOP, 0.94, 0, shade(base, 0.97 + hash(y, x) * 0.06));
      if (ch === 't') treeTile(r, cx, cz, th, k, t);
      else if (type === ROCK) rockTile(r, cx, cz, th, k);
      else if (type === FREE && !onPath) grassDecor(r, x, y, th, k, t);
    }
  for (const o of ringItems(g, th)) {
    DECOR[o.kind](r, o.x, -0.02, o.z, o.s, th, o.k, t);
    if (o.kind !== 'pool' && o.kind !== 'flowers') r.blob(o.x, o.z, 0.6 * o.s, 0.22, -0.01);
  }
}

// Bunar: kameni prsten, voda sa talasicima (mutnija kad je cistoca niska), drveni stubovi, vitlo i krov.
export function drawWell(r, g, cleanness = 1, t = 0, theme = THEMES.dolina) {
  const th = theme,
    c = Math.max(0, Math.min(1, cleanness)),
    cells = cellsOf(g, WELL).map(i => xy(g, i));
  const cx = cells.reduce((s, p) => s + p.x + 0.5, 0) / cells.length,
    cz = cells.reduce((s, p) => s + p.y + 0.5, 0) / cells.length;
  r.shape('box', cx, 0, cz, 3, TILE_TOP, 3, 0, th.path);
  // kamenje oko podnozja
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    r.shape('oct', cx + Math.cos(a) * 1.32, TILE_TOP - 0.04, cz + Math.sin(a) * 1.32, 0.3, 0.2, 0.25, a, th.rockDark);
  }
  r.shape('cyl', cx, TILE_TOP, cz, 2.4, 0.56, 2.4, 0, th.stone);
  // obod od kamenih blokova naizmenicne boje
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    r.shape(
      'box',
      cx + Math.cos(a) * 1.08,
      0.68,
      cz + Math.sin(a) * 1.08,
      0.5,
      0.14,
      0.3,
      Math.PI / 2 - a,
      shade(th.stone, i % 2 ? 0.88 : 1.04),
    );
  }
  const muddy = [0.42, 0.33, 0.2],
    water = mix(muddy, th.water, c),
    level = 0.72 + Math.sin(t * 2) * 0.012;
  r.shape('cyl', cx, 0.1, cz, 1.9, level - 0.1, 1.9, 0, water);
  // talasici: prstenovi koji se sire od sredine; mutna voda je tromija
  for (let i = 0; i < 3; i++) {
    const k = (t * (0.25 + 0.25 * c) + i / 3) % 1;
    r.ring(cx, cz, 0.15 + k * 0.8, mix(muddy, th.foam, c * 0.8 + 0.2), (1 - k) * 0.55, level + 0.01);
  }
  r.shape('cyl', cx + 0.35, level, cz - 0.3, 0.3, 0.01, 0.12, t * 0.3, th.foam, 0.5 + 0.3 * c, 0, 0, 0.8);
  // prljavstina: grudvice blata plutaju i mehurici pucaju
  const muck = Math.round((1 - c) * 7);
  for (let i = 0; i < muck; i++) {
    const a = i * 2.4 + t * 0.15,
      d = 0.25 + (i % 3) * 0.2;
    r.shape('dome', cx + Math.cos(a) * d, level - 0.02, cz + Math.sin(a) * d, 0.2, 0.07, 0.16, a, [0.3, 0.22, 0.12]);
    const b = (t * 0.8 + i * 0.37) % 1;
    if (b < 0.6)
      r.shape(
        'ball',
        cx + Math.cos(a + 1) * d * 0.8,
        level - 0.02,
        cz + Math.sin(a + 1) * d * 0.8,
        0.06 + b * 0.1,
        0.06 + b * 0.1,
        0.06 + b * 0.1,
        0,
        [0.5, 0.4, 0.25],
        0.8 - b,
      );
  }
  for (const s of [-1, 1]) r.shape('box', cx + s * 1.05, 0.8, cz, 0.18, 1.5, 0.18, 0, th.trunk);
  // vitlo sa uzetom i vedrom (vedro se lagano njise)
  r.shape('cyl', cx + 0.96, 1.55, cz, 0.16, 1.92, 0.16, 0, th.trunk, 1, 0, Math.PI / 2);
  r.shape('box', cx + 1.05, 1.45, cz + 0.05, 0.05, 0.25, 0.05, 0, th.trunk, 1, 0, 0);
  const swing = Math.sin(t * 1.3) * 0.08;
  r.shape('box', cx, 1.1, cz, 0.03, 0.45, 0.03, 0, [0.75, 0.65, 0.45], 1, swing);
  r.shape('cyl', cx, 0.98 - swing * 0.1, cz + swing * 0.3, 0.26, 0.2, 0.26, 0, shade(th.trunk, 1.15));
  r.shape('cyl', cx, 1.15 - swing * 0.1, cz + swing * 0.3, 0.28, 0.03, 0.28, 0, [0.4, 0.4, 0.45]);
  r.shape('box', cx, 2.2, cz, 2.4, 0.12, 0.14, 0, th.trunk);
  r.shape('pyr', cx, 2.3, cz, 3.3, 0.9, 2.2, Math.PI / 4, th.roof);
  r.shape('box', cx, 3.05, cz, 0.16, 0.16, 0.16, Math.PI / 4, shade(th.roof, 0.7));
  r.blob(cx, cz, 1.9, 0.3, TILE_TOP + 0.01);
  return { x: cx, z: cz };
}

// Kapije: dva stuba, greda, fenjeri i treperavi portal izmedju stubova (odatle dolaze cudovista).
export function drawGates(r, g, theme = THEMES.dolina, t = now()) {
  const th = theme;
  for (const gi of cellsOf(g, GATE)) {
    const { x, y } = xy(g, gi),
      alongX = y === 0 || y === g.h - 1;
    const ox = alongX ? 0 : x === 0 ? -0.4 : 0.4,
      oz = alongX ? (y === 0 ? -0.4 : 0.4) : 0;
    pose(r, x + 0.5 + ox, TILE_TOP, y + 0.5 + oz, alongX ? 0 : Math.PI / 2);
    for (const s of [-0.58, 0.58]) {
      part('box', s, -0.12, 0, 0.32, 0.22, 0.32, th.gateTop);
      part('box', s, 0, 0, 0.24, 1.35, 0.24, th.gate);
      part('box', s, 1.35, 0, 0.3, 0.1, 0.3, th.gateTop);
      const flick = 0.8 + Math.sin(t * 9 + s * 5 + gi) * 0.1 + Math.sin(t * 23 + gi) * 0.05;
      part('oct', s, 1.62, 0, 0.14 * flick, 0.2 * flick, 0.14 * flick, [1, 0.8, 0.35], 1, 0, 0, 1);
    }
    part('box', 0, 1.35, 0, 1.55, 0.24, 0.32, th.gateTop);
    part('wedge', 0, 1.59, 0, 1.3, 0.2, 0.3, th.gate, 1, 0, 0, 0, 0);
    // portal: providna ploca koja dise i mali vrtlog u sredini
    const p = 0.5 + Math.sin(t * 2.2 + gi) * 0.1;
    part('box', 0, 0.02, 0, 0.92, 1.3, 0.05, th.portal, 0.25 + p * 0.25, 0, 0, 0.7);
    for (let i = 0; i < 3; i++) {
      const a = t * 2.5 + (i / 3) * Math.PI * 2;
      part(
        'oct',
        Math.cos(a) * 0.28,
        0.55 + Math.sin(a) * 0.35,
        0,
        0.1,
        0.1,
        0.1,
        shade(th.portal, 1.4),
        0.8,
        0,
        0,
        1,
        a,
      );
    }
  }
}
