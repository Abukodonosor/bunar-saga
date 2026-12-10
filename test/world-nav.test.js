import test from 'node:test';
import assert from 'node:assert/strict';
import { createNav, validateMap, gateCells, MASK_ENEMY, MASK_HERO } from '../public/engine/world/nav.js';
import { decodeTerrain, encodeTerrain, mapToModule, HEIGHT_STEP } from '../public/engine/world/format.js';
import { openLanes, minLaneGap } from '../public/engine/world/lanes.js';

// Mala mapa: zid u sredini, litica (nivo 0 -> 2) na desnoj strani, voda dole levo.
const small = (over = {}) => ({
  id: 'mala',
  name: 'Mala',
  size: [10, 8],
  regions: [{ id: 'sve', theme: 'polje', rect: [0, 0, 10, 8] }],
  well: { x: 2, z: 2 },
  shop: { x: 3, z: 5, r: 1.5 },
  lanes: [
    { id: 'a', order: 1, spawn: { x: 8.5, z: 1.5 }, barracks: { x: 8.5, z: 1.5 }, iceTower: { x: 7.5, z: 1.5 } },
    { id: 'b', order: 2, spawn: { x: 8.5, z: 6.5 }, barracks: { x: 8.5, z: 6.5 }, iceTower: { x: 7.5, z: 6.5 } },
  ],
  arenas: [],
  props: [],
  terrain: {
    ground: [
      '##########',
      '#........#',
      '#....#...#',
      '#....#...#',
      '#....#...#',
      '#~~......#',
      '#~~......#',
      '##########',
    ],
    height: [
      '0000000000',
      '0111111220',
      '0111101220',
      '0111101220',
      '0111101110',
      '0001111110',
      '0001111110',
      '0000000000',
    ],
  },
  ...over,
});

test('walkable: zid, voda, van mape', () => {
  const nav = createNav(small());
  assert.equal(nav.walkable(1.5, 1.5), true);
  assert.equal(nav.walkable(0.5, 0.5), false);
  assert.equal(nav.walkable(5.5, 3.5), false);
  assert.equal(nav.walkable(1.5, 5.5), false);
  assert.equal(nav.walkable(-1, 3), false);
  assert.equal(nav.walkable(3, 99), false);
});

test('height: nivo * korak, glatko preko stepenika, ravno uz liticu', () => {
  const nav = createNav(small());
  assert.equal(nav.height(2.5, 2.5), HEIGHT_STEP);
  assert.equal(nav.height(8.5, 2.5), 2 * HEIGHT_STEP);
  // (7,4) je nivo 1, (7,3) nivo 2: na granici polja visina je izmedju
  const mid = nav.height(7.5, 4.0);
  assert.ok(mid > HEIGHT_STEP && mid < 2 * HEIGHT_STEP, `stepenik ${mid}`);
  // nivo 1 uz liticu ka 0 (voda): ostaje 1, ne "sliva" se
  assert.equal(nav.height(3.05, 5.5), HEIGHT_STEP);
});

test('move: ne ulazi u zid i kliza duz njega', () => {
  const nav = createNav(small());
  const r = 0.3;
  let p = nav.move(1.5, 1.5, -1, 0, r);
  assert.ok(Math.abs(p.x - (1 + r)) < 1e-6, `zaustavljen na ${p.x}`);
  // dijagonalno u zid levo: x stoji, z se pomera (klizanje)
  p = nav.move(1.5, 2.5, -0.4, 0.3, r);
  assert.ok(p.x >= 1 + r - 1e-6);
  assert.ok(Math.abs(p.z - 2.8) < 1e-6, `klizanje z ${p.z}`);
  // ka zidu (5, 2..4) s leve strane
  p = nav.move(4.5, 3.5, 2, 0, r);
  assert.ok(p.x <= 5 - r + 1e-6, `stao ispred zida ${p.x}`);
  // ne prolazi kroz zid ni velikim korakom (podkoraci)
  p = nav.move(4.5, 3.5, 5, 0, r);
  assert.ok(p.x < 5);
});

test('move: litica (razlika nivoa 2) je zid, voda nije prohodna', () => {
  const nav = createNav(small());
  // (6,1) nivo 1 -> (7,1) nivo 2: stepenik, prolazi
  let p = nav.move(6.5, 1.5, 1, 0, 0.3);
  assert.ok(p.x > 7, `preko stepenika ${p.x}`);
  // (3,5) nivo 1 pored vode (2,5): ne ulazi
  p = nav.move(3.5, 5.5, -1, 0, 0.3);
  assert.ok(p.x >= 3.3 - 1e-6);
  const cliff = createNav(
    small({
      terrain: {
        ...small().terrain,
        height: small().terrain.height.map((r, z) => (z === 1 ? '0111111330' : r)),
      },
    }),
  );
  p = cliff.move(6.5, 1.5, 1, 0, 0.3);
  assert.ok(p.x <= 7 - 0.3 + 1e-6, `litica zaustavlja ${p.x}`);
});

