// Voxel teren mape: stubovi polja sa visinama (vise tonova po polju, slojevi na liticama, tamnije pri dnu
// litice), voda koja se talasa, voxel drvece, kuce, rusevine, most, bunar i tezga. Samo CITA mapu.
// Brzina: sve sto miruje racuna se jednom u komade 16x16 polja i salje GPU-u jednom (staticLayer); svaki frejm
// se samo ukljuce komadi koje kamera vidi i dodaju animirani delovi (voda, bunar) za te komade.
import { decodeTerrain, CODE, HEIGHT_STEP } from '../world/format.js';
import { terrainTheme } from './terrain-themes.js';
import { groundRect } from './camera.js';

export const CHUNK = 16;
const STRIDE = 14;
const BOTTOM = -1.6; // dno "ostrva" (vidi se kod arena i ivice mape)
const CAP = 0.14; // debljina gornjeg sloja polja (trava/kamen), ispod je zemlja

const C = CODE;
const WATERY = new Set([C['~'], C.s, C.b]);

// Deterministicki slucaj po polju (bez treperenja izmedju frejmova i izmedju gradnji).
export function hash(a, b, s = 0) {
  let n = Math.imul(a + 1 + s * 977, 374761393) ^ Math.imul(b + 7, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
const shade = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// Visina vrha polja u svetu: voda ima dno ispod nivoa (plicak plice od dubine).
function topOf(kind, level, i) {
  const y = level[i] * HEIGHT_STEP;
  if (kind[i] === C['~'] || kind[i] === C.b) return y - 0.42;
  if (kind[i] === C.s) return y - 0.16;
  return y;
}
export const waterLevel = (level, i) => level[i] * HEIGHT_STEP - 0.07;

// Tema po polju: oblasti i arene (prva koja sadrzi polje), inace 'dolina'.
function themeGrid(map, w, h) {
  const areas = [...(map.regions ?? []), ...(map.arenas ?? [])],
    ids = new Uint8Array(w * h),
    themes = [terrainTheme('dolina'), ...areas.map(a => terrainTheme(a.theme))];
  areas.forEach((a, k) => {
    const [rx, rz, rw, rh] = a.rect;
    for (let z = Math.max(0, rz); z < Math.min(h, rz + rh); z++)
      for (let x = Math.max(0, rx); x < Math.min(w, rx + rw); x++) ids[z * w + x] ||= k + 1;
  });
  return { ids, themes };
}

// Gradi staticne instance (box) po komadima. CISTO (bez GL-a): testira se u node-u.
// Vraca { w, h, cw, ch, chunks: [{ x0, z0, data: Float32Array, n, water: Int32Array }], kind, level, themeAt }.
export function buildTerrain(map) {
  const { w, h, kind, level } = decodeTerrain(map);
  const { ids, themes } = themeGrid(map, w, h);
  const th = i => themes[ids[i]];
  const at = (x, z) => (x < 0 || z < 0 || x >= w || z >= h ? -1 : z * w + x);
  const isVoid = i => i < 0 || kind[i] === C._;
  // Stena raste ka sredini svoje gomile (udaljenost od ivice), pa planine imaju vrhove; samo izgled, jer se
  // po steni ne hoda (nav.height je ne koristi).
  const rockUp = new Float32Array(w * h);
  {
    const depth = new Uint8Array(w * h).fill(255),
      queue = [];
    for (let i = 0; i < w * h; i++) if (kind[i] !== C['#']) ((depth[i] = 0), queue.push(i));
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q],
        x = i % w,
        z = (i - x) / w;
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const j = at(x + dx, z + dz);
        if (j >= 0 && depth[j] === 255) ((depth[j] = depth[i] + 1), queue.push(j));
      }
    }
    for (let i = 0; i < w * h; i++)
      if (kind[i] === C['#'] && depth[i] > 1) rockUp[i] = Math.min(depth[i] - 1, 5) * 0.4 + hash(i, 3, 5) * 0.2;
  }
  const top = i => topOf(kind, level, i) + rockUp[i];

  // Boje tla se mesaju sa susednim oblastima (uzorci do 6 polja okolo), pa granica tema nije ostra linija.
  function blender(x, z, own) {
    const list = [];
    for (let dz = -6; dz <= 6; dz += 3)
      for (let dx = -6; dx <= 6; dx += 3) {
        const j = at(x + dx, z + dz);
        if (j >= 0 && !isVoid(j)) list.push(themes[ids[j]]);
      }
    if (!list.length) list.push(own);
    return key => {
      let r = 0,
        g = 0,
        b = 0;
      for (const t of list) ((r += t[key][0]), (g += t[key][1]), (b += t[key][2]));
      return [r / list.length, g / list.length, b / list.length];
    };
  }

  let buf = [];
  const B = (x, y, z, sx, sy, sz, c, rot = 0, rx = 0, rz = 0, glow = 0) =>
    buf.push(x, y, z, rot, sx, sy, sz, c[0], c[1], c[2], 1, rx, rz, glow);

  // ---- polje: gornji sloj + bocni slojevi gde je sused nizi
  function cell(x, z, i) {
    const t = th(i),
      k = kind[i],
      y = top(i),
      r = hash(x, z),
      cx = x + 0.5,
      cz = z + 0.5,
      g = blender(x, z, t);
    // AO: visi susedi i prepreke okolo tamne polje (kontakt senka u dnu litice, ispod drveca)
    let ao = 0;
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const j = at(x + dx, z + dz);
        if (j < 0 || isVoid(j)) continue;
        const diff = top(j) - y;
        if (diff > 0.2) ao += dx && dz ? 0.05 : 0.09;
        else if ((kind[j] === C.T || kind[j] === C.B) && k !== C.T) ao += 0.025;
      }
    ao = 1 - Math.min(0.32, ao);
    const tone = 0.93 + r * 0.12;
    let capC;
    if (k === C['.'] || k === C.T) {
      capC = g((x + z) % 2 ? 'grassA' : 'grassB');
      if (k === C.T) capC = shade(capC, 0.86);
      if (t.id === 'polje' && k === C['.'] && hash(Math.floor(x / 6), Math.floor(z / 5), 5) < 0.3)
        capC = mix(t.wheat, t.grassA, 0.25);
    } else if (k === C[',']) capC = mix(g('path'), g('soil'), r * 0.18);
    else if (k === C['='] || k === C.W || k === C.S || k === C.B || k === C.R)
      capC = shade(g('stone'), (x + z) % 2 ? 0.94 : 1.03);
    else if (k === C.s) capC = mix(g('bed'), g('grassA'), 0.15);
    else if (k === C['~'] || k === C.b) capC = mix(g('bed'), g('waterDeep'), 0.45);
    else if (k === C['#']) capC = y >= 2.6 && t.snow ? t.snow : shade(g('cliff'), 1.02);
    else capC = g('grassA');
    B(cx, y - CAP, cz, 1, CAP, 1, shade(capC, tone * ao));

    // bocni slojevi: od najnizeg suseda do ispod gornjeg sloja, po pola polja (voxel slojevi)
    let low = y;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const j = at(x + dx, z + dz);
      low = Math.min(low, isVoid(j) ? BOTTOM : top(j));
    }
    if (low < y - CAP - 1e-3) {
      const rocky = k === C['#'] || level[i] >= 3,
        snowy = k === C['#'] && y >= 2.6 && t.snow,
        side = rocky ? g('cliff') : g('soil'),
        side2 = rocky ? g('rockDark') : g('soilDark');
      let yt = y - CAP;
      // traka zemlje odmah ispod trave (kao u voxel igrama)
      if (snowy || (!rocky && !WATERY.has(k) && k !== C['='])) {
        const bt = Math.min(0.12, yt - low);
        B(cx, yt - bt, cz, 1, bt, 1, shade(mix(capC, side, 0.5), 0.9));
        yt -= bt;
      }
      for (let seg = 0; yt > low + 1e-3; seg++) {
        const yb = Math.max(low, Math.floor((yt - 1e-3) / HEIGHT_STEP) * HEIGHT_STEP),
          depth = y - yb,
          // dublje = tamnije (AO u dnu litice); ostrva se pri dnu gube u tamnoj zemlji
          dark = Math.max(0.55, 1 - depth * 0.12) * (yb <= BOTTOM + 1e-3 ? 0.8 : 1),
          c = (seg + Math.floor(yb * 2) + (r > 0.5 ? 1 : 0)) % 2 ? side : side2;
        B(cx, yb, cz, 1, yt - yb, 1, shade(c, dark * (0.95 + hash(x, Math.floor(yb * 2), 3) * 0.1)));
        yt = yb;
      }
    }
  }

  // ---- ukrasi i prepreke na polju
  function tree(x, z, i) {
    const t = th(i),
      y = top(i),
      r = hash(x, z, 1),
      s = 0.8 + r * 0.45,
      cx = x + 0.5 + (hash(x, z, 2) - 0.5) * 0.3,
      cz = z + 0.5 + (hash(x, z, 4) - 0.5) * 0.3,
      rot = (hash(x, z, 6) - 0.5) * 0.7,
      tk = 0.88 + hash(x, z, 8) * 0.24, // svako drvo malo drugaciji ton
      lf = shade(t.leaf, tk),
      lf2 = shade(t.leaf2, tk);
    const style =
      t.tree === 'mixed' ? (r < 0.55 ? 'pine' : 'round') : t.tree === 'willow' && r < 0.15 ? 'dead' : t.tree;
    if (style === 'pine') {
      B(cx, y, cz, 0.22 * s, 0.5 * s, 0.22 * s, t.trunk, rot);
      const sizes = [1, 0.78, 0.55, 0.3];
      sizes.forEach((q, k) => {
        const c = k % 2 ? lf2 : lf;
        B(cx, y + (0.4 + k * 0.42) * s, cz, q * s, 0.46 * s, q * s, shade(c, 0.95 + k * 0.04), rot);
        if (t.snow && k >= 2)
          B(cx, y + (0.4 + k * 0.42 + 0.46) * s - 0.06, cz, q * s * 0.8, 0.08, q * s * 0.8, t.snow, rot);
      });
    } else if (style === 'willow') {
      B(cx, y, cz, 0.26 * s, 0.85 * s, 0.26 * s, t.trunk, rot);
      B(cx, y + 0.8 * s, cz, 1.25 * s, 0.38 * s, 1.25 * s, lf, rot);
      B(cx, y + 1.12 * s, cz, 0.75 * s, 0.25 * s, 0.75 * s, lf2, rot);
      for (let k = 0; k < 4; k++) {
        const a = rot + (k * Math.PI) / 2 + 0.4,
          d = 0.52 * s;
        B(cx + Math.cos(a) * d, y + 0.35 * s, cz + Math.sin(a) * d, 0.14 * s, 0.5 * s, 0.14 * s, lf2, rot);
      }
    } else if (style === 'dead') {
      const wood = shade(t.trunk, 0.8);
      B(cx, y, cz, 0.2 * s, 1.1 * s, 0.2 * s, wood, rot);
      B(cx + 0.2 * s, y + 0.65 * s, cz, 0.35 * s, 0.1 * s, 0.1 * s, wood, rot);
      B(cx - 0.15 * s, y + 0.85 * s, cz, 0.28 * s, 0.09 * s, 0.09 * s, wood, rot);
    } else {
      B(cx, y, cz, 0.26 * s, 0.65 * s, 0.26 * s, t.trunk, rot);
      B(cx, y + 0.55 * s, cz, 0.95 * s, 0.7 * s, 0.95 * s, lf, rot);
      B(cx + 0.1 * s, y + 1.2 * s, cz - 0.05 * s, 0.6 * s, 0.38 * s, 0.6 * s, lf2, rot);
      if (t.id === 'polje' && r > 0.5)
        for (let k = 0; k < 3; k++)
          B(cx + (k - 1) * 0.3 * s, y + 0.85 * s, cz + 0.48 * s, 0.1, 0.1, 0.06, [0.86, 0.2, 0.16], rot);
    }
  }

  function decor(x, z, i) {
    const t = th(i),
      k = kind[i],
      y = top(i),
      r = hash(x, z, 9),
      cx = x + 0.5,
      cz = z + 0.5;
    if (k === C['.']) {
      const wheat = t.id === 'polje' && hash(Math.floor(x / 6), Math.floor(z / 5), 5) < 0.3;
      if (wheat) {
        for (let q = 0; q < 4; q++)
          B(
            cx - 0.25 + (q % 2) * 0.5,
            y,
            cz - 0.25 + (q >> 1) * 0.5,
            0.18,
            0.3 + hash(x, z, q) * 0.12,
            0.18,
            shade(t.wheat, 0.95 + q * 0.03),
          );
      } else if (r < 0.22) {
        const n = 1 + (Math.floor(r * 10) % 3);
        for (let q = 0; q < n; q++)
          B(cx + (hash(x, z, q + 20) - 0.5) * 0.7, y, cz + (hash(z, x, q + 30) - 0.5) * 0.7, 0.08, 0.16, 0.08, t.tuft);
      } else if (r < 0.26 && t.flowers?.length) {
        const fx = cx + (hash(x, z, 40) - 0.5) * 0.6,
          fz = cz + (hash(z, x, 41) - 0.5) * 0.6;
        B(fx, y, fz, 0.05, 0.18, 0.05, t.tuft);
        B(fx, y + 0.16, fz, 0.13, 0.1, 0.13, t.flowers[Math.floor(r * 1000) % t.flowers.length]);
      }
    } else if (k === C.s && t.id === 'mocvara' && r < 0.35) {
      for (let q = 0; q < 3; q++) {
        const fx = cx + (hash(x, z, q + 50) - 0.5) * 0.6,
          fz = cz + (hash(z, x, q + 60) - 0.5) * 0.6,
          hh = 0.5 + hash(x, q, 70) * 0.35;
        B(fx, y, fz, 0.06, hh, 0.06, t.tuft);
        if (q !== 1) B(fx, y + hh - 0.05, fz, 0.1, 0.18, 0.1, [0.42, 0.27, 0.15]);
      }
    } else if (k === C['~'] && t.id === 'mocvara' && r < 0.12) {
      B(cx + (r - 0.06) * 3, waterLevel(level, i) + 0.02, cz, 0.42, 0.03, 0.36, [0.36, 0.6, 0.3], r * 20);
      if (r < 0.04) B(cx + (r - 0.06) * 3, waterLevel(level, i) + 0.05, cz, 0.1, 0.08, 0.1, [0.95, 0.85, 0.9]);
    } else if (k === C['#'] && r < 0.18 && level[i] <= 3) {
      B(cx + (r - 0.09) * 3, y, cz, 0.55, 0.4, 0.5, shade(t.rockDark, 1.05), r * 9);
    } else if (k === C.R) {
      // rusevina: komadi zida razlicite visine, mahovina na vrhu
      const hh = 0.35 + r * 0.9,
        alongX = hash(Math.floor(x / 2), z, 12) < 0.5;
      B(cx, y, cz, alongX ? 1 : 0.45, hh, alongX ? 0.45 : 1, shade(t.stone, 0.85 + r * 0.15));
      B(cx + 0.15, y + hh, cz, 0.35, 0.22, 0.35, shade(t.stone, 0.95));
      if (t.moss) B(cx, y + hh, cz, alongX ? 0.8 : 0.4, 0.05, alongX ? 0.4 : 0.8, t.moss);
    } else if (k === C.b) {
      // most: daske popreko, ograda uz vodu
      const dy = level[i] * HEIGHT_STEP,
        wx = at(x - 1, z) >= 0 && WATERY.has(kind[at(x - 1, z)]) && kind[at(x - 1, z)] !== C.b,
        ex = at(x + 1, z) >= 0 && WATERY.has(kind[at(x + 1, z)]) && kind[at(x + 1, z)] !== C.b,
        nz = at(x, z - 1) >= 0 && WATERY.has(kind[at(x, z - 1)]) && kind[at(x, z - 1)] !== C.b,
        sz = at(x, z + 1) >= 0 && WATERY.has(kind[at(x, z + 1)]) && kind[at(x, z + 1)] !== C.b;
      const ns = wx || ex; // reka tece duz z: daske idu duz x
      for (let q = 0; q < 3; q++) {
        const o = (q - 1) * 0.33,
          c = shade(t.plank, 0.9 + ((x + z + q) % 2) * 0.12);
        if (ns) B(cx, dy - 0.12, cz + o, 1, 0.12, 0.3, c);
        else B(cx + o, dy - 0.12, cz, 0.3, 0.12, 1, c);
      }
      B(cx, dy - 0.5, cz, 0.16, 0.4, 0.16, t.beam);
      for (const [on, ox, oz, alongX] of [
        [wx, -0.45, 0, false],
        [ex, 0.45, 0, false],
        [nz, 0, -0.45, true],
        [sz, 0, 0.45, true],
      ]) {
        if (!on) continue;
        B(cx + ox, dy, cz + oz, alongX ? 1 : 0.1, 0.08, alongX ? 0.1 : 1, t.beam, 0, 0, 0, 0);
        B(cx + ox, dy + 0.38, cz + oz, alongX ? 1 : 0.1, 0.08, alongX ? 0.1 : 1, t.plank);
        B(
          cx + ox * (alongX ? 0 : 1) + (alongX ? -0.45 : 0),
          dy,
          cz + oz * (alongX ? 1 : 0) + (alongX ? 0 : -0.45),
          0.1,
          0.45,
          0.1,
          t.beam,
        );
      }
    }
  }

  // ---- zgrade od vise polja (komponente iste vrste): kuca, bunar, tezga
  function components(code) {
    const seen = new Uint8Array(w * h),
      out = [];
    for (let i = 0; i < w * h; i++) {
      if (kind[i] !== code || seen[i]) continue;
      let x0 = w,
        z0 = h,
        x1 = -1,
        z1 = -1;
      const stack = [i];
      seen[i] = 1;
      while (stack.length) {
        const j = stack.pop(),
          x = j % w,
          z = (j - x) / w;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        z0 = Math.min(z0, z);
        z1 = Math.max(z1, z);
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const q = at(x + dx, z + dz);
          if (q >= 0 && !seen[q] && kind[q] === code) ((seen[q] = 1), stack.push(q));
        }
      }
      // tema zgrade = tema njenog centra (bunar na sastavu oblasti ne uzima slucajnu)
      out.push({ x0, z0, w: x1 - x0 + 1, h: z1 - z0 + 1, i: at((x0 + x1 + 1) >> 1, (z0 + z1 + 1) >> 1) });
    }
    return out;
  }

  function house({ x0, z0, w: bw, h: bh, i }) {
    const t = th(i),
      y = top(i),
      r = hash(x0, z0, 13),
      stone = t.id === 'planina',
      wallH = stone ? 2.1 : 1.2 + r * 0.3,
      cx = x0 + bw / 2,
      cz = z0 + bh / 2,
      ww = bw - 0.3,
      wd = bh - 0.3;
    const wall = stone ? t.stone : t.wall;
    B(cx, y, cz, ww, wallH, wd, wall);
    // grede u uglovima i pojas: drvena konstrukcija
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        B(cx + (sx * ww) / 2, y, cz + (sz * wd) / 2, 0.18, wallH, 0.18, stone ? t.rockDark : t.beam);
    B(cx, y + wallH * 0.5, cz, ww + 0.04, 0.12, wd + 0.04, stone ? t.rockDark : t.beam);
    // vrata i prozori na prednjoj strani (+z, ka kameri)
    B(cx, y, cz + wd / 2 + 0.02, 0.5, 0.85, 0.08, shade(t.beam, 0.7));
    for (const sx of [-1, 1]) {
      B(cx + sx * Math.min(0.9, ww / 3), y + 0.55, cz + wd / 2 + 0.02, 0.36, 0.34, 0.06, [1, 0.82, 0.45], 0, 0, 0, 0.7);
      B(cx + sx * Math.min(0.9, ww / 3), y + 0.53, cz + wd / 2 + 0.06, 0.44, 0.06, 0.08, t.beam);
    }
    // krov na dve vode od stepenastih ploca (voxel): greben duz duze strane
    const alongX = bw >= bh,
      span = (alongX ? bh : bw) + 0.4,
      len = (alongX ? bw : bh) + 0.4,
      steps = Math.ceil(span / 0.5);
    const roof = stone ? t.roof : t.roof;
    for (let k = 0; k < steps; k++) {
      const s = span - k * 0.5;
      if (s <= 0.1) break;
      const c = shade(roof, k % 2 ? 0.88 : 1);
      B(cx, y + wallH + k * 0.26, cz, alongX ? len : s, 0.26, alongX ? s : len, c);
    }
    // dimnjak
    B(
      cx + (alongX ? len * 0.28 : 0.3),
      y + wallH,
      cz + (alongX ? 0.3 : len * 0.28),
      0.32,
      steps * 0.26 + 0.35,
      0.32,
      shade(t.stone, 0.8),
    );
  }

  function well({ x0, z0, w: bw, h: bh, i }) {
    const t = th(i),
      y = top(i),
      cx = x0 + bw / 2,
      cz = z0 + bh / 2,
      R = bw / 2;
    // kameni obod: blokovi oko ivice, naizmenicni tonovi
    for (let q = 0; q < 16; q++) {
      const a = (q / 16) * Math.PI * 2;
      B(
        cx + Math.cos(a) * (R - 0.35),
        y,
        cz + Math.sin(a) * (R - 0.35),
        0.62,
        0.75,
        0.55,
        shade(t.stone, q % 2 ? 0.86 : 1.04),
        Math.PI / 2 - a,
      );
    }
    B(cx, y, cz, bw - 1.1, 0.3, bh - 1.1, shade(t.waterDeep, 0.6));
    for (const s of [-1, 1]) B(cx + s * (R - 0.35), y + 0.75, cz, 0.22, 2.1, 0.22, t.beam);
    B(cx, y + 2.75, cz, bw - 0.4, 0.16, 0.18, t.beam);
    B(cx, y + 1.9, cz, bw - 0.9, 0.16, 0.16, shade(t.beam, 1.15));
    const steps = 5;
    for (let k = 0; k < steps; k++) {
      const s = bw * 0.78 - k * ((bw * 0.7) / steps);
      B(cx, y + 2.9 + k * 0.2, cz, s, 0.2, s * 0.55, shade(t.roof, k % 2 ? 0.86 : 1));
    }
  }

  function stall({ x0, z0, w: bw, h: bh, i }) {
    const t = th(i),
      y = top(i),
      cx = x0 + bw / 2,
      cz = z0 + bh / 2;
    // tezga: pult napred, stubovi, prugasta tenda, robe na pultu (napici, kese zlata)
    B(cx, y, cz + bh / 2 - 0.45, bw - 0.2, 0.75, 0.7, t.plank);
    B(cx, y + 0.75, cz + bh / 2 - 0.45, bw - 0.1, 0.08, 0.8, shade(t.plank, 1.2));
    B(cx, y, cz - 0.3, bw - 0.4, 1.3, 0.6, shade(t.plank, 0.8));
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) B(cx + sx * (bw / 2 - 0.15), y, cz + sz * (bh / 2 - 0.15), 0.16, 2.1, 0.16, t.beam);
    const stripes = Math.round(bw * 2);
    for (let k = 0; k < stripes; k++) {
      const c = k % 2 ? [0.95, 0.93, 0.86] : [0.82, 0.22, 0.2];
      B(x0 + (k + 0.5) * (bw / stripes), y + 2.05, cz - bh * 0.2, bw / stripes, 0.14, bh * 0.6, c, 0, 0.18);
    }
    const goods = [
      [0.86, 0.2, 0.22],
      [0.25, 0.45, 0.9],
      [0.3, 0.75, 0.35],
      [0.95, 0.78, 0.25],
    ];
    for (let k = 0; k < 5; k++)
      B(x0 + 0.45 + k * ((bw - 0.9) / 4), y + 0.83, cz + bh / 2 - 0.45, 0.2, 0.26, 0.2, goods[k % 4], 0, 0, 0, 0.25);
    B(cx, y + 2.25, cz + bh / 2 + 0.2, 1.1, 0.4, 0.08, [0.95, 0.78, 0.25], 0, 0, 0, 0.3);
  }

  // ---- komadi
  const cw = Math.ceil(w / CHUNK),
    ch = Math.ceil(h / CHUNK),
    chunks = [];
  const extras = [
    ...components(C.B).map(c => [house, c]),
    ...components(C.W).map(c => [well, c]),
    ...components(C.S).map(c => [stall, c]),
  ];
  for (let qz = 0; qz < ch; qz++)
    for (let qx = 0; qx < cw; qx++) {
      buf = [];
      const water = [],
        x0 = qx * CHUNK,
        z0 = qz * CHUNK;
      for (let z = z0; z < Math.min(h, z0 + CHUNK); z++)
        for (let x = x0; x < Math.min(w, x0 + CHUNK); x++) {
          const i = z * w + x;
          if (isVoid(i)) continue;
          cell(x, z, i);
          if (kind[i] === C.T) tree(x, z, i);
          else decor(x, z, i);
          if (WATERY.has(kind[i])) water.push(i);
        }
      for (const [fn, c] of extras) if (Math.floor(c.x0 / CHUNK) === qx && Math.floor(c.z0 / CHUNK) === qz) fn(c);
      chunks.push({ x0, z0, data: new Float32Array(buf), n: buf.length / STRIDE, water: Int32Array.from(water) });
    }
  const wells = components(C.W).map(c => ({
    x: c.x0 + c.w / 2,
    z: c.z0 + c.h / 2,
    r: c.w / 2,
    y: top(c.i),
    t: th(c.i),
  }));
  return { w, h, cw, ch, chunks, kind, level, wells, themeOf: i => th(i) };
}

