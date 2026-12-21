// Proceduralne PBR teksture za junake (bez preuzimanja): visina iz suma -> normal mapa, plus mapa hrapavosti.
// Pravi se jednom po vrsti (kes), u canvas-u. Sablon je funkcija h(u, v) u [0, 1] nad periodicnom mrezom, pa se
// tekstura ponavlja bez sava.
const cache = new Map();

// periodicni value noise (period p celija), glatka interpolacija
function pnoise(u, v, p, seed) {
  const x = u * p,
    y = v * p,
    xi = Math.floor(x),
    yi = Math.floor(y),
    fx = x - xi,
    fy = y - yi;
  const h = (i, j) => {
    const a = ((((i % p) + p) % p) * 374761393 + (((j % p) + p) % p) * 668265263 + seed * 2147483647) | 0;
    let t = (a ^ (a >>> 13)) * 1274126177;
    t ^= t >>> 16;
    return ((t >>> 0) % 10000) / 10000;
  };
  const sx = fx * fx * (3 - 2 * fx),
    sy = fy * fy * (3 - 2 * fy);
  const a = h(xi, yi),
    b = h(xi + 1, yi),
    c = h(xi, yi + 1),
    d = h(xi + 1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const fbm = (u, v, p, seed, oct = 4) => {
  let s = 0,
    a = 0.5,
    n = 0;
  for (let o = 0; o < oct; o++) ((s += pnoise(u, v, p << o, seed + o) * a), (n += a), (a *= 0.5));
  return s / n;
};

// Sabloni visine (u, v u [0,1)); svaki je periodican.
export const PATTERNS = {
  // tkanina: dve niti koje se ukrstaju (vuna dolame, pojas, pantalone)
  weave: (u, v) => {
    const n = 48,
      a = Math.sin(u * n * Math.PI * 2) * 0.5 + 0.5,
      b = Math.sin(v * n * Math.PI * 2) * 0.5 + 0.5,
      over = (Math.floor(u * n) + Math.floor(v * n)) & 1;
    return (over ? a * 0.7 + b * 0.3 : b * 0.7 + a * 0.3) * 0.75 + fbm(u, v, 8, 3) * 0.25;
  },
  // koza: krupna zrna i bore (cizme, kais)
  leather: (u, v) => Math.pow(fbm(u, v, 16, 11, 3), 1.6) * 0.7 + fbm(u, v, 64, 5, 2) * 0.3,
  // krzno: duge pruge u jednom smeru (kalpak)
  fur: (u, v) => fbm(u * 0.25, v, 64, 21, 3) * 0.8 + pnoise(u, v, 128, 9) * 0.2,
  // kosa i brkovi: fine pruge duz dlake
  hair: (u, v) => fbm(u, v * 0.1, 96, 33, 2),
  // metal: fina zrnca i ogrebotine (buzdovan, kopce)
  metal: (u, v) => {
    const scratch = Math.max(0, 1 - Math.abs(Math.sin((u * 3 + v * 11) * Math.PI * 2 + fbm(u, v, 4, 2) * 9)) * 40);
    return fbm(u, v, 32, 7, 3) * 0.6 + scratch * 0.4;
  },
  // drvo: godovi duz drske
  wood: (u, v) => Math.sin((u * 18 + fbm(u, v, 8, 4) * 2.5) * Math.PI * 2) * 0.35 + 0.5 + fbm(u, v, 32, 8) * 0.15,
  // koza lica: sitne pore, skoro glatko
  skin: (u, v) => fbm(u, v, 64, 41, 2) * 0.5 + 0.5,
  // pancir (verizi): prstenovi u redovima, svaki drugi red pomeren za pola prstena
  mail: (u, v) => {
    const n = 32,
      row = Math.floor(v * n),
      x = u * n + (row & 1 ? 0.5 : 0),
      fx = x - Math.floor(x) - 0.5,
      fy = v * n - row - 0.5,
      d = Math.hypot(fx, fy * 1.25);
    return Math.max(0, 1 - Math.abs(d - 0.32) * 7) * 0.85 + fbm(u, v, 16, 13, 2) * 0.15;
  },
  // ploca oklopa: glatka, sa urezanim spiralnim ornamentom i sitnim udarcima
  engrave: (u, v) => {
    const w = Math.sin((u * 6 + Math.sin(v * Math.PI * 2 * 3) * 0.35) * Math.PI * 2),
      line = Math.max(0, 1 - Math.abs(w) * 9) * 0.5;
    return 0.6 - line + fbm(u, v, 32, 17, 2) * 0.1;
  },
};

// Normal mapa i hrapavost iz sablona. strength: koliko je reljef izrazen; rough: [min, max] po visini (udubljenja
// su hrapavija). Vraca { normal, rough } kao THREE.CanvasTexture sa ponavljanjem.
export function patternMaps(THREE, name, { size = 256, strength = 2, rough = [0.6, 0.9] } = {}) {
  const key = `${name}:${size}:${strength}:${rough}`;
  if (cache.has(key)) return cache.get(key);
  const f = PATTERNS[name],
    h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = f(x / size, y / size);
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  };
  const nc = mk(),
    rc = mk(),
    nd = nc.getContext('2d').createImageData(size, size),
    rd = rc.getContext('2d').createImageData(size, size);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength,
        dy = (at(x, y + 1) - at(x, y - 1)) * strength,
        l = Math.hypot(dx, dy, 1),
        i = (y * size + x) * 4;
      nd.data[i] = (-dx / l) * 127.5 + 127.5;
      nd.data[i + 1] = (dy / l) * 127.5 + 127.5;
      nd.data[i + 2] = (1 / l) * 127.5 + 127.5;
      nd.data[i + 3] = 255;
      const rv = rough[1] + (rough[0] - rough[1]) * at(x, y);
      rd.data[i] = rd.data[i + 1] = rd.data[i + 2] = Math.round(rv * 255);
      rd.data[i + 3] = 255;
    }
  nc.getContext('2d').putImageData(nd, 0, 0);
  rc.getContext('2d').putImageData(rd, 0, 0);
  const tex = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const out = { normal: tex(nc, false), rough: tex(rc, false) };
  cache.set(key, out);
  return out;
}
