// Generator TD mape "Bunar u sredini" (raspored td-v2, docs/MAPA.md odeljak 11, docs/TD-REDIZAJN.md). Jedna zajednicka
// mapa bez zona po igracu: Bunar i svi junaci su u sredini kamenog kruga, a cudovista dolaze sa 8 ulaza na rubu. Svaka
// staza se racva na spoljnom prstenu (levo/desno), jos jednom na unutrasnjem, i zrakama ulazi u krug. Susedne staze
// dele prolaze, pa se rute raznih ulaza spajaju. Lavirint se gradi na celom podu (`build`).
// Deterministicki; ponovo se pravi sa:
//   node public/content/maps/gen/build.mjs td-centar && npx prettier --write public/content/maps/td-centar.js
import { encodeTerrain, CODE } from '../../../engine/world/format.js';

export const W = 176,
  H = 176;
const C = 88; // sredina: Bunar
const R = { portal: 82, outer: 48, inner: 31, circle: 15, well: 5 };
const FLOOR = 6; // pod je do ovoliko polja od sredine puta
const BUILD = { keep: 3.5, spawn: 1 }; // gradi se svuda osim malog kruga oko Bunara i samog ulaza
const NAMES = ['sever', 'severoistok', 'istok', 'jugoistok', 'jug', 'jugozapad', 'zapad', 'severozapad'];
// redosled otvaranja: suprotne strane, pa izmedju njih (svaki pocetni niz je ravnomerno rasporedjen)
const ORDER = [1, 5, 3, 7, 2, 6, 4, 8];

