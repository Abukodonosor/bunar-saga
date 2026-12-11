// TD rezim (mod 'td', mapa td-hodnici; docs/ENGINE.md odeljak 8): staze igraca, talasi po rutama, gradnja kula sa
// razlozima odbijanja, kule gadjaju, cudovista menjaju granu kad je put zatvoren, curenje do bunara, poraz i
// pobeda, i kratka partija botova bez greske.
import test from 'node:test';
import assert from 'node:assert/strict';
import index from '../public/content/index.js';
import { createRegistry } from '../public/engine/content/registry.js';
import { validate } from '../public/engine/content/schema.js';
import { createNav } from '../public/engine/world/nav.js';
import { routeField, createTdGrid } from '../public/engine/world/td.js';
import { createSiege, siegeTick, STEP, takeEvents, siegeCommand, viewFor, step } from '../public/engine/sim/siege.js';
import { spawnEnemy } from '../public/engine/sim/spawn.js';
import { kill } from '../public/engine/sim/units.js';
import { waveUnits } from '../public/engine/sim/td.js';
import { playMatch } from '../public/engine/sim/bot.js';
import { modelHeight } from '../public/engine/voxel/builder.js';
import { meshPart } from '../public/engine/voxel/mesh.js';

const content = createRegistry(index);
const map = content.map('td-hodnici');

// slots: mesta igraca (boje u sobi); slot 0 = zuta staza `staza-istok-dno`, slot 1 = plava `staza-srce`
function makeTd({ slots = [0], seed = 1, registry = content, heroes = ['marko', 'perun', 'vesna'] } = {}) {
  const s = createSiege({
    content: registry,
    nav: createNav(map),
    map,
    mode: 'td',
    players: slots.map((slot, i) => ({ id: `p${i + 1}`, heroId: heroes[i % heroes.length], color: '#ffffff', slot })),
    seed,
  });
  takeEvents(s);
  return s;
}

const run = (s, sec) => {
  const out = [];
  for (let i = 0; i < Math.round(sec * 30); i++) {
    siegeTick(s, STEP);
    out.push(...takeEvents(s));
  }
  return out;
};

// junak stane pored mesta (sredina kule je 1 polje od gornjeg levog ugla) i gradi tacno tu
function buildAt(s, pid, type, cx, cz) {
  const h = s.players[pid];
  h.x = cx + 1;
  h.z = cz + 3;
  return siegeCommand(s, pid, { kind: 'build', type, cx, cz });
}

test('mod td: sadrzaj je ispravan, mod zna svoju mapu i kule su podatak', () => {
  assert.deepEqual(validate(content), []);
  const m = content.mode('td');
  assert.equal(m.map, 'td-hodnici');
  assert.ok(m.td.towers.length >= 4 && m.td.towers.length <= 6);
  for (const t of m.td.towers) assert.ok(content.model(`${t.model}-1`) && content.model(`${t.model}-3`), t.id);
  // pokvaren mod: nepoznat efekat kule i nepoznata jedinica talasa
  const bad = {
    ...m,
    td: {
      ...m.td,
      towers: [{ ...m.td.towers[0], effect: { type: 'laser' } }],
      waves: { ...m.td.waves, tiers: [{ from: 0, units: [['nema-ga', 3]] }] },
    },
  };
  const errs = validate(createRegistry({ ...index, modes: [bad] }));
  assert.ok(errs.some(e => e.includes('effect.type')));
  assert.ok(errs.some(e => e.includes('nema-ga')));
});

test('modeli kula: tri nivoa po vrsti, svaki visi, top puca (attack), budzet lica zgrade', () => {
  for (const t of content.mode('td').td.towers) {
    const hs = [1, 2, 3].map(L => {
      const md = content.model(`${t.model}-${L}`);
      assert.ok(md.anims.idle && md.anims.attack?.loop === false && md.anims.attack.hit > 0, `${md.id} animacije`);
      assert.ok(
        md.parts.some(p => p.name === 'top'),
        `${md.id} top`,
      );
      assert.equal(md.parts[0].size[0] * md.voxel, 2, `${md.id}: 2 polja`);
      const faces = md.parts.reduce((a, p) => a + meshPart(p, md.palette).faces, 0);
      assert.ok(faces < 7500, `${md.id}: ${faces} lica`);
      return modelHeight(md) * md.voxel;
    });
    assert.ok(hs[0] < hs[1] && hs[1] < hs[2] && hs[0] > 1.2 && hs[2] < 3.2, `${t.id}: ${hs}`);
  }
});

