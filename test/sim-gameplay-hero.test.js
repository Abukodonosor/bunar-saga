// Povratak do bunara (ENGINE 7.3) i izbor poboljsanja na nivou (7.4).
import test from 'node:test';
import assert from 'node:assert/strict';
import { realSec } from '../public/engine/sim/tempo.js';
import { siegeCommand, siegeInput, viewFor } from '../public/engine/sim/siege.js';
import { giveXp, xpToNext } from '../public/engine/sim/heroes.js';
import { damage, kill } from '../public/engine/sim/units.js';
import { makeSiege, place, run, contentWith, dummy, spawn } from './helpers/world.js';

const dWell = (s, h) => Math.hypot(h.x - s.well.x, h.z - s.well.z);

test('povratak: kanalisanje 3 s, pa kod bunara; hladjenje 30 s (igre)', () => {
  const s = makeSiege({ v3: true, quiet: true });
  const h = place(s.players.p1, 30, 30);
  assert.equal(viewFor(s, 'p1').recall.state, 'ready');
  assert.equal(siegeCommand(s, 'p1', { kind: 'recall' }).ok, true);
  let evs = run(s, 1);
  assert.ok(evs.some(e => e.e === 'recall' && e.phase === 'start'));
  assert.equal(viewFor(s, 'p1').recall.state, 'channel');
  assert.ok(dWell(s, h) > 20, 'jos nije stigao');
  evs = run(s, 2.2);
  assert.ok(evs.some(e => e.e === 'recall' && e.phase === 'done'));
  assert.ok(dWell(s, h) < 4, 'kod bunara');
  const v = viewFor(s, 'p1').recall;
  assert.equal(v.state, 'cooldown');
  assert.ok(v.t > realSec(28) && v.t <= realSec(30)); // pogled: prave sekunde
  assert.equal(siegeCommand(s, 'p1', { kind: 'recall' }).reason, 'cooldown');
  run(s, 30);
  assert.equal(siegeCommand(s, 'p1', { kind: 'recall' }).ok, true);
});

test('povratak: prekida ga steta, palica i magija; prekinut nema hladjenje', () => {
  const s = makeSiege({ v3: true, quiet: true });
  const h = place(s.players.p1, 30, 30);
  siegeCommand(s, 'p1', { kind: 'recall' });
  run(s, 1);
  damage(s, null, h, 50);
  const evs = run(s, 0.1);
  assert.ok(evs.some(e => e.e === 'recall' && e.phase === 'cancel'));
  assert.equal(viewFor(s, 'p1').recall.state, 'ready');
  // palica
  siegeCommand(s, 'p1', { kind: 'recall' });
  run(s, 0.5);
  siegeInput(s, 'p1', { mx: 1, my: 0 });
  run(s, 0.1);
  assert.equal(h.recall, null);
  siegeInput(s, 'p1', { mx: 0, my: 0 });
  // magija
  siegeCommand(s, 'p1', { kind: 'recall' });
  run(s, 0.5);
  h.cds = [0, 0, 0, 0];
  const ok = [0, 1, 2, 3].some(slot => siegeCommand(s, 'p1', { kind: 'cast', slot }).ok);
  assert.ok(ok);
  assert.equal(h.recall, null);
  run(s, 3);
  assert.ok(dWell(s, h) > 10);
});

test('povratak: na kamenoj ploci odmah; ne radi u areni ni mrtvom', () => {
  const s = makeSiege({ v3: true, quiet: true });
  const h = s.players.p1;
  const pad = s.map.teleports[0];
  place(h, pad.x, pad.z);
  assert.equal(viewFor(s, 'p1').recall.pad, true);
  const r = siegeCommand(s, 'p1', { kind: 'recall' });
  assert.equal(r.ok && r.instant, true);
  assert.ok(dWell(s, h) < 4);
  s.players.p1.recallCd = 0;
  s.area = 'arena-bosova';
  assert.equal(siegeCommand(s, 'p1', { kind: 'recall' }).reason, 'inArena');
  s.area = 'main';
  h.dead = true;
  assert.equal(siegeCommand(s, 'p1', { kind: 'recall' }).reason, 'dead');
});

