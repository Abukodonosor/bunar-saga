// Zajednicki alat za modele druzine Predanja: tri tona po boji, zaobljene kutije, automatsko senchenje delova,
// kostur junaka (kukovi, noge, trup, glava, ruke) i osnovne animacije koje svaki model dopuni svojim gestovima.
// Nije engine: samo pomocne funkcije nad builder API-jem, da sedam junaka dele isti stil bez ponavljanja koda.
import { shade } from '../../../engine/voxel/builder.js';

// Porodica boja kao u Adventure Pack-u: osnovna, svetlija (~1.28) za gornje ivice i tamnija (~0.68) za donje.
export const tones = colors => {
  const out = {};
  for (const [k, hex] of Object.entries(colors)) {
    out[k] = hex;
    out[k + 'L'] = shade(hex, 1.28);
    out[k + 'D'] = shade(hex, 0.68);
  }
  return out;
};

// Kutija zaobljenih ivica: voxel ostaje ako je unutar "zaobljenja" poluprecnika r (r=1 skida samo ivice,
// r=2 daje mekan, skoro okrugao oblik). flatBottom/flatBack ne zaobljavaju donju/zadnju stranu.
export function rbox(
  p,
  x0,
  y0,
  z0,
  x1,
  y1,
  z1,
  c,
  { r = 1, flatBottom = false, flatBack = false, flatTop = false } = {},
) {
  const band = (v, a, b, lo = true, hi = true) => Math.max(0, lo ? a + r - v : 0, hi ? v - (b - r) : 0);
  for (let z = z0; z <= z1; z++)
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const ex = band(x, x0, x1),
          ey = band(y, y0, y1, !flatBottom, !flatTop),
          ez = band(z, z0, z1, !flatBack);
        if (ex * ex + ey * ey + ez * ez <= r * r + (r > 1 ? 0.5 : 0)) p.set(x, y, z, c);
      }
  return p;
}

// Indeks boje u paleti modela (builder ga ne izlaze, pa ga citamo upisom u voxel i vracanjem stare vrednosti).
const idx = (p, c) => {
  const old = p.data[0];
  p.set(0, 0, 0, c);
  const i = p.data[0];
  p.data[0] = old;
  return i;
};

// Automatske senke na delu: voxel boje `k` kome je gornji sused prazan dobija `kL` (odsjaj gornje ivice),
// a kome je donji prazan `kD` (senka donje strane). Tako svaki deo ima tri tona bez rucnog bojenja.
export function toneShade(p, names, { top = true, bottom = true } = {}) {
  const [w, h, d] = p.size,
    src = p.data.slice(),
    at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= w || y >= h || z >= d ? 0 : src[x + w * (y + h * z)]);
  const map = new Map(names.map(n => [idx(p, n), [idx(p, n + 'L'), idx(p, n + 'D')]]));
  for (let z = 0; z < d; z++)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const tone = map.get(at(x, y, z));
        if (!tone) continue;
        const up = !at(x, y + 1, z),
          down = !at(x, y - 1, z);
        if (top && up && !down) p.data[x + w * (y + h * z)] = tone[0];
        else if (bottom && down && !up) p.data[x + w * (y + h * z)] = tone[1];
      }
  return p;
}

// Boji prednji (najisturenji po z) voxel u svakoj koloni pravougaonika: crte lica prate obline okrugle glave.
export function face(p, x0, y0, x1, y1, c) {
  for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
      for (let z = p.size[2] - 1; z >= 0; z--)
        if (p.get(x, y, z)) {
          p.set(x, y, z, c);
          break;
        }
  return p;
}

// Ista kutija na levoj i u ogledalu na desnoj strani dela (oci, obrve, rukavi...).
export function both(p, x0, y0, z0, x1, y1, z1, c) {
  const w = p.size[0];
  p.box(x0, y0, z0, x1, y1, z1, c);
  p.box(w - 1 - x0, y0, z0, w - 1 - x1, y1, z1, c);
  return p;
}

