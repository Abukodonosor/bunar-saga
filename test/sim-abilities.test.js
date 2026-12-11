// Nove opste mehanike magija: skok, zid, aura, projektil magije, odlozen udar, vracanje palih, pasive, rangovi,
// zamah melee junaka, nisan (aim) i automatsko ciljanje. Test junaci su sastavljeni samo iz podataka.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siegeCommand, siegeInput, siegeTick, STEP, takeEvents } from '../public/engine/sim/siege.js';
import { kill } from '../public/engine/sim/units.js';
import { giveXp, xpToNext, abilityCd, aimPreview } from '../public/engine/sim/heroes.js';
import { resolveAbility } from '../public/engine/sim/abilities.js';
import { validate } from '../public/engine/content/schema.js';
import index from '../public/content/index.js';
import { makeSiege, run, place, dummy, contentWith, spawn, content } from './helpers/world.js';
import { createBots, botsThink } from './helpers/bot.js';

let n = 0;
// Test junak sa jednom magijom (slot 0) i opcionom pasivom/napadom; ne napada sam dok mu se ne dozvoli.
function withAbility(effects, { target = 'self', range = 8, tags = [], ab = {}, hero = {}, players = 1 } = {}) {
  const id = `test-magija-${++n}`;
  const def = {
    id,
    name: 'Test',
    group: 'predanja',
    role: 'test',
    model: 'test',
    draft: true,
    base: { hp: 1000, dmg: 10, armor: 0, speed: 4, range: 1.5, atkCd: 1 },
    attack: { kind: 'melee' },
    abilities: [{ id: `${id}-q`, name: 'Q', desc: 'test', cd: 5, target, range, tags, effects, ...ab }],
    ...hero,
  };
  const s = makeSiege({
    heroes: new Array(players).fill(id),
    quiet: true,
    registry: contentWith({ heroes: [def] }),
  });
  const h = place(s.players.p1, 32, 20);
  for (const x of s.heroes) x.atkT = 1e9;
  return { s, h, def };
}
const cast = (s, pid = 'p1') => siegeCommand(s, pid, { kind: 'cast', slot: 0 });
const hurt = e => e.maxHp - e.hp;

test('leap: junak leti `air` s, pa pri doskoku pogadja krug oko tacke', () => {
  const { s, h } = withAbility(
    [{ type: 'leap', dist: 6, air: 0.5, radius: 2, effects: [{ type: 'damage', amount: 100 }] }],
    { target: 'point' },
  );
  const a = dummy(s, 32, 24),
    b = dummy(s, 32, 25.5),
    far = dummy(s, 32, 28.5);
  run(s, 0.05);
  assert.equal(cast(s).ok, true);
  const mid = run(s, 0.2);
  assert.ok(h.leap && h.z > 20.5 && h.z < 24, `u vazduhu z=${h.z}`);
  assert.equal(hurt(a), 0, 'pre doskoka nema stete');
  assert.ok(mid.some(e => e.e === 'leap' && e.phase === 'start'));
  const evs = run(s, 0.4);
  assert.equal(h.leap, null);
  assert.ok(Math.abs(h.z - 24) < 0.6, `doskok z=${h.z}`);
  assert.equal(Math.round(hurt(a)), 100);
  assert.equal(Math.round(hurt(b)), 100);
  assert.equal(hurt(far), 0);
  assert.ok(evs.some(e => e.e === 'leap' && e.phase === 'land' && e.r === 2));
});

test('leap: teleport usred skoka (arena, povratak) prekida skok umesto da vrati junaka nazad', () => {
  const { s, h } = withAbility([{ type: 'leap', dist: 6, air: 0.5, radius: 2 }], { target: 'point' });
  dummy(s, 32, 24);
  run(s, 0.05);
  cast(s);
  run(s, 0.1);
  place(h, 30, 34);
  const evs = run(s, 0.6);
  assert.equal(h.leap, null);
  assert.deepEqual([h.x, h.z], [30, 34]);
  assert.ok(evs.some(e => e.e === 'leap' && e.phase === 'cancel'));
});

