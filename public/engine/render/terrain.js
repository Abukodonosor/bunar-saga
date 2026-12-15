// Voxel teren mape: tlo sa visinama (vise tonova po polju bez sahovnice, senke od suseda prema suncu, tamnije
// pri dnu litice), utisnuti putevi sa ivicama od kaldrme, kamene ploce, niski zidovi i zidine zamka, voda koja se
// talasa sa penom uz obalu, magla u mocvari, svici i prasina. Drvece, ukrasi i zgrade su voxel modeli sadrzaja
// koje crta opts.drawProp (mapa daje props, a oblasti listu drveca i sitnih ukrasa po polju). Samo CITA mapu.
//
// Brzina (mapa ~230x370 polja, kamera ide od bliskog pogleda do cele mape):
// - BLIZU: komadi 16x16 polja sa punim detaljima, staticni slojevi (r.staticLayer) koji se prave lenjo (nekoliko
//   po frejmu, prvo oko kamere); po frejmu samo vidljivi komadi + voxel props za njih + animirana voda.
// - DALEKO (siroki pogled): grubi slojevi 32x32 (spojeni redovi istog tla, drvo = jedna kocka, voda staticna),
//   od props-a samo veliki (far: 1) i kapije/kule; nista po polju se ne racuna po frejmu.
import { decodeTerrain, CODE, HEIGHT_STEP } from '../world/format.js';

import { terrainTheme } from './terrain-themes.js';
import { groundRect } from './camera.js';

export const CHUNK = 16;
export const FAR_CHUNK = 32;
const STRIDE = 14;
const BOTTOM = -1.6; // dno "ostrva" (vidi se kod arena i ivice mape)
const CAP = 0.14; // debljina gornjeg sloja polja (trava/kamen), ispod je zemlja
const PATH_SINK = 0.06; // putevi su malo utisnuti: ivica trave se vidi kao tanka stepenica
export const FAR_VIEW = 64; // sirina pogleda (polja) od koje se crta grubi sloj
const BUILD_MS = 5; // najvise ms po frejmu za gradnju bliskih komada (bar jedan po frejmu)
const WATER_CAP = 2600; // najvise animiranih polja vode po frejmu
const PROP_CAP = 2200; // najvise voxel props-a po frejmu (sitni ukrasi otpadaju prvi)

const C = CODE;
const FOG = [0.72, 0.8, 0.74];
// Materijal po instanci (ENGINE.md 7.11): shader iz njega pravi teksturu tla iz pozicije u svetu.
export const MAT = {
  flat: 0,
  dirt: 1,
  stone: 2,
  snow: 3,
  mud: 4,
  grass: 5,
  cobble: 6,
  wood: 7,
  water: 8,
  ice: 9,
  metal: 10,
};
const WATERY = new Set([C['~'], C.s, C.b]);
const ROADS = new Set([C[','], C.c, C.k]);
const SOLID_OBJ = new Set([C.T, C.B, C.S, C.W, C.R, C.X]);

