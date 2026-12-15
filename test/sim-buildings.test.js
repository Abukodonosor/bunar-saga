// Zgrade uz staze (ENGINE 7.12) na pravoj mapi dolina-osam: predstraze gadjaju i padaju, cudovista biraju zgradu
// pored SVOJE staze (bez dugih skretanja), ruševina gori pa ostaje pepeo, junak podize zgradu zlatom, selo menja
// stanje i efekat (zlato po talasu, jace predstraze) i obnavlja se posle talasa; sve deterministicki.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSiege, siegeCommand, viewFor } from '../public/engine/sim/siege.js';
import { toPhoneView } from '../public/siege/phone-view.js';
import { parseView } from '../public/engine/net/protocol.js';
import { hitDefense } from '../public/engine/sim/castle.js';
import { seekBuilding } from '../public/engine/sim/buildings.js';
import { createNav } from '../public/engine/world/nav.js';
import { content, spawn, run, place } from './helpers/world.js';

const map = content.map('dolina-osam');

function siege({ players = 1, seed = 3 } = {}) {
  const s = createSiege({
    content,
    nav: createNav(map),
    map,
    mode: 'opsada',
    talents: false,
    players: Array.from({ length: players }, (_, i) => ({ id: `p${i + 1}`, heroId: 'marko', color: '#ff0000' })),
    seed,
  });
  // mirno bojiste: bez talasa, kasarni, zelja, dogadjaja i farmi; bunar ne puca
  s.dir.waveT = 1e9;
  s.dir.wishT = 1e9;
  s.dir.done = (s.mode.events || []).map(e => e.id);
  for (const st of s.structures) st.dead = true;
  s.structures.length = 0;
  s.dir.lanes.forEach(L => (L.barracks = { dead: false, hp: 1 }));
  for (const c of s.camps) c.t = 1e9;
  s.well.dmg = 0;
  return s;
}
const open = s => s.dir.lanes[0].lane.id; // 1 igrac: jedna otvorena staza
const away = s => s.heroes.forEach(h => place(h, s.well.x, s.well.z + 3));

test('predstraze i kuce sela nastaju iz mape sa podacima iz sadrzaja', () => {
  const s = siege();
  assert.equal(s.outposts.length, map.outposts.length);
  assert.equal(
    s.houses.length,
    map.villages.reduce((n, v) => n + v.buildings.length, 0),
  );
  assert.equal(s.villages.length, map.villages.length);
  const o = s.outposts[0],
    K = s.mode.buildings.kinds.predstraza;
  assert.equal(o.kind, 'outpost');
  assert.ok(o.maxHp >= K.hp && o.range === K.range && o.baseDmg === K.dmg);
  assert.ok(s.defenses.includes(o) && s.defenses.includes(s.houses[0]));
  // hp po velicini: koliba < kuca < krcma
  const hp = k => s.mode.buildings.kinds[k].hp;
  assert.ok(hp('koliba') < hp('kuca') && hp('kuca') < hp('krcma'));
});

test('predstraza gadja hordu uz stazu', () => {
  const s = siege();
  away(s);
  const o = s.outposts.find(d => d.lane === open(s));
  const e = spawn(s, 'drekavac', o.x + 3, o.z, { lane: 'nijedna' });
  e.speed = 0;
  const hp0 = e.hp;
  run(s, 3);
  assert.ok(e.hp < hp0 || e.dead, 'predstraza nije pogodila');
});

test('cudoviste bira zgradu pored svoje staze (predstraza prvo), ne tudju i ne daleku', () => {
  const s = siege();
  const o = s.outposts.find(d => d.lane === open(s));
  const e = spawn(s, 'drekavac', o.x + 4, o.z, { lane: o.lane });
  s.tick = 6 - (e.id % 6); // izbor mete je na svakih 6 koraka
  assert.equal(seekBuilding(s, e), o);
  // ista tacka, ali cudoviste druge staze: ne skrece
  const f = spawn(s, 'drekavac', o.x + 4, o.z, { lane: 'staza-99' });
  s.tick = 6 - (f.id % 6);
  assert.equal(seekBuilding(s, f), null);
  // daleko od zgrade (vise od seek.r): ne skrece
  const g = spawn(s, 'drekavac', o.x + o.r + s.mode.buildings.seek.r + 3, o.z, { lane: o.lane });
  s.tick = 6 - (g.id % 6);
  assert.notEqual(seekBuilding(s, g), o);
  // bos i finalni talas ne skrecu
  const b = spawn(s, 'drekavac', o.x + 3, o.z, { lane: o.lane, final: true });
  s.tick = 6 - (b.id % 6);
  assert.equal(seekBuilding(s, b), null);
});