test('wall: neprijatelji ne prolaze dok zid traje, saveznici i letaci prolaze, zid nestaje', () => {
  const { s, h } = withAbility([{ type: 'wall', length: 8, width: 0.8, dur: 3 }], { target: 'point', range: 6 });
  place(h, 32, 26);
  siegeInput(s, 'p1', { mx: 0, my: 0, ax: 0, ay: -1 });
  const evs = [];
  assert.equal(cast(s).ok, true);
  evs.push(...takeEvents(s));
  const w = s.walls[0];
  assert.ok(Math.abs(w.z - 20) < 0.01 && Math.abs(Math.abs(w.ux) - 1) < 1e-9, 'zid poprecno na nisan, na tacki');
  siegeInput(s, 'p1', { mx: 0, my: 0 });
  const foes = [29.5, 31, 32, 33, 34.5].map(x => spawn(s, 'drekavac', x, 14));
  const bird = spawn(s, 'ala', 32, 15);
  run(s, 2.5);
  for (const e of foes) assert.ok(e.z < 20 - 0.4 + 1e-6, `prosao kroz zid z=${e.z}`);
  assert.ok(bird.z > 20.5, 'letac preleti zid');
  evs.push(...run(s, 1));
  assert.equal(s.walls.length, 0);
  assert.ok(evs.some(e => e.e === 'wall' && e.phase === 'up') && evs.some(e => e.e === 'wall' && e.phase === 'down'));
  run(s, 3);
  assert.ok(
    foes.some(e => !e.dead && e.z > 21),
    'posle zida horda nastavlja',
  );

  // junak (ista strana) prolazi kroz svoj zid
  const own = withAbility([{ type: 'wall', length: 8, dur: 5 }], { target: 'point', range: 6 });
  place(own.h, 32, 26);
  siegeInput(own.s, 'p1', { mx: 0, my: 0, ax: 0, ay: -1 });
  cast(own.s);
  place(own.h, 32, 22);
  siegeInput(own.s, 'p1', { mx: 0, my: -1 });
  run(own.s, 1.2);
  assert.ok(own.h.z < 19, `junak z=${own.h.z}`);
});

test('wall: pod-efekti deluju na neprijatelje uz zid (trnje vezuje)', () => {
  const { s } = withAbility(
    [{ type: 'wall', length: 6, dur: 2, tick: 0.5, effects: [{ type: 'status', status: 'root', dur: 0.8 }] }],
    { target: 'point' },
  );
  const on = dummy(s, 32, 24),
    off = dummy(s, 32, 27);
  run(s, 0.05);
  cast(s);
  run(s, 0.1);
  assert.ok(on.statuses.some(x => x.id === 'root'));
  assert.ok(!off.statuses.some(x => x.id === 'root'));
});

test('aura: prati bacaca, svaki tik leci saveznike u krugu i peče neprijatelje; ne sabira se', () => {
  const { s, h } = withAbility(
    [
      {
        type: 'aura',
        radius: 4,
        dur: 2,
        tick: 0.5,
        effects: [
          { type: 'heal', amount: 10 },
          { type: 'damage', amount: 20 },
        ],
      },
    ],
    { players: 3 },
  );
  const near = place(s.players.p2, 34, 20),
    far = place(s.players.p3, 32, 30);
  for (const x of s.heroes) x.hp = 500;
  const e = dummy(s, 32, 23);
  run(s, 0.05);
  cast(s);
  h.cds[0] = 0;
  cast(s); // ponovo: obnavlja, ne dodaje drugu
  assert.equal(s.zones.length, 1);
  const evs = run(s, 2.1);
  assert.equal(Math.round(h.hp), 540);
  assert.equal(Math.round(near.hp), 540);
  assert.equal(far.hp, 500);
  assert.equal(Math.round(hurt(e)), 80);
  assert.equal(evs.filter(x => x.e === 'aura' && x.phase === 'pulse').length, 4);
  assert.ok(evs.some(x => x.e === 'aura' && x.phase === 'end'));
  assert.equal(s.zones.length, 0);
});

