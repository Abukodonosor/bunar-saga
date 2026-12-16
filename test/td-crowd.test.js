// Lutalice samo u guzvi (docs/TD-REDIZAJN.md odeljak 2.0, engine/sim/td-crowd.js): bez guzve niko ne izlazi iz
// koridora; u guzvi izlazi deo, najvise 15% zivih; bosovi nikad; lutalica ide slobodnim poljem; isto seme = isti ishod.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTd, run, barrier } from './helpers/td.js';
import { takeEvents } from '../public/engine/sim/siege.js';
import { spawnEnemy } from '../public/engine/sim/spawn.js';
import { CROWD } from '../public/engine/sim/td-crowd.js';

const calm = (opts = {}) => {
  const s = makeTd({ gold: 1e7, ...opts });
  s.td.t = 1e9;
  s.well.dmg = 0;
  takeEvents(s);
  return s;
};
const pack = (s, n, { kind = 'drekavac', spread = 3, boss = false } = {}) => {
  const L = s.td.lanes[0],
    out = [];
  for (let k = 0; k < n; k++) {
    const e = spawnEnemy(
      s,
      kind,
      L.lane.spawn.x + ((k % 5) - 2) * (spread / 5),
      L.lane.spawn.z + 1 + Math.floor(k / 5),
    );
    e.td = { lane: 0, route: k % L.routes.length, wave: 1, k };
    e.hp = e.maxHp = 1e7;
    e.dmg = 0;
    if (boss) e.boss = true;
    out.push(e);
  }
  return out;
};
const quiet = s => {
  for (const t of s.td.towers) ((t.atkT = 1e9), (t.hp = t.maxHp = 1e9));
  for (const h of s.heroes) ((h.x = 4), (h.z = 4));
};
const strays = list => list.filter(e => e.td.stray);

test('bez guzve niko ne izlazi iz koridora', () => {
  const s = calm();
  quiet(s);
  // malo cudovista, razmaknuto, slobodan put
  const list = pack(s, 6, { spread: 10 });
  for (let k = 0; k < 20; k++) {
    run(s, 0.5);
    list.forEach((e, i) => i && (e.z = Math.max(e.z, list[0].z - i * 3)));
  }
  assert.equal(strays(list).length, 0);
});

test('guzva pred zatvorenim delom: izlazi deo, nikad vise od 15% zivih, uz jednu najavu', () => {
  const s = calm();
  barrier(s, 16); // ceo ulaz zatvoren: cudovista se gomilaju pred zidom
  quiet(s);
  const list = pack(s, 40);
  const ev = [];
  let most = 0;
  for (let k = 0; k < 60; k++) {
    ev.push(...run(s, 0.5));
    for (const t of s.td.towers) t.hp = t.maxHp; // zid ne pada: guzva traje
    most = Math.max(most, strays(list).length);
  }
  assert.ok(most > 0, 'u guzvi neko izlazi');
  assert.ok(
    most <= Math.floor(CROWD.cap * list.length),
    `najvise ${Math.floor(CROWD.cap * list.length)}, bilo ${most}`,
  );
  assert.equal(ev.filter(e => e.kind === 'strays').length, 1, 'jedna najava po talasu');
  // lutalica ide slobodnim poljem (bez koridora)
  const one = strays(list)[0];
  run(s, 0.2);
  assert.ok(!one.td.path || one.td.path.f.endsWith('*'), 'slobodno polje');
});

test('bosovi nikad ne skrecu, ni u guzvi', () => {
  const s = calm();
  barrier(s, 16);
  quiet(s);
  const list = pack(s, 30, { boss: true });
  for (let k = 0; k < 40; k++) {
    run(s, 0.5);
    for (const t of s.td.towers) t.hp = t.maxHp;
  }
  assert.equal(strays(list).length, 0);
});

test('determinizam: isto seme, isti izbor lutalica', () => {
  const play = () => {
    const s = calm({ seed: 4 });
    barrier(s, 16);
    quiet(s);
    const list = pack(s, 40);
    for (let k = 0; k < 40; k++) {
      run(s, 0.5);
      for (const t of s.td.towers) t.hp = t.maxHp;
    }
    return list.map(e => (e.td.stray ? 1 : 0)).join('');
  };
  const a = play();
  assert.ok(a.includes('1'));
  assert.equal(a, play());
});