test('staze: slot igraca dobija svoju stazu; sam igrac jednu, a sa lanes.min 2 dobija i zajednicku', () => {
  const s = makeTd({ slots: [0] });
  assert.equal(s.td.lanes.length, 1, 'sam igrac: jedna staza');
  assert.equal(s.td.lanes[0].lane.id, 'staza-istok-dno');
  assert.equal(s.td.lanes[0].owner, s.players.p1);
  const m = content.mode('td');
  const two = { ...m, td: { ...m.td, lanes: { ...m.td.lanes, min: 2 } } };
  const shared = makeTd({ slots: [0], registry: createRegistry({ ...index, modes: [content.mode('opsada'), two] }) });
  assert.equal(shared.td.lanes.length, 2);
  assert.equal(shared.td.lanes[1].owner, null, 'druga staza je zajednicka');
  // junak krece iz svoje sobe
  const st = map.starts.find(p => p.slot === 0);
  assert.deepEqual([s.players.p1.x, s.players.p1.z], [st.x, st.z]);
  const v = viewFor(s, 'p1').td;
  assert.equal(v.state, 'build');
  assert.equal(v.lane.id, 'staza-istok-dno');
  assert.equal(v.types.length, content.mode('td').td.towers.length);
});

test('talasi: sastav po tieru i rastu, boss svaki 5. talas, ista seme = isti tok', () => {
  const s = makeTd();
  const w1 = waveUnits(s, 1);
  assert.ok(w1.length >= 6 && w1.every(u => u.kind === 'drekavac' && !u.boss));
  const w5 = waveUnits(s, 5);
  assert.equal(w5.filter(u => u.boss).length, 1);
  assert.equal(w5.at(-1).kind, 'musa');
  const a = makeTd({ seed: 7 }),
    b = makeTd({ seed: 7 });
  const evA = run(a, 50),
    evB = run(b, 50);
  assert.ok(evA.some(e => e.e === 'wave' && e.n === 1 && e.td));
  const pos = s2 => s2.enemies.map(e => [e.kind, e.td.route, Math.round(e.x * 100), Math.round(e.z * 100)]);
  assert.ok(a.enemies.length > 0);
  assert.deepEqual(pos(a), pos(b));
  assert.equal(evA.length, evB.length);
  // grane: cudovista iste staze se dele na obe rute (even)
  const routes = new Set(a.enemies.filter(e => e.td.lane === 0).map(e => e.td.route));
  assert.deepEqual([...routes].sort(), [0, 1]);
});