test('aura: ide za junakom i gasi se kad padne', () => {
  const { s, h } = withAbility([
    { type: 'aura', radius: 2, dur: 5, tick: 0.5, effects: [{ type: 'damage', amount: 5 }] },
  ]);
  cast(s);
  place(h, 32, 12);
  run(s, 0.1);
  assert.equal(s.zones[0].z, 12);
  kill(s, h, null);
  run(s, 0.1);
  assert.equal(s.zones.length, 0);
});

test('missile: skillshot leti u smeru nisana, pogadja prvog; pierce prolazi kroz vise; pull vuce ka bacacu', () => {
  const mk = pierce =>
    withAbility(
      [{ type: 'missile', speed: 20, range: 10, width: 1, pierce, effects: [{ type: 'damage', amount: 50 }] }],
      {
        target: 'aim',
      },
    );
  const a = mk(0);
  const first = dummy(a.s, 32, 23),
    second = dummy(a.s, 32, 25),
    side = dummy(a.s, 34.5, 20.5); // najblizi, ali van nisana
  run(a.s, 0.05);
  siegeInput(a.s, 'p1', { mx: 0, my: 0, ax: 0, ay: 1 });
  cast(a.s);
  assert.equal(hurt(first), 0, 'projektil jos leti');
  const evs = run(a.s, 1);
  assert.equal(Math.round(hurt(first)), 50);
  assert.equal(hurt(second), 0);
  assert.equal(hurt(side), 0, 'nisan, a ne najblizi');
  assert.ok(evs.some(e => e.e === 'missile' && e.phase === 'hit' && e.target === first.id));

  const b = mk(1);
  const b1 = dummy(b.s, 32, 23),
    b2 = dummy(b.s, 32, 25),
    b3 = dummy(b.s, 32, 27);
  run(b.s, 0.05);
  siegeInput(b.s, 'p1', { mx: 0, my: 0, ax: 0, ay: 1 });
  cast(b.s);
  run(b.s, 1);
  assert.deepEqual(
    [b1, b2, b3].map(e => Math.round(hurt(e))),
    [50, 50, 0],
  );

  const p = withAbility([{ type: 'missile', speed: 25, range: 10, effects: [{ type: 'pull', dist: 10 }] }], {
    target: 'aim',
  });
  const t = dummy(p.s, 32, 27);
  run(p.s, 0.05);
  siegeInput(p.s, 'p1', { mx: 0, my: 0, ax: 0, ay: 1 });
  cast(p.s);
  run(p.s, 0.6);
  assert.ok(Math.abs(t.z - 21) < 0.3, `privucen z=${t.z}`);
});

test('delay: upozorenje odmah, udar tek posle t sekundi', () => {
  const { s } = withAbility([{ type: 'delay', t: 0.6, radius: 2, effects: [{ type: 'damage', amount: 100 }] }], {
    target: 'point',
  });
  const e = dummy(s, 32, 24);
  run(s, 0.05);
  cast(s);
  const ev0 = takeEvents(s);
  assert.ok(ev0.some(x => x.e === 'telegraph' && x.r === 2 && x.t === 0.6));
  run(s, 0.4);
  assert.equal(hurt(e), 0);
  run(s, 0.4);
  assert.equal(Math.round(hurt(e)), 100);
});

test('revive: pali junak ustaje pored bacaca sa delom zivota', () => {
  const { s, h } = withAbility([{ type: 'revive', pct: 0.5 }], { players: 2 });
  const fallen = s.players.p2;
  kill(s, fallen, null);
  assert.ok(fallen.dead && fallen.respawnT > 0);
  const evs = [];
  cast(s);
  evs.push(...takeEvents(s));
  assert.equal(fallen.dead, false);
  assert.equal(fallen.hp, fallen.maxHp * 0.5);
  assert.ok(Math.hypot(fallen.x - h.x, fallen.z - h.z) < 1.6);
  assert.ok(evs.some(e => e.e === 'respawn' && e.revive && e.id === fallen.id));
  run(s, 1);
  assert.equal(fallen.dead, false);
});

