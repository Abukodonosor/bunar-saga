// Generator TD mape "Hodnici osam zastava" (raspored td-v1, docs/MAPA.md odeljak 10). Topologija po uzoru na
// klasicnu TD mapu iz zanra (dugi hodnici sa zidovima izmedju punih blokova, utvrdjena baza sa bunarom dole u
// sredini, uski prolazi), ali nas raspored i izgled: 8 staza, svaka pripada jednom igracu (boja slota), i svaka
// ide: uski prolaz od portala -> SOBA igraca u kojoj se put racva oko ostrva u 2-3 grane -> grane se spajaju u
// uskom grlu -> prolaz do kapije baze -> bunar. Igrac gradi kule (lavirint) samo u svojoj sobi (`build`).
// Deterministicki; ponovo se pravi sa:
//   node public/content/maps/gen/build.mjs td-hodnici && npx prettier --write public/content/maps/td-hodnici.js
import { encodeTerrain, CODE } from '../../../engine/world/format.js';
import { PLAYER_COLORS } from '../../../logic/chars.js';

export const W = 168,
  H = 256;
const WELL = { x: 84, z: 204 };
const BASE = [36, 160, 96, 88]; // zidine baze (2 polja debele), bunar u sredini dvorista
const WALK = 5; // sirina uskog prolaza (nije za gradnju)

