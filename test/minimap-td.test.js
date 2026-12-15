// Mini-mapa velikog ekrana: nema zona po igracu. Gradi se svuda, pa se pod nicim ne boji bojom igraca, ni na TD
// mapama ni u opsadi, i nijedna mapa nema vlasnika staze ni pocetne tacke po slotu.
import test from 'node:test';
import assert from 'node:assert/strict';
import tdMap from '../public/content/maps/td-hodnici.js';
import centar from '../public/content/maps/td-centar.js';
import siegeMap from '../public/content/maps/dolina-osam.js';
import { terrainPixels } from '../public/siege/minimap.js';

test('nijedna mapa nema vlasnika staze, zonu gradnje ni pocetne tacke po slotu', () => {
  for (const m of [tdMap, centar, siegeMap]) {
    assert.ok(
      (m.lanes ?? []).every(l => l.owner === undefined && l.build === undefined),
      m.id,
    );
    assert.equal(m.starts, undefined, m.id);
  }
});

test('terrainPixels: boja poda ne zavisi od staza (nema boje igraca)', () => {
  const a = terrainPixels(tdMap),
    b = terrainPixels({ ...tdMap, lanes: tdMap.lanes.map(l => ({ ...l, owner: 3, color: '#ff0000' })) });
  assert.deepEqual(a.data, b.data);
});
