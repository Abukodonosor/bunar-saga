// Bosovi: svaki ima najavu, faze na pragovima (po zivotu ili vremenu), magije po fazi, upozorenje na tlu pre svakog
// velikog udarca (oblik, velicina, vreme >= 0,8 s), pad sa nagradom, i moze da se pobedi u svojoj areni ili sobi.
// Junaci su jaki test junaci (pojacana steta, skoro ne primaju stetu) koje vodi mali vozac: zakljucaju kljucnu
// jedinicu (pticu) pa bosa i bacaju magije kad su spremne. Baš Čelik je neranjiv dok ptica ne padne.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siegeTick, STEP, takeEvents, siegeCommand, siegeInput, viewFor } from '../public/engine/sim/siege.js';
import { bossTactic } from '../public/engine/sim/boss-mech.js';
import { teleport, roomFor } from '../public/engine/sim/director.js';
import { cast } from '../public/engine/sim/heroes.js';
import { toPhoneView } from '../public/siege/phone-view.js';
import { tgModel } from '../public/siege/snapshots.js';
import { parseView, LIMITS } from '../public/engine/net/protocol.js';
import { makeSiege, spawn, place, run, content } from './helpers/world.js';

const TEAM = ['marko', 'perun', 'vesna', 'tesla'];
const LEAD = 0.8; // najkrace upozorenje pred udarac (s)

// Jaki test junaci: 40x steta, 2% primljene stete, pa borba traje desetine sekundi, a ne minute.
function strong(s) {
  s.mods.dmgTaken = 0.02;
  for (const h of s.heroes) h.buffs.push({ stat: 'dmg', v: 40, t: 1e9, src: 'test' });
}

// Vozac junaka: meta je kljucna jedinica (ptica) dok je ziva, pa boss; magije kad su spremne i boss je blizu.
function drive(s, boss) {
  const key = s.enemies.find(e => !e.dead && e.area === s.area && e.def.tags?.includes('key'));
  const t = key || boss;
  for (const h of s.heroes) {
    if (h.dead) continue;
    // mehanika bosa (kugla, krug, lanac, rasirivanje): prvo nju (isto kao botovi)
    const must = bossTactic(s, h);
    if (must) {
      const l = Math.hypot(must.x - h.x, must.z - h.z) || 1;
      siegeInput(s, playerOf(s, h), { mx: (must.x - h.x) / l, my: (must.z - h.z) / l });
      continue;
    }
    siegeInput(s, playerOf(s, h), { mx: 0, my: 0 });
    siegeCommand(s, playerOf(s, h), { kind: 'target', id: t.id });
    if (Math.hypot(t.x - h.x, t.z - h.z) < 8)
      for (let slot = 0; slot < 4; slot++)
        if (h.cds[slot] <= 0) siegeCommand(s, playerOf(s, h), { kind: 'cast', slot });
  }
}
const playerOf = (s, h) => Object.keys(s.players).find(p => s.players[p] === h);

// Borba do pada bosa (ili kraja dogadjaja / `max` s). Log: { T (s od pocetka), ev, frac (zivot bosa 0..1) }.
function fight(s, boss, { max = 150, until = () => boss.dead } = {}) {
  const log = [],
    t0 = s.t;
  let i = 0;
  while (s.t - t0 < max && !until(s) && !s.over) {
    if (i++ % 6 === 0) drive(s, boss);
    siegeTick(s, STEP);
    for (const ev of takeEvents(s)) log.push({ T: s.t - t0, ev, frac: boss.hp / boss.maxHp });
  }
  return { log, T: s.t - t0 };
}

function inArena(kind) {
  const s = makeSiege({ heroes: TEAM, quiet: true });
  const arena = s.map.arenas[0];
  teleport(s, arena);
  takeEvents(s);
  const boss = spawn(s, kind, arena.bossSpawn.x, arena.bossSpawn.z, { area: arena.id, aggroR: 40 });
  return { s, boss, arena };
}

// --- provere zajednicke za sve bosove ---------------------------------------------------------------------

function checkEnter(log, boss) {
  const enter = log.find(x => x.ev.e === 'boss' && x.ev.kind === 'enter' && x.ev.id === boss.id);
  assert.ok(enter, `${boss.kind}: najava`);
  assert.equal(enter.ev.name, boss.def.name);
  assert.ok(enter.ev.title.length > 3, `${boss.kind}: titula`);
  assert.equal(enter.ev.of, boss.def.phases.length + 1);
}