test('poboljsanja: ponuda na nivou iz moda, izbor menja statove, bez izbora 20 s = prvo', () => {
  const s = makeSiege({ quiet: true, seed: 3 });
  const h = s.players.p1;
  assert.equal(viewFor(s, 'p1').choice, null);
  giveXp(s, h, xpToNext(s, 1)); // nivo 2
  run(s, 0.1);
  let c = viewFor(s, 'p1').choice;
  assert.equal(c.level, 2);
  assert.equal(c.options.length, 3);
  assert.equal(new Set(c.options.map(o => o.id)).size, 3);
  assert.ok(c.options.every(o => o.name && o.desc));
  assert.equal(siegeCommand(s, 'p1', { kind: 'choose', option: 7 }).reason, 'badOption');
  const pick = c.options[1].id;
  assert.equal(siegeCommand(s, 'p1', { kind: 'choose', option: pick }).ok, true);
  assert.equal(h.ups[pick], 1);
  assert.equal(viewFor(s, 'p1').choice, null);
  assert.equal(siegeCommand(s, 'p1', { kind: 'choose', option: 0 }).reason, 'noChoice');
  // dva nivoa sa ponudom odjednom: dve ponude redom; bez izbora se biraju same
  while (h.level < 6) giveXp(s, h, xpToNext(s, h.level));
  run(s, 0.1);
  c = viewFor(s, 'p1').choice;
  assert.equal(c.level, 4);
  assert.equal(c.more, 1);
  const first = c.options[0].id;
  run(s, 20.1);
  assert.ok(h.ups[first] >= 1, 'auto izbor = prvo');
  assert.equal(viewFor(s, 'p1').choice.level, 6);
  run(s, 20.1);
  assert.equal(viewFor(s, 'p1').choice, null);
});

// Test sadrzaj: samo zadata poboljsanja u ponudi, da ishod bude poznat.
function onlyUps(ups) {
  const reg = contentWith({ upgrades: ups });
  reg.upgrades.splice(0, reg.upgrades.length - ups.length);
  return reg;
}

test('vrste poboljsanja: stat, magija (jaca i brza), pasiva na ubistvo i na tik', () => {
  const ups = [
    { id: 't-stat', name: 'S', desc: 'd', type: 'stat', stats: { dmg: 100 } },
    { id: 't-mag', name: 'M', desc: 'd', type: 'ability', slot: 0, power: 2, cd: 0.5 },
    { id: 't-kill', name: 'K', desc: 'd', type: 'passive', passive: { on: 'kill', gold: 7 } },
    {
      id: 't-tik',
      name: 'T',
      desc: 'd',
      type: 'passive',
      passive: {
        on: 'tick',
        every: 1,
        effects: [{ type: 'damage', shape: 'circle', at: 'self', radius: 3, amount: 40 }],
      },
    },
  ];
  const s = makeSiege({ quiet: true, registry: onlyUps(ups) });
  const h = s.players.p1;
  giveXp(s, h, xpToNext(s, 1));
  run(s, 0.1);
  const opts = viewFor(s, 'p1').choice.options.map(o => o.id);
  assert.equal(opts.length, 3);
  assert.ok(opts.every(id => id.startsWith('t-')));
  h.choices = [];
  const dmg = h.dmg;
  for (const id of ['t-stat', 't-mag', 't-kill', 't-tik']) {
    h.choices = [{ level: 2, options: [id], t: 20 }];
    assert.equal(siegeCommand(s, 'p1', { kind: 'choose', option: 0 }).ok, true);
  }
  assert.equal(h.dmg, dmg + 100);
  assert.deepEqual(h.slotUp[0], { power: 2, cd: 0.5 });
  // mesto magije: hladjenje upola (i u pogledu i posle bacanja)
  const ab = h.def.abilities[0];
  assert.ok(viewFor(s, 'p1').hero.abilities[0].cdMax <= ab.cd * 0.5 + 0.1);
  const e = dummy(s, h.x + 1.5, h.z, 1e6);
  h.cds = [0, 0, 0, 0];
  siegeCommand(s, 'p1', { kind: 'target', id: e.id });
  if (siegeCommand(s, 'p1', { kind: 'cast', slot: 0 }).ok) assert.ok(Math.abs(h.cds[0] - ab.cd * 0.5) < 1e-6);
  // pasiva na tik udara neprijatelja u krugu
  const hp0 = e.hp;
  run(s, 2.1);
  assert.ok(e.hp < hp0);
  // pasiva na ubistvo: +7 zlata preko nagrade
  const w = spawn(s, 'drekavac', h.x + 1, h.z);
  const g = h.gold;
  kill(s, w, h);
  assert.equal(h.gold - g, w.gold + 7);
});
