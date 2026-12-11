// TD rezim na telefonu (docs/KONTROLE.md): poruke build/sell/upgrade prolaze parser sa granicama, put do komande
// simulacije, pogled (view.td) i dugmad cekica (gradnja ispred junaka, unapredjenje, prodaja, razlog).
import test from 'node:test';
import assert from 'node:assert/strict';
import index from '../public/content/index.js';
import { createRegistry } from '../public/engine/content/registry.js';
import { createNav } from '../public/engine/world/nav.js';
import { parsePhoneMsg } from '../public/engine/net/protocol.js';
import { createSiege, siegeCommand, viewFor, takeEvents } from '../public/engine/sim/siege.js';
import { route, takesControl } from '../public/siege/route.js';
import { toPhoneView } from '../public/siege/phone-view.js';
import { createSnapshotter } from '../public/siege/snapshots.js';
import { decodeSnap, createClientTable } from '../public/engine/net/snapshot.js';
import { parseViewExt, contextActions } from '../public/phone/view-ext.js';
import { extraSr, extraEn } from '../public/phone/lang-extra.js';
import { createDesktop } from '../public/engine/input/desktop.js';
import { TEXT, LANGS } from '../public/siege/lang.js';
import { musicThemeFor } from '../public/audio/intensity.js';
import { mapMarkers } from '../public/engine/sim/view.js';

const content = createRegistry(index);
const map = content.map('td-hodnici');
const bounds = { w: 168, h: 256 };

function makeTd() {
  const s = createSiege({
    content,
    nav: createNav(map),
    map,
    mode: 'td',
    players: [{ id: 'p1', heroId: 'marko', color: '#f2c14e', slot: 0 }],
    seed: 2,
  });
  takeEvents(s);
  return s;
}
const phoneView = (s, pid) =>
  toPhoneView(viewFor(s, pid), { content, phase: 'play', slot: 1, color: '#f2c14e', mapW: 168, mapH: 256 });

test('parsePhoneMsg: build (vrsta, polje u granicama mape), sell, upgrade kule igraca', () => {
  assert.deepEqual(parsePhoneMsg({ k: 'build', type: 'strelara' }, { bounds }), { k: 'build', type: 'strelara' });
  assert.deepEqual(parsePhoneMsg({ k: 'build', type: 'strelara', cx: 140, cz: 205, x: 1 }, { bounds }), {
    k: 'build',
    type: 'strelara',
    cx: 140,
    cz: 205,
  });
  for (const bad of [
    { k: 'build' },
    { k: 'build', type: '__proto__' },
    { k: 'build', type: 'a b' },
    { k: 'build', type: 'strelara', cx: 168, cz: 5 }, // van mape
    { k: 'build', type: 'strelara', cx: -1, cz: 5 },
    { k: 'build', type: 'strelara', cx: 1.5, cz: 5 },
    { k: 'build', type: 'strelara', cx: 5 }, // samo jedna osa
    { k: 'build', type: 'strelara', cx: '5', cz: 5 },
    { k: 'sell' },
    { k: 'sell', tower: 12 },
    { k: 'sell', tower: 'x'.repeat(40) },
  ])
    assert.equal(parsePhoneMsg(bad, { bounds }), null, JSON.stringify(bad));
  assert.equal(parsePhoneMsg({ k: 'build', type: 'strelara', cx: 3, cz: 3 }), null, 'polje bez granica mape');
  assert.deepEqual(parsePhoneMsg({ k: 'sell', tower: 'td-3', gold: 1e9 }), { k: 'sell', tower: 'td-3' });
  assert.deepEqual(parsePhoneMsg({ k: 'upgrade', tower: 'td-3' }), { k: 'upgrade', tower: 'td-3' });
});

test('route: build/sell/upgrade postaju komande simulacije i gase Auto (upravljanje junakom)', () => {
  assert.deepEqual(route({ k: 'build', type: 'strelara' }), { cmd: { kind: 'build', type: 'strelara' } });
  assert.deepEqual(route({ k: 'build', type: 'kamenomet', cx: 1, cz: 2 }), {
    cmd: { kind: 'build', type: 'kamenomet', cx: 1, cz: 2 },
  });
  assert.deepEqual(route({ k: 'sell', tower: 'td-1' }), { cmd: { kind: 'sell', tower: 'td-1' } });
  assert.ok(takesControl(route({ k: 'build', type: 'strelara' })));
});