// faze redom, svaka na svom pragu; magija radi samo u svojim fazama (from/until)
function checkPhases(log, boss, spawnT = 0) {
  const d = boss.def;
  const phases = log.filter(x => x.ev.e === 'boss' && x.ev.kind === 'phase' && x.ev.id === boss.id);
  assert.deepEqual(
    phases.map(x => x.ev.n),
    d.phases.map((_, i) => i + 1),
    `${boss.kind}: faze`,
  );
  phases.forEach((x, i) => {
    const ph = d.phases[i];
    assert.equal(x.ev.name, ph.name);
    if (ph.below !== undefined) assert.ok(x.frac <= ph.below + 1e-9, `${boss.kind}: faza ${i + 1} na ${x.frac}`);
    if (ph.after !== undefined) assert.ok(x.T - spawnT >= ph.after - 0.05, `${boss.kind}: faza ${i + 1} u ${x.T}`);
  });
  let rage = 0;
  const used = new Set();
  for (const x of log) {
    if (x.ev.id !== boss.id) continue;
    if (x.ev.e === 'boss' && x.ev.kind === 'phase') rage = x.ev.n;
    if (x.ev.e !== 'cast') continue;
    const ab = d.abilities.find(a => a.id === x.ev.ability);
    used.add(ab.id);
    assert.ok((ab.from ?? 0) <= rage && rage < (ab.until ?? Infinity), `${ab.id} u fazi ${rage}`);
  }
  return used;
}

// upozorenja: oblik, velicina, vreme; prvi udarac bosa po junaku tek posle prvog upozorenja + LEAD
function checkTelegraphs(log, s, boss) {
  const tgs = log.filter(x => x.ev.e === 'telegraph' && x.ev.src === boss.id);
  assert.ok(tgs.length >= 3, `${boss.kind}: upozorenja (${tgs.length})`);
  for (const { ev } of tgs) {
    assert.ok(['circle', 'cone', 'line'].includes(ev.shape), ev.shape);
    assert.ok(ev.t >= LEAD, `${boss.kind}: upozorenje ${ev.t} s`);
    assert.equal(ev.boss, true);
    assert.ok(Number.isFinite(ev.x) && Number.isFinite(ev.z) && ev.r > 0);
    if (ev.shape === 'cone') assert.ok(ev.angle > 0 && Math.hypot(ev.dx, ev.dz) > 0.9);
    if (ev.shape === 'line') assert.ok(ev.len > 0 && ev.w > 0);
  }
  const heroIds = new Set(s.heroes.map(h => h.id));
  const hits = log.filter(x => x.ev.e === 'hit' && x.ev.src === boss.id && heroIds.has(x.ev.id) && x.ev.n > 0);
  assert.ok(hits.length > 0, `${boss.kind}: udarci po junacima`);
  assert.ok(hits[0].T >= tgs[0].T + LEAD - 1e-6, `${boss.kind}: prvi udarac ${hits[0].T} pre upozorenja`);
  // svaki udarac stize kad je neko upozorenje vec isteklo (ne iz vedra neba)
  for (const h of hits)
    assert.ok(
      tgs.some(t => t.T + t.ev.t <= h.T + 1e-6),
      `${boss.kind}: udarac u ${h.T} bez isteklog upozorenja`,
    );
}

function checkDown(log, s, boss, gold0) {
  const down = log.find(x => x.ev.e === 'boss' && x.ev.kind === 'down' && x.ev.id === boss.id);
  assert.ok(down, `${boss.kind}: pad`);
  assert.ok(down.ev.gold > 0 && down.ev.xp > 0, `${boss.kind}: nagrada`);
  s.heroes.forEach((h, i) => assert.ok(h.gold - gold0[i] >= down.ev.gold, `${boss.kind}: zlato junaku ${i}`));
  if (boss.def.drops?.length) {
    assert.ok(boss.def.drops.includes(down.ev.item), `${boss.kind}: predmet`);
    assert.ok(s.heroes.some(h => h.inv.some(it => it && it.id === down.ev.item)));
  }
}

// --- podaci: veliki udarac uvek ide kroz upozorenje -------------------------------------------------------