// Teren za renderer. opts.look: izgled scene (podrazumevano tema 'polje'); opts.drawProp(r, prop, y): crta props
// (voxel modeli sadrzaja) — bez nje crta se jednostavan fenjer od kocki.
export function createTerrain(r, map, opts = {}) {
  const T = buildTerrain(map);
  const layers = T.chunks.map(c => {
    const l = r.staticLayer('box');
    l.set(c.data, c.n);
    return l;
  });
  const look = opts.look ?? terrainTheme('polje').look;
  const size = { w: T.w, h: T.h }; // izmaglica tek van cele mape (i arene su na mapi)
  const visible = new Uint8Array(T.chunks.length);
  const heightAt = (x, z) => {
    const cx = Math.floor(x),
      cz = Math.floor(z);
    return cx < 0 || cz < 0 || cx >= T.w || cz >= T.h ? 0 : T.level[cz * T.w + cx] * HEIGHT_STEP;
  };

  function cull(cam) {
    if (!cam?.inv) return visible.fill(1);
    const [x0, z0, x1, z1] = groundRect(cam, BOTTOM, 4);
    T.chunks.forEach((c, k) => {
      visible[k] = c.x0 + CHUNK >= x0 - 2 && c.x0 <= x1 + 2 && c.z0 + CHUNK >= z0 - 2 && c.z0 <= z1 + 2 ? 1 : 0;
      layers[k].visible = !!visible[k];
    });
  }

  function drawWater(t) {
    T.chunks.forEach((c, k) => {
      if (!visible[k]) return;
      for (const i of c.water) {
        const x = i % T.w,
          z = (i - x) / T.w,
          th = T.themeOf(i),
          deep = T.kind[i] !== CODE.s,
          wave = Math.sin(t * 1.3 + x * 0.8 + z * 1.1) * 0.5 + 0.5,
          y = waterLevel(T.level, i);
        const col = mix(th.waterDeep, th.water, (deep ? 0.35 : 0.7) + wave * 0.25);
        r.shape('box', x + 0.5, y - 0.06, z + 0.5, 1, 0.06 + wave * 0.015, 1, 0, col, deep ? 0.82 : 0.6);
        // odsjaj: kratka bela crta koja putuje preko vode
        const g = Math.sin(t * 0.8 + hash(x, z, 77) * 40);
        if (g > 0.93)
          r.shape('box', x + 0.5, y + 0.01, z + 0.3 + (g - 0.93) * 6, 0.36, 0.02, 0.08, 0, th.foam, 0.9, 0, 0, 0.6);
      }
    });
  }

  function drawWells(t, cleanness) {
    for (const wl of T.wells) {
      const c = Math.max(0, Math.min(1, cleanness)),
        muddy = [0.42, 0.33, 0.2],
        col = mix(muddy, wl.t.water, c),
        y = wl.y + 0.55 + Math.sin(t * 2) * 0.02;
      r.shape('box', wl.x, y - 0.05, wl.z, wl.r * 2 - 1.2, 0.05, wl.r * 2 - 1.2, 0, col, 0.85, 0, 0, 0.15);
      for (let q = 0; q < 3; q++) {
        const k = (t * (0.25 + 0.25 * c) + q / 3) % 1;
        r.ring(wl.x, wl.z, 0.2 + k * (wl.r - 0.8), mix(muddy, wl.t.foam, c * 0.8 + 0.2), (1 - k) * 0.5, y + 0.01);
      }
      // vedro na uzetu se njise
      const sw = Math.sin(t * 1.3) * 0.1;
      r.shape('box', wl.x, y + 0.45, wl.z, 0.04, 1.1, 0.04, 0, [0.75, 0.65, 0.45], 1, sw);
      r.shape('box', wl.x + sw * 0.2, y + 0.3, wl.z, 0.36, 0.3, 0.36, 0, wl.t.plank);
    }
  }

  function drawProps(t) {
    for (const p of map.props ?? []) {
      const k = Math.floor(p.z / CHUNK) * T.cw + Math.floor(p.x / CHUNK);
      if (!visible[k]) continue;
      const y = heightAt(p.x, p.z);
      if (opts.drawProp) opts.drawProp(r, p, y, t);
      else {
        r.shape('box', p.x, y, p.z, 0.16, 1.5, 0.16, 0, [0.3, 0.25, 0.22]);
        r.shape('box', p.x, y + 1.5, p.z, 0.34, 0.34, 0.34, 0, [1, 0.82, 0.4], 1, 0, 0, 0.9);
        r.shape('box', p.x, y + 1.84, p.z, 0.42, 0.08, 0.42, 0, [0.3, 0.25, 0.22]);
      }
    }
  }

  return {
    data: T,
    heightAt,
    // Po frejmu, posle r.begin(): izgled, odsecanje komada, animirani delovi. cleanness = cistoca bunara 0..1.
    draw(cam, t = 0, cleanness = 1) {
      r.setLook(look, size);
      cull(cam);
      drawWater(t);
      drawWells(t, cleanness);
      drawProps(t);
    },
    visibleChunks: () => visible.reduce((s, v) => s + v, 0),
    dispose() {
      for (const l of layers) l.dispose();
    },
  };
}
