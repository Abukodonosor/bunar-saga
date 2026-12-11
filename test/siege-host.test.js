// Spoj domacina: simulacija na PRAVOJ mapi i navigaciji, i prevod pogleda za telefon kroz telefonov parser.
import test from 'node:test';
import assert from 'node:assert/strict';
import contentIndex from '../public/content/index.js';
import { createRegistry } from '../public/engine/content/registry.js';
import { createNav } from '../public/engine/world/nav.js';
import {
  createSiege,
  siegeTick,
  STEP,
  siegeCommand,
  siegeInput,
  viewFor,
  takeEvents,
} from '../public/engine/sim/siege.js';
import { parseView } from '../public/engine/net/protocol.js';
import { toPhoneView } from '../public/siege/phone-view.js';

const content = createRegistry(contentIndex);
const map = content.map('dolina-osam');

const start = (n = 2) =>
  createSiege({
    content,
    nav: createNav(map),
    map,
    mode: 'opsada',
    players: Array.from({ length: n }, (_, i) => ({
      id: `p${i}`,
      heroId: ['marko', 'perun', 'vesna', 'tesla'][i % 4],
      color: '#f2c14e',
    })),
    seed: 3,
  });

test('simulacija radi na pravoj mapi: junaci kod bunara, talasi izlaze, nema izuzetaka za 60 s', () => {
  const s = start(2);
  for (const h of s.heroes) assert.ok(Math.hypot(h.x - map.well.x, h.z - map.well.z) < 12, 'junak krece kod bunara');
  siegeInput(s, 'p0', { mx: 1, my: 0 });
  for (let k = 0; k < 60 * 30; k++) siegeTick(s, STEP);
  assert.ok(s.enemies.length > 0, 'talasi izlaze iz kasarni');
  assert.ok(s.enemies.every(e => Number.isFinite(e.x) && Number.isFinite(e.z)));
  assert.ok(takeEvents(s).length > 0);
});

test('pogled za telefon prolazi telefonov parser i ima sve sto UI ocekuje', () => {
  const s = start(1);
  for (let k = 0; k < 20 * 30; k++) siegeTick(s, STEP);
  Object.assign(s.players.p0, { x: map.shop.x, z: map.shop.z }); // stoji kod prodavnice
  const pv = toPhoneView(viewFor(s, 'p0'), { content, phase: 'play', slot: 1, mapW: s.w, mapH: s.h });
  const v = parseView(pv);
  assert.equal(v.phase, 'play');
  assert.equal(v.abil.length, 4);
  assert.equal(v.inv.length, 6);
  assert.ok(v.hero.maxHp > 0 && v.hero.name);
  assert.ok(v.map.me.length === 2 && v.map.me.every(q => q >= 0 && q <= 255));
  assert.ok(v.shop.items.length > 0 && v.shop.near, 'prodavnica je blizu na pocetku');
  // kupovina i potrosni predmet idu do inventara
  s.players.p0.gold = 1000;
  assert.equal(siegeCommand(s, 'p0', { kind: 'buy', item: 'napitak' }).ok, true);
  const inv = parseView(toPhoneView(viewFor(s, 'p0'), { content, mapW: s.w, mapH: s.h }));
  assert.equal(inv.potion, 0);
});

test('route: poruke telefona postaju ulaz i komande simulacije', async () => {
  const { route } = await import('../public/siege/route.js');
  const { parsePhoneMsg } = await import('../public/engine/net/protocol.js');
  const bounds = { w: 122, h: 96 };
  assert.deepEqual(route(parsePhoneMsg({ k: 'in', mx: 0.5, my: 0, seq: 3 }, { bounds })).input, {
    mx: 0.5,
    my: 0,
    ax: undefined,
    ay: undefined,
  });
  assert.deepEqual(route(parsePhoneMsg({ k: 'target', tap: { x: 10, z: 20 } }, { bounds })).cmd, {
    kind: 'targetAt',
    x: 10,
    z: 20,
  });
  assert.deepEqual(route(parsePhoneMsg({ k: 'buy', item: 'napitak' }, { bounds })).cmd, {
    kind: 'buy',
    item: 'napitak',
  });
  assert.equal(route(parsePhoneMsg({ k: 'pick', hero: 'marko' }, { bounds })).lobby.hero, 'marko');
  assert.equal(route(null), null);
  // svaka komanda koju route napravi simulacija razume (ne vraca badCommand)
  const s = start(1);
  for (const m of [
    { k: 'cast', slot: 0 },
    { k: 'target', id: null },
    { k: 'item', slot: 0, act: 'use' },
    { k: 'buy', item: 'napitak' },
    { k: 'vote', option: 0 },
  ])
    assert.notEqual(siegeCommand(s, 'p0', route(parsePhoneMsg(m, { bounds })).cmd).reason, 'badCommand', m.k);
});