// steta mimo `delay` sme samo kao trajna zona/aura (vidi se na tlu dok traje); prizivanje nije udarac
function damageOutsideDelay(list) {
  for (const e of list) {
    if (e.type === 'delay') {
      assert.ok((e.t ?? 0.6) >= LEAD, `delay ${e.t}`);
      continue;
    }
    if (e.type === 'zone' || e.type === 'aura') continue;
    if (['damage', 'knock', 'pull', 'execute', 'drain', 'chain'].includes(e.type)) return true;
    if (e.effects && damageOutsideDelay(e.effects)) return true;
  }
  return false;
}

test('podaci: svaki boss ima titulu, faze sa imenom i nagradu; veliki udarci idu kroz upozorenje >= 0,8 s', () => {
  const bosses = content.bosses.filter(b => b.boss);
  assert.deepEqual(bosses.map(b => b.id).sort(), [
    'ala-oluja',
    'babaroga',
    'bascelik',
    'humbaba',
    'morana',
    'musa',
    'zmaj',
  ]);
  for (const b of bosses) {
    assert.ok(b.title, b.id);
    assert.ok(b.phases.length >= 1, b.id);
    for (const ph of b.phases) assert.ok(ph.name, `${b.id}: ime faze`);
    if (!b.invulnerable) assert.ok(b.gold > 0 && b.xp > 0, `${b.id}: nagrada`);
    for (const ab of b.abilities) assert.equal(damageOutsideDelay(ab.effects), false, `${b.id}/${ab.id}`);
    // svaka faza nesto menja: nova magija, magija baca odmah ili jaca
    b.phases.forEach((ph, i) =>
      assert.ok(
        ph.cast !== undefined || ph.mult || b.abilities.some(a => a.from === i + 1 || a.until === i + 1),
        `${b.id}: faza ${i + 1}`,
      ),
    );
  }
});

test('upozorenje u kupi: pogadja samo ono sto je u kupi, tek posle `t` s, a boss stoji dok udar ne padne', () => {
  const { s, boss } = inArena('musa');
  const [a, b] = s.heroes;
  place(a, boss.x + 2, boss.z);
  place(b, boss.x - 2, boss.z);
  for (const h of s.heroes.slice(2)) place(h, boss.x, boss.z + 9);
  for (const h of s.heroes) h.speed = 0; // stoje (inace bi prisli bosu)
  boss.aggro = a.id;
  const hp = [a.hp, b.hp];
  const r = cast(s, boss, boss.def.abilities[0], null);
  assert.equal(r.ok, true);
  const ev = takeEvents(s).find(e => e.e === 'telegraph');
  assert.equal(ev.shape, 'cone');
  assert.equal(ev.angle, 120);
  assert.ok(Math.abs(ev.dx - 1) < 0.01, 'kupa gleda ka meti');
  a.atkT = b.atkT = 1e9;
  boss.atkT = 1e9;
  const x0 = boss.x;
  run(s, ev.t - 0.1);
  assert.equal(a.hp, hp[0], 'jos nije udario');
  assert.equal(boss.x, x0, 'stoji dok zamahuje');
  run(s, 0.25);
  assert.ok(a.hp < hp[0], 'pogodjen u kupi');
  assert.equal(b.hp, hp[1], 'iza bosa nije pogodjen');
});

test('upozorenje u liniji: Musa juri tek posle upozorenja, duz linije', () => {
  const { s, boss } = inArena('musa');
  const [a] = s.heroes;
  place(a, boss.x - 6, boss.z);
  for (const h of s.heroes.slice(1)) place(h, boss.x, boss.z + 9);
  for (const h of s.heroes) h.speed = 0;
  boss.aggro = a.id;
  boss.atkT = 1e9;
  const r = cast(s, boss, boss.def.abilities[1], null);
  assert.equal(r.ok, true);
  const ev = takeEvents(s).find(e => e.e === 'telegraph');
  assert.equal(ev.shape, 'line');
  assert.ok(ev.len >= 7 && ev.w >= 1.5);
  const x0 = boss.x;
  run(s, ev.t - 0.1);
  assert.equal(boss.x, x0);
  run(s, 0.3);
  assert.ok(boss.x < x0 - 3, 'jurnuo ka junaku');
});

// --- borba sa svakim bosom ----------------------------------------------------------------------------------