test('dash sa pod-efektima (juris): pogadja sve na predjenom putu', () => {
  const { s, h } = withAbility([{ type: 'dash', dist: 5, width: 1.6, effects: [{ type: 'damage', amount: 40 }] }], {
    target: 'aim',
  });
  const on = dummy(s, 32, 23),
    off = dummy(s, 34, 23),
    past = dummy(s, 32, 28);
  run(s, 0.05);
  siegeInput(s, 'p1', { mx: 0, my: 0, ax: 0, ay: 1 });
  const z0 = h.z;
  cast(s);
  assert.ok(Math.abs(h.z - z0 - 5) < 0.01);
  assert.equal(Math.round(hurt(on)), 40);
  assert.equal(hurt(off), 0);
  assert.equal(hurt(past), 0);
});

test('pasiva hit: svaki treci udarac okida efekte na meti', () => {
  const { s, h } = withAbility([{ type: 'heal', shape: 'self', amount: 1 }], {
    hero: {
      base: { hp: 1000, dmg: 10, armor: 0, speed: 0.5, range: 1.5, atkCd: 0.5 },
      passive: {
        id: 'p-hit',
        name: 'P',
        desc: 'p',
        on: 'hit',
        every: 3,
        effects: [{ type: 'damage', shape: 'target', amount: 7 }],
      },
    },
  });
  h.atkT = 0;
  const e = dummy(s, 32, 21.2);
  const evs = run(s, 2.9); // 6 udaraca
  assert.equal(evs.filter(x => x.e === 'passive' && x.on === 'hit').length, 2);
  assert.equal(Math.round(hurt(e)), 6 * 10 + 2 * 7);
});

test('pasiva kill, tick (samo sa neprijateljem u dometu) i damaged (sa hladjenjem)', () => {
  const k = withAbility([{ type: 'heal', shape: 'self', amount: 1 }], {
    hero: {
      passive: {
        id: 'p-kill',
        name: 'P',
        desc: 'p',
        on: 'kill',
        effects: [{ type: 'heal', shape: 'self', amount: 50 }],
      },
    },
  });
  k.h.hp = 500;
  k.h.atkT = 0;
  dummy(k.s, 32, 21.2, 5);
  run(k.s, 0.2);
  assert.equal(k.h.hp, 550);

  const t = withAbility([{ type: 'heal', shape: 'self', amount: 1 }], {
    hero: {
      passive: {
        id: 'p-tick',
        name: 'P',
        desc: 'p',
        on: 'tick',
        every: 1,
        range: 5,
        effects: [{ type: 'damage', shape: 'target', amount: 10 }],
      },
    },
  });
  assert.equal(run(t.s, 2.1).filter(x => x.e === 'passive').length, 0, 'bez neprijatelja nema okidanja');
  const e = dummy(t.s, 32, 23);
  run(t.s, 2);
  assert.equal(Math.round(hurt(e)), 20);

  const d = withAbility([{ type: 'heal', shape: 'self', amount: 1 }], {
    hero: {
      passive: {
        id: 'p-dmg',
        name: 'P',
        desc: 'p',
        on: 'damaged',
        cd: 2,
        effects: [{ type: 'shield', shape: 'self', amount: 5, dur: 1 }],
      },
    },
  });
  const att = spawn(d.s, 'vukodlak', 32, 21);
  att.speed = 0;
  att.atkCd = 0.3;
  const evs = run(d.s, 3);
  const nPas = evs.filter(x => x.e === 'passive' && x.on === 'damaged').length;
  assert.ok(nPas >= 1 && nPas <= 2, `okidanja ${nPas}`);
});