test('gradnja: razlozi odbijanja (zona, tudja staza, zauzeto, daleko, zlato, cudoviste, zatvara sve puteve)', () => {
  const s = makeTd({ slots: [0, 1] });
  const h = s.players.p1;
  h.gold = 1e6;
  // grana 1 sobe slota 0: x 136-145, z 198-228
  assert.deepEqual(buildAt(s, 'p1', 'strelara', 138, 205).ok, true);
  assert.equal(buildAt(s, 'p1', 'strelara', 138, 205).reason, 'occupied');
  assert.equal(buildAt(s, 'p1', 'strelara', 139, 206).reason, 'occupied', 'preklapanje 2x2');
  assert.equal(buildAt(s, 'p1', 'nema-te-kule', 140, 214).reason, 'unknownTower');
  // uski prolaz (van zone) i tudja soba (slot 1 = staza-srce)
  assert.equal(buildAt(s, 'p1', 'strelara', 162, 120).reason, 'zone');
  assert.equal(buildAt(s, 'p1', 'strelara', 84, 120).reason, 'owner');
  // daleko od junaka
  h.x = 100;
  h.z = 230;
  assert.equal(siegeCommand(s, 'p1', { kind: 'build', type: 'strelara', cx: 140, cz: 220 }).reason, 'far');
  // cudoviste na mestu
  const e = spawnEnemy(s, 'bauk', 141, 221);
  assert.equal(buildAt(s, 'p1', 'strelara', 140, 220).reason, 'mob');
  e.dead = true;
  s.enemies.length = 0;
  // zlato
  h.gold = 10;
  assert.equal(buildAt(s, 'p1', 'strelara', 140, 220).reason, 'noGold');
  h.gold = 1e6;
  // zid preko grane 1 sme (grana 2 ostaje), zid preko grane 2 ne sme da se zatvori do kraja
  for (const cx of [136, 138, 140, 142, 144]) assert.equal(buildAt(s, 'p1', 'strelara', cx, 212).ok, true, cx);
  for (const cx of [156, 158, 160, 162]) assert.equal(buildAt(s, 'p1', 'strelara', cx, 212).ok, true, cx);
  assert.equal(buildAt(s, 'p1', 'strelara', 164, 212).reason, 'blocks');
  const g = s.td.grid,
    lane = s.td.lanes[0];
  assert.ok(Number.isFinite(routeField(g).dist[lane.spawn]), 'do bunara se i dalje stize');
});

test('prodaja i unapredjenje: povrat dela ulozenog, nivo menja statove i model, tudju kulu ne prodaje', () => {
  const s = makeTd({ slots: [0, 1] });
  const h = s.players.p1;
  h.gold = 1000;
  const r = buildAt(s, 'p1', 'strelara', 138, 205);
  const t = s.td.byId.get(r.id);
  assert.equal(h.gold, 950);
  const dmg1 = t.dmg;
  assert.ok(siegeCommand(s, 'p1', { kind: 'upgrade', tower: t.id }).ok);
  assert.equal(t.level, 2);
  assert.ok(t.dmg > dmg1);
  assert.equal(t.model, 'td-strelara-2');
  assert.equal(h.gold, 890);
  // drugi junak (tudja staza) ne prodaje
  const o = s.players.p2;
  o.x = h.x;
  o.z = h.z;
  assert.equal(siegeCommand(s, 'p2', { kind: 'sell', tower: t.id }).reason, 'owner');
  const ev = takeEvents(s);
  assert.ok(ev.some(x => x.e === 'maze' && x.kind === 'build') && ev.some(x => x.e === 'maze' && x.kind === 'upgrade'));
  assert.ok(siegeCommand(s, 'p1', { kind: 'sell', tower: t.id }).ok);
  assert.equal(h.gold, 890 + Math.floor(110 * 0.7));
  assert.equal(s.td.towers.length, 0);
  assert.equal(s.td.grid.blocked[205 * s.td.grid.w + 138], 0, 'polje je slobodno posle prodaje');
  assert.ok(takeEvents(s).some(x => x.e === 'maze' && x.kind === 'sell'));
  // view: kula ispred junaka i pregled mesta
  buildAt(s, 'p1', 'kamenomet', 138, 205);
  const v = viewFor(s, 'p1').td;
  assert.equal(v.here.type, 'kamenomet');
  assert.ok(v.here.sell > 0 && v.here.up > 0 && v.here.mine);
});

test('kule gadjaju i ubijaju; zlato i ubistvo idu graditelju', () => {
  const s = makeTd({ slots: [0] });
  const h = s.players.p1;
  h.gold = 1000;
  buildAt(s, 'p1', 'perunov-hrast', 138, 205);
  h.x = 20; // junak daleko (ne bije sam)
  h.z = 20;
  const gold0 = h.gold;
  const e = spawnEnemy(s, 'drekavac', 141, 210);
  e.speed = 0;
  const ev = run(s, 4);
  assert.ok(e.dead, 'cudoviste je palo od kule');
  assert.ok(
    ev.some(x => x.e === 'chain'),
    'munja',
  );
  assert.equal(h.kills, 1);
  assert.ok(h.gold > gold0);
});

