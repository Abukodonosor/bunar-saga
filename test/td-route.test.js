// Put po kontrolnim tackama i koridorima (docs/TD-REDIZAJN.md odeljak 2.0): zatvoren deo se ne zaobilazi drugim
// prstenom, cudoviste drzi svoj put (histereza), zid iza njega ga ne dira, zid na putu ga skrece bez stajanja, i sve
// je isto za isto seme.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTd, run, buildAt, barrier, tower } from './helpers/td.js';
import { siegeCommand, takeEvents } from '../public/engine/sim/siege.js';
import { spawnEnemy } from '../public/engine/sim/spawn.js';
import { lanePath } from '../public/engine/sim/td.js';
import { tracePath } from '../public/engine/world/td-flow.js';
import { SWITCH } from '../public/engine/sim/td-route.js';

const calm = (opts = {}) => {
  const s = makeTd({ gold: 1e7, ...opts });
  s.td.t = 1e9;
  s.well.dmg = 0;
  takeEvents(s);
  return s;
};
const quiet = s => {
  for (const t of s.td.towers) t.atkT = 1e9;
  for (const h of s.heroes) ((h.x = 4), (h.z = 4));
};
const mob = (s, route = 0, at = s.td.lanes[0].lane.spawn) => {
  const e = spawnEnemy(s, 'vukodlak', at.x, at.z);
  e.td = { lane: 0, route, wave: 0, k: 0 };
  e.hp = e.maxHp = 1e7;
  e.dmg = 0;
  return e;
};
const step = (s, sec) => {
  for (const t of s.td.towers) t.atkT = 1e9;
  run(s, sec);
};

test('zatvoren deo rute se ne zaobilazi drugim prstenom: cudoviste ide na zid', () => {
  const s = calm();
  const L = s.td.lanes[0],
    r = L.routes.findIndex(ids => ids.includes('staza-sever-levo'));
  // zid preko levog dela spoljnog prstena (kolona x 78-79 preko celog poda)
  const g = s.td.grid,
    walls = [];
  for (let cz = 35; cz <= 45; cz += 2) {
    const ok = [0, 1].every(dz => [0, 1].every(dx => g.zone[(cz + dz) * g.w + 78 + dx]));
    if (ok) walls.push(tower(s, buildAt(s, 'p1', 'zid', { cx: 78, cz })));
  }
  assert.ok(walls.length >= 5 && walls.every(Boolean), `${walls.length} zidova`);
  quiet(s);
  // nekad: zajednicko polje bi ga odvelo desnom granom; sada je deo rute zatvoren
  assert.ok(tracePath(s.td.flow, L.spawn).open, 'do Bunara ima puta desnom granom');
  assert.equal(lanePath(s, L).open, false, 'ali leva grana je zatvorena');
  const e = mob(s, r);
  let maxX = 0;
  for (let k = 0; k < 120 && !walls.some(t => t.hp < t.maxHp) && !e.td.hit; k++) {
    step(s, 0.5);
    maxX = Math.max(maxX, e.x);
  }
  assert.ok(e.td.hit && walls.includes(e.td.hit), 'stoji pred zidom i rusi ga');
  assert.ok(maxX < 92, `nije skrenuo desno (x do ${maxX.toFixed(1)})`);
});

test('zid iza cudovista ne menja njegov put; zid na putu ga skrece bez stajanja', () => {
  const s = calm();
  quiet(s);
  const e = mob(s);
  step(s, 4); // usao je u ulazni deo i zapamtio put
  const p = e.td.path;
  assert.ok(p && p.cells.length > 5, 'ima zapamcen put');
  // red zidova IZA njega
  const behind = Math.floor(e.z) - 6;
  barrier(s, behind, { gap: 'left' });
  step(s, 0.2);
  assert.equal(e.td.path, p, 'isti put: zid iza ne smeta');
  // zid tacno na putu ispred
  const ahead = p.cells[Math.min(p.k + 8, p.cells.length - 1)],
    w = s.td.grid.w,
    cx = (ahead % w) - 1,
    cz = Math.floor(ahead / w);
  const t = tower(s, buildAt(s, 'p1', 'zid', { cx, cz }));
  assert.ok(t, 'zid na putu');
  quiet(s);
  const z0 = e.z;
  step(s, 0.2);
  assert.notEqual(e.td.path, p, 'nov put');
  assert.ok(!e.td.path.cells.some(i => t.cells.includes(i)), 'novi put ne ide kroz zid');
  step(s, 1);
  assert.ok(e.z > z0 + 1, 'nastavlja dalje, ne stoji');
});

test('histereza: malo kraci novi put se ne uzima, mnogo kraci (18%+) se uzima', () => {
  const s = calm();
  const rows = [12, 16, 20, 24].map((z, k) => barrier(s, z, { gap: k % 2 ? 'right' : 'left' }));
  quiet(s);
  const e = mob(s);
  step(s, 1.5);
  const p = e.td.path;
  assert.ok(p && p.cells.length > 40, `dug put kroz cik-cak (${p?.cells.length})`);
  // prosiri prolaz poslednjeg reda za jedan zid: put je tek malo kraci
  const last = rows[3],
    next = last[last.length - 1]; // zid uz prolaz (prolaz je levo, redjaju se zdesna ulevo... uzmi krajnji)
  const h = s.players.p1;
  h.x = next.x;
  h.z = next.z + 2;
  assert.ok(siegeCommand(s, 'p1', { kind: 'sell', tower: next.id }).ok);
  quiet(s);
  step(s, 0.2);
  assert.equal(e.td.path, p, 'drzi svoj put');
  // svi zidovi prodati: novi put je mnogo kraci
  for (const row of rows)
    for (const t of row)
      if (s.td.byId.has(t.id)) {
        h.x = t.x;
        h.z = t.z + 2;
        siegeCommand(s, 'p1', { kind: 'sell', tower: t.id });
      }
  quiet(s);
  const before = e.td.path.cells.length - e.td.path.k;
  step(s, 0.2);
  assert.notEqual(e.td.path, p, 'uzeo je novi');
  assert.ok(e.td.path.cells.length - e.td.path.k < before * SWITCH, 'novi je mnogo kraci');
});

test('determinizam: isti zidovi i ista cudovista daju isto kretanje', () => {
  const play = () => {
    const s = calm({ seed: 9 });
    barrier(s, 16, { gap: 'left' });
    barrier(s, 22, { gap: 'right' });
    quiet(s);
    const list = [0, 1, 2, 3].map(r => mob(s, r));
    step(s, 3);
    barrier(s, 30, { gap: 'left' });
    step(s, 6);
    return JSON.stringify(list.map(e => [e.x.toFixed(4), e.z.toFixed(4), e.td.seg ?? 0]));
  };
  assert.equal(play(), play());
});