test('rangovi: izmene vaze tacno od svog nivoa (cd, patch po kljucu i u zoni, add, mult, radius)', () => {
  const ab = {
    id: 'r',
    cd: 5,
    target: 'self',
    effects: [
      { type: 'damage', key: 'udar', shape: 'circle', at: 'self', radius: 2, amount: 100 },
      { type: 'zone', key: 'z', radius: 2, dur: 2, effects: [{ type: 'damage', key: 'unutra', amount: 5 }] },
    ],
    ranks: [
      { level: 4, cd: 3, patch: { udar: { amount: 200 }, unutra: { amount: 9 } } },
      { level: 7, add: [{ type: 'status', status: 'slow', dur: 1 }] },
      { level: 10, mult: 2, radius: 1.5 },
    ],
  };
  assert.equal(resolveAbility(ab, 1), ab, 'bez ranga: ista magija');
  assert.equal(resolveAbility(ab, 3), ab);
  const r4 = resolveAbility(ab, 4);
  assert.equal(r4.cd, 3);
  assert.equal(r4.effects[0].amount, 200);
  assert.equal(r4.effects[1].effects[0].amount, 9);
  assert.equal(ab.effects[0].amount, 100, 'original se ne menja');
  assert.equal(resolveAbility(ab, 6).effects.length, 2);
  assert.equal(resolveAbility(ab, 7).effects.length, 3);
  const r10 = resolveAbility(ab, 10);
  assert.deepEqual([r10.mult, r10.radius, r10.rank], [2, 1.5, 3]);

  // u igri: nivo junaka bira rang (steta i hladjenje)
  const { s, h, def } = withAbility(ab.effects.slice(0, 1), { ab: { ranks: ab.ranks } });
  const e = dummy(s, 32, 21);
  run(s, 0.05);
  h.level = 3;
  cast(s);
  assert.equal(Math.round(hurt(e)), 100);
  assert.equal(h.cds[0], 5);
  h.level = 4;
  h.cds[0] = 0;
  cast(s);
  assert.equal(Math.round(hurt(e)), 300);
  assert.equal(abilityCd(h, def.abilities[0]), 3);
});

test('validator: klasa, nisan, rangovi i pasiva', () => {
  const marko = index.heroes.find(h => h.id === 'marko');
  const bad = {
    ...index,
    heroes: [
      ...index.heroes,
      { ...marko, id: 'bez-klase', class: undefined },
      { ...marko, id: 'krhak-melee', base: { ...marko.base, hp: 300 } },
      { ...marko, id: 'mesana-klasa', class: 'ranged' },
      { ...marko, id: 'bez-pasive', passive: undefined },
      {
        ...marko,
        id: 'losi-rangovi',
        passive: { ...marko.passive, on: 'nekad' },
        abilities: [
          { ...marko.abilities[0], aim: undefined },
          { ...marko.abilities[1], aim: { shape: 'zvezda' } },
          { ...marko.abilities[2], ranks: [{ level: 5 }, { level: 3, boja: 1, patch: { nema: { dur: 1 } } }] },
          marko.abilities[3],
        ],
      },
    ],
  };
  const errs = validate(bad).join('\n');
  for (const want of [
    'heroes/bez-klase: gotov junak treba class',
    'heroes/krhak-melee: melee base.hp',
    'heroes/mesana-klasa: class ranged a attack.kind melee',
    'heroes/bez-pasive: gotov junak treba passive',
    'passive.on mora biti',
    'magija koja se nisani treba aim',
    'aim.shape mora biti',
    'level mora biti ceo broj',
    'nepoznato polje boja',
    'patch: nema efekta nema',
  ])
    assert.ok(errs.includes(want), `nedostaje: ${want}\n${errs}`);
});

