// TD mod na telefonu i racunaru (docs/KONTROLE.md): poruke build/sell/upgrade/tdPick prolaze parser sa granicama, put do
// komande simulacije, pogled (view.td) i traka za gradnju (kategorije, razlozi, grane, popravka).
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
import { tdModel, TD_TEXT, TD_CATS, TD_KEYS } from '../public/engine/ui/td-panel.js';
import { spots, buildAt } from './helpers/td.js';
import { createDesktop } from '../public/engine/input/desktop.js';
import { TEXT, LANGS } from '../public/siege/lang.js';
import { musicThemeFor } from '../public/audio/intensity.js';
import { mapMarkers } from '../public/engine/sim/view.js';

const content = createRegistry(index);
const map = content.map('td-centar');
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
  toPhoneView(viewFor(s, pid), { content, phase: 'play', slot: 1, color: '#f2c14e', mapW: 176, mapH: 176 });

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
  assert.deepEqual(parsePhoneMsg({ k: 'upgrade', tower: 'td-3', branch: 1 }), {
    k: 'upgrade',
    tower: 'td-3',
    branch: 1,
  });
  assert.deepEqual(parsePhoneMsg({ k: 'upgrade', tower: 'td-3', branch: 7 }), { k: 'upgrade', tower: 'td-3' });
  assert.deepEqual(parsePhoneMsg({ k: 'tdPick', type: 'barjak', x: 1 }), { k: 'tdPick', type: 'barjak' });
  assert.deepEqual(parsePhoneMsg({ k: 'tdPick', type: null }), { k: 'tdPick', type: null });
  assert.equal(parsePhoneMsg({ k: 'tdPick', type: '__proto__' }), null);
  assert.deepEqual(parsePhoneMsg({ k: 'tdPath', v: true, x: 1 }), { k: 'tdPath', v: true });
  assert.equal(parsePhoneMsg({ k: 'tdPath' }), null);
});

test('route: build/sell/upgrade postaju komande simulacije i gase Auto (upravljanje junakom)', () => {
  assert.deepEqual(route({ k: 'build', type: 'strelara' }), { cmd: { kind: 'build', type: 'strelara' } });
  assert.deepEqual(route({ k: 'build', type: 'kamenomet', cx: 1, cz: 2 }), {
    cmd: { kind: 'build', type: 'kamenomet', cx: 1, cz: 2 },
  });
  assert.deepEqual(route({ k: 'sell', tower: 'td-1' }), { cmd: { kind: 'sell', tower: 'td-1' } });
  assert.ok(takesControl(route({ k: 'build', type: 'strelara' })));
  assert.deepEqual(route({ k: 'upgrade', tower: 'td-1', branch: 0 }).cmd, {
    kind: 'upgrade',
    tower: 'td-1',
    branch: 0,
  });
  assert.deepEqual(route({ k: 'tdPick', type: null }), { cmd: { kind: 'pick', type: null } });
  assert.ok(!takesControl(route({ k: 'tdPick', type: 'barjak' })), 'gledanje trake ne gasi Auto');
});