test('zatvorena grana: cudoviste prelazi na drugu rutu i ipak stize do bunara (curenje)', () => {
  const s = makeTd({ slots: [0] });
  const h = s.players.p1;
  h.gold = 1e6;
  for (const cx of [136, 138, 140, 142, 144]) assert.ok(buildAt(s, 'p1', 'moranin-kamen', cx, 212).ok);
  h.x = 20;
  h.z = 20;
  s.well.dmg = 0;
  s.td.t = 1e9; // talasi ne krecu
  for (const t of s.td.towers) t.atkT = 1e9; // kule ne pucaju
  const e = spawnEnemy(s, 'bauk', 163.5, 150);
  e.td = { lane: 0, route: 0, wave: 0, k: 0 };
  const hp0 = s.well.hp;
  const ev = run(s, 90);
  const rr = ev.find(x => x.e === 'maze' && x.kind === 'reroute' && x.id === e.id);
  assert.ok(rr, 'promena rute');
  assert.equal(e.td.route, 1);
  const leak = ev.find(x => x.e === 'maze' && x.kind === 'leak' && x.id === e.id);
  assert.ok(leak, 'stiglo do bunara');
  assert.ok(s.well.hp < hp0);
  assert.ok(e.dead && e.leaked);
});

test('poraz: curenje obara bunar; pobeda: poslednji talas ociscen (kratka partija)', () => {
  const s = makeTd();
  s.well.hp = 40;
  s.well.dmg = 0;
  const e = spawnEnemy(s, 'drekavac', s.well.x + 1.5, s.well.z);
  e.td = { lane: 0, route: 0, wave: 0, k: 0 };
  const ev = run(s, 1);
  assert.equal(s.over, 'lost');
  assert.ok(ev.some(x => x.e === 'lost'));

  const m = content.mode('td');
  const short = {
    ...m,
    td: { ...m.td, waves: { ...m.td.waves, count: 2, first: 0.5, pause: 0.5, every: 0.1, gap: 3 } },
  };
  const reg = createRegistry({ ...index, modes: [content.mode('opsada'), short] });
  const w = makeTd({ registry: reg });
  const seen = [];
  for (let i = 0; i < 30 * 60 && !w.over; i++) {
    step(w);
    // tim "ubija" sve sto izadje (test pravila, ne balansa)
    for (const x of w.enemies) if (!x.dead && x.td) kill(w, x, w.players.p1);
    seen.push(...takeEvents(w));
  }
  assert.equal(w.over, 'won');
  assert.deepEqual(
    seen.filter(x => x.e === 'maze' && x.kind === 'cleared').map(x => x.n),
    [1, 2],
  );
  assert.ok(seen.some(x => x.e === 'won'));
  assert.ok(w.players.p1.gold > content.mode('td').economy.startGold, 'nagrada za ociscen talas');
});

test('botovi: kratka TD partija (2 bota, 3 min) gradi kule i ne puca', () => {
  const s = makeTd({ slots: [0, 1], seed: 3 });
  const t0 = performance.now();
  const r = playMatch(s, { maxMin: 3 });
  assert.ok(s.td.towers.length >= 6, `kula: ${s.td.towers.length}`);
  assert.ok(s.td.wave >= 3, `talas ${s.td.wave}`);
  assert.ok(r.over === null || r.over === 'lost' || r.over === 'won');
  assert.ok(performance.now() - t0 < 20000);
});

test('polje puta: kula je prepreka, polje ide oko nje', () => {
  const g = createTdGrid(map);
  const f0 = routeField(g);
  const i = 210 * g.w + 140;
  assert.ok(Number.isFinite(f0.dist[i]));
  g.blocked[i] = 1;
  const f1 = routeField(g);
  assert.equal(f1.dist[i], Infinity);
  assert.ok(Number.isFinite(f1.dist[209 * g.w + 140]));
});
