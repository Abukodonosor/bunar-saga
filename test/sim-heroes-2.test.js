// Drugi talas junaka (Dazbog, Ravijojla, Russell, Svetovid, Stribog, Mokos, Jarilo): po jedan test za glavnu
// mehaniku svakog junaka, kombinacije koje donose i determinizam kad igraju zajedno.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siegeCommand, siegeInput, siegeTick, STEP, takeEvents } from '../public/engine/sim/siege.js';
import { addStatus, hasStatus, kill } from '../public/engine/sim/units.js';
import { giveXp, xpToNext } from '../public/engine/sim/heroes.js';
import { CLASS_RULES } from '../public/engine/sim/classes.js';
import { makeSiege, run, place, dummy, content } from './helpers/world.js';
import { createBots, botsThink } from './helpers/bot.js';

const MINE = ['dazbog', 'ravijojla', 'russell', 'svetovid', 'stribog', 'mokos', 'jarilo'];
const hurt = e => e.maxHp - e.hp;

// Tih svet sa junacima; p1 stoji na (32, 20) i ne napada sam (da merenja budu samo od magija).
function world(heroes) {
  const s = makeSiege({ heroes, quiet: true });
  const h = place(s.players.p1, 32, 20);
  for (const x of s.heroes) x.atkT = 1e9;
  return { s, h };
}
const cast = (s, slot, aim = null, pid = 'p1') => {
  siegeInput(s, pid, aim ? { mx: 0, my: 0, ax: aim[0], ay: aim[1] } : { mx: 0, my: 0 });
  return siegeCommand(s, pid, { kind: 'cast', slot });
};

test('drugi talas: gotovi junaci, klasa iz spiska, preobrazaj na postojecem modelu', () => {
  const ranged = ['dazbog', 'ravijojla', 'russell', 'stribog', 'mokos', 'jarilo'];
  const models = new Set(content.models.map(m => m.id));
  for (const id of MINE) {
    const h = content.hero(id);
    assert.ok(!h.draft, id);
    assert.equal(h.class, ranged.includes(id) ? 'ranged' : 'melee', id);
    assert.ok(h.passive && h.abilities.length === 4, id);
    assert.ok(models.has(h.transform.model), `${id}: model preobrazaja ${h.transform.model}`);
    for (const ab of h.abilities)
      assert.deepEqual(
        ab.ranks.map(r => r.level),
        [4, 7, 10],
        `${id}/${ab.id}`,
      );
    const rules = CLASS_RULES[h.class];
    for (const k in rules) assert.ok(h.base[k] >= rules[k][0] && h.base[k] <= rules[k][1], `${id} ${k}`);
  }
});

test('Dazbog: suncev zrak probija ceo red i pali ga; suncev krug leci druzinu i pali okolinu', () => {
  const { s, h } = world(['dazbog', 'marko']);
  const row = [23, 25, 27].map(z => dummy(s, 32, z));
  run(s, 0.05);
  assert.equal(cast(s, 0, [0, 1]).ok, true);
  run(s, 0.5);
  for (const e of row) {
    assert.equal(Math.round(hurt(e)), 80, 'pun pogodak svakom u redu');
    assert.ok(hasStatus(e, 'burning'));
  }
  // pasiva: svake 3 s leci junake u krugu od 5 i pali neprijatelje oko Dazboga
  const ally = place(s.players.p2, 33, 20);
  ally.hp = ally.maxHp - 200;
  const near = dummy(s, 31, 21);
  run(s, 3.1);
  assert.ok(ally.hp > ally.maxHp - 200, 'saveznik izlecen');
  assert.ok(hasStatus(near, 'burning') || hurt(near) > 0, 'neprijatelj pored njega gori');
  assert.ok(h.hp > 0);
});

test('Dazbog + Stribog: vetar raspiruje vatru (jace, plamen prelazi na okolne)', () => {
  const { s } = world(['stribog']);
  const lit = dummy(s, 32, 27),
    cold = dummy(s, 36, 27),
    nb = dummy(s, 33.5, 28.6); // pored zapaljenog, van kupe Naleta
  for (const e of [lit, cold]) addStatus(s, e, 'burning', 5, 1);
  run(s, 0.05);
  // Nalet: juris 4 polja ka +z, pa udar vetra u kupi
  cast(s, 0, [0, 1]);
  const evs = takeEvents(s);
  assert.ok(evs.some(e => e.e === 'combo' && e.status === 'burning' && e.tag === 'wind'));
  assert.ok(hasStatus(nb, 'burning'), 'plamen presao na suseda');
  assert.ok(hurt(lit) > 0);
});

