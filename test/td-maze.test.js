// Lavirint (docs/TD-REDIZAJN.md): zidovi produzavaju put, zatvoren put znaci da cudovista ruse najslabiju prepreku,
// rusevina otvara put i moze da se obnovi, letaci i junaci ne vide kule, usporenja se nadovezuju, botovi grade lavirint.
import test from 'node:test';
import assert from 'node:assert/strict';
import { content, makeTd, run, buildAt, spots, tower, barrier } from './helpers/td.js';
import { siegeCommand, siegeInput, takeEvents, viewFor } from '../public/engine/sim/siege.js';
import { spawnEnemy } from '../public/engine/sim/spawn.js';
import { addStatus } from '../public/engine/sim/units.js';
import { pathView, buildPreview } from '../public/engine/sim/td.js';
import { hurtTower } from '../public/engine/sim/td-towers.js';
import { mazePlan } from '../public/engine/sim/td-maze.js';
import { playMatch } from '../public/engine/sim/bot.js';

const mode = content.mode('td');
const calm = (opts = {}) => {
  const s = makeTd({ gold: 1e6, ...opts });
  s.td.t = 1e9; // talasi ne krecu
  s.well.dmg = 0;
  s.well.regen = 0;
  takeEvents(s);
  return s;
};
// kule ne pucaju i junak je daleko: gleda se samo kretanje
const quiet = s => {
  for (const t of s.td.towers) t.atkT = 1e9;
  for (const h of s.heroes) ((h.x = 4), (h.z = 4));
};
const mob = (s, kind = 'drekavac', at = s.td.lanes[0].lane.spawn) => {
  const e = spawnEnemy(s, kind, at.x, at.z);
  e.td = { lane: 0, route: 0, wave: 0, k: 0 };
  return e;
};
// vreme (s igre) od ulaza do Bunara
function walkTime(s, kind) {
  const e = mob(s, kind);
  e.hp = e.maxHp = 1e7;
  for (let t = 0; t < 400; t++) {
    run(s, 0.4);
    if (e.leaked) return t / 2;
  }
  return Infinity;
}
// put prve staze: duzina i osnova po stazi, i kula koju rusi zatvoren deo puta
const way = s => {
  const v = pathView(s);
  return { ...v.totals[0], target: v.lanes.find(l => !l.open)?.target ?? null };
};

test('zid produzava put: redovi sa naizmenicnim prolazom, i cudoviste ga zaista duze prelazi', () => {
  const s = calm();
  const base = way(s);
  quiet(s);
  const t0 = walkTime(s);
  for (const [z, gap] of [
    [12, 'left'],
    [16, 'right'],
    [20, 'left'],
    [24, 'right'],
  ])
    assert.ok(
      barrier(s, z, { gap }).every(t => t?.def.wall),
      `red ${z}`,
    );
  const maze = way(s);
  assert.ok(maze.open && maze.len >= base.len + 25, `${base.len} -> ${maze.len}`);
  assert.equal(pathView(s).grow, maze.len - maze.base);
  quiet(s);
  const t1 = walkTime(s);
  assert.ok(t1 > t0 * 1.2, `${t0} -> ${t1} s`);
});

test('zatvoren put: cudovista idu na najslabiju prepreku, ruse je, i put se sam otvori', () => {
  const s = calm();
  const row = barrier(s, 16, { type: 'zid' });
  const strong = row.filter((_, i) => i !== 1);
  const h = s.players.p1;
  for (const t of strong)
    for (const branch of [undefined, 0]) {
      h.x = t.x;
      assert.ok(siegeCommand(s, 'p1', { kind: 'upgrade', tower: t.id, branch }).ok);
    }
  quiet(s);
  let w = way(s);
  assert.equal(w.open, false);
  assert.equal(w.target.id, row[1].id, 'jedini slab zid');
  const ev = run(s, 1);
  assert.ok(
    ev.some(e => e.kind === 'closed' && e.id === row[1].id),
    'najava',
  );
  // telefon i ekran dobijaju crvenu liniju i bez dugmeta „put"
  const v = viewFor(s, 'p1').td.path;
  assert.ok(v.closed === 1 && v.lanes[0].line.length >= 4 && v.lanes[0].target.name === 'Zid');
  const list = Array.from({ length: 6 }, () => mob(s, 'vukodlak'));
  const ev2 = run(s, 40);
  assert.ok(row[1].broken, 'zid je srusen');
  assert.ok(
    strong.every(t => !t.broken),
    'ostali stoje',
  );
  assert.ok(ev2.some(e => e.kind === 'opened'));
  w = way(s);
  assert.ok(w.open, 'kroz rusevinu se prolazi');
  run(s, 30);
  assert.ok(
    list.every(e => e.leaked),
    'svi su prosli kroz otvor',
  );
});