// Deterministicki slucaj po polju (bez treperenja izmedju frejmova i izmedju gradnji).
export function hash(a, b, s = 0) {
  let n = Math.imul(a + 1 + s * 977, 374761393) ^ Math.imul(b + 7, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, z, scale, seed) {
  const sx = x / scale,
    sz = z / scale,
    x0 = Math.floor(sx),
    z0 = Math.floor(sz),
    tx = sx - x0,
    tz = sz - z0,
    u = tx * tx * (3 - 2 * tx),
    v = tz * tz * (3 - 2 * tz);
  const a = hash(x0, z0, seed),
    b = hash(x0 + 1, z0, seed),
    c = hash(x0, z0 + 1, seed),
    d = hash(x0 + 1, z0 + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const shade = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// Visina vrha polja u svetu: voda ima dno ispod nivoa (plicak plice od dubine), putevi su malo utisnuti.
function topOf(kind, level, i) {
  const y = level[i] * HEIGHT_STEP,
    k = kind[i];
  if (k === C['~'] || k === C.b) return y - 0.42;
  if (k === C.s) return y - 0.16;
  if (k === C[','] || k === C.k) return y - PATH_SINK;
  return y;
}
export const waterLevel = (level, i) => level[i] * HEIGHT_STEP - 0.07;

// ---------------------------------------------------------------------------------------------------------------
// Priprema cele mape (jednom): teme po polju, oblasti (drvece, ukrasi), stene sa vrhovima, senke, visina zidova.
export function prepareTerrain(map) {
  const { w, h, kind, level } = decodeTerrain(map);
  const n = w * h;
  const at = (x, z) => (x < 0 || z < 0 || x >= w || z >= h ? -1 : z * w + x);
  const isVoid = i => i < 0 || kind[i] === C._;

  // oblasti i arene/sobe -> tema i lista drveca/ukrasa po polju
  const areas = [...(map.regions ?? []), ...(map.arenas ?? []), ...(map.rooms ?? [])];
  const themes = [terrainTheme('dolina'), ...areas.map(a => terrainTheme(a.theme))],
    areaOf = new Uint8Array(n);
  areas.forEach((a, k) => {
    const [rx, rz, rw, rh] = a.rect;
    for (let z = Math.max(0, rz); z < Math.min(h, rz + rh); z++)
      for (let x = Math.max(0, rx); x < Math.min(w, rx + rw); x++) areaOf[z * w + x] ||= k + 1;
  });
  const th = i => themes[areaOf[i]];
  const areaAt = i => areas[areaOf[i] - 1];

  // stena raste ka sredini svoje gomile (planinski vrhovi); samo izgled, po steni se ne hoda
  const rockUp = new Float32Array(n);
  {
    const depth = new Uint8Array(n).fill(255),
      queue = [];
    for (let i = 0; i < n; i++) if (kind[i] !== C['#']) ((depth[i] = 0), queue.push(i));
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
    for (let i = 0; i < n; i++)
      if (kind[i] === C['#'] && depth[i] > 1) {
        const x = i % w,
          z = (i - x) / w;
        rockUp[i] = Math.min(depth[i] - 1, 7) * 0.42 * (0.75 + vnoise(x, z, 5, 11) * 0.5) + hash(i, 3, 5) * 0.15;
      }
  }

  // zidovi: zidine zamka su visoke na severu (dalje od kamere), niske na jugu (ka kameri), da ne zaklanjaju
  // junake u dvoristu; zidovi hodnika srednji; u taboru niska osnova (palisade su props)
  const wallH = new Float32Array(n);
  const cr = map.castle?.rect;
  for (let i = 0; i < n; i++) {
    if (kind[i] !== C.Z) continue;
    const x = i % w,
      z = (i - x) / w;
    if (cr && x >= cr[0] && z >= cr[1] && x < cr[0] + cr[2] && z < cr[1] + cr[3]) {
      const fz = (z - cr[1]) / Math.max(1, cr[3] - 1);
      wallH[i] = fz < 0.1 ? 1.05 : fz > 0.9 ? 0.55 : 0.8;
    } else wallH[i] = th(i).id === 'tabor' ? 0.3 : 0.72;
  }

  const top = i => topOf(kind, level, i) + rockUp[i];
  // visina "predmeta" na polju (za senke): drvo, zid, kuca
  const objH = i => {
    const k = kind[i];
    if (k === C.T) return 2.2;
    if (k === C.Z) return wallH[i];
    if (k === C.B || k === C.S) return 2;
    if (k === C.X) return 0.8;
    return 0;
  };
  // senka od sunca: sunce je ka +x, +z i gore (~55 stepeni); polje je u senci ako je nesto ka suncu visoko
  const shadow = new Float32Array(n).fill(1);
  for (let z = 0; z < h; z++)
    for (let x = 0; x < w; x++) {
      const i = z * w + x;
      if (isVoid(i)) continue;
      const y = top(i);
      let s = 1;
      for (let d = 1; d <= 4; d++) {
        const j = at(x + d, z + d);
        if (j < 0 || isVoid(j)) break;
        const rise = top(j) + objH(j) - y - d * 1.1;
        if (rise > 0) s = Math.min(s, 1 - Math.min(0.3, 0.12 + rise * 0.1));
      }
      shadow[i] = s;
    }

  // voda ispod mosta: nivo najblize reke u istom redu (most moze biti visoko iznad kanjona)
  const bedLevel = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (kind[i] !== C.b) continue;
    const x = i % w,
      z = (i - x) / w;
    let lv = level[i];
    for (let d = 1; d <= 8; d++)
      for (const j of [at(x - d, z), at(x + d, z)]) if (j >= 0 && kind[j] === C['~']) lv = Math.min(lv, level[j]);
    bedLevel[i] = lv;
  }
  const waterY = i => (kind[i] === C.b ? bedLevel[i] * HEIGHT_STEP - 0.07 : waterLevel(level, i));

  // mesanje boja tema na granicama oblasti (uzorci na 3 polja, do 6 okolo); bez alokacije po pozivu
  const blendT = [],
    blendW = [];
  // polja daleko od granice oblasti imaju jednu temu (brzi put, vecina mape)
  const mixed = new Uint8Array(n);
  for (let z = 0; z < h; z++)
    for (let x = 0; x < w; x++) {
      const a = areaOf[z * w + x];
      for (const [dx, dz] of [
        [-6, -6],
        [6, -6],
        [-6, 6],
        [6, 6],
        [0, 6],
        [0, -6],
        [6, 0],
        [-6, 0],
      ]) {
        const j = at(x + dx, z + dz);
        if (j >= 0 && !isVoid(j) && areaOf[j] !== a) {
          mixed[z * w + x] = 1;
          break;
        }
      }
    }
  function blendAt(x, z) {
    blendT.length = 0;
    blendW.length = 0;
    if (!mixed[z * w + x]) {
      blendT.push(themes[areaOf[z * w + x]]);
      blendW.push(1);
      return;
    }
    for (let dz = -6; dz <= 6; dz += 3)
      for (let dx = -6; dx <= 6; dx += 3) {
        const j = at(x + dx, z + dz);
        if (j < 0 || isVoid(j)) continue;
        const t = themes[areaOf[j]],
          k = blendT.indexOf(t);
        if (k < 0) (blendT.push(t), blendW.push(1));
        else blendW[k]++;
      }
  }
  const col = (key, own) => {
    if (blendT.length <= 1) return (blendT[0] ?? own)[key] ?? own[key];
    let r = 0,
      g = 0,
      b = 0,
      s = 0;
    for (let k = 0; k < blendT.length; k++) {
      const c = blendT[k][key] ?? own[key];
      if (!c) continue;
      ((r += c[0] * blendW[k]), (g += c[1] * blendW[k]), (b += c[2] * blendW[k]), (s += blendW[k]));
    }
    return s ? [r / s, g / s, b / s] : own[key];
  };

  return { map, w, h, n, kind, level, at, isVoid, th, areaAt, top, rockUp, wallH, shadow, waterY, blendAt, col };
}

// Materijal gornjeg sloja polja. Prelazi su meki: trava uz put je delom zemlja, u mocvari trava prelazi u blato,
// na planini u sneg (po sumu), pa granica nije ravna linija nego rasuta polja.
export function cellMat(P, x, z, i, y) {
  const { kind, at, th } = P,
    k = kind[i],
    id = th(i).id,
    r = hash(x, z, 91),
    n = vnoise(x, z, 5, 13);
  if (k === C.c || k === C.k) return MAT.cobble;
  if (k === C[',']) return r < 0.15 ? MAT.cobble : id === 'mocvara' && n > 0.55 ? MAT.mud : MAT.dirt;
  if (k === C['='] || k === C.W || k === C.S || k === C.B || k === C.R || k === C.Z) return MAT.stone;
  if (k === C.s || k === C['~'] || k === C.b) return MAT.mud;
  if (k === C.f) return MAT.dirt;
  if (k === C['#']) return y >= 2.8 || (id === 'planina' && n > 0.55) ? MAT.snow : MAT.stone;
  // trava (i tlo ispod drveca i prepreka)
  if (id === 'planina') return n + r * 0.25 > 0.55 ? MAT.snow : MAT.grass;
  if (id === 'mocvara') return n + r * 0.3 > 0.6 ? MAT.mud : MAT.grass;
  if (id === 'tabor') return n + r * 0.3 > 0.45 ? MAT.mud : MAT.dirt;
  let road = 0;
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const j = at(x + dx, z + dz);
    if (j >= 0 && ROADS.has(kind[j])) road++;
  }
  if (road && r < 0.25 + road * 0.15) return MAT.dirt;
  return MAT.grass;
}

// ---------------------------------------------------------------------------------------------------------------
// Bliski komad (cx0..cx0+CHUNK): staticne kocke, lista polja vode i props koje komad crta.
export function buildChunk(P, qx, qz) {
  const { w, h, kind, level, at, isVoid, th, areaAt, top, wallH, shadow, waterY, blendAt, col } = P;
  const buf = [],
    mats = [];
  let M = 0; // materijal sledecih kocki
  const B = (x, y, z, sx, sy, sz, c, rot = 0, rx = 0, rz = 0, glow = 0) => (
    buf.push(x, y, z, rot, sx, sy, sz, c[0], c[1], c[2], 1, rx, rz, glow),
    mats.push(M)
  );
  const water = [],
    shore = [],
    trees = [],
    decor = [];
  const x0 = qx * CHUNK,
    z0 = qz * CHUNK;

  for (let z = z0; z < Math.min(h, z0 + CHUNK); z++)
    for (let x = x0; x < Math.min(w, x0 + CHUNK); x++) {
      const i = z * w + x;
      if (isVoid(i)) continue;
      blendAt(x, z);
      const t = th(i),
        k = kind[i],
        y = top(i),
        r = hash(x, z),
        cx = x + 0.5,
        cz = z + 0.5;
      // AO: visi susedi i prepreke okolo tamne polje (kontakt senka u dnu litice i zida, ispod drveca)
      let ao = 0;
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue;
          const j = at(x + dx, z + dz);
          if (j < 0 || isVoid(j)) continue;
          const diff = top(j) + (kind[j] === C.Z ? wallH[j] : 0) - y;
          if (diff > 0.2) ao += dx && dz ? 0.05 : 0.1;
          else if (SOLID_OBJ.has(kind[j]) && !SOLID_OBJ.has(k)) ao += 0.03;
        }
      ao = (1 - Math.min(0.34, ao)) * shadow[i];
      // ton bez sahovnice: blage mrlje (sum) + mali pomak po polju
      const patch = vnoise(x, z, 6, 2),
        tone = (0.97 + r * 0.04) * ao;
      let capC;
      if (k === C['.'] || k === C.T || k === C.X) {
        capC = mix(col('grassA', t), col('grassB', t), patch);
        if (vnoise(x, z, 3, 7) > 0.75) capC = shade(capC, 1.04); // blage svetlije mrlje
        if (k === C.T || k === C.X) capC = shade(capC, 0.82);
      } else if (k === C[',']) capC = mix(col('path', t), col('pathDark', t), patch * 0.6 + r * 0.25);
      else if (k === C.f) capC = mix(col('soil', t), col('wheat', t), 0.35);
      else if (k === C.c || k === C.k)
        capC = shade(col('stoneDark', t), 0.7); // fuga ispod kaldrme
      else if (k === C['='] || k === C.W || k === C.S || k === C.B || k === C.R) capC = shade(col('stoneDark', t), 0.8);
      else if (k === C.s) capC = mix(col('bed', t), col('grassA', t), 0.15);
      else if (k === C['~'] || k === C.b) capC = mix(col('bed', t), col('waterDeep', t), 0.45);
      else if (k === C['#']) capC = y >= 2.8 && t.snow ? t.snow : mix(col('cliff', t), col('rock', t), patch);
      else if (k === C.Z) capC = col('stoneDark', t);
      else capC = col('grassA', t);
      M = cellMat(P, x, z, i, y);
      B(cx, y - CAP, cz, 1, CAP, 1, shade(capC, tone));

      // --- povrsina po vrsti
      if (k === C.c || k === C.k) {
        // kaldrma: 4 kamena sa fugom, razliciti tonovi i visine
        M = MAT.cobble;
        for (let q = 0; q < 4; q++) {
          const ox = (q & 1 ? 0.25 : -0.25) + (hash(x, z, q + 3) - 0.5) * 0.06,
            oz = (q >> 1 ? 0.25 : -0.25) + (hash(z, x, q + 5) - 0.5) * 0.06,
            s = 0.4 + hash(x, z, q + 9) * 0.06,
            c = mix(col('cobble', t), col('stone', t), hash(x, q, z));
          B(cx + ox, y - 0.02, cz + oz, s, 0.04 + hash(q, x, z) * 0.03, s, shade(c, tone * (k === C.k ? 0.8 : 1)));
        }
      } else if (k === C['='] || k === C.W || k === C.S) {
        // kamene ploce: plocica malo manja od polja (fuga), prstenovi tona oko sredista trga
        const ring = Math.floor(Math.hypot(x - P.map.well.x, z - P.map.well.z) / 2.5) % 2;
        M = MAT.stone;
        const c = mix(col('stone', t), col('stoneDark', t), ring * 0.25 + r * 0.25);
        B(cx, y - 0.01, cz, 0.92, 0.03, 0.92, shade(c, tone * (1.02 - patch * 0.06)));
      } else if (k === C[','] && r < 0.12) {
        // sitno kamenje i tragovi na zemljanom putu
        B(cx + (r - 0.06) * 6, y, cz + (hash(z, x, 4) - 0.5) * 0.7, 0.14, 0.05, 0.11, shade(col('cobble', t), 0.9));
      } else if (k === C.Z) {
        M = t.id === 'tabor' ? MAT.wood : MAT.stone;
        const wh = wallH[i],
          wc = col('wall', t),
          tc = col('wallTop', t),
          band = Math.floor(z / 2) + Math.floor(x / 2);
        // telo zida u dva reda kamenja (naizmenicni tonovi), venac na vrhu, zupci na svakom drugom polju
        B(cx, y, cz, 1, wh * 0.5, 1, shade(wc, (band % 2 ? 0.9 : 0.97) * ao));
        B(cx, y + wh * 0.5, cz, 1, wh * 0.45, 1, shade(wc, (band % 2 ? 1 : 0.92) * ao));
        B(cx, y + wh * 0.95, cz, 1.04, wh * 0.08, 1.04, shade(tc, ao));
        if ((x + z) % 2 === 0 && t.id !== 'tabor') B(cx, y + wh, cz, 0.42, 0.26, 0.42, shade(wc, 1.02));
        if (r < 0.15 && t.moss) B(cx + 0.3, y + wh * 0.2, cz + 0.51, 0.3, 0.25, 0.03, t.moss);
      } else if (k === C.f) {
        // njiva: redovi klasja (dva tona), malo nagnuto
        M = MAT.flat;
        for (let q = 0; q < 3; q++)
          for (let p = 0; p < 2; p++) {
            const hh = 0.32 + hash(x * 3 + q, z * 2 + p, 6) * 0.14;
            B(
              cx - 0.33 + q * 0.33,
              y,
              cz - 0.22 + p * 0.44,
              0.2,
              hh,
              0.16,
              shade(col('wheat', t), (0.9 + p * 0.12) * ao),
            );
          }
      } else if (k === C['.']) {
        if (r < 0.2) {
          const m = 1 + (Math.floor(r * 10) % 3);
          for (let q = 0; q < m; q++)
            B(
              cx + (hash(x, z, q + 20) - 0.5) * 0.7,
              y,
              cz + (hash(z, x, q + 30) - 0.5) * 0.7,
              0.07,
              0.17,
              0.07,
              col('tuft', t),
            );
        } else if (r < 0.24 && t.flowers?.length) {
          const fx = cx + (hash(x, z, 40) - 0.5) * 0.6,
            fz = cz + (hash(z, x, 41) - 0.5) * 0.6;
          B(fx, y, fz, 0.05, 0.16, 0.05, col('tuft', t));
          B(fx, y + 0.15, fz, 0.13, 0.09, 0.13, t.flowers[Math.floor(r * 1000) % t.flowers.length]);
        }
      } else if (k === C.R) {
        const hh = 0.35 + r * 0.9;
        B(cx, y, cz, 0.9, hh, 0.45, shade(col('stone', t), 0.85 + r * 0.15));
        if (t.moss) B(cx, y + hh, cz, 0.8, 0.05, 0.4, t.moss);
      } else if (k === C['#'] && r < 0.2 && y < 2.6) {
        B(cx + (r - 0.1) * 3, y, cz, 0.5, 0.32, 0.45, shade(col('rockDark', t), 1.05), r * 9);
      }

      // --- bocni slojevi: od najnizeg suseda do ispod gornjeg sloja, po pola polja (voxel slojevi)
      M = k === C['#'] || level[i] >= 3 ? (y >= 2.8 && t.snow ? MAT.snow : MAT.stone) : MAT.dirt;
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
          snowy = k === C['#'] && y >= 2.8 && t.snow,
          side = rocky ? col('cliff', t) : col('soil', t),
          side2 = rocky ? col('rockDark', t) : col('soilDark', t);
        let yt = y - CAP;
        if (snowy || (!rocky && !WATERY.has(k) && k !== C['='] && k !== C.c)) {
          // traka trave/snega koja visi preko ivice (kao u voxel igrama)
          const bt = Math.min(0.12, yt - low);
          B(cx, yt - bt, cz, 1.02, bt, 1.02, shade(capC, 0.85));
          yt -= bt;
        }
        for (let seg = 0; yt > low + 1e-3; seg++) {
          const yb = Math.max(low, Math.floor((yt - 1e-3) / HEIGHT_STEP) * HEIGHT_STEP),
            depth = y - yb,
            dark = Math.max(0.5, 1 - depth * 0.13) * (yb <= BOTTOM + 1e-3 ? 0.78 : 1),
            c = (seg + Math.floor(yb * 2) + (r > 0.5 ? 1 : 0)) % 2 ? side : side2;
          B(cx, yb, cz, 1, yt - yb, 1, shade(c, dark * (0.94 + hash(x, Math.floor(yb * 2), 3) * 0.12)));
          yt = yb;
        }
      }

      // --- voda i pena
      if (WATERY.has(k)) {
        water.push(i);
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const j = at(x + dx, z + dz);
          if (j >= 0 && !isVoid(j) && !WATERY.has(kind[j]) && kind[j] !== C.Z) {
            shore.push(i, dx, dz);
          }
        }
      }

      // --- drvece i ukrasi (voxel modeli preko drawProp)
      const area = areaAt(i);
      if (k === C.T && area?.trees?.length) {
        let edge = false;
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const j = at(x + dx, z + dz);
          if (j >= 0 && (ROADS.has(kind[j]) || kind[j] === C['='])) edge = true;
        }
        const list = edge && area.edgeTrees?.length ? area.edgeTrees : area.trees;
        trees.push({
          model: list[Math.floor(hash(x, z, 17) * list.length)],
          x: cx + (hash(x, z, 2) - 0.5) * 0.3,
          z: cz + (hash(x, z, 4) - 0.5) * 0.3,
          rot: hash(x, z, 6) * Math.PI * 2,
          y,
          ph: hash(x, z, 8) * 7,
        });
      } else if (area?.decor && !ROADS.has(k)) {
        const kc = CHARS[k];
        for (const [model, on, dens] of area.decor)
          if (on.includes(kc) && hash(x, z, 23 + model.length) < dens) {
            const wy = WATERY.has(k) ? waterY(i) : y;
            decor.push({
              model,
              x: cx + (hash(x, z, 24) - 0.5) * 0.5,
              z: cz + (hash(x, z, 25) - 0.5) * 0.5,
              rot: hash(x, z, 26) * Math.PI * 2,
              y: k === C['#'] ? y : wy,
              ph: hash(x, z, 27) * 5,
            });
            break;
          }
      }
    }
  return {
    x0,
    z0,
    data: new Float32Array(buf),
    mats: Uint8Array.from(mats),
    n: buf.length / STRIDE,
    water: Int32Array.from(water),
    shore: Int8Array.from(shore.map((v, k) => (k % 3 === 0 ? 0 : v))),
    shoreI: Int32Array.from(shore.filter((_, k) => k % 3 === 0)),
    trees,
    decor,
  };
}
const CHARS = Object.keys(CODE);

