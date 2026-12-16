// Snimci iz prave simulacije (Dolina osam staza): moj junak je u snimku, telefon ga dekodira, i posle reset-a
// (telefon ponovo javi prikaz B) tabela niski stize cela.
import test from 'node:test';
import assert from 'node:assert/strict';
import contentIndex from '../public/content/index.js';
import { createRegistry } from '../public/engine/content/registry.js';
import { createNav } from '../public/engine/world/nav.js';
import { createSiege, step } from '../public/engine/sim/siege.js';
import { spawnEnemy } from '../public/engine/sim/spawn.js';
import { createSnapshotter } from '../public/siege/snapshots.js';
import { decodeSnap, createClientTable, FLAG, VIEW_DEFAULT, budgetFor } from '../public/engine/net/snapshot.js';

const BUDGET = budgetFor(VIEW_DEFAULT); // podrazumevani pogled telefona

test('snimci iz prave simulacije: junak, neprijatelji u blizini, budzet, oporavak posle rupe', () => {
  const content = createRegistry(contentIndex);
  const map = content.map('dolina-osam');
  const s = createSiege({
    content,
    nav: createNav(map),
    map,
    mode: 'opsada',
    players: [{ id: 'p0', heroId: 'perun', color: '#5ac8ff' }],
    seed: 7,
  });
  const h = s.players.p0;
  for (let i = 0; i < 300; i++) spawnEnemy(s, 'drekavac', h.x + (i % 20) - 10, h.z + Math.floor(i / 20) - 7);
  for (let i = 0; i < 30; i++) step(s);
  const sn = createSnapshotter({ content });
  const ct = createClientTable();
  const m = sn.forPlayer(s, 'p0', 1000);
  assert.ok(JSON.stringify(m).length <= BUDGET);
  const f = decodeSnap(m, ct).frame;
  assert.equal(f.map, 'dolina-osam');
  const me = f.ents.find(e => e.id === f.me);
  assert.ok(me && me.flags & FLAG.me && me.model, 'moj junak je u snimku');
  assert.ok(Math.abs(me.x - h.x) < 0.1);
  assert.ok(f.ents.filter(e => e.type === 'enemy').length > 50);
  // telefon je propustio snimke sa tabelom (npr. 3D se ucitavao): rupa, pa reset, pa sve radi
  const late = createClientTable();
  sn.forPlayer(s, 'p0', 2000);
  assert.deepEqual(decodeSnap(sn.forPlayer(s, 'p0', 3000), late), { gap: true });
  sn.reset('p0');
  assert.ok(decodeSnap(sn.forPlayer(s, 'p0', 4000), late).frame.ents.length > 50);
});
