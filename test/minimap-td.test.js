// Mini-mapa velikog ekrana i TD mapa: zone igraca obojene bojom vlasnika (opste, po podacima staza).
import test from 'node:test';
import assert from 'node:assert/strict';
import tdMap from '../public/content/maps/td-hodnici.js';
import siegeMap from '../public/content/maps/dolina-osam.js';
import { terrainPixels, laneZones } from '../public/siege/minimap.js';

const px = (t, x, z) => [...t.data.slice((z * t.w + x) * 4, (z * t.w + x) * 4 + 3)];
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('laneZones: TD mapa ima 8 zona u bojama vlasnika, opsada bez vlasnika nema nijednu', () => {
  const z = laneZones(tdMap);
  assert.equal(z.length, 8);
  assert.deepEqual(z.map(q => q.owner).sort(), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.ok(z.every(q => q.rects.length >= 3));
  assert.deepEqual(laneZones(siegeMap), []);
  assert.deepEqual(laneZones({ lanes: [{ id: 'a', owner: 1, color: 'crvena', build: [] }] }), []);
});

test('terrainPixels: pod zone je obojen bojom vlasnika, isti pod van zone nije', () => {
  const t = terrainPixels(tdMap);
  // isto polje bez vlasnika staza: boja oblasti bez boje igraca
  const plain = terrainPixels({ ...tdMap, lanes: tdMap.lanes.map(l => ({ ...l, owner: undefined })) });
  const g = tdMap.terrain.ground;
  for (const zn of laneZones(tdMap)) {
    const [rx, rz, rw, rh] = zn.rects[0];
    let inZone = null;
    for (let z = rz; z < rz + rh && !inZone; z++)
      for (let x = rx; x < rx + rw; x++) if (g[z][x] === '.') ((inZone = [x, z]), (x = rx + rw));
    assert.ok(inZone, zn.id);
    const c = hex(zn.color);
    assert.ok(dist(px(t, ...inZone), c) + 15 < dist(px(plain, ...inZone), c), `${zn.id}: zona bliza boji vlasnika`);
  }
});