test('horda rusi predstrazu: dogadjaj sa imenom, vatra pa pepeo; junak je podize zlatom', () => {
  const s = siege();
  away(s);
  const o = s.outposts.find(d => d.lane === open(s));
  o.dmg = 0; // predstraza ne ubija test jedinice
  const es = [0, 1, 2].map(k => spawn(s, 'oklopni-div', o.x + 2.5, o.z + k - 1, { lane: o.lane }));
  for (const e of es) e.hp = e.maxHp = 1e7;
  const evs = run(s, 120);
  assert.equal(o.broken, true, `predstraza ${Math.round(o.hp)}/${o.maxHp}`);
  const br = evs.find(x => x.e === 'outpost' && x.phase === 'broken');
  assert.ok(br && br.name === o.name);
  assert.ok(['burning', 'ruin'].includes(o.state));
  for (const e of es) e.dead = true;
  s.enemies.length = 0;
  run(s, (s.mode.buildings.village.burnT ?? 18) + 1);
  assert.equal(o.state, 'ruin');
  // podizanje: junak pored, zlato, kanalisanje
  const h = place(s.heroes[0], o.x + 2.5, o.z);
  h.gold = 1000;
  const r = siegeCommand(s, 'p1', { kind: 'repair', tower: o.id });
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(h.gold, 1000 - o.costs.rebuild);
  const ev2 = run(s, 8);
  assert.equal(o.broken, false);
  assert.equal(o.state, 'alive');
  assert.ok(ev2.some(x => x.e === 'outpost' && x.phase === 'rebuilt'));
});

test('selo: zivo daje zlato po talasu; kad gori pa padne, prestaje (nikad ne oduzima)', () => {
  const s = siege();
  away(s);
  const v = s.villages.find(q => q.lane === open(s));
  assert.ok(v, 'na otvorenoj stazi ima selo');
  const h = s.heroes[0];
  h.gold = 0;
  s.dir.wave++;
  run(s, 0.1);
  const per = s.mode.buildings.village.gold;
  const alive = s.villages.filter(q => q.state === 'alive' && s.dir.lanes.some(L => L.lane.id === q.lane)).length;
  assert.equal(h.gold, per * alive);
  // srusi sve kuce sela
  for (const d of v.houses) hitDefense(s, d, 1e9, null);
  const evs = run(s, 0.1);
  assert.equal(v.state, 'burning');
  assert.ok(evs.some(x => x.e === 'village' && x.state === 'burning' && x.name === v.name));
  run(s, (s.mode.buildings.village.burnT ?? 18) + 1);
  assert.equal(v.state, 'destroyed');
  const g0 = h.gold;
  s.dir.wave++;
  run(s, 0.1);
  assert.equal(h.gold - g0, per * (alive - 1), 'spaljeno selo vise ne daje zlato');
  assert.ok(h.gold >= g0, 'nista se ne oduzima');
});

test('predstraze uz zivo selo gadjaju jace; spaljeno selo to gubi', () => {
  const s = siege({ players: 8 });
  const boosted = s.outposts.filter(o => o.boosted);
  assert.ok(boosted.length > 0);
  const o = boosted[0];
  assert.ok(o.dmg > o.baseDmg);
  const R = s.mode.buildings.village.near;
  for (const v of s.villages)
    if ((v.x - o.x) ** 2 + (v.z - o.z) ** 2 <= R * R) for (const d of v.houses) hitDefense(s, d, 1e9, null);
  run(s, 0.1);
  assert.equal(o.dmg, o.baseDmg);
});

test('posle talasa srusena kuca se podigne sama za zlato tima (kad nema neprijatelja)', () => {
  const s = siege({ players: 2 });
  away(s);
  const d = s.houses.find(q => s.dir.lanes.some(L => L.lane.id === q.village.lane));
  hitDefense(s, d, 1e9, null);
  run(s, (s.mode.buildings.village.burnT ?? 18) + 1);
  assert.equal(d.state, 'ruin');
  for (const h of s.heroes) h.gold = 500;
  const R = s.mode.buildings.village.rebuild;
  let got = 0; // zlato od zivih sela u medjuvremenu
  for (let k = 0; k < R.waves; k++) {
    s.dir.wave++;
    for (const ev of run(s, 0.1)) if (ev.e === 'village' && ev.phase === 'gold') got += ev.n;
  }
  assert.equal(d.broken, false);
  assert.equal(d.state, 'alive');
  const paid = 500 + got - s.heroes[0].gold;
  assert.equal(paid, Math.ceil((R.cost * (s.mods.repairCost ?? 1)) / 2));
});

test('deterministicko: isto seme, ista stanja zgrada', () => {
  const play = () => {
    const s = createSiege({
      content,
      nav: createNav(map),
      map,
      mode: 'opsada',
      players: [{ id: 'p1', heroId: 'marko', color: '#fff' }],
      seed: 11,
    });
    run(s, 240);
    return JSON.stringify([...s.outposts, ...s.houses].map(d => [d.id, Math.round(d.hp), d.state]));
  };
  assert.equal(play(), play());
});

test('mini-mapa telefona: predstraze i sela sa stanjem; pogled nosi stanja zgrada za 3D', () => {
  const s = siege();
  const o = s.outposts[0],
    v = s.villages[0];
  hitDefense(s, o, 1e9, null);
  for (const d of v.houses) hitDefense(s, d, 1e9, null);
  run(s, 0.1);
  const raw = toPhoneView(viewFor(s, 'p1'), { content: s.content });
  const p = parseView(JSON.parse(JSON.stringify(raw)));
  assert.equal(p.map.op.length, s.outposts.length * 3);
  assert.equal(p.map.op.filter((_, i) => i % 3 === 2 && _ === 0).length, 1, 'jedna srusena predstraza');
  assert.ok(
    p.map.vl.some((x, i) => i % 3 === 2 && x === 1),
    'selo gori',
  );
  assert.ok(raw.bld.some(([id, st]) => id === o.id && st === 1));
});