for (const kind of ['humbaba', 'babaroga']) {
  test(`${kind}: najava, faze, upozorenja, pad sa nagradom u areni`, t => {
    const s = makeSiege({ heroes: TEAM, quiet: true });
    const arena = s.map.arenas[0];
    teleport(s, arena);
    takeEvents(s);
    strong(s);
    const gold0 = s.heroes.map(h => h.gold);
    const boss = spawn(s, kind, arena.bossSpawn.x, arena.bossSpawn.z, { area: arena.id, aggroR: 40 });
    boss.atkT = 1e9; // bez obicnog napada: svaki udarac po junaku je magija (proverava se upozorenje)
    const pre = takeEvents(s).map(ev => ({ T: 0, ev, frac: 1 }));
    const { log, T } = fight(s, boss);
    const all = [...pre, ...log];
    assert.ok(boss.dead, `${kind} pobedjen (${T.toFixed(0)} s)`);
    t.diagnostic(`${kind}: ${T.toFixed(1)} s simulacije`);
    checkEnter(all, boss);
    checkPhases(all, boss);
    checkTelegraphs(all, s, boss);
    checkDown(all, s, boss, gold0);
  });
}

test('musa: na glavnom bojistu (finalni talas) tri srca, juris i vihor sa upozorenjem, pad sa predmetom', t => {
  const s = makeSiege({ heroes: TEAM, quiet: true });
  strong(s);
  const gold0 = s.heroes.map(h => h.gold);
  s.heroes.forEach((h, i) => place(h, s.well.x + 6 + i, s.well.z + 2));
  const boss = spawn(s, 'musa', s.well.x + 14, s.well.z + 2, { final: true, aggroR: 20 });
  boss.atkT = 1e9;
  const pre = takeEvents(s).map(ev => ({ T: 0, ev, frac: 1 }));
  const { log, T } = fight(s, boss);
  const all = [...pre, ...log];
  assert.ok(boss.dead, `musa pobedjen (${T.toFixed(0)} s)`);
  t.diagnostic(`musa: ${T.toFixed(1)} s simulacije`);
  checkEnter(all, boss);
  const used = checkPhases(all, boss);
  for (const id of ['musa-juris', 'musa-vihor', 'musa-buzdovan']) assert.ok(used.has(id), id);
  checkTelegraphs(all, s, boss);
  checkDown(all, s, boss, gold0);
});

test('bascelik: neranjiv dok je ptica ziva (oklop), ptica bezi; posle nje faze, upozorenja i pad', t => {
  const { s, boss, arena } = inArena('bascelik');
  strong(s);
  const gold0 = s.heroes.map(h => h.gold);
  boss.atkT = 1e9;
  const bird = s.enemies.find(e => e.kind === boss.def.invulnerableWhile.alive);
  assert.ok(bird && bird.area === arena.id, 'ptica je u areni');
  // prvo svi na bosa: ne prima stetu
  for (const h of s.heroes) place(h, boss.x + 1.5, boss.z);
  const log0 = [];
  for (let i = 0; i < 90; i++) {
    for (const h of s.heroes) siegeCommand(s, playerOf(s, h), { kind: 'target', id: boss.id });
    siegeTick(s, STEP);
    log0.push(...takeEvents(s).map(ev => ({ T: 0, ev, frac: boss.hp / boss.maxHp })));
  }
  assert.equal(boss.immune, true);
  assert.equal(boss.hp, boss.maxHp, 'oklop drzi');
  assert.ok(
    log0.some(x => x.ev.e === 'hit' && x.ev.id === boss.id && x.ev.immune),
    'udarci se odbijaju',
  );
  assert.ok(log0.some(x => x.ev.e === 'boss' && x.ev.kind === 'armor' && x.ev.on === true));
  assert.equal(viewFor(s, 'p1').bosses[0].immune, true);
  // pa lov na pticu i borba
  let hpWhileBird = true;
  const { log, T } = fight(s, boss, {
    max: 200,
    until: () => {
      if (!bird.dead && boss.hp < boss.maxHp) hpWhileBird = false;
      return boss.dead;
    },
  });
  const all = [...log0, ...log];
  assert.ok(bird.dead, 'ptica oborena');
  assert.ok(hpWhileBird, 'nije ranjen dok je ptica ziva');
  const off = all.find(x => x.ev.e === 'boss' && x.ev.kind === 'armor' && x.ev.on === false);
  assert.ok(off, 'oklop pao');
  const firstDmg = all.find(x => x.ev.e === 'hit' && x.ev.id === boss.id && x.ev.n > 0);
  assert.ok(all.indexOf(firstDmg) > all.indexOf(off), 'prva rana posle pada oklopa');
  assert.ok(boss.dead, `Baš Čelik pobedjen (${T.toFixed(0)} s)`);
  t.diagnostic(`bascelik: ${T.toFixed(1)} s simulacije (posle 3 s udaranja u oklop)`);
  checkEnter(all, boss);
  checkPhases(all, boss);
  checkTelegraphs(all, s, boss);
  checkDown(all, s, boss, gold0);
});

