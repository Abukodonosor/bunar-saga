// Mreza mape i put do bunara. CISTO (bez DOM-a i GL-a), pa se testira u node-u.
// Zemaljska cudovista prate flow field: BFS od SVIH polja bunara daje svakom polju udaljenost i sledece polje ka
// bunaru. Kretanje je u 4 pravca sa fiksnim redom suseda, pa je put uvek isti za isto stanje (deterministicki).
// Pravilo lavirinta: kula ne sme da zatvori put nijednoj kapiji ni nijednom zemaljskom cudovistu na mapi.

export const FREE = 0;
export const ROCK = 1; // stena: ne hoda se i ne gradi
export const TOWER = 2;
export const WELL = 3; // cilj
export const GATE = 4; // izvor cudovista

// '~' voda, 't' drvo, '^' litica: za logiku su stena (ne hoda se, ne gradi); tema ih crta drugacije.
const ASCII = { '.': FREE, '#': ROCK, T: TOWER, W: WELL, G: GATE, '~': ROCK, t: ROCK, '^': ROCK };
// Red suseda: sever, istok, jug, zapad. Kad su dva suseda jednako blizu bunaru, pobedjuje raniji u ovom redu.
export const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

export const walkable = type => type === FREE || type === WELL || type === GATE;

export function createGrid(w, h) {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w * h > 65536)
    throw new Error(`Losa velicina mreze: ${w}x${h}`);
  return { w, h, cells: new Uint8Array(w * h) };
}

// Mapa iz teksta (niz redova iste duzine). Baca gresku za nepoznat znak ili neravne redove.
export function fromAscii(rows) {
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('Mapa nema redove.');
  const w = rows[0].length;
  const g = createGrid(w, rows.length);
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`Red ${y} ima duzinu ${row.length}, ocekivano ${w}.`);
    for (let x = 0; x < w; x++) {
      const type = ASCII[row[x]];
      if (type === undefined) throw new Error(`Nepoznat znak '${row[x]}' na (${x},${y}).`);
      g.cells[y * w + x] = type;
    }
  });
  return g;
}

export const toAscii = g => {
  const sym = { [FREE]: '.', [ROCK]: '#', [TOWER]: 'T', [WELL]: 'W', [GATE]: 'G' };
  return Array.from({ length: g.h }, (_, y) =>
    Array.from({ length: g.w }, (_, x) => sym[g.cells[y * g.w + x]]).join(''),
  );
};

export const inBounds = (g, x, y) =>
  Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < g.w && y < g.h;
export const idx = (g, x, y) => y * g.w + x;
export const xy = (g, i) => ({ x: i % g.w, y: Math.floor(i / g.w) });
export const cellAt = (g, x, y) => (inBounds(g, x, y) ? g.cells[idx(g, x, y)] : ROCK);
export const cellsOf = (g, type) => {
  const out = [];
  for (let i = 0; i < g.cells.length; i++) if (g.cells[i] === type) out.push(i);
  return out;
};

// BFS od bunara. dist[i] = broj koraka do najblizeg polja bunara (-1 = nema puta), next[i] = sledece polje (-1 za
// bunar i nedostizna polja). `blocked` je indeks polja koje se tretira kao zatvoreno (provera pre gradnje).
export function flowField(g, blocked = -1) {
  const n = g.cells.length,
    dist = new Int32Array(n).fill(-1),
    next = new Int32Array(n).fill(-1),
    queue = new Int32Array(n);
  let head = 0,
    tail = 0;
  for (let i = 0; i < n; i++)
    if (g.cells[i] === WELL && i !== blocked) {
      dist[i] = 0;
      queue[tail++] = i;
    }
  while (head < tail) {
    const i = queue[head++],
      x = i % g.w,
      y = (i - x) / g.w;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx,
        ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h) continue;
      const j = ny * g.w + nx;
      if (dist[j] !== -1 || j === blocked || !walkable(g.cells[j])) continue;
      dist[j] = dist[i] + 1;
      queue[tail++] = j;
    }
  }
  // Sledece polje biramo posle BFS-a (a ne po redu otkrivanja), da bi izbor zavisio samo od DIRS reda.
  for (let i = 0; i < n; i++) {
    if (dist[i] <= 0) continue;
    const x = i % g.w,
      y = (i - x) / g.w;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx,
        ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h) continue;
      const j = ny * g.w + nx;
      if (dist[j] === dist[i] - 1) {
        next[i] = j;
        break;
      }
    }
  }
  return { dist, next };
}

// Put od polja do bunara (ukljucujuci oba kraja), ili [] ako puta nema.
export function pathFrom(g, field, x, y) {
  if (!inBounds(g, x, y)) return [];
  let i = idx(g, x, y);
  if (field.dist[i] < 0) return [];
  const out = [xy(g, i)];
  while (field.dist[i] > 0) {
    i = field.next[i];
    out.push(xy(g, i));
  }
  return out;
}

// Moze li kula na (x, y)? `occupied` su indeksi polja na kojima jesu ili ka kojima idu zemaljska cudovista:
// tu se ne gradi, i svako od njih mora i posle gradnje da ima put. Vraca { ok } ili { ok: false, reason }.
export function canPlace(g, x, y, { occupied = [] } = {}) {
  if (!inBounds(g, x, y)) return { ok: false, reason: 'bounds' };
  const i = idx(g, x, y),
    type = g.cells[i];
  if (type === WELL || type === GATE) return { ok: false, reason: 'reserved' };
  if (type !== FREE) return { ok: false, reason: 'occupied' };
  if (occupied.includes(i)) return { ok: false, reason: 'mob' };
  const { dist } = flowField(g, i);
  for (const s of [...cellsOf(g, GATE), ...occupied]) if (dist[s] < 0) return { ok: false, reason: 'blocks' };
  return { ok: true };
}

export function place(g, x, y, opts) {
  const r = canPlace(g, x, y, opts);
  if (r.ok) g.cells[idx(g, x, y)] = TOWER;
  return r;
}

// Uklanja kulu (prodaja). Vraca true samo ako je na polju bila kula.
export function remove(g, x, y) {
  if (cellAt(g, x, y) !== TOWER) return false;
  g.cells[idx(g, x, y)] = FREE;
  return true;
}

// Greske mape (prazno = ispravna): bar jedno polje bunara, 1-8 kapija na ivici (hero siege ima 8 staza), svaka ima put.
export function validateGrid(g) {
  const errors = [],
    wells = cellsOf(g, WELL),
    gates = cellsOf(g, GATE);
  if (wells.length === 0) errors.push('Mapa nema bunar.');
  if (gates.length < 1 || gates.length > 8) errors.push(`Mapa ima ${gates.length} kapija (dozvoljeno 1-8).`);
  const { dist } = flowField(g);
  for (const i of gates) {
    const { x, y } = xy(g, i);
    if (x !== 0 && y !== 0 && x !== g.w - 1 && y !== g.h - 1) errors.push(`Kapija (${x},${y}) nije na ivici.`);
    if (dist[i] < 0) errors.push(`Kapija (${x},${y}) nema put do bunara.`);
  }
  return errors;
}