test('Ravijojla: vile sa planine priziva sestre vile i leci celu druzinu i Bunar', () => {
  const { s, h } = world(['ravijojla', 'marko']);
  const far = place(s.players.p2, 60, 60);
  far.hp = far.maxHp - 300;
  s.well.hp = s.well.maxHp - 500;
  const wellBefore = s.well.hp;
  dummy(s, 32, 24);
  run(s, 0.05);
  assert.equal(cast(s, 3).ok, true);
  const vile = s.summons.filter(m => m.owner === h && m.model === 'ravijojla');
  assert.equal(vile.length, 3);
  assert.ok(vile.every(v => v.attack === 'ranged'));
  assert.ok(far.hp > far.maxHp - 300, 'daleki junak izlecen');
  assert.ok(s.well.hp > wellBefore, 'bunar izlecen');
  run(s, 13);
  assert.equal(s.summons.filter(m => m.owner === h && !m.dead).length, 0, 'vile odu posle 12 s');
});

test('Ravijojla: vilinski let doskace na gomilu i odbacuje je', () => {
  const { s, h } = world(['ravijojla']);
  const a = dummy(s, 32, 26),
    b = dummy(s, 32.8, 26.4);
  run(s, 0.05);
  cast(s, 2);
  assert.ok(h.shield > 0, 'stit pre leta');
  const evs = run(s, 1);
  assert.ok(evs.some(e => e.e === 'leap' && e.phase === 'land'));
  assert.ok(Math.hypot(h.x - 32, h.z - 26) < 1.5, `doskok ${h.x},${h.z}`);
  assert.ok(hurt(a) > 0 && hurt(b) > 0);
  assert.ok(Math.hypot(b.x - h.x, b.z - h.z) > 1.2, 'odbacen od doskoka');
});

test('Russell: prizma lomi zrak na vise neprijatelja; zaslepljeni primaju vise od svetlosti', () => {
  const { s } = world(['russell']);
  const pack = [
    [32, 26],
    [33, 26.5],
    [31, 26.5],
  ].map(([x, z]) => dummy(s, x, z));
  run(s, 0.05);
  cast(s, 1);
  const evs = run(s, 1);
  const ch = evs.filter(e => e.e === 'chain');
  assert.ok(ch.length >= 1, 'prizma puca');
  assert.ok(
    ch.some(c => c.pts.length >= 4),
    'zrak se razdeli na 3 mete',
  );
  for (const e of pack) assert.ok(hurt(e) > 0);

  // talasi svetlosti: isti polozaj, jedan zaslepljen (Dazbogov blesak) => 35% vise
  const w = world(['russell']);
  const blind = dummy(w.s, 31, 24),
    seen = dummy(w.s, 33, 24);
  addStatus(w.s, blind, 'blind', 5);
  run(w.s, 0.05);
  cast(w.s, 0, [0, 1]);
  assert.ok(Math.abs(hurt(blind) / hurt(seen) - 1.35) < 0.01, `${hurt(blind)} / ${hurt(seen)}`);
});

test('Russell: veliki talas svetlosti prelazi preko bojista i zaslepljuje', () => {
  const { s } = world(['russell']);
  const near = dummy(s, 32, 24),
    far = dummy(s, 32, 47);
  run(s, 0.05);
  cast(s, 3, [0, 1]);
  run(s, 2.5);
  assert.ok(hurt(near) > 0 && hurt(far) > 0, 'pogadja i daleko (27 polja)');
  assert.ok(hasStatus(far, 'blind'));
  assert.ok(near.z > 24.5, 'odbacen');
});

test('Svetovid: cetiri strane pogadjaju i iza njega; ko ga udari dobije odgovor', () => {
  const { s, h } = world(['svetovid']);
  const front = dummy(s, 32, 22),
    back = dummy(s, 32, 19.4);
  run(s, 0.05);
  cast(s, 0, [0, 1]);
  run(s, 1);
  assert.ok(hurt(front) > hurt(back) && hurt(back) > 0, `${hurt(front)} ${hurt(back)}`);
  // pasiva na primljenu stetu: uzvrati u krug
  const biter = dummy(s, 33, 20);
  biter.dmg = 30;
  biter.atkT = 0;
  const before = hurt(biter);
  run(s, 2);
  assert.ok(h.hp < h.maxHp, 'primio udarac');
  assert.ok(hurt(biter) > before, 'uzvratio');
});