// Kostur junaka. Koren su kukovi na visini nogu; stopala su na y=0 kad je poza neutralna.
// s: { leg: [w, h, d], legGap, hipsDrop, hips: [w, h, d], torso: [w, h, d], head: [w, h, d], headAt: [dx, dy, dz],
//      arm: [w, h, d], armOut, armY }
// Vraca delove; crtanje je na modelu (svaki junak ima svoje oblike i boje).
export function rig(m, s) {
  const [hw, hh, hd] = s.hips,
    [lw, lh, ld] = s.leg,
    [tw, th, td] = s.torso,
    [Hw, Hh, Hd] = s.head,
    [aw, ah, ad] = s.arm,
    hz = s.headAt ?? [0, 0, 0];
  const drop = s.hipsDrop ?? 0; // kukovi koji se spustaju ispod vrha nogu (suknja, kilt)
  const hips = m.part('hips', { size: s.hips, pivot: [hw / 2, drop, hd / 2], at: [0, lh, 0] });
  const legs = [-1, 1].map(side =>
    m.part(side < 0 ? 'legL' : 'legR', {
      parent: 'hips',
      size: [lw, lh + 1, ld],
      pivot: [lw / 2, lh, s.legPivotZ ?? ld / 2],
      at: [hw / 2 + side * s.legGap, drop, hd / 2 + (s.legZ ?? 0)],
    }),
  );
  const torso = m.part('torso', {
    parent: 'hips',
    size: s.torso,
    pivot: [tw / 2, 0, td / 2],
    at: [hw / 2, hh - 1, hd / 2 + (s.torsoZ ?? 0)],
  });
  const head = m.part('head', {
    parent: 'torso',
    size: s.head,
    pivot: [Hw / 2, 0, Hd / 2],
    at: [tw / 2 + hz[0], th + hz[1], td / 2 + hz[2]],
  });
  const arms = [-1, 1].map(side =>
    m.part(side < 0 ? 'armL' : 'armR', {
      parent: 'torso',
      size: s.arm,
      pivot: [aw / 2, ah - 1, ad / 2],
      at: [tw / 2 + side * s.armOut, s.armY ?? th - 1, td / 2 + (s.armZ ?? 0)],
    }),
  );
  return { hips, legL: legs[0], legR: legs[1], torso, head, armL: arms[0], armR: arms[1], Hh };
}

// Spajanje kljuceva animacija: kljucevi iz `extra` zamenjuju osnovne za isti deo.
export const merge = (base, extra = {}) => ({ ...base, ...extra });

// Disanje i blago njihanje. Ruke malo odmaknute od tela (rz), glava se okrece levo-desno.
export function idleKeys({ bob = 0.5, breathe = 3, arm = 5, out = 6, head = 4, armR = -12 } = {}) {
  return {
    hips: [
      [0, { y: 0 }],
      [0.5, { y: -bob }],
    ],
    torso: [
      [0, { rx: 0 }],
      [0.5, { rx: breathe }],
    ],
    head: [
      [0, { ry: -head, rx: 0 }],
      [0.5, { ry: head, rx: -breathe * 0.7 }],
    ],
    armL: [
      [0, { rx: arm * 0.6, rz: -out }],
      [0.5, { rx: -arm * 0.6, rz: -out - 3 }],
    ],
    armR: [
      [0, { rx: armR, rz: out }],
      [0.5, { rx: armR - arm, rz: out + 3 }],
    ],
  };
}

// Hod: dva odskoka po ciklusu (kukovi najnize kad su noge rasirene, najvise u prolazu), ruke suprotno nogama.
// `low` je visina kukova kad su noge rasirene (kratke noge sa dugim stopalom traze vise, da prsti ne propadnu).
export function walkKeys({
  stride = 30,
  arm = 28,
  bob = 1.1,
  lean = 5,
  twist = 6,
  armR = -15,
  out = 5,
  low = 0.2,
} = {}) {
  return {
    hips: [
      [0, { y: low, ry: -twist * 0.5 }],
      [0.25, { y: bob, ry: 0 }],
      [0.5, { y: low, ry: twist * 0.5 }],
      [0.75, { y: bob, ry: 0 }],
    ],
    legL: [
      [0, { rx: stride }],
      [0.5, { rx: -stride }],
    ],
    legR: [
      [0, { rx: -stride }],
      [0.5, { rx: stride }],
    ],
    torso: [
      [0, { ry: twist, rx: lean }],
      [0.25, { ry: 0, rx: lean + 2 }],
      [0.5, { ry: -twist, rx: lean }],
      [0.75, { ry: 0, rx: lean + 2 }],
    ],
    head: [
      [0, { rx: -lean, ry: -twist * 0.6 }],
      [0.25, { rx: -lean - 3, ry: 0 }],
      [0.5, { rx: -lean, ry: twist * 0.6 }],
      [0.75, { rx: -lean - 3, ry: 0 }],
    ],
    armL: [
      [0, { rx: -arm, rz: -out }],
      [0.5, { rx: arm, rz: -out }],
    ],
    armR: [
      [0, { rx: armR + arm * 0.5, rz: out }],
      [0.5, { rx: armR - arm * 0.7, rz: out }],
    ],
  };
}