function hash(a, b, s = 0) {
  let n = Math.imul(a + 1 + s * 31, 374761393) ^ Math.imul(b + 7, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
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
const r1 = v => Math.round(v * 10) / 10;

const LIGHTS = {
  baklja: { color: '#ff9a3c', r: 5, flicker: 0.35 },
  zar: { color: '#ff7a2a', r: 6, flicker: 0.3 },
  fenjer: { color: '#ffd27a', r: 5, flicker: 0.1 },
  well: { color: '#7fd8ff', r: 9, flicker: 0 },
  portal: { color: '#b07aff', r: 6, flicker: 0.15 },
  'teleport-kamen': { color: '#7fc8ff', r: 4, flicker: 0.05 },
  'kula-napici': { color: '#8aff9a', r: 4, flicker: 0.1 },
  'kula-knjige': { color: '#c9a0ff', r: 4, flicker: 0.05 },
  kuca: { color: '#ffb35a', r: 3, flicker: 0.1 },
};

const REGIONS = [
  {
    id: 'kapije-tame',
    theme: 'tabor',
    rect: [0, 0, W, 14],
    trees: ['suvo-drvo'],
    edgeTrees: ['suvo-drvo'],
    decor: [['kosti', '.', 0.02]],
  },
  {
    id: 'blato-zapad',
    theme: 'mocvara',
    rect: [0, 14, 64, 146],
    trees: ['vrba', 'suvo-drvo', 'bor-mali'],
    edgeTrees: ['suvo-drvo', 'bor-mali'],
    decor: [
      ['trska', 's', 0.22],
      ['lokvanj', '~', 0.07],
      ['pecurke', '.', 0.03],
    ],
  },
  {
    id: 'rusevine-sredina',
    theme: 'rusevine',
    rect: [64, 14, 40, 146],
    trees: ['hrast', 'breza', 'hrast-mali'],
    edgeTrees: ['hrast-mali'],
    decor: [
      ['kamen-mahovina', '.', 0.025],
      ['paprat', '.', 0.03],
    ],
  },
  {
    id: 'cetinari-istok',
    theme: 'suma',
    rect: [104, 14, 64, 146],
    trees: ['jela', 'jela-mala', 'bor'],
    edgeTrees: ['jela-mala'],
    decor: [
      ['paprat', '.', 0.04],
      ['kamen', '.', 0.04],
    ],
  },
  {
    id: 'suma-jugozapad',
    theme: 'suma',
    rect: [0, 160, 36, 96],
    trees: ['hrast', 'bor', 'breza', 'hrast-mali'],
    edgeTrees: ['hrast-mali', 'bor-mali'],
    decor: [
      ['pecurke', '.', 0.04],
      ['paprat', '.', 0.06],
    ],
  },
  {
    id: 'tvrdjava',
    theme: 'dvor',
    rect: [36, 160, 96, 96],
    trees: ['vocka', 'hrast-mali'],
    edgeTrees: ['vocka', 'hrast-mali'],
    decor: [['cvece', '.', 0.03]],
  },
  {
    id: 'polje-jugoistok',
    theme: 'polje',
    rect: [132, 160, 36, 96],
    trees: ['vocka', 'hrast', 'breza'],
    edgeTrees: ['vocka', 'hrast-mali'],
    decor: [['cvece', '.', 0.05]],
  },
];

// Staze leve polovine (desna je ogledalo) + dve srednje. Za svaku: slot igraca, prolaz od portala do sobe (`entry`
// tacke), soba [x, z, w, h] sa ostrvima (opsezi x i z) i izlaz od tacke spajanja do kapije (`exit` tacke). Kapija:
// { x, z, w, rot } na zidinama baze. Ostrva dele sobu na grane; sirina grane je i njena tezina ako je split
// 'weights' (siri hodnik prima vise cudovista).
const LEFT = [
  {
    // gore levo, dugi hodnik (crvena)
    key: 'gore',
    slot: 2,
    entry: [
      [30.5, 6.5],
      [30.5, 14],
    ],
    room: [16, 14, 29, 52],
    islands: [[27, 33]],
    iz: [28, 53],
    split: 'even',
    exit: [
      [30.5, 82.5],
      [48.5, 82.5],
      [48.5, 158],
    ],
    gate: { x: 48.5, z: 161, w: 5, rot: Math.PI },
    teleport: [30.5, 74],
  },
  {
    // sredina levo (narandzasta): spoljni prolaz uz ivicu do sobe na sredini visine
    key: 'bok',
    slot: 5,
    entry: [
      [11.5, 6.5],
      [11.5, 103],
    ],
    room: [9, 100, 32, 50],
    islands: [[23, 30]],
    iz: [112, 139],
    split: 'weights',
    exit: [
      [25, 174.5],
      [35, 174.5],
    ],
    gate: { x: 37, z: 174.5, w: 5, rot: -Math.PI / 2 },
    teleport: [25, 162],
  },
  {
    // dole levo (zelena): najspoljniji prolaz uz samu ivicu do sobe pored baze
    key: 'dno',
    slot: 3,
    entry: [
      [4.5, 6.5],
      [4.5, 189],
    ],
    room: [2, 186, 30, 60],
    islands: [[12, 21]],
    iz: [198, 228],
    split: 'even',
    exit: [
      [17, 240.5],
      [35, 240.5],
    ],
    gate: { x: 37, z: 240.5, w: 5, rot: -Math.PI / 2 },
    teleport: [33.5, 240.5],
  },
];
const mirrorX = x => W - x;
const mirrorLane = l => ({
  ...l,
  key: l.key,
  entry: l.entry.map(([x, z]) => [mirrorX(x), z]),
  room: [W - l.room[0] - l.room[2], l.room[1], l.room[2], l.room[3]],
  islands: l.islands.map(([a, b]) => [W - 1 - b, W - 1 - a]),
  exit: l.exit.map(([x, z]) => [mirrorX(x), z]),
  gate: { ...l.gate, x: mirrorX(l.gate.x), rot: -l.gate.rot },
  teleport: [mirrorX(l.teleport[0]), l.teleport[1]],
});
const LANE_DEFS = [
  { ...LEFT[0], name: 'zapad-gore' },
  { ...LEFT[1], name: 'zapad-bok' },
  { ...LEFT[2], name: 'zapad-dno' },
  {
    // sredina gore (bela): kratak ulaz, soba na vrhu, izlaz levo pa dole
    name: 'sever',
    slot: 7,
    entry: [
      [84, 6.5],
      [84, 14],
    ],
    room: [70, 14, 28, 52],
    islands: [[81, 86]],
    iz: [28, 53],
    split: 'even',
    exit: [
      [84, 78.5],
      [60.5, 78.5],
      [60.5, 158],
    ],
    gate: { x: 60.5, z: 161, w: 5, rot: Math.PI },
    teleport: [84, 72],
  },
  {
    // sredina (plava): prolaz desno od severne sobe, pa soba sa tri grane tacno iznad baze
    name: 'srce',
    slot: 1,
    entry: [
      [106.5, 6.5],
      [106.5, 88],
      [84, 88],
      [84, 97],
    ],
    room: [66, 94, 36, 56],
    islands: [
      [75, 79],
      [88, 92],
    ],
    iz: [106, 138],
    split: 'even',
    exit: [[84, 158]],
    gate: { x: 84, z: 161, w: 6, rot: Math.PI },
    teleport: [84, 154],
  },
  { ...mirrorLane(LEFT[0]), name: 'istok-gore', slot: 6 },
  { ...mirrorLane(LEFT[1]), name: 'istok-bok', slot: 4 },
  { ...mirrorLane(LEFT[2]), name: 'istok-dno', slot: 0 },
];

export default function generate() {
  const kind = new Array(W * H).fill('#'),
    level = new Uint8Array(W * H).fill(2),
    floor = new Uint8Array(W * H); // 1 = prolaz, 2 = soba (gradi se), 3 = baza
  const props = [];
  const at = (x, z) => z * W + x;
  const ok = (x, z) => x >= 0 && z >= 0 && x < W && z < H;
  const set = (x, z, k, l) => {
    if (!ok(x, z)) return;
    kind[at(x, z)] = k;
    if (l !== undefined) level[at(x, z)] = l;
  };
  const get = (x, z) => (ok(x, z) ? kind[at(x, z)] : '_');
  const prop = (model, x, z, rot = 0, extra = {}) =>
    props.push({
      model,
      x: r1(x),
      z: r1(z),
      rot: r1(rot),
      ...extra,
      ...(LIGHTS[model] ? { light: LIGHTS[model] } : {}),
    });
  const disc = (cx, cz, r, fn) => {
    for (let z = Math.floor(cz - r - 1); z <= cz + r + 1; z++)
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
        if (d <= r && ok(x, z)) fn(x, z, d);
      }
  };
  const regionOf = (x, z) =>
    REGIONS.find(r => x >= r.rect[0] && z >= r.rect[1] && x < r.rect[0] + r.rect[2] && z < r.rect[1] + r.rect[3]);

  // 1) pune mase izmedju hodnika po oblasti (blato i voda, rusevine i sumarak, stene, suma, polje)
  for (let z = 0; z < H; z++)
    for (let x = 0; x < W; x++) {
      const reg = regionOf(x, z),
        th = reg.theme,
        n = noise(x, z, 8, 1),
        k = hash(x, z, 3);
      if (th === 'mocvara') {
        if (n < 0.45) set(x, z, '~', 0);
        else if (n < 0.52) set(x, z, 's', 0);
        else set(x, z, k < 0.6 ? 'T' : '.', 1);
      } else if (reg.id === 'cetinari-istok' && n > 0.6)
        set(x, z, '#', 2 + (n > 0.72 ? 1 : 0)); // stene u cetinarima
      else if (th === 'rusevine') set(x, z, k < 0.55 ? 'T' : n > 0.6 ? '#' : '.', n > 0.6 ? 2 : 1);
      else if (th === 'suma' || th === 'polje') set(x, z, k < 0.82 ? 'T' : '.', 1);
      else if (th === 'tabor') set(x, z, '#', 2 + (k < 0.3 ? 1 : 0));
      else set(x, z, k < 0.7 ? 'T' : '.', 1);
    }
  // ispod svake mase je prepreka: '.' u masi bi bio prohodan, pa ga pretvaramo u drvo/stenu posle kopanja (6)

  // 2) uski prolazi: kaldrma uz ivicu, utabana staza u sredini (osovinski odsecci)
  const walkway = (pts, wdt = WALK) => {
    for (let k = 0; k + 1 < pts.length; k++) {
      const [x0, z0] = pts[k],
        [x1, z1] = pts[k + 1];
      const xa = Math.floor(Math.min(x0, x1) - wdt / 2 + 1e-6),
        xb = Math.ceil(Math.max(x0, x1) + wdt / 2 - 1e-6),
        za = Math.floor(Math.min(z0, z1) - wdt / 2 + 1e-6),
        zb = Math.ceil(Math.max(z0, z1) + wdt / 2 - 1e-6);
      for (let z = za; z < zb; z++) for (let x = xa; x < xb; x++) if (ok(x, z)) floor[at(x, z)] ||= 1;
    }
  };
  const lanes = [],
    paths = [],
    starts = [],
    gates = [],
    towers = [],
    teleports = [];
  for (const d of LANE_DEFS) {
    walkway(d.entry); // na celobrojnoj sredini (x = 84) prolaz je 6 polja: centar je na granici polja
    walkway([[d.room[0] + d.room[2] / 2, d.iz[1] + 6], ...d.exit], d.gate.w); // od spajanja do kapije
  }
  // sobe: pod sobe (gradi se), ostrva su pune mase (ostaju iz koraka 1)
  for (const d of LANE_DEFS) {
    const [rx, rz, rw, rh] = d.room;
    for (let z = rz; z < rz + rh; z++)
      for (let x = rx; x < rx + rw; x++) {
        const island = z >= d.iz[0] && z <= d.iz[1] && d.islands.some(([a, b]) => x >= a && x <= b);
        if (island) floor[at(x, z)] = 0;
        else floor[at(x, z)] = 2;
      }
  }
  // baza: dvoriste (pod 3), zidine posle
  const [bx, bz, bw, bh] = BASE;
  for (let z = bz; z < bz + bh; z++) for (let x = bx; x < bx + bw; x++) floor[at(x, z)] = 3;

  // 3) pod: prolazi kaldrma/staza, sobe trava (utabane grane posle), dvoriste trava
  for (let z = 0; z < H; z++)
    for (let x = 0; x < W; x++) {
      const f = floor[at(x, z)];
      if (!f) continue;
      if (f === 1) {
        const edge = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dz]) => !ok(x + dx, z + dz) || !floor[at(x + dx, z + dz)]);
        set(x, z, edge ? 'c' : ',', 1);
      } else set(x, z, '.', 1);
    }
  // 4) zidovi: svako neprohodno polje uz pod (8 suseda) je zid; zidine baze su 2 polja i idu posle
  for (let z = 0; z < H; z++)
    for (let x = 0; x < W; x++) {
      if (floor[at(x, z)]) continue;
      let near = false;
      for (let dz = -1; dz <= 1 && !near; dz++)
        for (let dx = -1; dx <= 1; dx++) if (ok(x + dx, z + dz) && floor[at(x + dx, z + dz)]) near = true;
      if (near) set(x, z, 'Z', 1);
    }
  for (let z = bz; z < bz + bh; z++)
    for (let x = bx; x < bx + bw; x++) {
      const wall = z < bz + 2 || z >= bz + bh - 2 || x < bx + 2 || x >= bx + bw - 2;
      if (wall) (set(x, z, 'Z', 1), (floor[at(x, z)] = 0));
    }
  // ugaone kule baze (ukras) na 3x3 zida
  for (const [x, z] of [
    [bx, bz],
    [bx + bw - 3, bz],
    [bx, bz + bh - 3],
    [bx + bw - 3, bz + bh - 3],
  ]) {
    for (let q = z; q < z + 3; q++) for (let p = x; p < x + 3; p++) (set(p, q, 'Z', 1), (floor[at(p, q)] = 0));
    prop('kula-zamak', x + 1.5, z + 1.5, z > bz ? Math.PI : 0, { far: 1 });
  }

  // 5) staze: kapije, putevi (graf: ulaz -> grane -> izlaz), zone gradnje, pocetne tacke, portali
  const road = (x0, z0, x1, z1, wdt = 1.4, ch = 'c') => {
    const len = Math.hypot(x1 - x0, z1 - z0) || 1;
    for (let s = 0; s <= len; s += 0.3)
      disc(x0 + ((x1 - x0) * s) / len, z0 + ((z1 - z0) * s) / len, wdt, (x, z) => {
        if (get(x, z) === '.') set(x, z, ch, 1);
      });
  };
  const inner = []; // odsecci puteva u dvoristu (kapija -> unutra -> bunar): tu ne sme zid ni drvo
  for (const d of LANE_DEFS) {
    const id = `staza-${d.name}`,
      [rx, rz, rw, rh] = d.room,
      fx = rx + rw / 2,
      fork = [fx, d.iz[0] - 5],
      merge = [fx, d.iz[1] + 6];
    // kapija u zidinama
    const g = { id: `kapija-${d.name}`, x: d.gate.x, z: d.gate.z, w: d.gate.w, rot: d.gate.rot, lane: id };
    gates.push(g);
    const along = Math.abs(Math.sin(g.rot)) > 0.5; // kapija na bocnom zidu (zid ide duz z)
    const half = g.w / 2;
    for (let z = Math.floor(g.z - (along ? half : 1)); z < g.z + (along ? half : 1); z++)
      for (let x = Math.floor(g.x - (along ? 1 : half)); x < g.x + (along ? 1 : half); x++) set(x, z, 'k', 1);
    for (const [side, o] of [
      ['l', -(half + 1.5)],
      ['d', half + 1.5],
    ])
      towers.push({
        id: `odbrana-${d.name}-${side}`,
        x: along ? g.x : g.x + o,
        z: along ? g.z + o : g.z,
        kind: 'odbrana',
        wall: g.id,
      });
    // unutar baze: od kapije pravo 7 polja, pa ka bunaru (5 polja od sredine)
    const inX = along ? g.x - Math.sin(g.rot) * 8 : g.x,
      inZ = along ? g.z : g.z + 7,
      dx = inX - WELL.x,
      dz = inZ - WELL.z,
      dl = Math.hypot(dx, dz),
      near = [r1(WELL.x + (dx / dl) * 5), r1(WELL.z + (dz / dl) * 5)];
    road(g.x, g.z, inX, inZ, 1.6);
    road(inX, inZ, near[0], near[1], 1.4);
    inner.push([g.x, g.z, inX, inZ], [inX, inZ, near[0], near[1]]);
    // grane: sredine razmaka izmedju ivica sobe i ostrva
    const cuts = [rx - 1, ...d.islands.flat(), rx + rw],
      branches = [];
    for (let k = 0; k + 1 < cuts.length; k += 2) branches.push({ a: cuts[k] + 1, b: cuts[k + 1] - 1 });
    const trunkId = `${id}-ulaz`,
      exitId = `${id}-izlaz`;
    const bIds = branches.map((_, k) => `${id}-grana-${k + 1}`);
    paths.push({
      id: trunkId,
      lane: id,
      points: [...d.entry, fork],
      next: bIds,
      split: d.split,
      ...(d.split === 'weights' ? { weights: branches.map(b => b.b - b.a + 1) } : {}),
    });
    branches.forEach((b, k) => {
      const cx = (b.a + b.b + 1) / 2;
      const pts = [fork, [cx, d.iz[0] - 2], [cx, d.iz[1] + 2], merge];
      paths.push({ id: bIds[k], lane: id, points: pts, next: [exitId] });
      // utabana grana (vidi se na mapi i mini-mapi: racvanje i spajanje)
      for (let q = 0; q + 1 < pts.length; q++) road(pts[q][0], pts[q][1], pts[q + 1][0], pts[q + 1][1], 1.2, ',');
    });
    road(d.entry[d.entry.length - 1][0], d.entry[d.entry.length - 1][1], fork[0], fork[1], 1.2, ',');
    paths.push({
      id: exitId,
      lane: id,
      points: [merge, ...d.exit, [g.x, g.z], [r1(inX), r1(inZ)], near],
      next: [],
    });
    // zona gradnje: soba bez ostrva (traka iznad, kolone grana, traka ispod)
    const build = [
      [rx, rz, rw, d.iz[0] - rz],
      ...branches.map(b => [b.a, d.iz[0], b.b - b.a + 1, d.iz[1] - d.iz[0] + 1]),
      [rx, d.iz[1] + 1, rw, rz + rh - d.iz[1] - 1],
    ];
    const spawn = { x: d.entry[0][0], z: d.entry[0][1] };
    lanes.push({
      id,
      order: 0,
      owner: d.slot,
      color: PLAYER_COLORS[d.slot],
      spawn,
      barracks: { ...spawn }, // portal (izvor cudovista); schema sadrzaja trazi barracks na svakoj stazi
      path: trunkId,
      gate: g.id,
      build,
      corridor: [d.room],
    });
    const b0 = branches[0];
    starts.push({ slot: d.slot, x: r1((b0.a + b0.b + 1) / 2), z: rz + 3.5 });
    // portal na izlazu cudovista, barjaci sa strane; fenjer na racvanju i na spajanju (taktichka mesta)
    prop('portal', spawn.x, spawn.z, 0, { far: 1 });
    prop('fenjer', fork[0] + 0.5, fork[1] - 2.5, 0);
    prop('zar', merge[0] - 3.5, merge[1] + 1.5, 0, { fx: 'dim' });
    // ostrva: rusevine na sredini (stub/zid), da se vidi da su to puni blokovi, ne trava
    for (const [a, b] of d.islands) {
      const cx = (a + b + 1) / 2;
      prop('stub', cx, d.iz[0] + 1.5, 0);
      prop('stub-srusen', cx, d.iz[1] - 0.5, hash(a, b) * 6);
      if (b - a >= 5) prop('zid-rusevina', cx, (d.iz[0] + d.iz[1]) / 2, Math.PI / 2, { far: 1 });
    }
    // teleport na izlaznom prolazu
    const [tx, tz] = d.teleport;
    for (let cz = Math.floor(tz) - 1; cz <= Math.floor(tz) + 1; cz++)
      for (let cx = Math.floor(tx) - 1; cx <= Math.floor(tx) + 1; cx++) if (floor[at(cx, cz)]) set(cx, cz, '=', 1);
    teleports.push({ id: `teleport-${d.name}`, x: Math.floor(tx) + 0.5, z: Math.floor(tz) + 0.5 });
    prop('teleport-kamen', Math.floor(tx) + 0.5, Math.floor(tz) + 0.5, 0, { far: 1 });
  }

  // 6) dvoriste: unutrasnji zid oko bunara sa uskim prolazima samo gde prolaze putevi (drugo grlo, kao u uzoru),
  // gaj po uglovima, kameni trg oko bunara, fenjeri, prodavnice na jugu, kuce uz juzni zid
  inner.push([WELL.x, WELL.z, WELL.x, 230]); // put ka prodavnicama i teleportu na jugu
  const segDist = (x, z, [ax, az, bx2, bz2]) => {
    const vx = bx2 - ax,
      vz = bz2 - az,
      t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
    return Math.hypot(x - ax - vx * t, z - az - vz * t);
  };
  const nearRoad = (x, z, r) => inner.some(sg => segDist(x + 0.5, z + 0.5, sg) < r);
  disc(WELL.x, WELL.z, 24.4, (x, z, d) => {
    if (d > 22.8 && floor[at(x, z)] === 3 && !nearRoad(x, z, 2.6)) set(x, z, 'Z', 1);
  });
  for (let z = bz + 2; z < bz + bh - 2; z++)
    for (let x = bx + 2; x < bx + bw - 2; x++) {
      const dW = Math.hypot(x + 0.5 - WELL.x, z + 0.5 - WELL.z);
      if (get(x, z) !== '.' || dW < 27 || z > bz + bh - 14 || nearRoad(x, z, 5)) continue;
      if (noise(x, z, 6, 21) > 0.5 && hash(x, z, 22) < 0.55) set(x, z, 'T', 1);
    }
  disc(WELL.x, WELL.z, 11.5, (x, z, d) => {
    if (floor[at(x, z)] === 3) set(x, z, d > 10.5 ? 'c' : '=', 1);
  });
  for (let z = WELL.z - 2; z < WELL.z + 2; z++) for (let x = WELL.x - 2; x < WELL.x + 2; x++) set(x, z, 'W', 1);
  prop('well', WELL.x, WELL.z, 0, { far: 1 });
  for (let a = 0; a < 8; a++) {
    const ang = ((a + 0.5) / 8) * Math.PI * 2;
    prop('fenjer', WELL.x + Math.cos(ang) * 8.5, WELL.z + Math.sin(ang) * 8.5, 0);
  }
  const shops = [];
  for (const [k, x, z] of [
    ['oruzje', 66, 232],
    ['oklop', 102, 232],
    ['knjige', 78, 234],
    ['napici', 90, 234],
  ]) {
    disc(x, z, 3.2, (cx, cz) => set(cx, cz, '=', 1));
    for (let q = Math.floor(z - 1.5); q < Math.floor(z - 1.5) + 3; q++)
      for (let p = Math.floor(x - 1.5); p < Math.floor(x - 1.5) + 3; p++) set(p, q, 'S', 1);
    prop(`kula-${k}`, x, z, 0, { far: 1 });
    shops.push({ id: `prodavnica-${k}`, kind: k, x, z, r: 3.5 });
  }
  road(WELL.x, WELL.z + 11, WELL.x, 228, 1.6);
  for (const hx of [48, 116]) {
    for (let q = 238; q < 241; q++) for (let p = hx; p < hx + 4; p++) set(p, q, 'B', 1);
    prop(hash(hx, 1) < 0.5 ? 'kuca' : 'kuca-mala', hx + 2, 239.5, Math.PI, { far: 1 });
  }
  teleports.push({ id: 'teleport-tvrdjava', x: 84.5, z: 224.5 });
  for (let cz = 223; cz <= 225; cz++) for (let cx = 83; cx <= 85; cx++) set(cx, cz, '=', 1);
  prop('teleport-kamen', 84.5, 224.5, 0, { far: 1 });
  // baklje na zidinama baze (sever = ka hodnicima) i na jugu
  for (let x = bx + 6; x < bx + bw - 4; x += 10) {
    if (get(x, bz) === 'Z' && get(x, bz + 1) === 'Z') prop('baklja', x + 0.5, bz + 1.5, 0);
    prop('baklja', x + 0.5, bz + bh - 1.5, 0);
  }

  // 7) baklje na zidovima prolaza i soba (retko), barjaci kod portala
  for (let z = 1; z < bz; z++)
    for (let x = 1; x < W - 1; x++) {
      if (get(x, z) !== 'Z' || (x * 3 + z * 7) % 29 !== 0) continue;
      const nearWalk = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dz]) => floor[at(x + dx, z + dz)] === 1 || floor[at(x + dx, z + dz)] === 2);
      if (nearWalk) prop('baklja', x + 0.5, z + 0.5, 0);
    }
  for (const l of lanes) prop('barjak', l.spawn.x + 3, l.spawn.z + 3, 0, { far: 1 });

  // 8) '.' u punim masama (van poda) bi bio prohodan: postaje drvo ili stena; obod mape je uvek prepreka
  for (let z = 0; z < H; z++)
    for (let x = 0; x < W; x++) {
      const i = at(x, z);
      if (
        floor[i] ||
        get(x, z) === 'Z' ||
        get(x, z) === 'k' ||
        get(x, z) === 'W' ||
        get(x, z) === 'S' ||
        get(x, z) === 'B'
      )
        continue;
      if (get(x, z) === 's') set(x, z, '~', 0);
      else if ('.,c='.includes(get(x, z))) set(x, z, 'T', 1);
      if (x === 0 || z === 0 || x === W - 1 || z === H - 1) set(x, z, 'T', 2);
    }

  // 9) redosled otvaranja staza: pohlepno "najdalja tacka" po sredinama SOBA (tamo se igra; svi portali su gore,
  // pa ugao od bunara ne razlikuje sobe jednu iznad druge): svaki pocetni niz je sto rasprostranjeniji.
  const mid = l => [l.corridor[0][0] + l.corridor[0][2] / 2, l.corridor[0][1] + l.corridor[0][3] / 2];
  const dist = (a, b) => Math.hypot(mid(a)[0] - mid(b)[0], mid(a)[1] - mid(b)[1]);
  const chosen = [];
  const rest = [...lanes];
  while (rest.length) {
    let best = 0,
      bestD = -Infinity;
    rest.forEach((l, k) => {
      // prva: krajnja leva od najnizih (dno), dalje: najveca najmanja udaljenost od vec izabranih
      const d = chosen.length ? Math.min(...chosen.map(c => dist(c, l))) : mid(l)[1] * 10 - mid(l)[0];
      if (d > bestD + 1e-9) ((bestD = d), (best = k));
    });
    chosen.push(rest.splice(best, 1)[0]);
  }
  chosen.forEach((l, k) => (l.order = k + 1));

  const codes = Uint8Array.from(kind, c => CODE[c]);
  const napici = shops.find(s => s.kind === 'napici');
  return {
    id: 'td-hodnici',
    name: 'Hodnici osam zastava',
    layout: 'td-v1',
    mode: 'td',
    size: [W, H],
    play: [0, 0, W, H],
    regions: REGIONS.map(r => ({ ...r })),
    well: WELL,
    shop: { x: napici.x, z: napici.z, r: napici.r },
    castle: { rect: BASE, gates },
    shops,
    towers,
    lanes,
    starts: starts.sort((a, b) => a.slot - b.slot),
    paths,
    teleports,
    props,
    terrain: encodeTerrain(W, H, codes, level),
  };
}