test('Mokos + Svetovid: obelezena sudbina se ispuni teskim udarcem (+40%, obelezje se trosi)', () => {
  const { s } = world(['svetovid']);
  const m = dummy(s, 31.4, 22.5),
    n = dummy(s, 32.6, 22.5);
  addStatus(s, m, 'marked', 5);
  run(s, 0.05);
  cast(s, 2, [0, 1]); // beli konj: juris kroz oba
  assert.ok(!hasStatus(m, 'marked'), 'obelezje potroseno');
  const ratio = hurt(m) / hurt(n);
  assert.ok(ratio > 1.4 * 1.2, `marked trpi i vuln i kombinaciju: ${ratio}`);
});

test('Stribog: vihor uvlaci gomilu ka sredini i skuplja je', () => {
  const { s } = world(['stribog']);
  const c = dummy(s, 32, 26),
    edge = dummy(s, 34.8, 26);
  run(s, 0.05);
  cast(s, 2);
  run(s, 2);
  assert.ok(edge.x < 34, `uvucen x=${edge.x}`);
  assert.ok(hasStatus(edge, 'gathered') && hasStatus(c, 'gathered'));
});

test('Stribog: zid vetra zaustavlja neprijatelje', () => {
  const { s, h } = world(['stribog']);
  dummy(s, 32, 27); // meta za nisan
  run(s, 0.05);
  cast(s, 1, [0, 1]);
  assert.equal(s.walls.length, 1);
  const walker = dummy(s, 32, 30);
  walker.speed = 3;
  walker.aggro = h.id;
  walker.aggroR = 30;
  run(s, 3);
  assert.ok(walker.z > s.walls[0].z, `nije presao zid z=${walker.z}`);
});

test('Mokos: niti privlace i vezuju; nit sudbine vraca pale i vezuje sve oko nje', () => {
  const { s, h } = world(['mokos', 'marko']);
  const t = dummy(s, 32, 27);
  run(s, 0.05);
  cast(s, 0, [0, 1]);
  run(s, 0.4);
  assert.ok(t.z < 25, `privucen z=${t.z}`);
  assert.ok(hasStatus(t, 'root'));

  const fallen = s.players.p2;
  kill(s, fallen, null);
  const ring = [
    [26, 20],
    [38, 20],
    [32, 14],
  ].map(([x, z]) => dummy(s, x, z));
  cast(s, 3);
  assert.equal(fallen.dead, false);
  assert.ok(Math.hypot(fallen.x - h.x, fallen.z - h.z) < 1.6);
  for (const e of ring) assert.ok(hasStatus(e, 'root') && hasStatus(e, 'marked'));
});

test('Jarilo: baklja prsne i zapali susede; zitno polje usporava neprijatelje i leci junake', () => {
  const { s } = world(['jarilo', 'marko']);
  const first = dummy(s, 32, 25),
    side = dummy(s, 33.5, 25.5);
  run(s, 0.05);
  cast(s, 0, [0, 1]);
  run(s, 0.5);
  assert.ok(hurt(first) > hurt(side));
  assert.ok(hasStatus(side, 'burning'), 'baklja prsla');

  const ally = place(s.players.p2, 33, 25);
  ally.atkT = 1e9;
  ally.hp = ally.maxHp - 300;
  cast(s, 1);
  run(s, 1.1);
  assert.ok(first.slow >= 0.4, `usporen ${first.slow}`);
  assert.ok(ally.hp > ally.maxHp - 300, 'saveznik se leci u zitu');
});

test('determinizam: drugi talas junaka sa botovima, isti seed => isto stanje', () => {
  const play = () => {
    const s = makeSiege({ heroes: MINE, seed: 9 });
    for (const h of s.heroes) while (h.level < 10) giveXp(s, h, xpToNext(s, h.level));
    const bots = createBots(s, Object.keys(s.players));
    const evs = [];
    for (let i = 0; i < 60 * 30; i++) {
      if (i % 6 === 0) botsThink(s, bots);
      siegeTick(s, STEP);
      for (const e of takeEvents(s)) evs.push(e.e);
    }
    return JSON.stringify({
      h: s.heroes.map(h => [h.x, h.z, h.hp, h.cds]),
      e: s.enemies.map(e => [e.id, e.x, e.z, e.hp]),
      z: s.zones.map(z => [z.id, z.x, z.z, z.t]),
      sm: s.summons.map(m => [m.id, m.x, m.z, m.hp]),
      evs: evs.join(','),
    });
  };
  const a = play();
  assert.ok(a.includes('cast'));
  assert.equal(a, play());
});