test('telefon: cekic nudi gradnju ispred junaka, pa unapredjenje i prodaju kule; poruka gradi u simulaciji', () => {
  const s = makeTd();
  const h = s.players.p1;
  h.face = 0; // gleda ka +x, mesto ispred je u sobi
  let ext = parseViewExt(phoneView(s, 'p1'));
  assert.equal(ext.td.state, 'build');
  assert.equal(ext.td.of, 20);
  assert.ok(ext.td.spot.ok);
  let acts = contextActions(ext, h.gold);
  const builds = acts.filter(a => a.key === 'act.tdBuild');
  assert.equal(builds.length, content.mode('td').td.towers.length);
  // poruka telefona -> parser -> route -> simulacija
  const m = parsePhoneMsg(builds[0].msg, { bounds });
  const r = siegeCommand(s, 'p1', route(m).cmd);
  assert.ok(r.ok, r.reason);
  ext = parseViewExt(phoneView(s, 'p1'));
  acts = contextActions(ext, h.gold);
  assert.ok(acts.some(a => a.key === 'act.tdUp' && a.msg.tower === r.id));
  assert.ok(acts.some(a => a.key === 'act.tdSell' && a.msg.k === 'sell'));
  // mesto ispred je sada zauzeto: obavestenje bez poruke
  const info = acts.find(a => a.key === 'td.why.occupied');
  assert.ok(info && info.msg === null && info.off);
  const up = acts.find(a => a.key === 'act.tdUp');
  assert.ok(siegeCommand(s, 'p1', route(parsePhoneMsg(up.msg)).cmd).ok);
  assert.equal(s.td.byId.get(r.id).level, 2);
  // tekstovi postoje u oba jezika
  for (const k of [
    'act.tdBuild',
    'act.tdUp',
    'act.tdSell',
    'td.why.occupied',
    'td.why.owner',
    'td.why.blocks',
    'td.why.mob',
  ])
    assert.ok(extraSr[k] && extraEn[k], k);
});

test('pogled: los td iz domacina ne rusi telefon; opsada nema td', () => {
  const ext = parseViewExt({
    td: { state: 'x', t: -5, wave: 1e9, types: [{ id: '__proto__' }, { id: 'ok', cost: -3, name: 7 }], here: {} },
  });
  assert.equal(ext.td.state, 'wave');
  assert.equal(ext.td.t, 0);
  assert.equal(ext.td.wave, 999);
  assert.deepEqual(ext.td.types, [{ id: 'ok', name: 'ok', cost: 0, can: false }]);
  assert.equal(ext.td.here, null);
  assert.equal(parseViewExt({}).td, null);
  assert.deepEqual(contextActions(parseViewExt({})), []);
});

test('prikaz B: snimak okoline sadrzi kulu igraca', () => {
  const s = makeTd();
  const h = s.players.p1;
  h.face = 0;
  assert.ok(siegeCommand(s, 'p1', { kind: 'build', type: 'perunov-hrast' }).ok);
  const snap = createSnapshotter({ content }).forPlayer(s, 'p1', 1000);
  const d = decodeSnap(snap, createClientTable()).frame;
  assert.ok(d.ents.some(e => e.type === 'structure' && e.model === 'td-perunov-hrast-1'));
});

test('racunar: H otvara panel gradnje; tekstovi moda i razloga postoje u oba jezika; muzika i mini-mapa', () => {
  const panels = [];
  const d = createDesktop({ send: () => {}, onPanel: p => panels.push(p) });
  assert.equal(d.keyDown('KeyH', 0).handled, true);
  assert.deepEqual(panels, ['build']);
  const m = content.mode('td');
  const keys = [m.objective, ...m.phases.flatMap(ph => [ph.text, ph.objective]), 'mode.td', 'mode.opsada'];
  for (const r of ['zone', 'far', 'owner', 'occupied', 'blocks', 'mob', 'bounds', 'noGold']) keys.push(`why.${r}`);
  for (const k of keys) for (const l of LANGS) assert.ok(TEXT[l][k], `${l}: ${k}`);
  const s = makeTd();
  assert.equal(musicThemeFor(s), 'staze', 'gradnja = mirna tema');
  s.td.state = 'wave';
  assert.equal(musicThemeFor(s), 'napad');
  const mk = mapMarkers(s);
  assert.deepEqual([mk.gates.length, mk.towers.length], [0, 0], 'TD nema kapije ni kule zamka');
  s.players.p1.face = 0;
  siegeCommand(s, 'p1', { kind: 'build', type: 'strelara' });
  assert.equal(mapMarkers(s).td.length, 1);
});