test('zamah (cleave): pogadja sve u luku ispred junaka, ali ne iza i ne van dometa', () => {
  const { s, h } = withAbility([{ type: 'heal', shape: 'self', amount: 1 }], {
    hero: {
      class: 'melee',
      base: { hp: 1000, dmg: 100, armor: 0, speed: 0.5, range: 1.5, atkCd: 5 },
      attack: { kind: 'melee', cleave: { arc: 120, r: 2.5, pct: 0.5 } },
    },
  });
  const main = dummy(s, 32, 21.4),
    left = dummy(s, 31, 21.2),
    right = dummy(s, 33, 21.2),
    behind = dummy(s, 32, 18.3),
    far = dummy(s, 32, 23.5);
  h.atkT = 0;
  const evs = run(s, 0.1);
  assert.equal(Math.round(hurt(main)), 100);
  assert.equal(Math.round(hurt(left)), 50);
  assert.equal(Math.round(hurt(right)), 50);
  assert.equal(hurt(behind), 0);
  assert.equal(hurt(far), 0);
  const sw = evs.find(x => x.e === 'swing');
  assert.ok(sw && sw.n === 3 && sw.arc === 120);
});

test('ranged napad: rasprsak oko mete (attack.splash)', () => {
  const { s, h } = withAbility([{ type: 'heal', shape: 'self', amount: 1 }], {
    hero: {
      base: { hp: 500, dmg: 100, armor: 0, speed: 0.5, range: 6, atkCd: 5 },
      attack: { kind: 'ranged', projectile: 'munja', speed: 30, splash: { r: 1.5, pct: 0.3 } },
    },
  });
  const t = dummy(s, 32, 24),
    nb = dummy(s, 33, 24.5),
    out = dummy(s, 35, 24);
  h.atkT = 0;
  run(s, 0.5);
  assert.equal(Math.round(hurt(t)), 100);
  assert.equal(Math.round(hurt(nb)), 30);
  assert.equal(hurt(out), 0);
});

test('ciljanje: bez nisana tacka ide na najgusu gomilu; sa nisanom na gomilu u tom smeru ili pun domet', () => {
  const eff = [{ type: 'damage', shape: 'circle', radius: 1.5, amount: 10 }];
  const a = withAbility(eff, { target: 'point', ab: { aim: { shape: 'circle', r: 1.5 } } });
  const lone = dummy(a.s, 32, 22),
    pack = [
      [32, 26],
      [31.4, 26.5],
      [32.6, 26.5],
    ].map(([x, z]) => dummy(a.s, x, z));
  run(a.s, 0.05);
  cast(a.s);
  const ev = takeEvents(a.s).find(e => e.e === 'cast');
  assert.equal(hurt(lone), 0);
  for (const e of pack) assert.ok(hurt(e) > 0);
  // dogadjaj za efekte: ko, slot, ult, oblik, tacka, poluprecnik
  assert.equal(ev.hero, a.h.heroId);
  assert.deepEqual([ev.slot, ev.ult, ev.shape, ev.r], [0, false, 'circle', 1.5]);
  assert.ok(Math.abs(ev.tz - 26) < 0.6);

  // nisan u stranu bez neprijatelja: tacka na punom dometu u tom smeru
  a.h.cds[0] = 0;
  siegeInput(a.s, 'p1', { mx: 0, my: 0, ax: 1, ay: 0 });
  const pv = aimPreview(a.s, a.h, 0);
  cast(a.s);
  const ev2 = takeEvents(a.s).find(e => e.e === 'cast');
  assert.deepEqual([ev2.tx, ev2.tz], [40, 20]);
  assert.deepEqual([pv.tx, pv.tz, pv.shape, pv.ok], [40, 20, 'circle', true], 'indikator = isto kao magija');
  // nisan ka usamljenom (gomila je van kupe) — lepi se za njega
  a.h.cds[0] = 0;
  siegeInput(a.s, 'p1', { mx: 0, my: 0, ax: -0.3, ay: 1 });
  cast(a.s);
  assert.ok(takeEvents(a.s).find(e => e.e === 'cast').tz < 27);
});