test('jednake prepreke: rusi se najbliza', () => {
  const s = calm();
  barrier(s, 16);
  quiet(s);
  const t = s.td.byId.get(way(s).target.id);
  assert.ok(Math.abs(t.x - s.td.lanes[0].lane.spawn.x) <= 2, 'pravo ispred ulaza');
});

test('rusevina ostaje na mapi i obnavlja se za deo cene; ne dok neko stoji na njoj', () => {
  const s = calm({ n: 2 });
  const row = barrier(s, 16),
    t = row[2],
    h = s.players.p2;
  hurtTower(s, t, 1e6);
  assert.ok(t.broken && s.td.towers.includes(t) && way(s).open);
  h.x = t.x;
  h.z = t.z + 2.5;
  s.t += 10;
  assert.equal(buildAt(s, 'p1', 'zid', t).reason, 'occupied', 'na rusevini se ne gradi druga');
  h.x = t.x;
  const e = mob(s, 'bauk', t);
  assert.equal(siegeCommand(s, 'p2', { kind: 'repair', tower: t.id }).reason, 'mob');
  e.dead = true;
  s.enemies.length = 0;
  const gold = h.gold;
  assert.ok(siegeCommand(s, 'p2', { kind: 'repair', tower: t.id }).ok);
  assert.ok(gold - h.gold > 0 && gold - h.gold <= Math.ceil(t.spent * 0.35), `${gold - h.gold}`);
  assert.ok(!t.broken && !way(s).open, 'put je opet zatvoren');
});

test('bos udara kule jace i zahvata susedne; obicna cudovista u otvorenom lavirintu ne diraju kule', () => {
  const s = calm();
  const row = barrier(s, 16);
  hurtTower(s, row[2], 10, { id: 1, boss: true });
  hurtTower(s, row[5], 10, { id: 2 });
  const lost = t => t.maxHp - t.hp;
  assert.ok(lost(row[2]) > lost(row[5]) && lost(row[1]) > 0 && lost(row[4]) < 10);
  const o = calm();
  barrier(o, 12, { gap: 'left' });
  barrier(o, 16, { gap: 'right' });
  quiet(o);
  const list = Array.from({ length: 12 }, () => mob(o, 'vukodlak'));
  run(o, 70);
  assert.ok(list.every(e => e.leaked));
  assert.ok(
    o.td.towers.every(t => t.hp === t.maxHp),
    'niko nije udarao zidove',
  );
});

test('letac ne gleda lavirint, ni zatvoren put', () => {
  const s = calm();
  for (const z of [12, 16, 20]) barrier(s, z);
  quiet(s);
  const t = walkTime(s, 'ala');
  assert.ok(Number.isFinite(t) && t < 45, `${t} s`);
  assert.ok(s.td.towers.every(q => q.hp === q.maxHp));
});

test('junak prolazi kroz kule i stoji na njima, a cudovista ga i tu napadaju', () => {
  const s = calm();
  const row = barrier(s, 16),
    h = s.players.p1;
  quiet(s);
  h.x = row[2].x;
  h.z = 13;
  siegeInput(s, 'p1', { mx: 0, my: 1 });
  run(s, 1.5);
  assert.ok(h.z > 18.5, `presao je na drugu stranu: ${h.z}`);
  siegeInput(s, 'p1', { mx: 0, my: 0 });
  h.x = row[2].x;
  h.z = row[2].z;
  const hp = h.hp;
  mob(s, 'psoglav', { x: row[2].x, z: 11 }); // strelac preko zida
  run(s, 4);
  assert.ok(h.hp < hp, 'pogodjen dok stoji na zidu');
  // i cudoviste izbliza, koje ne moze do njega, ne stoji beskonacno: rusi zid ispred sebe
  s.enemies.length = 0;
  h.maxHp = h.hp = 1e6;
  h.dmg = 0;
  h.z = row[2].z + 3;
  mob(s, 'vukodlak', { x: row[2].x, z: 14.4 });
  run(s, 12);
  assert.ok(
    row.some(t => t.hp < t.maxHp),
    'udara zid koji ga deli od junaka',
  );
});

