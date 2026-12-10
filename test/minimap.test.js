import test from 'node:test';
import assert from 'node:assert/strict';
// Stalna probna mapa 96x96 (koordinate u testovima su za nju): prava mapa raste i menja oblik, a ovi testovi
// proveravaju pravila kadriranja, ne izgled jedne mape.
const map = { size: [96, 96], play: [0, 0, 96, 96], well: { x: 48, z: 48 } };
import realMap from '../public/content/maps/dolina-osam.js';
import { terrainPixels, minimapLayout, enemyHeat, viewPolygon, GROUND } from '../public/siege/minimap.js';
import { mapMarkers, viewFor } from '../public/engine/sim/view.js';
import { createDirector } from '../public/siege/camera-director.js';
import { toPhoneView } from '../public/siege/phone-view.js';
import { parseView } from '../public/engine/net/protocol.js';
import { makeSiege, content } from './helpers/world.js';

const px = (t, x, z) => [...t.data.slice((z * t.w + x) * 4, (z * t.w + x) * 4 + 4)];

test('teren mini-realMape: staza, voda i praznina se razlikuju, nepoznat znak ne puca', () => {
  const t = terrainPixels(realMap);
  assert.equal(t.data.length, realMap.size[0] * realMap.size[1] * 4);
  const find = ch => {
    for (let z = 0; z < realMap.size[1]; z++) {
      const x = realMap.terrain.ground[z].indexOf(ch);
      if (x >= 0) return [x, z];
    }
    return null;
  };
  const road = px(t, ...find(',')),
    water = px(t, ...find('~')),
    grass = px(t, ...find('.')),
    voidP = px(t, ...find('_'));
  assert.equal(voidP[3], 0, 'praznina providna');
  assert.ok(road[0] + road[1] > grass[0] + grass[1] + 60, 'staza svetlija od trave');
  assert.ok(water[2] > water[0] + 60, 'voda plava');
  const odd = terrainPixels({ size: [2, 1], terrain: { ground: ['?.'], height: ['30'] } });
  assert.equal(px(odd, 0, 0)[3], 255);
  assert.ok(!('?' in GROUND));
});

test('raspored: ~22% visine, odnos prati mapu, visoka mapa ostaje u ekranu', () => {
  const a = minimapLayout(map, 1920, 891);
  assert.ok(Math.abs(a.h - 891 * 0.22) < 2, `${a.h}`);
  assert.ok(Math.abs(a.w / a.h - map.size[0] / map.size[1]) < 0.02);
  const tall = minimapLayout({ size: [96, 320] }, 1920, 891);
  assert.ok(tall.h > a.h && tall.h <= 891 * 0.42 && tall.w < tall.h);
  const wide = minimapLayout({ size: [400, 50] }, 1280, 720);
  assert.ok(wide.w <= 1280 * 0.3 + 1);
});

test('toplota horde: celije broje zive, bez bosova', () => {
  const h = enemyHeat([
    { x: 1, z: 1 },
    { x: 1.5, z: 0.5 },
    { x: 9, z: 9 },
    { x: 9, z: 9, dead: true },
    { x: 9, z: 9, boss: true },
  ]);
  assert.equal(h.length, 2);
  assert.equal(h.find(c => c.x === 0).n, 2);
});

test('okvir kamere na mini-mapi je trapez oko centra kamere', () => {
  const d = createDirector({ map, listen: false });
  d.game({ area: 'main', heroes: [{ id: 'a', x: 30, z: 30 }], enemies: [], well: { x: 48, z: 48, hp: 1 } }, 0, 16 / 9);
  const p = viewPolygon(d.cam);
  assert.equal(p.length, 4);
  const top = p[1][0] - p[0][0],
    bottom = p[2][0] - p[3][0];
  assert.ok(top > bottom, 'dalji rub siri');
  assert.ok(p[0][1] < d.cam.cz && p[3][1] > d.cam.cz);
});