// cuvar retkog predmeta (dogadjaj u sobi): zmaj i ala
function guardian(id) {
  const s = makeSiege({ heroes: TEAM, quiet: true, v3: true });
  strong(s);
  const ev0 = s.mode.events.find(e => e.id === id);
  s.dir.done = s.mode.events.filter(e => e.id !== id).map(e => e.id);
  s.dir.calmT = 1e9;
  s.kills = ev0.kills;
  const gold0 = s.heroes.map(h => h.gold);
  siegeTick(s, STEP);
  const pre = takeEvents(s).map(ev => ({ T: 0, ev, frac: 1 }));
  assert.ok(
    pre.some(x => x.ev.e === 'event' && x.ev.start),
    `${id} pocinje`,
  );
  const boss = s.enemies.find(e => e.kind === ev0.boss && e.area === s.area);
  assert.equal(s.area, roomFor(s, ev0).id, 'boss je u sobi dogadjaja');
  boss.atkT = 1e9;
  return { s, boss, ev0, gold0, pre };
}

test('zmaj: tri glave (vatra, led, otrov) se odsecaju na pragovima; dogadjaj daje predmet', t => {
  const { s, boss, ev0, gold0, pre } = guardian('retki-1');
  const { log, T } = fight(s, boss, { max: 200 });
  const all = [...pre, ...log];
  assert.ok(boss.dead, `zmaj pobedjen (${T.toFixed(0)} s)`);
  t.diagnostic(`zmaj: ${T.toFixed(1)} s simulacije`);
  checkEnter(all, boss);
  const used = checkPhases(all, boss);
  for (const id of ['zmaj-plamen', 'zmaj-led', 'zmaj-otrov', 'zmaj-zar']) assert.ok(used.has(id), id);
  checkTelegraphs(all, s, boss);
  checkDown(all, s, boss, gold0);
  const end = all.find(x => x.ev.e === 'event' && x.ev.end);
  assert.equal(end.ev.success, true);
  assert.ok(
    s.heroes.some(h => h.inv.some(it => it && it.id === ev0.reward.item)),
    'predmet cuvara',
  );
  assert.equal(s.area, 'main');
});

test('ala oluje: munja u liniji, grad, vihor i crni oblak; drugi cuvar retkog predmeta', t => {
  const { s, boss, ev0, gold0, pre } = guardian('retki-2');
  assert.equal(ev0.boss, 'ala-oluja');
  assert.equal(boss.fly, true);
  const { log, T } = fight(s, boss, { max: 200 });
  const all = [...pre, ...log];
  assert.ok(boss.dead, `ala pobedjena (${T.toFixed(0)} s)`);
  t.diagnostic(`ala-oluja: ${T.toFixed(1)} s simulacije`);
  checkEnter(all, boss);
  const used = checkPhases(all, boss);
  for (const id of ['ala-munja', 'ala-grad', 'ala-vihor', 'ala-oblak']) assert.ok(used.has(id), id);
  assert.ok(all.some(x => x.ev.e === 'telegraph' && x.ev.src === boss.id && x.ev.shape === 'line'));
  checkTelegraphs(all, s, boss);
  checkDown(all, s, boss, gold0);
  assert.ok(
    s.heroes.some(h => h.inv.some(it => it && it.id === ev0.reward.item)),
    'predmet cuvara',
  );
});