test('usporenja razlicitih kula se nadovezuju do granice; bos se usporava manje', () => {
  const s = calm();
  const e = mob(s, 'bauk');
  addStatus(s, e, 'chill', 5, 0.4);
  assert.ok(Math.abs(e.slow - 0.4) < 1e-9);
  addStatus(s, e, 'lepak', 5, 0.4);
  assert.ok(Math.abs(e.slow - 0.64) < 1e-9, `${e.slow}`);
  addStatus(s, e, 'tezina', 5, 0.5);
  addStatus(s, e, 'slow', 5, 0.5);
  assert.equal(e.slow, mode.slowCap, 'granica');
  e.boss = true;
  addStatus(s, e, 'slow', 6, 0.5);
  assert.ok(e.slow < mode.slowCap);
  // u opsadi i dalje vazi samo najjace
  assert.equal(content.mode('opsada').slowCap, undefined);
});

test('blato na putu produzava vreme prolaska', () => {
  const s = calm();
  quiet(s);
  const t0 = walkTime(s);
  // blato na ulaznom delu, kroz koji prolaze sve grane prve staze (i probno cudoviste)
  for (const at of spots(s, { trap: true, gap: 4 })
    .filter(a => a.cz < 36)
    .slice(0, 5)) {
    const t = tower(s, buildAt(s, 'p1', 'velesovo-blato', at));
    for (const branch of [undefined, 0]) siegeCommand(s, 'p1', { kind: 'upgrade', tower: t.id, branch });
  }
  for (const h of s.heroes) ((h.x = 4), (h.z = 4));
  assert.equal(way(s).open, true, 'preko blata se prolazi');
  const t1 = walkTime(s);
  assert.ok(t1 > t0 * 1.15, `${t0} -> ${t1} s`);
});

test('pregled: koliko produzava put, koliko puta pokriva, i upozorenje da ga zatvara', () => {
  const s = calm();
  const row = barrier(s, 16, { gap: 'right' }),
    h = s.players.p1;
  const last = row.at(-1);
  siegeCommand(s, 'p1', { kind: 'pick', type: 'strelara' });
  const look = at => {
    h.x = at.cx + 1;
    h.z = at.cz + 3;
    return buildPreview(s, h, at);
  };
  const plug = look({ cx: last.cx + 2, cz: 16 });
  // prolaz je sirok 2-3 polja: kula ga ili zatvori ili ostavi jednu kolonu
  assert.ok(plug.ok && (plug.closes || plug.grow >= 0));
  const s2 = calm();
  barrier(s2, 16);
  siegeCommand(s2, 'p1', { kind: 'sell', tower: s2.td.towers[3].id });
  siegeCommand(s2, 'p1', { kind: 'pick', type: 'zid' });
  const gone = s2.td.grid.w && { cx: 0, cz: 0 };
  assert.ok(gone);
  const hole = [...Array(13).keys()]
    .map(k => 80 + k)
    .find(x => !s2.td.cell.has(16 * s2.td.grid.w + x) && s2.td.grid.zone[16 * s2.td.grid.w + x]);
  const h2 = s2.players.p1;
  h2.x = hole + 1;
  h2.z = 19;
  const p = buildPreview(s2, h2, { cx: hole, cz: 16 });
  assert.equal(p.closes, true, 'ta kula bi zatvorila put');
  const free = look(spots(s)[0]);
  assert.ok(free.cover > 5 && !free.closes, `${free.cover} polja puta u dometu`);
});

test('botovi: plan su redovi sa naizmenicnim prolazom; prave lavirint i popravljaju ga', () => {
  const s = makeTd({ n: 4, seed: 3 });
  const plan = mazePlan(s);
  assert.ok(plan.length >= 30 && plan.some(c => c.turn) && plan.some(c => !c.turn));
  playMatch(s, { maxMin: 6 });
  const walls = s.td.towers.filter(t => t.def.wall).length;
  assert.ok(walls >= 15, `zidova ${walls}`);
  const best = Math.max(...pathView(s).totals.map(l => l.len - l.base));
  assert.ok(best >= 20, `put produzen za ${best}`);
});

test('determinizam: ista partija botova daje isti lavirint i iste kule', () => {
  const play = () => {
    const s = makeTd({ n: 2, seed: 9 });
    playMatch(s, { maxMin: 4 });
    return [
      s.td.towers.map(t => [t.kind, t.cx, t.cz, t.level, Math.round(t.hp)]),
      pathView(s),
      Math.round(s.well.hp),
      s.tick,
    ];
  };
  assert.deepEqual(play(), play());
});