test('flowToWell: smer iz svakog prohodnog polja vodi do bunara', () => {
  const nav = createNav(small());
  const f = nav.flowToWell();
  assert.equal(nav.flowToWell(), f, 'kesiran');
  for (let z = 0; z < 8; z++)
    for (let x = 0; x < 10; x++) {
      if (!nav.walkable(x + 0.5, z + 0.5)) continue;
      let p = { x: x + 0.5, z: z + 0.5 };
      for (let i = 0; i < 400 && Math.hypot(p.x - 2, p.z - 2) > 2; i++) {
        const d = nav.dirToWell(f, p.x, p.z);
        assert.ok(Math.abs(Math.hypot(d.x, d.z) - 1) < 1e-5, 'jedinicni smer');
        p = nav.move(p.x, p.z, d.x * 0.15, d.z * 0.15, 0.3);
      }
      assert.ok(Math.hypot(p.x - 2, p.z - 2) <= 2, `iz (${x},${z}) nije stigao, kraj ${p.x},${p.z}`);
    }
});

test('flowTo: kes po polju, nedostizno daje nulti smer', () => {
  const nav = createNav(small());
  const f = nav.flowTo(8.5, 6.5);
  assert.equal(nav.flowTo(8.2, 6.9), f);
  const d = nav.dirTo(f, 1.5, 1.5);
  assert.ok(d.x > 0 && d.z > 0);
  assert.deepEqual(nav.dirTo(f, 0.3, 0.3), { x: 0, z: 0 }); // ugao od zida, oko njega nista dostizno
  assert.equal(nav.distTo(f, 8.5, 6.5), 0);
});

test('regionAt i themeAt', () => {
  const nav = createNav(small());
  assert.equal(nav.regionAt(3, 3), 'sve');
  assert.equal(nav.themeAt(3, 3), 'polje');
  assert.equal(nav.regionAt(-3, 3), null);
});

test('format: encode(decode) vraca iste redove, modul se moze uvesti', async () => {
  const m = small();
  const d = decodeTerrain(m);
  assert.deepEqual(encodeTerrain(d.w, d.h, d.kind, d.level), m.terrain);
  const text = mapToModule(m, 'test');
  const mod = await import('data:text/javascript,' + encodeURIComponent(text));
  assert.deepEqual(mod.default.terrain, m.terrain);
  assert.deepEqual(mod.default.lanes, m.lanes);
});

test('validateMap: mala mapa prolazi, pokvarene daju greske', () => {
  assert.deepEqual(validateMap(small()), []);
  const has = (m, re) =>
    assert.ok(
      validateMap(m).some(e => re.test(e)),
      `${re}: ${validateMap(m).join(' | ')}`,
    );
  has(small({ id: 'Losa Mapa' }), /kebab/);
  has(small({ terrain: { ...small().terrain, ground: small().terrain.ground.slice(1) } }), /redova/);
  has(
    small({ terrain: { ...small().terrain, height: small().terrain.height.map(r => r.replace('2', '9')) } }),
    /los znak/,
  );
  // staza zatvorena zidom: od spawn-a se ne stize
  const walled = small();
  walled.terrain = {
    ...walled.terrain,
    ground: walled.terrain.ground.map((r, z) => (z > 0 && z < 7 ? r.slice(0, 6) + '#' + r.slice(7) : r)),
  };
  has(walled, /ne stize do bunara/);
  has(small({ lanes: [{ ...small().lanes[0] }, { ...small().lanes[1], order: 3 }] }), /order/);
  has(small({ lanes: [small().lanes[0], { ...small().lanes[1], id: 'a' }] }), /ponavlja/);
  has(small({ regions: [] }), /oblasti/);
});

test('validateMap: arena mora biti zatvorena soba van play dela', () => {
  // mapa 16 siroka: play 10, arena desno (zidovi), ulaz unutra
  const base = small();
  const g = base.terrain.ground.map((r, z) => r + (z === 0 || z === 7 ? '_######' : z < 7 ? '_#....#' : '_______'));
  const h = base.terrain.height.map(r => r + '0111111');
  const arena = {
    id: 'ar',
    theme: 'suma',
    rect: [11, 0, 6, 8],
    entry: { x: 13.5, z: 3.5 },
    bossSpawn: { x: 14.5, z: 2.5 },
  };
  const m = small({ size: [17, 8], play: [0, 0, 10, 8], arenas: [arena], terrain: { ground: g, height: h } });
  assert.deepEqual(validateMap(m), []);
  // rupa u zidu arene ka praznini ne smeta (praznina nije prohodna), ali prolaz ka dolini da
  const open = {
    ...m,
    terrain: {
      ...m.terrain,
      ground: m.terrain.ground.map((r, z) => (z === 3 ? r.slice(0, 9) + '...' + r.slice(12) : r)),
    },
  };
  const errs = validateMap(open);
  assert.ok(
    errs.some(e => /peske|zatvorena/.test(e)),
    errs.join(' | '),
  );
  const inPlay = { ...m, arenas: [{ ...arena, rect: [5, 0, 6, 8] }] };
  assert.ok(validateMap(inPlay).some(e => /play/.test(e)));
});

