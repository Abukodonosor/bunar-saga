// Mreza: ASCII mape, BFS do bunara, pravilo "put do bunara se nikad ne zatvara".
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fromAscii,
  toAscii,
  flowField,
  pathFrom,
  canPlace,
  place,
  remove,
  validateGrid,
  idx,
  cellAt,
  createGrid,
  TOWER,
  FREE,
} from '../public/logic/grid.js';

const open = () => fromAscii(['G....', '.....', '..W..', '.....', '....G']);

test('fromAscii/toAscii: povratno isto; losi ulazi bacaju gresku', () => {
  const rows = ['G.#', '.W.', 'T..'];
  assert.deepEqual(toAscii(fromAscii(rows)), rows);
  assert.throws(() => fromAscii(['G.', '.']), /duzinu/);
  assert.throws(() => fromAscii(['G?']), /Nepoznat znak/);
  assert.throws(() => fromAscii([]), /nema redove/);
  assert.throws(() => createGrid(0, 3), /velicina/);
});

test('flowField: udaljenost je Manhattan do bunara na praznoj mapi', () => {
  const g = open(),
    { dist } = flowField(g);
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 5; x++) assert.equal(dist[idx(g, x, y)], Math.abs(x - 2) + Math.abs(y - 2), `(${x},${y})`);
});

test('flowField: next vodi do bunara i svaki korak smanjuje udaljenost za 1', () => {
  const g = fromAscii(['G.#....', '..#.#..', '..#.#..', '....#.W']);
  const f = flowField(g),
    path = pathFrom(g, f, 0, 0);
  assert.deepEqual(path.at(-1), { x: 6, y: 3 });
  assert.equal(path.length - 1, f.dist[0]);
  for (let k = 1; k < path.length; k++) {
    const a = path[k - 1],
      b = path[k];
    assert.equal(Math.abs(a.x - b.x) + Math.abs(a.y - b.y), 1, 'samo 4 pravca');
    assert.notEqual(cellAt(g, b.x, b.y), 1, 'ne kroz stenu');
  }
});

test('flowField: nedostizno polje ima dist -1 i next -1; isti ulaz daje isti rezultat', () => {
  const g = fromAscii(['G#...', '##...', '....W']);
  const f = flowField(g);
  assert.equal(f.dist[0], -1);
  assert.equal(f.next[0], -1);
  assert.deepEqual(pathFrom(g, f, 0, 0), []);
  assert.deepEqual(flowField(g), f);
});

test('canPlace: van mape, stena, kula, bunar i kapija su zabranjeni', () => {
  const g = fromAscii(['G.#T', '...W']);
  assert.equal(canPlace(g, -1, 0).reason, 'bounds');
  assert.equal(canPlace(g, 1.5, 0).reason, 'bounds');
  assert.equal(canPlace(g, 2, 0).reason, 'occupied');
  assert.equal(canPlace(g, 3, 0).reason, 'occupied');
  assert.equal(canPlace(g, 3, 1).reason, 'reserved');
  assert.equal(canPlace(g, 0, 0).reason, 'reserved');
});

test('canPlace: kula koja zatvara jedini put je zabranjena, mreza ostaje ista', () => {
  const g = fromAscii(['G.#', '#.#', '#.W']);
  const before = toAscii(g);
  assert.deepEqual(place(g, 1, 1), { ok: false, reason: 'blocks' });
  assert.deepEqual(toAscii(g), before);
});

test('lavirint: kula sme kad postoji zaobilaznica, i put postaje duzi', () => {
  const g = open();
  const d0 = flowField(g).dist[0];
  for (let y = 0; y < 4; y++) assert.equal(place(g, 1, y).ok, true, `zid (1,${y})`);
  const d1 = flowField(g).dist[0];
  assert.equal(d0, 4);
  assert.equal(d1, 8, 'kapija mora oko zida, preko (1,4)');
  assert.equal(canPlace(g, 1, 4).reason, 'blocks', 'poslednji izlaz iz kolone 0');
});

test('pravilo vazi za SVE kapije: ne sme se zatvoriti jedna ni kad druga ima put', () => {
  const g = fromAscii(['G.....', '#.....', '....W.', '.....G']);
  assert.equal(canPlace(g, 1, 0).reason, 'blocks', 'jedini izlaz kapije (0,0)');
  assert.equal(canPlace(g, 2, 0).ok, true);
});

test('kapija u dzepu: zatvaranje izlaza jedne kapije je zabranjeno', () => {
  const g = fromAscii(['G.#...', '###...', '....W.', '.....G']);
  // kapija (0,0) je ogradjena stenom: mapa je nevalidna
  assert.ok(validateGrid(g).some(e => /nema put/.test(e)));
  const ok = fromAscii(['G..#..', '##.#..', '....W.', '.....G']);
  assert.deepEqual(validateGrid(ok), []);
  assert.equal(canPlace(ok, 1, 0).reason, 'blocks');
  assert.equal(canPlace(ok, 2, 1).reason, 'blocks');
  assert.equal(canPlace(ok, 5, 2).ok, true, 'druga kapija ima zaobilaznicu');
});

test('cudovista: ne gradi se na njihovom polju i ne sme da ih zatvori', () => {
  const g = open(),
    m = idx(g, 1, 0);
  assert.equal(canPlace(g, 1, 0, { occupied: [m] }).reason, 'mob');
  // cudoviste na (1,2): kule levo i desno od njega, treca odozgo bi ga zarobila u dzepu
  const g3 = fromAscii(['G...W', '.....', '.....']);
  const m3 = idx(g3, 1, 2);
  assert.equal(place(g3, 0, 2, { occupied: [m3] }).ok, true);
  assert.equal(place(g3, 2, 2, { occupied: [m3] }).ok, true);
  assert.equal(canPlace(g3, 1, 1, { occupied: [m3] }).reason, 'blocks');
  assert.equal(canPlace(g3, 1, 1).ok, true, 'bez cudovista bi smelo');
});

test('remove: prodaja vraca polje i put', () => {
  const g = fromAscii(['G.#', '..#', '#.W']);
  assert.equal(place(g, 0, 1).ok, true);
  assert.equal(cellAt(g, 0, 1), TOWER);
  assert.equal(remove(g, 0, 1), true);
  assert.equal(cellAt(g, 0, 1), FREE);
  assert.equal(remove(g, 0, 1), false, 'nema kule');
  assert.equal(remove(g, 2, 0), false, 'stena se ne prodaje');
});

test('validateGrid: bez bunara, bez kapija, kapija van ivice', () => {
  assert.ok(validateGrid(fromAscii(['G..', '...'])).some(e => /nema bunar/.test(e)));
  assert.ok(validateGrid(fromAscii(['...', '.W.'])).some(e => /0 kapija/.test(e)));
  assert.ok(validateGrid(fromAscii(['...', '.G.', '..W', '...'])).some(e => /nije na ivici/.test(e)));
  assert.deepEqual(validateGrid(open()), []);
});
