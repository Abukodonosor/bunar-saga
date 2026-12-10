// Generator mape "Dolina osam staza" (deterministicki). Mapa u dolina-osam.js je njegov izlaz, posle doteran u
// editoru po potrebi; ponovo se pravi sa:
//   node --input-type=module -e "import g from './public/content/maps/gen/dolina-osam.gen.js'; \
//     import { mapToModule } from './public/engine/world/format.js'; \
//     process.stdout.write(mapToModule(g(), 'Napravljeno generatorom gen/dolina-osam.gen.js'))" \
//     > public/content/maps/dolina-osam.js && npx prettier --write public/content/maps/dolina-osam.js
// Nije u registru: igra ucitava samo gotov podatak.
import { encodeTerrain, CODE } from '../../../engine/world/format.js';

const W = 122,
  H = 96,
  P = 96; // play deo je [0, 0, 96, 96]; desno od njega su arene
const CX = 48,
  CZ = 48;

function hash(a, b, s = 0) {
  let n = Math.imul(a + 1 + s * 31, 374761393) ^ Math.imul(b + 7, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
// Glatki sum (value noise, dve oktave): mrlje sume, jezera, brda.
function noise(x, z, scale, seed) {
  const f = (sx, sz, s) => {
    const x0 = Math.floor(sx),
      z0 = Math.floor(sz),
      tx = sx - x0,
      tz = sz - z0,
      u = tx * tx * (3 - 2 * tx),
      v = tz * tz * (3 - 2 * tz);
    const a = hash(x0, z0, s),
      b = hash(x0 + 1, z0, s),
      c = hash(x0, z0 + 1, s),
      d = hash(x0 + 1, z0 + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return f(x / scale, z / scale, seed) * 0.7 + f((x * 2.3) / scale, (z * 2.3) / scale, seed + 9) * 0.3;
}

const LANES = [
  // id, order, kraj staze (kasarna), najveci nivo pri kraju
  ['sever', 1, 48, 5, 2],
  ['jug', 2, 48, 90, 1],
  ['istok', 3, 90, 48, 2],
  ['zapad', 4, 5, 48, 1],
  ['severoistok', 5, 87, 8, 3],
  ['jugozapad', 6, 8, 87, 2],
  ['jugoistok', 7, 87, 87, 1],
  ['severozapad', 8, 8, 8, 1],
];

const REGIONS = [
  { id: 'mocvara', theme: 'mocvara', rect: [0, 0, 48, 48] },
  { id: 'planina', theme: 'planina', rect: [48, 0, 48, 48] },
  { id: 'suma', theme: 'suma', rect: [0, 48, 48, 48] },
  { id: 'polje', theme: 'polje', rect: [48, 48, 48, 48] },
];

export default function generate() {
  const kind = new Array(W * H).fill('_'),
    level = new Uint8Array(W * H),
    lock = new Uint8Array(W * H); // 1 = staza/trg, filer i ukrasi ga ne diraju
  const at = (x, z) => z * W + x;
  const ok = (x, z) => x >= 0 && z >= 0 && x < W && z < H;
  const set = (x, z, k, l) => {
    if (!ok(x, z)) return;
    kind[at(x, z)] = k;
    if (l !== undefined) level[at(x, z)] = l;
  };
  const regionOf = (x, z) => (z < 48 ? (x < 48 ? 'mocvara' : 'planina') : x < 48 ? 'suma' : 'polje');

  // 1) filer po oblasti: gust zid prepreka sa poljanama, da staze izgledaju kao prosecene kroz kraj
  for (let z = 0; z < P; z++)
    for (let x = 0; x < P; x++) {
      const r = regionOf(x, z),
        n = noise(x, z, 9, 1),
        m = noise(x, z, 5, 2),
        k = hash(x, z, 3);
      if (r === 'mocvara') {
        if (n < 0.5) set(x, z, '~', 0);
        else if (n < 0.55) set(x, z, 's', 0);
        else set(x, z, k < 0.5 ? 'T' : '.', m > 0.75 ? 2 : 1);
      } else if (r === 'planina') {
        const l = Math.min(4, 2 + Math.floor(n * 3.2));
        if (m > 0.62 && l <= 3) set(x, z, k < 0.35 ? 'T' : '.', l);
        else set(x, z, '#', l);
      } else if (r === 'suma') {
        const l = 1 + (n > 0.62 ? 1 : 0) + (n > 0.78 ? 1 : 0);
        set(x, z, m > 0.7 && k < 0.7 ? '.' : k < 0.9 ? 'T' : '.', l);
      } else {
        // polje: njive (prohodne) izmedju zivica od drveca; malo brdo na jugoistoku
        const hedge = x % 12 === 0 || z % 10 === 0;
        const hill = Math.hypot(x - 76, z - 64) < 7 ? 2 : 1;
        set(x, z, hedge && k < 0.8 ? 'T' : n > 0.72 && k < 0.5 ? 'T' : '.', hill);
      }
    }

  // 2) reka iz planine kroz polje (kanjon u planini), sa jezerom u polju
  for (let t = 0; t <= 1; t += 0.002) {
    const x = 70 + Math.sin(t * 5) * 4 + t * 8,
      z = 2 + t * 92;
    if (z > 94) break;
    const wdt = 1.6 + (regionOf(Math.round(x), Math.round(z)) === 'polje' ? 0.6 : 0);
    for (let dz = -3; dz <= 3; dz++)
      for (let dx = -3; dx <= 3; dx++) {
        const cx = Math.round(x + dx),
          cz = Math.round(z + dz),
          d = Math.hypot(dx, dz);
        if (!ok(cx, cz) || cx >= P || cz >= P) continue;
        if (d <= wdt) set(cx, cz, '~', 0);
        else if (d <= wdt + 1.2 && kind[at(cx, cz)] !== '~') set(cx, cz, 's', 0);
      }
  }
  for (let z = 70; z < 90; z++)
    for (let x = 56; x < 78; x++) {
      const d = Math.hypot((x - 66) / 1.3, z - 80) + noise(x, z, 4, 5) * 2;
      if (d < 5.5) set(x, z, '~', 0);
      else if (d < 6.8) set(x, z, 's', 0);
    }

  // 3) staze: put od kraja ka bunaru sa blagim krivudanjem, nivo raste ka kraju staze stepenicima od 1
  const carve = (x, z, ch, l, force) => {
    if (!ok(x, z) || x >= P || z >= P) return;
    const i = at(x, z);
    if (lock[i] && !force) return;
    kind[i] = ch;
    level[i] = l;
  };
  for (const [, , ex, ez, top] of LANES) {
    const len = Math.hypot(ex - CX, ez - CZ),
      nx = -(ez - CZ) / len,
      nz = (ex - CX) / len,
      phase = hash(ex, ez, 7) * 6;
    for (let s = 0; s <= len; s += 0.25) {
      const t = s / len,
        wig = Math.sin(t * Math.PI * 2.2 + phase) * 2.2 * Math.sin(t * Math.PI);
      const px = CX + (ex - CX) * t + nx * wig,
        pz = CZ + (ez - CZ) * t + nz * wig;
      // stepenici: nivo = 1 do pola puta, pa po jedan nivo na svakih ~8 polja do `top`
      const l = Math.min(top, 1 + Math.max(0, Math.floor((s - len * 0.45) / 8)));
      for (let dz = -4; dz <= 4; dz++)
        for (let dx = -4; dx <= 4; dx++) {
          const d = Math.hypot(dx, dz),
            cx = Math.round(px + dx),
            cz = Math.round(pz + dz);
          if (!ok(cx, cz) || cx >= P || cz >= P) continue;
          const i = at(cx, cz);
          if (d <= 1.6) {
            // van mocvare staza preko vode je most; u mocvari nasip (zemlja)
            const wet = kind[i] === '~' || kind[i] === 'b' || (kind[i] === 's' && level[i] === 0);
            carve(cx, cz, wet && regionOf(cx, cz) !== 'mocvara' ? 'b' : ',', l, true);
            lock[i] = 1;
          } else if (d <= 3.4 && !lock[i]) {
            const swamp = regionOf(cx, cz) === 'mocvara';
            // reka ostaje duboka uz most (most se vidi); u mocvari je uz nasip plicak
            if (kind[i] === '~' && !swamp) continue;
            const wet = kind[i] === '~' || kind[i] === 's';
            carve(cx, cz, wet ? 's' : '.', wet ? 0 : l);
            if (kind[i] === '.') lock[i] = 2;
          }
        }
    }
  }

  // 4) dvoriste kasarne na kraju svake staze (sto ravnije, da se kasarna i kula vide)
  for (const [, , ex, ez, top] of LANES)
    for (let dz = -5; dz <= 5; dz++)
      for (let dx = -5; dx <= 5; dx++) {
        const cx = ex + dx,
          cz = ez + dz,
          d = Math.hypot(dx, dz);
        if (cx < 1 || cz < 1 || cx >= P - 1 || cz >= P - 1 || d > 5.2) continue;
        carve(cx, cz, d < 3.2 ? '=' : ',', top, true);
        lock[at(cx, cz)] = 1;
      }

  // 5) trg: kamen oko bunara, trava do ruba, stubovi rusevina izmedju ulaza staza
  for (let dz = -13; dz <= 13; dz++)
    for (let dx = -13; dx <= 13; dx++) {
      const d = Math.hypot(dx + 0.5, dz + 0.5),
        cx = CX + dx,
        cz = CZ + dz;
      if (d > 12.5) continue;
      carve(cx, cz, d < 8 ? '=' : kind[at(cx, cz)] === ',' ? ',' : '.', 1, true);
      lock[at(cx, cz)] = 1;
    }
  for (let a = 0; a < 8; a++) {
    const ang = ((a + 0.5) / 8) * Math.PI * 2;
    for (const r of [10.5, 11.5])
      set(Math.round(CX - 0.5 + Math.cos(ang) * r), Math.round(CZ - 0.5 + Math.sin(ang) * r), 'R', 1);
  }
  for (let z = CZ - 2; z < CZ + 2; z++) for (let x = CX - 2; x < CX + 2; x++) set(x, z, 'W', 1);
  for (let z = 55; z < 57; z++) for (let x = 47; x < 50; x++) set(x, z, 'S', 1);

  // 6) zgrade: kuce u polju, rusevine u sumi i mocvari, osmatracnica u planini (samo na slobodnu zemlju)
  const free = (x0, z0, w, h) => {
    for (let z = z0 - 2; z <= z0 + h + 1; z++)
      for (let x = x0 - 2; x <= x0 + w + 1; x++)
        if (!ok(x, z) || x >= P || z >= P || lock[at(x, z)] || '~BRWS'.includes(kind[at(x, z)])) return false;
    return true;
  };
  const build = (x0, z0, w, h, ch) => {
    if (!free(x0, z0, w, h)) return false;
    const l = level[at(x0, z0)] || 1;
    for (let z = z0 - 1; z <= z0 + h; z++)
      for (let x = x0 - 1; x <= x0 + w; x++) {
        const inner = x >= x0 && x < x0 + w && z >= z0 && z < z0 + h;
        if (inner) set(x, z, ch, l);
        else if (kind[at(x, z)] !== 'B') set(x, z, hash(x, z, 4) < 0.3 ? 'T' : '.', l); // dvoriste oko kuce
      }
    return true;
  };
  const tries = [
    ['polje', 'B', 3, 3, 7],
    ['polje', 'B', 4, 3, 4],
    ['suma', 'R', 2, 1, 10],
    ['mocvara', 'R', 2, 2, 8],
    ['planina', 'B', 3, 3, 3],
  ];
  for (const [reg, ch, bw, bh, count] of tries) {
    let placed = 0;
    for (let i = 0; i < 400 && placed < count; i++) {
      const [rx, rz] = REGIONS.find(r => r.id === reg).rect,
        x = rx + 3 + Math.floor(hash(i, bw * 13 + bh, 11 + ch.charCodeAt(0)) * 40),
        z = rz + 3 + Math.floor(hash(bh, i, 17 + bw) * 40);
      if (Math.hypot(x - CX, z - CZ) < 15) continue;
      if (build(x, z, bw, bh, ch)) placed++;
    }
  }

  // 7) obod play dela: uvek prepreka (ne izlazi se iz doline), tema po oblasti
  for (let i = 0; i < P; i++)
    for (const [x, z] of [
      [i, 0],
      [i, P - 1],
      [0, i],
      [P - 1, i],
    ]) {
      const r = regionOf(x, z);
      set(
        x,
        z,
        r === 'planina' ? '#' : r === 'mocvara' ? 'T' : 'T',
        Math.max(level[at(x, z)], r === 'planina' ? 4 : 2),
      );
    }

  // 8) arene: zatvorene sobe desno od doline (samo teleportom); zidovi visoki, pod ravan, ukrasi po temi
  const arenas = [];
  const THEMES = ['mocvara', 'suma', 'planina', 'polje'];
  for (let a = 0; a < 4; a++) {
    const x0 = 99,
      z0 = 1 + a * 24,
      aw = 22,
      ah = 22,
      th = THEMES[a];
    for (let z = z0; z < z0 + ah; z++)
      for (let x = x0; x < x0 + aw; x++) {
        const edge = x === x0 || z === z0 || x === x0 + aw - 1 || z === z0 + ah - 1;
        const lx = x - x0,
          lz = z - z0,
          k = hash(x, z, 21);
        if (edge) {
          set(x, z, th === 'suma' ? 'T' : '#', 3);
          continue;
        }
        let ch = th === 'planina' || th === 'polje' ? '=' : '.',
          l = 1;
        if (th === 'mocvara' && noise(x, z, 3, 8) > 0.7) ch = 's';
        if (th === 'mocvara' && (lx === 1 || lz === 1 || lx === aw - 2 || lz === ah - 2) && k < 0.5) ch = 'T';
        if (th === 'suma' && (lx === 1 || lz === 1 || lx === aw - 2 || lz === ah - 2) && k < 0.7) ch = 'T';
        if (th === 'planina' && Math.hypot(lx - 10.5, lz - 9.5) < 4.5) l = 2; // uzvisenje za bosa
        if (th === 'polje' && (lx === 5 || lx === 16) && (lz === 5 || lz === 14)) ch = 'R';
        if (th === 'planina' && (lx === 4 || lx === 17) && (lz === 4 || lz === 15)) ch = '#';
        set(x, z, ch, ch === 's' ? 0 : l);
      }
    arenas.push({
      id: `arena-${a + 1}`,
      theme: th,
      rect: [x0, z0, aw, ah],
      entry: { x: x0 + 11, z: z0 + 18.5 },
      bossSpawn: { x: x0 + 11, z: z0 + 8 },
    });
  }

  // 9) staze: kasarna na kraju, cudovista izlaze 4 polja blize bunaru, ledena kula 6 blize i 3 u stranu
  const lanes = LANES.map(([id, order, ex, ez]) => {
    const len = Math.hypot(ex - CX, ez - CZ),
      ux = (CX - ex) / len,
      uz = (CZ - ez) / len,
      r = v => Math.round(v * 2) / 2;
    return {
      id,
      order,
      spawn: { x: r(ex + 0.5 + ux * 4), z: r(ez + 0.5 + uz * 4) },
      barracks: { x: ex + 0.5, z: ez + 0.5 },
      iceTower: { x: r(ex + 0.5 + ux * 6 - uz * 3), z: r(ez + 0.5 + uz * 6 + ux * 3) },
    };
  });

  const codes = Uint8Array.from(kind, c => CODE[c]);
  const props = [];
  for (let a = 0; a < 4; a++) {
    const ang = (a / 4) * Math.PI * 2 + Math.PI / 4;
    props.push({ model: 'fenjer', x: CX + Math.cos(ang) * 6, z: CZ + Math.sin(ang) * 6, rot: 0 });
  }
  for (const p of props) ((p.x = Math.round(p.x * 10) / 10), (p.z = Math.round(p.z * 10) / 10));
  return {
    id: 'dolina-osam',
    name: 'Dolina osam staza',
    size: [W, H],
    play: [0, 0, P, P],
    regions: REGIONS,
    well: { x: CX, z: CZ },
    shop: { x: 48, z: 56, r: 3 },
    lanes,
    arenas,
    props,
    terrain: encodeTerrain(W, H, codes, level),
  };
}