test('morana: nepobediva; faze po vremenu (zatvor, zimski dah), tim prezivi i dobije nagradu', () => {
  const s = makeSiege({ heroes: TEAM, quiet: true, v3: true });
  strong(s);
  const sv = s.mode.events.find(e => e.kind === 'survive');
  s.dir.done = s.mode.events.filter(e => e.id !== sv.id).map(e => e.id);
  s.dir.calmT = 1e9;
  s.t = sv.at;
  const gold0 = s.heroes.map(h => h.gold);
  siegeTick(s, STEP);
  const pre = takeEvents(s).map(ev => ({ T: 0, ev, frac: 1 }));
  const boss = s.enemies.find(e => e.kind === sv.boss && !e.dead);
  boss.atkT = 1e9;
  const { log } = fight(s, boss, { max: sv.dur + 2, until: () => s.area === 'main' });
  const all = [...pre, ...log];
  checkEnter(all, boss);
  const used = checkPhases(all, boss);
  for (const id of ['morana-zatvor', 'morana-dah']) assert.ok(used.has(id), id);
  checkTelegraphs(all, s, boss);
  assert.equal(boss.hp, boss.maxHp, 'ne prima stetu');
  const end = all.find(x => x.ev.e === 'event' && x.ev.end);
  assert.equal(end.ev.success, true, 'prezivljeno');
  s.heroes.forEach((h, i) => assert.ok(h.gold - gold0[i] >= sv.reward.alive, 'nagrada zivima'));
});

// --- traka bosa: veliki ekran (viewFor.bosses) i telefon (toPhoneView -> parseView) ----------------------------

test('traka bosa ide na telefon: ime, udeo zivota, faza, oklop; parseView je ogranicen', () => {
  const { s, boss } = inArena('zmaj');
  boss.hp = boss.maxHp * 0.5;
  run(s, 0.1);
  const v = viewFor(s, 'p1');
  assert.equal(v.bosses.length, 1);
  assert.equal(v.bosses[0].name, boss.def.name);
  assert.equal(v.bosses[0].phase, 1, 'prvi prag predjen');
  const msg = toPhoneView(v, { content: s.content });
  const p = parseView(JSON.parse(JSON.stringify(msg)));
  assert.equal(p.boss.length, 1);
  const b = p.boss[0];
  assert.equal(b.name, 'Troglavi zmaj');
  assert.ok(Math.abs(b.hp - boss.hp / boss.maxHp) < 0.011);
  assert.equal(b.ph, 1);
  assert.equal(b.of, 3);
  assert.equal(b.pn, boss.def.phases[0].name);
  assert.equal(b.im, false);
  // stari domacin bez polja: prazan niz; los ulaz: ograniceno i pocisceno
  assert.deepEqual(parseView({ k: 'view' }).boss, []);
  const bad = parseView({
    k: 'view',
    boss: [...Array.from({ length: 9 }, (_, i) => ({ id: i, name: 'x'.repeat(99), hp: 7, ph: 50, of: 3, im: 'da' }))],
  });
  assert.equal(bad.boss.length, LIMITS.bosses);
  assert.equal(bad.boss[0].hp, 1);
  assert.equal(bad.boss[0].ph, 2);
  assert.equal(bad.boss[0].im, false);
  assert.ok(bad.boss[0].name.length <= LIMITS.name);
  assert.deepEqual(parseView({ k: 'view', boss: [null, 5, 'x'] }).boss, []);
});

test('dupli bosovi: traka za svakog (najvise 4), Baš Čelik u oklopu se vidi na telefonu', () => {
  const { s, boss } = inArena('bascelik');
  spawn(s, 'humbaba', boss.x + 3, boss.z, { area: s.area });
  run(s, 0.1);
  const v = viewFor(s, 'p1');
  assert.deepEqual(v.bosses.map(b => b.kind).sort(), ['bascelik', 'humbaba']);
  const p = parseView(JSON.parse(JSON.stringify(toPhoneView(v, { content: s.content }))));
  assert.equal(p.boss.length, 2);
  assert.equal(p.boss.find(b => b.name === 'Baš Čelik').im, true);
});

test('upozorenje na telefonu (prikaz B): oblik ide u model zone snimka', () => {
  assert.equal(tgModel({ shape: 'circle' }), 'tg-c');
  assert.equal(tgModel({ shape: 'cone', angle: 70 }), 'tg-k-70');
  assert.equal(tgModel({ shape: 'line', w: 1.6 }), 'tg-l-16');
});