// Svaki junak (i nacrti) baca svaku magiju na nivou 1 i na najvisem nivou (preobrazen) bez greske.
test('svaki junak baca svaku magiju na rangu 1 i najvisem rangu bez greske', () => {
  const finite = u => Number.isFinite(u.x) && Number.isFinite(u.z) && Number.isFinite(u.hp);
  for (const def of content.heroes) {
    for (const top of [false, true]) {
      const s = makeSiege({ heroes: [def.id, def.id], quiet: true });
      const h = place(s.players.p1, 32, 20);
      if (top) while (h.level < 30) giveXp(s, h, xpToNext(s, h.level));
      kill(s, s.players.p2, null); // da revive ima koga
      const foes = [21.5, 23, 24, 26].map((z, i) => dummy(s, 32 + (i % 2), z, 1e5));
      run(s, 0.05);
      for (let slot = 0; slot < def.abilities.length; slot++) {
        h.cds[slot] = 0;
        h.stun = h.root = h.silence = false;
        h.statuses.length = 0;
        siegeInput(s, 'p1', { mx: 0, my: 0, ax: slot % 2 ? 0 : undefined, ay: slot % 2 ? 1 : undefined });
        const r = siegeCommand(s, 'p1', { kind: 'cast', slot });
        assert.equal(r.ok, true, `${def.id} slot ${slot} ${top ? 'max' : '1'}: ${r.reason}`);
        const evs = run(s, 1.5);
        assert.ok(finite(h), `${def.id} slot ${slot}`);
        for (const e of foes) assert.ok(Number.isFinite(e.hp), `${def.id} slot ${slot}: hp neprijatelja`);
        assert.ok(evs.every(e => Object.values(e).every(v => typeof v !== 'number' || Number.isFinite(v))));
      }
      assert.ok(
        foes.some(e => hurt(e) > 0),
        `${def.id}: magije nanose stetu`,
      );
      if (top && !def.draft) assert.ok(h.transformed && h.def.passive, def.id);
    }
  }
});

test('svaki gotov junak ima klasu, pasivu, rangove na svakoj magiji i nisan na nisanjenim', () => {
  const mix = new Set();
  for (const def of content.heroes.filter(h => !h.draft)) {
    assert.ok(['melee', 'ranged'].includes(def.class), def.id);
    assert.ok(def.passive, def.id);
    for (const ab of def.abilities) {
      assert.ok(ab.ranks?.length >= 3, `${def.id}/${ab.id}: rangovi`);
      if (ab.target === 'point' || ab.target === 'aim') assert.ok(ab.aim, `${def.id}/${ab.id}: aim`);
      const walk = list => {
        for (const e of list) {
          mix.add(e.type);
          if (e.effects) walk(e.effects);
        }
      };
      walk(ab.effects);
    }
    if (def.class === 'melee') assert.ok(def.attack.cleave?.arc, `${def.id}: zamah u luku`);
    else assert.ok(def.attack.projectile && def.attack.speed, `${def.id}: projektil`);
  }
  for (const t of ['leap', 'dash', 'wall', 'aura', 'missile', 'delay', 'summon', 'pull', 'revive'])
    assert.ok(mix.has(t), `niko ne koristi ${t}`);
});

test('determinizam: 6 junaka sa novim magijama, isti seed => isto stanje', () => {
  const play = () => {
    const s = makeSiege({ heroes: ['marko', 'biberce', 'perun', 'vesna', 'tesla', 'mravojed'], seed: 5 });
    for (const h of s.heroes) while (h.level < 10) giveXp(s, h, xpToNext(s, h.level));
    const bots = createBots(s, Object.keys(s.players));
    const evs = [];
    for (let i = 0; i < 90 * 30; i++) {
      if (i % 6 === 0) botsThink(s, bots);
      siegeTick(s, STEP);
      for (const e of takeEvents(s)) evs.push(e.e);
    }
    return JSON.stringify({
      h: s.heroes.map(h => [h.x, h.z, h.hp, h.cds]),
      e: s.enemies.map(e => [e.id, e.x, e.z, e.hp]),
      z: s.zones.map(z => [z.id, z.x, z.z, z.t]),
      w: (s.walls || []).map(w => [w.id, w.x, w.z, w.t]),
      sm: s.summons.map(m => [m.id, m.x, m.z, m.hp]),
      evs: evs.join(','),
    });
  };
  const a = play();
  assert.ok(a.includes('leap') || a.includes('missile'));
  assert.equal(a, play());
});