// ---------------------------------------------------------------------------------------------------------------
// Grubi komad za siroki pogled: spojeni redovi istog tla, jedna kocka po drvetu, staticna voda.
export function buildFarChunk(P, qx, qz) {
  const { w, h, kind, at, isVoid, th, top, wallH, shadow, waterY } = P;
  const buf = [];
  const mats = [];
  let M = 0;
  const B = (x, y, z, sx, sy, sz, c, rot = 0) => (
    buf.push(x, y, z, rot, sx, sy, sz, c[0], c[1], c[2], 1, 0, 0, 0),
    mats.push(M)
  );
  const x0 = qx * FAR_CHUNK,
    z0 = qz * FAR_CHUNK,
    x1 = Math.min(w, x0 + FAR_CHUNK),
    z1 = Math.min(h, z0 + FAR_CHUNK);
  const capColor = i => {
    const t = th(i),
      k = kind[i],
      x = i % w,
      z = (i - x) / w,
      y = top(i);
    // tlo pod drvecem i preprekama je u grubom pogledu jedna boja (vidi se samo izmedju krosnji), pa se susedna
    // polja spajaju u duze trake: manje kocki na velikim sumama
    if (k === C.T || k === C.X) return shade(shade(t.grassA, 0.82), Math.round(shadow[i] * 4) / 4);
    const p = vnoise(x, z, 6, 2);
    let c;
    if (WATERY.has(k) && k !== C.b) c = mix(t.waterDeep, t.water, k === C.s ? 0.75 : 0.4);
    else if (k === C.b) c = t.plank;
    else if (k === C[',']) c = t.path;
    else if (k === C.c || k === C.k) c = t.cobble;
    else if (k === C['='] || k === C.W || k === C.S) c = t.stone;
    else if (k === C.f) c = t.wheat;
    else if (k === C['#']) c = y >= 2.8 && t.snow ? t.snow : t.cliff;
    else if (k === C.Z) c = t.wall;
    else c = mix(t.grassA, t.grassB, Math.round(p * 3) / 3);
    return shade(c, Math.round(shadow[i] * 8) / 8);
  };
  const capY = i => (WATERY.has(kind[i]) ? (kind[i] === C.b ? top(i) + 0.42 : waterY(i) + 0.03) : top(i));
  for (let z = z0; z < z1; z++) {
    let run = -1,
      runC = null,
      runY = 0,
      runM = 0;
    const flush = xe => {
      if (run < 0) return;
      M = runM;
      B((run + xe) / 2, runY - CAP, z + 0.5, xe - run, CAP, 1, runC);
      run = -1;
    };
    for (let x = x0; x < x1; x++) {
      const i = z * w + x;
      if (isVoid(i)) {
        flush(x);
        continue;
      }
      const c = capColor(i),
        y = capY(i),
        m =
          WATERY.has(kind[i]) && kind[i] !== C.b
            ? MAT.water
            : kind[i] === C.T || kind[i] === C.X
              ? MAT.grass // tlo sume u grubom pogledu: jedna boja i materijal (duze trake)
              : cellMat(P, x, z, i, y);
      if (
        run >= 0 &&
        (y !== runY || m !== runM || c[0] !== runC[0] || c[1] !== runC[1] || c[2] !== runC[2] || x % 4 === 0)
      )
        flush(x);
      if (run < 0) ((run = x), (runC = c), (runY = y), (runM = m));
      // bocna strana (jedna kocka do najnizeg suseda)
      let low = y;
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const j = at(x + dx, z + dz);
        low = Math.min(low, isVoid(j) ? BOTTOM : capY(j));
      }
      const t = th(i);
      M = kind[i] === C['#'] ? MAT.stone : MAT.dirt;
      if (low < y - CAP - 1e-3)
        B(x + 0.5, low, z + 0.5, 1, y - CAP - low, 1, shade(kind[i] === C['#'] ? t.rockDark : t.soilDark, 0.9));
      // LOD sume u grubom pogledu: u gustoj sumi krosnja na svakom drugom polju (sahovnica), malo veca, pa se
      // izdaleka vidi ista suma sa upola manje kocki; usamljeno drvo (bez suseda drveta) se uvek crta
      const dense = () =>
        (kind[at(x + 1, z)] === C.T) +
          (kind[at(x - 1, z)] === C.T) +
          (kind[at(x, z + 1)] === C.T) +
          (kind[at(x, z - 1)] === C.T) >=
        2;
      if (kind[i] === C.T && ((x + z) % 2 === 0 || !dense())) {
        const r = hash(x, z, 1),
          s = (0.75 + r * 0.4) * ((x + z) % 2 === 0 && dense() ? 1.3 : 1),
          lf = shade(r < 0.5 ? t.leaf : t.leaf2, 0.9 + hash(x, z, 8) * 0.2);
        M = MAT.grass;
        B(x + 0.5, y + 0.5 * s, z + 0.5, 0.95 * s, 1.5 * s, 0.95 * s, lf, r * 3);
      } else if (kind[i] === C.Z) ((M = MAT.stone), B(x + 0.5, y, z + 0.5, 1, wallH[i], 1, shade(t.wall, 0.95)));
      else if (kind[i] === C.f) B(x + 0.5, y, z + 0.5, 1, 0.35, 1, shade(t.wheat, 0.95));
    }
    flush(x1);
  }
  return { x0, z0, data: new Float32Array(buf), mats: Uint8Array.from(mats), n: buf.length / STRIDE };
}