const hash = (a, b, s = 0) => {
  let n = Math.imul(a + 1 + s * 31, 374761393) ^ Math.imul(b + 7, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const noise = (x, z, scale, seed) => {
  const x0 = Math.floor(x / scale),
    z0 = Math.floor(z / scale),
    tx = x / scale - x0,
    tz = z / scale - z0,
    u = tx * tx * (3 - 2 * tx),
    v = tz * tz * (3 - 2 * tz);
  const a = hash(x0, z0, seed),
    b = hash(x0 + 1, z0, seed),
    c = hash(x0, z0 + 1, seed),
    d = hash(x0 + 1, z0 + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const r1 = v => Math.round(v * 10) / 10;
// tacka na uglu `deg` (0 = sever, u smeru kazaljke) i poluprecniku r od Bunara
const at = (deg, r) => {
  const a = (deg * Math.PI) / 180;
  return [r1(C + Math.sin(a) * r), r1(C - Math.cos(a) * r)];
};
const arc = (from, to, r, steps = 4) =>
  Array.from({ length: steps + 1 }, (_, i) => at(from + ((to - from) * i) / steps, r));

const LIGHTS = {
  baklja: { color: '#ff9a3c', r: 5, flicker: 0.35 },
  zar: { color: '#ff7a2a', r: 6, flicker: 0.3 },
  fenjer: { color: '#ffd27a', r: 5, flicker: 0.1 },
  well: { color: '#7fd8ff', r: 11, flicker: 0 },
  portal: { color: '#b07aff', r: 6, flicker: 0.15 },
  'kula-napici': { color: '#8aff9a', r: 4, flicker: 0.1 },
  'kula-knjige': { color: '#c9a0ff', r: 4, flicker: 0.05 },
};

const REGIONS = [
  {
    id: 'sever-tabor',
    theme: 'tabor',
    rect: [0, 0, W, 50],
    trees: ['suvo-drvo', 'bor-mali'],
    edgeTrees: ['suvo-drvo'],
    decor: [['kosti', '.', 0.03]],
  },
  {
    id: 'zapad-mocvara',
    theme: 'mocvara',
    rect: [0, 50, 58, 76],
    trees: ['vrba', 'suvo-drvo'],
    edgeTrees: ['bor-mali'],
    decor: [
      ['trska', 's', 0.2],
      ['lokvanj', '~', 0.06],
      ['pecurke', '.', 0.03],
    ],
  },
  {
    id: 'kameni-krug',
    theme: 'rusevine',
    rect: [58, 50, 60, 76],
    trees: ['hrast-mali', 'breza'],
    edgeTrees: ['hrast-mali'],
    decor: [
      ['kamen-mahovina', '.', 0.025],
      ['paprat', '.', 0.03],
    ],
  },
  {
    id: 'istok-suma',
    theme: 'suma',
    rect: [118, 50, 58, 76],
    trees: ['jela', 'bor', 'jela-mala'],
    edgeTrees: ['jela-mala'],
    decor: [
      ['paprat', '.', 0.05],
      ['kamen', '.', 0.03],
    ],
  },
  {
    id: 'jug-polje',
    theme: 'polje',
    rect: [0, 126, W, 50],
    trees: ['vocka', 'hrast', 'breza'],
    edgeTrees: ['vocka', 'hrast-mali'],
    decor: [['cvece', '.', 0.05]],
  },
];

const segDist = (x, z, [ax, az], [bx, bz]) => {
  const vx = bx - ax,
    vz = bz - az,
    t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
  return Math.hypot(x - ax - vx * t, z - az - vz * t);
};

export default function generate() {
  const lanes = [],
    paths = [],
    props = [];
  const prop = (model, x, z, rot = 0, extra = {}) =>
    props.push({
      model,
      x: r1(x),
      z: r1(z),
      rot: r1(rot),
      ...extra,
      ...(LIGHTS[model] ? { light: LIGHTS[model] } : {}),
    });

  // 1) graf puteva
  NAMES.forEach((name, i) => {
    const a = i * 45,
      id = `staza-${name}`,
      p = (key, points, next = []) =>
        paths.push({ id: `${id}-${key}`, lane: id, points, next: next.map(n => `${id}-${n}`) });
    p('ulaz', [at(a, R.portal), at(a, R.outer)], ['levo', 'desno']);
    p('levo', [...arc(a, a - 22.5, R.outer), at(a - 22.5, R.inner)], ['levo-levo', 'levo-sredina']);
    p('desno', [...arc(a, a + 22.5, R.outer), at(a + 22.5, R.inner)], ['desno-sredina', 'desno-desno']);
    p('levo-levo', arc(a - 22.5, a - 45, R.inner), ['kraj-levo']);
    p('levo-sredina', arc(a - 22.5, a, R.inner), ['kraj']);
    p('desno-sredina', arc(a + 22.5, a, R.inner), ['kraj']);
    p('desno-desno', arc(a + 22.5, a + 45, R.inner), ['kraj-desno']);
    p('kraj-levo', [at(a - 45, R.inner), at(a - 45, R.well)]);
    p('kraj', [at(a, R.inner), at(a, R.well)]);
    p('kraj-desno', [at(a + 45, R.inner), at(a + 45, R.well)]);
    const [x, z] = at(a, R.portal);
    lanes.push({ id, order: ORDER[i], spawn: { x, z }, barracks: { x, z }, path: `${id}-ulaz` });
    prop('portal', x, z, 0, { far: 1 });
    for (const s of [-1, 1]) {
      const [bx, bz] = at(a + s * 3.4, R.portal - 2);
      prop('barjak', bx, bz, 0, { far: 1 });
    }
  });

  // 1b) kontrolne tacke (kraj svakog dela puta, osim ulaza u kameni krug): par kamenih stubova uz ivicu poda,
  // popreko na smer dolaska; svetle dok talas prolazi (siege/draw.js, phone/draw-snap.js)
  const cps = new Map();
  for (const q of paths) {
    const e = q.points[q.points.length - 1],
      b = q.points[q.points.length - 2];
    if (Math.hypot(e[0] - C, e[1] - C) < 9 || cps.has(String(e))) continue;
    cps.set(String(e), [e, b]);
  }
  for (const [e, b] of cps.values()) {
    const dx = e[0] - b[0],
      dz = e[1] - b[1],
      l = Math.hypot(dx, dz) || 1,
      px = -dz / l,
      pz = dx / l;
    for (const s of [-1, 1]) prop('stub', e[0] + px * s * (FLOOR + 1), e[1] + pz * s * (FLOOR + 1), 0, { far: 1 });
  }

  // 2) teren: pod oko puteva i kameni krug, ostalo pune mase po oblasti
  const kind = new Array(W * H),
    level = new Uint8Array(W * H).fill(1);
  const segs = [];
  const seen = new Set();
  for (const q of paths)
    for (let k = 0; k + 1 < q.points.length; k++) {
      const key = [q.points[k], q.points[k + 1]].map(String).sort().join('|');
      if (!seen.has(key)) (seen.add(key), segs.push([q.points[k], q.points[k + 1]]));
    }
  const regionOf = (x, z) =>
    REGIONS.find(r => x >= r.rect[0] && z >= r.rect[1] && x < r.rect[0] + r.rect[2] && z < r.rect[1] + r.rect[3]);
  for (let z = 0; z < H; z++)
    for (let x = 0; x < W; x++) {
      const i = z * W + x,
        px = x + 0.5,
        pz = z + 0.5,
        dw = Math.hypot(px - C, pz - C);
      let d = Infinity;
      for (const [a, b] of segs) d = Math.min(d, segDist(px, pz, a, b));
      const edge = x < 2 || z < 2 || x >= W - 2 || z >= H - 2;
      if (!edge && dw <= R.circle) kind[i] = dw > R.circle - 1.2 ? 'c' : '=';
      else if (!edge && d <= FLOOR) kind[i] = d <= 1.5 ? ',' : d <= 2 && hash(x, z, 5) < 0.6 ? 'c' : '.';
      else {
        const th = regionOf(x, z).theme,
          n = noise(x, z, 7, 1);
        if (th === 'mocvara' && n < 0.6) ((kind[i] = '~'), (level[i] = d < FLOOR + 1.5 ? 1 : 0));
        else if ((th === 'tabor' && n > 0.35) || (th === 'rusevine' && n > 0.6) || (th === 'suma' && n > 0.75))
          ((kind[i] = '#'), (level[i] = n > 0.7 && d > FLOOR + 2 ? 3 : 2));
        else kind[i] = 'T';
        if (edge) ((kind[i] = 'T'), (level[i] = 2));
      }
    }
  for (let z = C - 2; z < C + 2; z++) for (let x = C - 2; x < C + 2; x++) kind[z * W + x] = 'W';

  // 3) krug: Bunar, cetiri prodavnice izmedju zraka, fenjeri; zarovi i fenjeri na racvanjima (van polja za gradnju)
  prop('well', C, C, 0, { far: 1 });
  const shops = [];
  ['oruzje', 'oklop', 'knjige', 'napici'].forEach((k, i) => {
    const [x, z] = at(22.5 + 90 * i, 12).map(Math.round);
    for (let q = z - 1; q <= z + 1; q++) for (let p = x - 1; p <= x + 1; p++) kind[q * W + p] = 'S';
    prop(`kula-${k}`, x + 0.5, z + 0.5, 0, { far: 1 });
    shops.push({ id: `prodavnica-${k}`, kind: k, x: x + 0.5, z: z + 0.5, r: 3.5 });
  });
  for (let i = 0; i < 4; i++) {
    const [x, z] = at(67.5 + 90 * i, 12.5);
    prop('fenjer', x, z);
  }
  for (let i = 0; i < 8; i++) {
    for (const [deg, r, model] of [
      [i * 45, R.outer - FLOOR - 1, 'zar'],
      [i * 45 + 22.5, R.outer + FLOOR + 1, 'fenjer'],
      [i * 45 + 22.5, R.inner - FLOOR - 1, 'stub'],
    ]) {
      const [x, z] = at(deg, r);
      prop(model, x, z, 0, model === 'zar' ? { fx: 'dim' } : {});
    }
  }

  const napici = shops[3];
  return {
    id: 'td-centar',
    name: 'Bunar u sredini',
    layout: 'td-v2',
    mode: 'td',
    size: [W, H],
    play: [0, 0, W, H],
    regions: REGIONS.map(r => ({ ...r })),
    well: { x: C, z: C },
    shop: { x: napici.x, z: napici.z, r: napici.r },
    shops,
    lanes: lanes.sort((a, b) => a.order - b.order),
    build: { ...BUILD },
    paths,
    props,
    terrain: encodeTerrain(
      W,
      H,
      Uint8Array.from(kind, c => CODE[c]),
      level,
    ),
  };
}