test('oznake: kasarne prate simulaciju (ziva / srusena / zatvorena), zamak bez simulacije = cele kapije', () => {
  const s = makeSiege({ heroes: ['marko', 'marko'] });
  const fakeMap = s.map;
  let mk = mapMarkers(s);
  assert.equal(mk.barracks.length, (fakeMap.lanes || []).length);
  const open = mk.barracks.filter(b => b.state === 'alive');
  assert.ok(open.length >= 1);
  s.dir.lanes[0].barracks.dead = true;
  mk = mapMarkers(s);
  assert.equal(mk.barracks.find(b => b.lane === s.dir.lanes[0].lane.id).state, 'dead');
  // zamak i kule iz mape v3 (jos bez simulacije): crtaju se kao zivi
  s.map = {
    ...fakeMap,
    castle: { rect: [10, 10, 20, 10], gates: [{ id: 'g1', x: 20, z: 10, w: 3, rot: 0 }] },
    towers: [{ id: 't1', x: 12, z: 10, kind: 'odbrana' }],
    shops: [{ id: 's1', kind: 'oruzje', x: 15, z: 15, r: 3 }],
  };
  mk = mapMarkers(s);
  assert.deepEqual(
    mk.gates.map(g => g.state),
    ['alive'],
  );
  assert.equal(mk.towers[0].state, 'alive');
  assert.equal(mk.shops.length, 1);
  // kad simulacija ima kapije, nestala kapija je srusena
  s.structures.push({ kind: 'gate', gate: 'other', x: 99, z: 99, hp: 5, maxHp: 10 });
  assert.equal(mapMarkers(s).gates[0].state, 'dead');
  s.structures.push({ kind: 'gate', gate: 'g1', x: 20, z: 10, hp: 4, maxHp: 10 });
  const g = mapMarkers(s).gates[0];
  assert.equal(g.state, 'alive');
  assert.ok(Math.abs(g.hp - 0.4) < 1e-9);
});

test('telefon v2: domacin salje vrste oznaka, parseView ih propusta i ogranicava', () => {
  const s = makeSiege({ heroes: ['marko', 'marko'] });
  s.map = {
    ...s.map,
    castle: { rect: [4, 4, 10, 8], gates: [{ id: 'g1', x: 8, z: 4, w: 3 }] },
    rooms: [{ id: 'r1', rect: [0, 0, 4, 4], kind: 'farma' }],
  };
  const v = toPhoneView(viewFor(s, 'p1'), { content, mapW: s.w, mapH: s.h, color: '#ff0000' });
  const p = parseView(JSON.parse(JSON.stringify(v)));
  assert.equal(p.map.ac.length * 2, p.map.al.length, 'boja za svakog saveznika');
  assert.ok(p.map.br.length >= 2, 'kasarne');
  assert.equal(p.map.cs.length, 4, 'zamak');
  assert.equal(p.map.ga.length, 2, 'ziva kapija');
  assert.equal(p.map.rm.length, 4, 'soba');
  // stari domacin: prazni nizovi; los ulaz: ograniceno
  const old = parseView({ k: 'view', map: { me: [1, 2] } });
  for (const k of ['ac', 'bs', 'br', 'ic', 'rn', 'tw', 'ga', 'gb', 'sh', 'cs', 'rm', 'ar'])
    assert.deepEqual(old.map[k], []);
  const bad = parseView({
    k: 'view',
    map: {
      tw: [1, 2, 9, 300, -5, 2, 'x', 1, 1, 7],
      ac: ['#zzzzzz', '#00ff00', 5],
      bs: Array(1000).fill(3),
      cs: [1, 2, 3],
      rm: [1, 2, 3, 4, 5, 6],
    },
  });
  assert.deepEqual(bad.map.tw, [1, 2, 3, 255, 0, 2]);
  assert.deepEqual(bad.map.ac, ['#e8eefc', '#00ff00', '#e8eefc']);
  assert.equal(bad.map.bs.length, 32);
  assert.deepEqual(bad.map.cs, []);
  assert.deepEqual(bad.map.rm, [1, 2, 3, 4]);
});