// Gradi ceo teren odjednom (testovi, merenja). CISTO (bez GL-a).
export function buildTerrain(map) {
  const P = prepareTerrain(map),
    cw = Math.ceil(P.w / CHUNK),
    ch = Math.ceil(P.h / CHUNK),
    chunks = [],
    far = [];
  for (let qz = 0; qz < ch; qz++) for (let qx = 0; qx < cw; qx++) chunks.push(buildChunk(P, qx, qz));
  for (let qz = 0; qz < Math.ceil(P.h / FAR_CHUNK); qz++)
    for (let qx = 0; qx < Math.ceil(P.w / FAR_CHUNK); qx++) far.push(buildFarChunk(P, qx, qz));
  return { w: P.w, h: P.h, cw, ch, chunks, far, kind: P.kind, level: P.level, wells: wellsOf(P), themeOf: P.th };
}

// Bunari (W polja, svaka komponenta jedan): sredina, poluprecnik, visina, tema.
function wellsOf(P) {
  const { w, h, kind, top, th } = P,
    seen = new Uint8Array(w * h),
    out = [];
  for (let i = 0; i < w * h; i++) {
    if (kind[i] !== C.W || seen[i]) continue;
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
      ((x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (z0 = Math.min(z0, z)), (z1 = Math.max(z1, z)));
      for (const q of [j + 1, j - 1, j + w, j - w])
        if (q >= 0 && q < w * h && !seen[q] && kind[q] === C.W) ((seen[q] = 1), stack.push(q));
    }
    out.push({ x: (x0 + x1 + 1) / 2, z: (z0 + z1 + 1) / 2, r: (x1 - x0 + 1) / 2, y: top(i), t: th(i) });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Teren za renderer. opts.drawProp(r, prop, y, t): crta voxel model sadrzaja (bez nje: jednostavne zamene).
// opts.castleStructures (podrazumevano true): teren crta kapije ('kapija') i odbrambene kule ('kula-odbrana-1')
// iz podataka mape; kad simulacija crta kapije i kule kao zgrade (sa zivotom i stanjem), prosledi false.
// opts.look: stalni izgled scene; bez njega izgled se glatko menja po oblasti u kojoj je kamera.
// opts.buildingState(id): stanje predstraze / kuce sela iz simulacije (0 cela, 1 gori, 2 ruševina).
const FLAME_A = [1, 0.55, 0.15],
  FLAME_B = [1, 0.8, 0.3],
  SOOT = [0.16, 0.14, 0.13];

export function createTerrain(r, map, opts = {}) {
  const P = prepareTerrain(map);
  const cw = Math.ceil(P.w / CHUNK),
    ch = Math.ceil(P.h / CHUNK),
    fw = Math.ceil(P.w / FAR_CHUNK),
    fh = Math.ceil(P.h / FAR_CHUNK);
  const near = new Array(cw * ch).fill(null), // { layer, water, shore, trees, decor, props }
    farLayers = [];
  const t0 = performance.now();
  // grubi komadi se prave tek kad zatrebaju (pogled izdaleka ili zamena za jos nenapravljen bliski komad), pa start
  // ne ceka ~pola sekunde na komade koje lobi nikad ne vidi; ostali se dograde u slobodnim frejmovima
  for (let qz = 0; qz < fh; qz++)
    for (let qx = 0; qx < fw; qx++) farLayers.push({ qx, qz, x0: qx * FAR_CHUNK, z0: qz * FAR_CHUNK, layer: null });
  function ensureFar(f) {
    if (f.layer) return f.layer;
    const c = buildFarChunk(P, f.qx, f.qz);
    f.layer = r.staticLayer('box');
    f.layer.set(c.data, c.n, c.mats);
    f.layer.visible = false;
    return f.layer;
  }
  // props mape po bliskom komadu (odsecanje), veliki i u grubom spisku
  const mapProps = (map.props ?? []).map(p => ({ ...p, ph: hash(Math.round(p.x * 10), Math.round(p.z * 10), 3) * 5 }));
  const propsByChunk = new Map(),
    farProps = [];
  for (const p of mapProps) {
    p.y = propY(p.x, p.z) + (p.dy ?? 0); // dy: pomeraj modela po visini (npr. most: koren je ispod palube)
    const k = chunkOf(p.x, p.z);
    if (!propsByChunk.has(k)) propsByChunk.set(k, []);
    propsByChunk.get(k).push(p);
    if (p.far) farProps.push(p);
  }
  // kapije i kule iz podataka (dok ih simulacija ne crta sama)
  const structs = [];
  if (opts.castleStructures !== false) {
    for (const g of map.castle?.gates ?? [])
      structs.push({ model: 'kapija', x: g.x, z: g.z, rot: g.rot, y: propY(g.x, g.z), ph: 0 });
    for (const tw of map.towers ?? [])
      structs.push({ model: 'kula-odbrana-1', x: tw.x, z: tw.z, rot: Math.PI, y: propY(tw.x, tw.z), ph: tw.x });
  }
  // predstraze i kuce sela (map.outposts, map.villages[].buildings): crtaju se kao veliki props, a opts.buildingState(id)
  // (0 cela, 1 gori, 2 ruševina) bira model ruševine, vatru i dim; bez nje (lobi, editor) su cele
  const bstate = opts.buildingState ?? (() => 0);
  const bldProps = [];
  for (const b of [...(map.outposts ?? []), ...(map.villages ?? []).flatMap(v => v.buildings ?? [])]) {
    if (!b.model) continue;
    const p = {
      model: b.model,
      x: b.x,
      z: b.z,
      rot: b.rot ?? 0,
      far: 1,
      bid: b.id,
      ph: hash(Math.round(b.x * 10), 7, 3) * 5,
    };
    p.y = propY(b.x, b.z);
    p.ruinP = b.ruin ? { ...p, model: b.ruin } : null;
    if (b.light) p.light = b.light;
    if (b.smoke) p.fx = 'dim';
    bldProps.push(p);
    const k = chunkOf(p.x, p.z);
    if (!propsByChunk.has(k)) propsByChunk.set(k, []);
    propsByChunk.get(k).push(p);
    farProps.push(p);
  }
  const wells = wellsOf(P);
  const fxProps = [...mapProps, ...bldProps].filter(p => p.fx);
  // svetla props-a (baklje, zarovi, vatre, fenjeri, bunar): [r,g,b] 0-1, poluprecnik, treperenje
  const lightProps = [...mapProps, ...bldProps]
    .filter(p => p.light)
    .map(p => ({
      x: p.x,
      y: p.y + 1,
      z: p.z,
      color: hexColor(p.light.color),
      r: p.light.r,
      flicker: p.light.flicker ?? 0,
      bid: p.bid,
    }));
  // svetlo zgrade po stanju: cela = prozori, gori = vatra (jaca, treperi), ruševina = bez svetla
  const FIRE_LIGHT = hexColor('#ff6a2a');
  const fireLights = new Map();
  const litNow = l => {
    if (!l.bid) return l;
    const st = bstate(l.bid);
    if (st === 2) return null;
    if (st === 0) return l;
    let f = fireLights.get(l);
    if (!f) fireLights.set(l, (f = { ...l, color: FIRE_LIGHT, r: l.r * 1.8, flicker: 0.5 }));
    return f;
  };
  const buildMs = performance.now() - t0;

  function chunkOf(x, z) {
    return (
      Math.min(ch - 1, Math.max(0, Math.floor(z / CHUNK))) * cw + Math.min(cw - 1, Math.max(0, Math.floor(x / CHUNK)))
    );
  }
  // visina na kojoj props stoji: vrh zida, vode (lokvanj, trska), palube mosta ili tla
  function propY(x, z) {
    const i = P.at(Math.floor(x), Math.floor(z));
    if (i < 0) return 0;
    const k = P.kind[i];
    if (k === C.Z) return P.top(i) + P.wallH[i];
    if (k === C.b) return P.level[i] * HEIGHT_STEP;
    if (k === C['~'] || k === C.s) return P.waterY(i);
    if (k === C[','] || k === C.k) return P.level[i] * HEIGHT_STEP;
    return P.top(i);
  }
  const heightAt = (x, z) => {
    const i = P.at(Math.floor(x), Math.floor(z));
    return i < 0 ? 0 : P.level[i] * HEIGHT_STEP;
  };

  let builtCount = 0;
  function ensure(k) {
    if (near[k]) return near[k];
    const qx = k % cw,
      qz = (k - qx) / cw,
      c = buildChunk(P, qx, qz),
      layer = r.staticLayer('box');
    layer.set(c.data, c.n, c.mats);
    layer.visible = false;
    builtCount++;
    near[k] = { layer, water: c.water, shoreI: c.shoreI, shore: c.shore, trees: c.trees, decor: c.decor, boxes: c.n };
    return near[k];
  }
  // pocetni komadi oko bunara (prvi frejm bez rupa)
  {
    const k0 = chunkOf(map.well.x, map.well.z),
      kx = k0 % cw,
      kz = (k0 - kx) / cw;
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -3; dx <= 3; dx++)
        if (kx + dx >= 0 && kx + dx < cw && kz + dz >= 0 && kz + dz < ch) ensure((kz + dz) * cw + kx + dx);
  }

  const visible = new Uint8Array(cw * ch);
  let mode = 'near',
    rect = [0, 0, P.w, P.h];
  const stats = { mode, nearChunks: 0, farChunks: 0, props: 0, water: 0, built: 0, ms: 0, buildMs };

  function cull(cam) {
    if (!cam?.inv) {
      mode = 'near';
      rect = [0, 0, P.w, P.h];
    } else {
      rect = groundRect(cam, BOTTOM, 5);
      const viewW = cam.viewW ?? rect[2] - rect[0];
      // histereza: ne skace napred-nazad oko granice
      mode = viewW > FAR_VIEW * (mode === 'far' ? 0.92 : 1) ? 'far' : 'near';
    }
    const [x0, z0, x1, z1] = rect;
    const t0 = performance.now(),
      want = new Uint8Array(cw * ch),
      fallback = new Uint8Array(farLayers.length),
      fcw = Math.ceil(P.w / FAR_CHUNK),
      farOf = k => {
        const qx = k % cw,
          qz = (k - qx) / cw;
        return Math.floor((qz * CHUNK) / FAR_CHUNK) * fcw + Math.floor((qx * CHUNK) / FAR_CHUNK);
      };
    let nb = 0;
    for (let k = 0; k < cw * ch; k++) {
      const qx = k % cw,
        qz = (k - qx) / cw;
      want[k] =
        mode === 'near' &&
        qx * CHUNK + CHUNK >= x0 - 2 &&
        qx * CHUNK <= x1 + 2 &&
        qz * CHUNK + CHUNK >= z0 - 2 &&
        qz * CHUNK <= z1 + 2
          ? 1
          : 0;
      // gradnja vidljivih komada sa vremenskim budzetom (bar jedan po frejmu)
      if (want[k] && !near[k] && (nb === 0 || performance.now() - t0 < BUILD_MS)) (ensure(k), nb++);
      if (want[k] && !near[k]) fallback[farOf(k)] = 1;
    }
    // komad koji jos nije napravljen: ceo njegov grubi komad se crta umesto bliskih (bez rupa pri brzom pomeranju)
    for (let k = 0; k < cw * ch; k++) {
      visible[k] = want[k] && near[k] && !fallback[farOf(k)] ? 1 : 0;
      if (near[k]) near[k].layer.visible = !!visible[k];
    }
    // u slobodnim frejmovima dogradi jos po jedan komad (da kasnije nema zastoja)
    if (nb === 0)
      for (let k = 0; k < cw * ch; k++)
        if (!near[k]) {
          ensure(k);
          break;
        }
    let nf = 0;
    if (nb === 0) {
      const f = farLayers.find(x => !x.layer);
      if (f) ensureFar(f);
    }
    farLayers.forEach((f, q) => {
      const vis =
        fallback[q] ||
        (mode === 'far' &&
          f.x0 + FAR_CHUNK >= x0 - 2 &&
          f.x0 <= x1 + 2 &&
          f.z0 + FAR_CHUNK >= z0 - 2 &&
          f.z0 <= z1 + 2);
      if (vis) ensureFar(f);
      if (f.layer) f.layer.visible = !!vis;
      nf += vis ? 1 : 0;
    });
    stats.mode = mode;
    stats.nearChunks = visible.reduce((s, v) => s + v, 0);
    stats.farChunks = nf;
    stats.built = builtCount;
  }

  // ---- voda: talasi, odsjaji i pena uz obalu (samo blizu; daleko je voda staticna u grubom sloju)
  function drawWater(t) {
    let count = 0;
    const [x0, z0, x1, z1] = rect;
    for (let k = 0; k < cw * ch && count < WATER_CAP; k++) {
      if (!visible[k]) continue;
      const c = near[k];
      for (const i of c.water) {
        const x = i % P.w,
          z = (i - x) / P.w;
        if (x < x0 - 1 || x > x1 + 1 || z < z0 - 1 || z > z1 + 1) continue;
        if (++count > WATER_CAP) break;
        const th = P.th(i),
          deep = P.kind[i] !== CODE.s,
          wave = Math.sin(t * 1.3 + x * 0.8 + z * 1.1) * 0.5 + 0.5,
          y = P.waterY(i);
        const colr = mix(th.waterDeep, th.water, (deep ? 0.3 : 0.65) + wave * 0.25 + vnoise(x, z, 4, 9) * 0.15);
        r.shape(
          'box',
          x + 0.5,
          y - 0.06,
          z + 0.5,
          1,
          0.06 + wave * 0.012,
          1,
          0,
          colr,
          deep ? 0.84 : 0.62,
          0,
          0,
          0,
          MAT.water,
        );
        const g = Math.sin(t * 0.8 + hash(x, z, 77) * 40);
        if (g > 0.92)
          r.shape('box', x + 0.5, y + 0.01, z + 0.3 + (g - 0.92) * 6, 0.36, 0.02, 0.07, 0, th.foam, 0.9, 0, 0, 0.6);
      }
      // pena: traka uz kopno, pulsira
      for (let q = 0; q < c.shoreI.length; q++) {
        const i = c.shoreI[q],
          dx = c.shore[q * 3 + 1],
          dz = c.shore[q * 3 + 2],
          x = i % P.w,
          z = (i - x) / P.w,
          th = P.th(i),
          y = P.waterY(i),
          p = 0.5 + 0.5 * Math.sin(t * 1.7 + x * 0.9 + z * 0.7);
        const along = dz !== 0;
        r.shape(
          'box',
          x + 0.5 + dx * (0.4 - p * 0.06),
          y - 0.005,
          z + 0.5 + dz * (0.4 - p * 0.06),
          along ? 1 : 0.16 + p * 0.08,
          0.03,
          along ? 0.16 + p * 0.08 : 1,
          0,
          th.foam,
          0.55 + p * 0.3,
          0,
          0,
          0.5,
        );
      }
    }
    stats.water = count;
  }

  function drawWells(t, cleanness) {
    for (const wl of wells) {
      const c = Math.max(0, Math.min(1, cleanness)),
        muddy = [0.42, 0.33, 0.2],
        clear = [0.36, 0.78, 1],
        colr = mix(muddy, clear, c),
        y = wl.y + 0.45 + Math.sin(t * 2) * 0.015,
        R = Math.min(1.45, wl.r * 0.73);
      r.shape('cyl', wl.x, y - 0.04, wl.z, R * 2, 0.04, R * 2, t * 0.1, colr, 0.88, 0, 0, 0.25 * c, MAT.water);
      for (let q = 0; q < 3; q++) {
        const k = (t * (0.25 + 0.25 * c) + q / 3) % 1;
        r.ring(wl.x, wl.z, 0.15 + k * (R - 0.15), mix(muddy, [0.9, 0.98, 1], c * 0.8 + 0.2), (1 - k) * 0.55, y + 0.01);
      }
      if (c > 0.3) r.shape('cyl', wl.x, y, wl.z, 0.5, 0.02, 0.5, 0, [1, 1, 1], 0.5 * c, 0, 0, 1);
    }
  }

  // teleport ploce: prsten koji pulsira i iskre koje se dizu
  function drawTeleports(t) {
    const [x0, z0, x1, z1] = rect;
    for (const p of map.teleports ?? []) {
      if (p.x < x0 - 2 || p.x > x1 + 2 || p.z < z0 - 2 || p.z > z1 + 4) continue;
      const y = heightAt(p.x, p.z) + 0.2,
        k = (t * 0.6 + hash(Math.floor(p.x), Math.floor(p.z)) * 3) % 1;
      r.ring(p.x, p.z, 0.6 + k * 0.9, [0.55, 0.85, 1], (1 - k) * 0.8, y);
      if (mode === 'near')
        for (let q = 0; q < 3; q++) {
          const u = (t * 0.5 + q / 3) % 1,
            a = q * 2.1 + t * 0.7;
          r.shape(
            'box',
            p.x + Math.cos(a) * 0.7,
            y + u * 1.4,
            p.z + Math.sin(a) * 0.7,
            0.07,
            0.07,
            0.07,
            a,
            [0.7, 0.95, 1],
            0.9 * (1 - u),
            0,
            0,
            1,
          );
        }
    }
  }

  // dim nad vatrama (props sa fx: 'dim'), magla nad mocvarom, svici u sumi i mocvari, prasina na trgu
  function drawAtmosphere(t) {
    const [x0, z0, x1, z1] = rect;
    for (const p of bldProps) {
      if (p.x < x0 - 3 || p.x > x1 + 3 || p.z < z0 - 3 || p.z > z1 + 5 || bstate(p.bid) !== 1) continue;
      // zgrada gori: plamenovi i gust crni dim (nekoliko kocki po zgradi, bez novih objekata)
      for (let q = 0; q < 6; q++) {
        const u = (t * 0.9 + q / 6 + p.ph) % 1,
          a = q * 2.4 + p.ph,
          rr = 0.6 + (q % 3) * 0.35,
          fx = p.x + Math.cos(a) * rr,
          fz = p.z + Math.sin(a) * rr,
          s = 0.34 * (1 - u) + 0.08;
        r.shape(
          'box',
          fx,
          p.y + 0.2 + u * 1.6,
          fz,
          s,
          s * 1.4,
          s,
          u * 3,
          q % 2 ? FLAME_A : FLAME_B,
          0.9 * (1 - u),
          0,
          0,
          1,
        );
      }
      for (let q = 0; q < 5; q++) {
        const u = (t * 0.25 + q / 5 + p.ph) % 1,
          s = 0.3 + u * 0.9;
        r.shape(
          'box',
          p.x + Math.sin(t * 0.7 + q) * 0.4 * u,
          p.y + 1.4 + u * 3.6,
          p.z - u * 0.6,
          s,
          s,
          s,
          u * 2 + q,
          SOOT,
          0.55 * (1 - u),
        );
      }
    }
    for (const p of fxProps) {
      if (p.x < x0 - 2 || p.x > x1 + 2 || p.z < z0 - 2 || p.z > z1 + 4) continue;
      if (p.bid && bstate(p.bid) !== 0) continue; // dimnjak srusene kuce ne dimi
      for (let q = 0; q < 4; q++) {
        const u = (t * 0.35 + q / 4 + p.ph) % 1,
          s = 0.18 + u * 0.4;
        r.shape(
          'box',
          p.x + Math.sin(t + q * 2) * 0.15 * u,
          p.y + 0.7 + u * 2.2,
          p.z - u * 0.3,
          s,
          s,
          s,
          u * 2 + q,
          [0.55, 0.52, 0.5],
          0.45 * (1 - u),
        );
      }
    }
    if (mode !== 'near') return;
    const step = 6,
      gx0 = Math.max(0, Math.floor(x0 / step)),
      gz0 = Math.max(0, Math.floor(z0 / step)),
      gx1 = Math.min(Math.floor(P.w / step), Math.ceil(x1 / step)),
      gz1 = Math.min(Math.floor(P.h / step), Math.ceil(z1 / step));
    let budget = 260;
    for (let gz = gz0; gz <= gz1 && budget > 0; gz++)
      for (let gx = gx0; gx <= gx1 && budget > 0; gx++) {
        const cx = gx * step + 3,
          cz = gz * step + 3,
          i = P.at(cx, cz);
        if (i < 0 || P.isVoid(i)) continue;
        const id = P.th(i).id,
          hsh = hash(gx, gz, 61);
        if (id === 'mocvara' && hsh < 0.6 && WATERY.has(P.kind[i]) && P.kind[i] !== C.b) {
          // magla: meke mrlje (mekana ivica u shaderu senki) u dva sloja, lagano plove i dise
          const y = P.waterY(i) + 0.25 + hsh * 0.3,
            dx = Math.sin(t * 0.08 + hsh * 20) * 2,
            a = 0.07 + 0.03 * Math.sin(t * 0.3 + hsh * 9);
          r.blob(cx + dx * 0.5, cz, 2.5 + hsh * 2, a, y, FOG);
          r.blob(cx - dx * 0.4 + 1, cz + 1, 2 + hsh * 1.5, a * 0.8, y + 0.35, FOG);
          budget -= 2;
        }
        if ((id === 'suma' || id === 'mocvara') && hsh > 0.55) {
          // svici: male svetle tacke koje krivudaju
          for (let q = 0; q < 2; q++) {
            const a = t * (0.4 + q * 0.2) + hsh * 30 + q * 3,
              y = P.top(i) + 0.8 + Math.sin(a * 1.7) * 0.4,
              blink = 0.5 + 0.5 * Math.sin(t * 3 + q * 5 + hsh * 40);
            r.shape(
              'box',
              cx + Math.cos(a) * 2,
              y,
              cz + Math.sin(a * 1.3) * 2,
              0.07,
              0.07,
              0.07,
              0,
              [1, 0.95, 0.45],
              0.4 + blink * 0.6,
              0,
              0,
              1,
            );
            budget--;
          }
        }
        if (id === 'rusevine' && hsh > 0.6) {
          const a = t * 0.2 + hsh * 50,
            u = (t * 0.07 + hsh) % 1;
          r.shape(
            'box',
            cx + Math.cos(a) * 2,
            P.top(i) + 0.4 + u * 2,
            cz + Math.sin(a) * 2,
            0.05,
            0.05,
            0.05,
            0,
            [1, 0.92, 0.7],
            0.6 * Math.sin(u * Math.PI),
            0,
            0,
            0.8,
          );
          budget--;
        }
      }
  }

  function drawProps(t) {
    let count = 0;
    const draw = (p, cap = Infinity) => {
      if (count >= cap) return;
      count++;
      if (p.bid && bstate(p.bid) !== 0) {
        if (p.ruinP && opts.drawProp) opts.drawProp(r, p.ruinP, p.y, t + p.ph);
        return;
      }
      if (opts.drawProp) opts.drawProp(r, p, p.y, t + p.ph);
      else r.shape('box', p.x, p.y, p.z, 0.4, 0.8, 0.4, p.rot ?? 0, [0.35, 0.55, 0.3]);
    };
    const [x0, z0, x1, z1] = rect,
      inView = p => p.x > x0 - 3 && p.x < x1 + 3 && p.z > z0 - 3 && p.z < z1 + 6;
    if (mode === 'near') {
      for (let k = 0; k < cw * ch; k++) {
        if (!visible[k]) continue;
        for (const p of propsByChunk.get(k) ?? []) if (inView(p)) draw(p);
        for (const p of near[k].trees) if (inView(p)) draw(p, PROP_CAP);
      }
      for (let k = 0; k < cw * ch; k++) {
        if (!visible[k]) continue;
        for (const p of near[k].decor) if (inView(p)) draw(p, PROP_CAP);
      }
    } else for (const p of farProps) if (inView(p)) draw(p);
    for (const p of structs) if (inView(p)) draw(p);
    stats.props = count;
  }

  // izgled scene po oblasti u kojoj je sredina kamere; glatko mesanje (novi objekat samo kad se promeni)
  let lookCur = null,
    lookFresh = true;
  function sceneLook(cam, dt) {
    if (opts.look) return opts.look;
    const cx = cam?.cx ?? map.well.x,
      cz = cam?.cz ?? map.well.z,
      i = P.at(Math.floor(cx), Math.floor(cz)),
      target = (i >= 0 && !P.isVoid(i) ? P.th(i) : terrainTheme('dvor')).look;
    if (!lookCur) lookCur = structuredCloneLook(target);
    const k = Math.min(1, dt * 1.5);
    let changed = false;
    for (const key of Object.keys(target)) {
      const a = lookCur[key],
        b = target[key];
      if (Array.isArray(b))
        for (let q = 0; q < b.length; q++) {
          const v = a[q] + (b[q] - a[q]) * k;
          if (Math.abs(v - a[q]) > 1e-4) ((a[q] = v), (changed = true));
        }
      else if (typeof b === 'number' && Math.abs(a - b) > 1e-4) ((lookCur[key] = a + (b - a) * k), (changed = true));
    }
    if (changed || lookFresh) ((lookFresh = false), (lookCur = { ...lookCur }));
    return lookCur;
  }

  const size = { w: P.w, h: P.h };
  let lastT = null;
  return {
    data: P,
    heightAt,
    // Po frejmu, posle r.begin(): izgled, odsecanje komada, animirani delovi. cleanness = cistoca bunara 0..1.
    draw(cam, t = 0, cleanness = 1) {
      const s0 = performance.now(),
        dt = lastT === null ? 1 : Math.max(0, Math.min(0.25, t - lastT));
      lastT = t;
      r.setLook(sceneLook(cam, dt), size);
      cull(cam);
      if (mode === 'near') drawWater(t);
      else stats.water = 0;
      drawWells(t, cleanness);
      drawTeleports(t);
      drawAtmosphere(t);
      drawProps(t);
      stats.ms = performance.now() - s0;
    },
    stats: () => ({ ...stats }),
    // Svetla u vidnom polju (posle draw), najvise `max`, najbliza sredini kamere prva. Renderer ih koristi za
    // tackasta svetla nocu; `all: true` vraca sva svetla mape.
    lights({ max = 64, all = false } = {}) {
      const [x0, z0, x1, z1] = rect,
        cx = (x0 + x1) / 2,
        cz = (z0 + z1) / 2,
        out = (
          all
            ? lightProps
            : lightProps.filter(l => l.x > x0 - l.r && l.x < x1 + l.r && l.z > z0 - l.r && l.z < z1 + l.r)
        )
          .map(litNow)
          .filter(Boolean);
      out.sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz));
      return out.slice(0, max);
    },
    visibleChunks: () => (mode === 'near' ? stats.nearChunks : stats.farChunks),
    dispose() {
      for (const c of near) c?.layer.dispose();
      for (const f of farLayers) f.layer?.dispose();
    },
  };
}

function hexColor(h) {
  const v = parseInt(String(h).slice(1), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

function structuredCloneLook(l) {
  const o = {};
  for (const [k, v] of Object.entries(l)) o[k] = Array.isArray(v) ? [...v] : v;
  return o;
}