test('openLanes: najmanje 2, najvise sve, redom po order', () => {
  const m = small();
  assert.deepEqual(
    openLanes(m, 1).map(l => l.id),
    ['a', 'b'],
  );
  assert.deepEqual(
    openLanes(m, 8).map(l => l.id),
    ['a', 'b'],
  );
  assert.equal(minLaneGap(m, m.lanes) > 0, true);
});

test('setBlock / clearBlock: maska blokira samo svoju stranu, flow field ih ne gleda', () => {
  const nav = createNav(small());
  // blok preko prolaza (kolona 3) za neprijatelje
  const cells = [1, 2, 3, 4, 5, 6].map(z => [3, z]);
  nav.setBlock('kapija', cells, MASK_ENEMY);
  const go = mask => {
    let p = { x: 1.5, z: 3.5 };
    for (let k = 0; k < 40; k++) p = nav.move(p.x, p.z, 0.1, 0, 0.3, mask);
    return p.x;
  };
  assert.ok(go(MASK_ENEMY) < 3, 'neprijatelj stane pred blokom');
  assert.ok(go(MASK_HERO) > 3.5, 'junak prolazi');
  assert.ok(go() > 3.5, 'bez maske blok se ne gleda');
  assert.equal(nav.blockedAt(3.5, 2.5, MASK_ENEMY), true);
  assert.equal(nav.blockedAt(3.5, 2.5, MASK_HERO), false);
  // flow field ignorise dinamicke blokove: put vodi kroz kapiju
  assert.ok(Number.isFinite(nav.distTo(nav.flowTo(1.5, 3.5), 4.5, 3.5)));
  nav.clearBlock('kapija');
  assert.ok(go(MASK_ENEMY) > 3.5, 'srusena kapija pusta');
  // dva bloka na istom polju: skidanje jednog ostavlja drugi
  nav.setBlock('a', [[3, 3]], MASK_ENEMY);
  nav.setBlock('b', [[3, 3]], MASK_ENEMY);
  nav.clearBlock('a');
  assert.equal(nav.blockedAt(3.5, 3.5), true);
  nav.clearBlock('b');
  assert.equal(nav.blockedAt(3.5, 3.5), false);
});

test('gateCells: kapija sirine w zatvara w x 2 polja popreko na smer', () => {
  const key = cells => cells.map(([x, z]) => `${x},${z}`).sort();
  assert.deepEqual(
    key(gateCells({ id: 'k', x: 10, z: 5, w: 4, rot: Math.PI })),
    ['10,4', '10,5', '11,4', '11,5', '8,4', '8,5', '9,4', '9,5'].sort(),
  );
  // okrenuta za 90 stepeni: popreko je z
  assert.deepEqual(key(gateCells({ x: 5, z: 10, w: 2, rot: Math.PI / 2 })), ['4,10', '4,9', '5,10', '5,9'].sort());
});

test('validateMap: zamak mora biti zatvoren, svaka staza ima kapiju koja vodi do bunara', () => {
  // zid u koloni 5 sa kapijom u (5, 3..4); bunar levo u zamku, staze desno
  const ground = [
    '##########',
    '#....Z...#',
    '#....Z...#',
    '#....k...#',
    '#....k...#',
    '#....Z...#',
    '#....Z...#',
    '##########',
  ];
  const height = ['0000000000', ...Array(6).fill('0111111110'), '0000000000'];
  const gate = { id: 'kap', x: 5.5, z: 4, w: 2, rot: Math.PI / 2, lane: 'a' };
  const m = small({
    terrain: { ground, height },
    shop: { x: 2.5, z: 5.5, r: 1 },
    castle: { rect: [1, 1, 5, 6], gates: [gate, { ...gate, id: 'kap2', lane: 'b' }] },
  });
  assert.deepEqual(validateMap(m), []);
  // rupa u zidu: do bunara se stize mimo kapije
  const holed = { ...m, terrain: { ground: ground.map((r, z) => (z === 1 ? '#........#' : r)), height } };
  assert.ok(validateMap(holed).some(e => /mimo kapija/.test(e)));
  // staza bez kapije
  const lonely = { ...m, castle: { ...m.castle, gates: [gate] } };
  assert.ok(validateMap(lonely).some(e => /nema kapiju/.test(e)));
});