test('traka kula: od pogleda telefona do sagradjene kule, grane i popravke', () => {
  const s = makeTd();
  const h = s.players.p1,
    all = new Map(content.mode('td').td.towers.map(d => [d.id, d])),
    info = id => all.get(id);
  const send = m => siegeCommand(s, 'p1', route(parsePhoneMsg(m, { bounds })).cmd);
  const model = ui => tdModel(parseViewExt(phoneView(s, 'p1')).td, h.gold, ui, info);
  h.gold = 1e5;
  const at = spots(s)[0];
  // junak gleda ka mestu: ispred njega je tacno to polje
  h.x = at.cx + 1 - 1.6;
  h.z = at.cz + 1;
  h.face = 0;
  send({ k: 'tdPick', type: 'strelara' });
  let m = model({ cat: null, pick: 'strelara' });
  assert.deepEqual(
    m.cats.map(c => c.id),
    TD_CATS,
  );
  assert.deepEqual([m.cats[1].on, m.list.every(t => t.cat === 'napad'), m.count], [true, true, '0/16']);
  assert.deepEqual([m.list[0].key, m.cats[0].key], ['1', '7']);
  assert.ok(m.path.len > 80 && m.path.grow === 0 && m.cur.cover > 0);
  assert.deepEqual([m.cur.why, m.cur.range], [null, 7]);
  assert.ok(m.cur.desc.length > 10);
  const r = send({ k: 'build', type: 'strelara' });
  assert.ok(r.ok, r.reason);
  m = model({ cat: 'podrska', pick: 'strelara' });
  assert.equal(m.cur.why, 'occupied');
  assert.ok(
    m.list.some(t => t.id === 'barjak'),
    'kategorija se gleda bez menjanja izbora',
  );
  assert.ok(m.here.up > 0 && m.here.sell > 0 && m.here.repair === null && m.here.branches === null);
  assert.ok(send({ k: 'upgrade', tower: r.id }).ok);
  m = model({ cat: null, pick: null });
  assert.equal(m.here.branches.length, 2);
  assert.ok(send({ k: 'upgrade', tower: r.id, branch: 1 }).ok);
  const t = s.td.byId.get(r.id);
  assert.equal(t.level, 3);
  t.hp = 1;
  const fix = model({ cat: null, pick: null }).here.repair;
  assert.ok(fix > 0 && send({ k: 'repair', tower: r.id }).ok && t.hp === t.maxHp);
  // razlozi: zlato, nivo junaka
  h.gold = 0;
  assert.equal(model({ cat: null, pick: 'barjak' }).cur.why, 'noGold');
  assert.equal(model({ cat: null, pick: 'junakov-kip' }).cur.why, 'heroLevel');
  // tekstovi u oba jezika i taster za svaku vrstu
  assert.deepEqual(Object.keys(TD_TEXT.sr), Object.keys(TD_TEXT.en));
  for (const why of ['far', 'zone', 'occupied', 'limitWall', 'mob', 'bounds', 'limit', 'limitType'])
    assert.ok(TD_TEXT.sr[`why.${why}`], why);
  for (const c of m.cats)
    assert.ok(model({ cat: c.id, pick: null }).list.length <= TD_KEYS.length, `${c.id}: taster za svaku`);
});

test('pogled: los td iz domacina ne rusi telefon; opsada nema td', () => {
  const ext = parseViewExt({
    td: { state: 'x', t: -5, wave: 1e9, types: [{ id: '__proto__' }, { id: 'ok', cost: -3, name: 7 }], here: {} },
  });
  assert.equal(ext.td.state, 'wave');
  assert.equal(ext.td.t, 0);
  assert.equal(ext.td.wave, 999);
  assert.deepEqual(ext.td.types, [{ id: 'ok', name: 'ok', cat: 'napad', cost: 0, can: false, why: null }]);
  assert.equal(ext.td.here, null);
  assert.equal(parseViewExt({}).td, null);
  assert.deepEqual(contextActions(parseViewExt({})), []);
});

test('prikaz B: snimak okoline sadrzi kulu igraca', () => {
  const s = makeTd();
  assert.ok(buildAt(s, 'p1', 'perunov-hrast', spots(s)[0]).ok);
  const snap = createSnapshotter({ content }).forPlayer(s, 'p1', 1000);
  const d = decodeSnap(snap, createClientTable()).frame;
  assert.ok(d.ents.some(e => e.type === 'structure' && e.model === 'td-perunov-hrast-1'));
});

test('racunar: H otvara panel gradnje; tekstovi moda i razloga postoje u oba jezika; muzika i mini-mapa', () => {
  const panels = [];
  const d = createDesktop({ send: () => {}, onPanel: p => panels.push(p) });
  assert.equal(d.keyDown('KeyH', 0).handled, true);
  assert.deepEqual(panels, ['build']);
  // otvorena traka uzima brojeve pre magija
  const sent = [];
  let open = true;
  const k = createDesktop({ send: m => sent.push(m), onKey: c => open && c === 'Digit1' });
  k.keyDown('Digit1', 0);
  assert.equal(sent.length, 0);
  open = false;
  k.keyUp('Digit1', 1);
  k.keyDown('Digit1', 2);
  assert.equal(sent[0].k, 'cast');
  const m = content.mode('td');
  const keys = [m.objective, ...m.phases.flatMap(ph => [ph.text, ph.objective]), 'mode.td', 'mode.opsada'];
  for (const k of keys) for (const l of LANGS) assert.ok(TEXT[l][k], `${l}: ${k}`);
  const s = makeTd();
  assert.equal(musicThemeFor(s), 'staze', 'gradnja = mirna tema');
  s.td.state = 'wave';
  assert.equal(musicThemeFor(s), 'napad');
  const mk = mapMarkers(s);
  assert.deepEqual([mk.gates.length, mk.towers.length], [0, 0], 'TD nema kapije ni kule zamka');
  buildAt(s, 'p1', 'strelara', spots(s)[0]);
  assert.equal(mapMarkers(s).td.length, 1);
  assert.equal(mapMarkers(s).tdIn.length, 1, 'ulaz cudovista na mini-mapi');
});
