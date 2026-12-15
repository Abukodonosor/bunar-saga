// Dopune pogleda v2 na telefonu: kule-prodavnice, brzi napici, povratak, izbor, kapije i kule zamka; dodir na 3D.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseViewExt, shopInReach, contextActions } from '../public/phone/view-ext.js';
import { nearestFoe } from '../public/phone/logic.js';
import { parseView } from '../public/engine/net/protocol.js';
import { mockView, mockWorld } from '../public/dev/pad-mock.js';
import { decodeSnap, createClientTable, FLAG } from '../public/engine/net/snapshot.js';
import { gfxSettings, loadGfx, saveGfx } from '../public/phone/prefs.js';
import { itemMeta, recipeParts } from '../public/phone/view-ext.js';
import { normalizeIcon, paintIcon, rarityOf } from '../public/phone/icons.js';
import { extraSr, extraEn } from '../public/phone/lang-extra.js';

test('bez polja v2 (stari domacin): prazno, nista ne puca', () => {
  for (const raw of [null, {}, { k: 'view' }, mockView('play'), { shops: 5, choice: [], gates: {} }]) {
    const e = parseViewExt(raw);
    assert.deepEqual(e.shops, []);
    assert.equal(e.choice, null);
    assert.equal(e.recall, null);
    assert.deepEqual([e.gates, e.towers], [[], []]);
  }
});

test('kula-prodavnica: predmeti kroz isti parser, canAfford -> can, izbor kule u dometu', () => {
  const e = parseViewExt(mockView('tower'));
  assert.equal(e.shops[0].id, 'kula-1');
  assert.equal(e.shops[0].items[0].can, true);
  assert.equal(shopInReach(e).id, 'kula-1');
  const two = parseViewExt({
    shops: [
      { id: 'a', items: [] },
      { id: 'b', items: [{ id: '__proto__' }, { id: 'mac', cost: 5 }] },
    ],
  });
  assert.equal(shopInReach(two, 'b').id, 'b', 'izabrana ostaje dok je u dometu');
  assert.equal(shopInReach(two, 'nema').id, 'a');
  assert.deepEqual(
    two.shops[1].items.map(i => i.id),
    ['mac'],
  );
  assert.equal(shopInReach(parseViewExt({ shops: [{ id: 'a', near: false }] })), null);
});

test('izbor i povratak: ograniceni brojevi, losi id-evi otpadaju', () => {
  const e = parseViewExt(mockView('choice'));
  assert.equal(e.choice.level, 4);
  assert.equal(e.choice.options.length, 3);
  assert.equal(parseViewExt({ choice: { options: [{ id: '<x>' }] } }).choice, null);
  assert.deepEqual(parseViewExt({ recall: { state: 'channel', t: 2, max: 1e9 } }).recall, {
    cd: 0,
    cdMax: 999,
    chan: 2,
    on: true,
  });
});

test('kapije i kule: dugmad samo blizu, cena i zlato, poruke repair/upgrade', () => {
  const e = parseViewExt(mockView('tower'));
  const acts = contextActions(e, 100);
  assert.deepEqual(
    acts.map(a => a.msg),
    [
      { k: 'repair', gate: 'kapija-sever' },
      { k: 'upgrade', tower: 'kula-zid-1' },
    ],
    'kula je cela: nema popravke',
  );
  assert.equal(acts[1].off, true, 'nema zlata za unapredjenje');
  const broken = parseViewExt({ gates: [{ id: 7, hp: 0, maxHp: 500, near: true }] });
  assert.equal(contextActions(broken)[0].key, 'act.raise');
  assert.deepEqual(contextActions(parseViewExt({ gates: [{ id: 'g', hp: 1, near: false }] })), []);
  const t = parseViewExt({ towers: [{ id: 't', hp: 0.5, near: true, repairCost: 20 }] });
  assert.deepEqual(contextActions(t, 50)[0].msg, { k: 'repair', tower: 't' });
});

test('dodir na 3D: najblizi ziv neprijatelj u krugu, ne saveznik, ne mrtav', () => {
  const ents = [
    { id: 1, type: 'hero', x: 10, z: 10, flags: FLAG.me },
    { id: 2, type: 'enemy', x: 11, z: 10, flags: FLAG.foe | FLAG.dead, r: 0.4 },
    { id: 3, type: 'enemy', x: 12, z: 10, flags: FLAG.foe, r: 0.4 },
    { id: 4, type: 'projectile', x: 10.2, z: 10, flags: FLAG.foe },
    { id: 5, type: 'structure', x: 30, z: 30, flags: FLAG.foe, r: 2 },
  ];
  assert.equal(nearestFoe(ents, 10, 10).id, 3);
  assert.equal(nearestFoe(ents, 33, 30).id, 5, 'velika zgrada se pogadja preko poluprecnika');
  assert.equal(nearestFoe(ents, 60, 60), null);
});

test('lazni svet (dev pad): snimci se dekodiraju, palica pomera junaka', () => {
  const w = mockWorld();
  const ct = createClientTable();
  const a = decodeSnap(w.snap(0), ct).frame;
  w.input({ mx: 1, my: 0 });
  for (let t = 100; t < 1000; t += 100) w.snap(t);
  const b = decodeSnap(w.snap(1000), ct).frame;
  const me = f => f.ents.find(e => e.id === f.me);
  assert.ok(me(b).x > me(a).x + 3);
  assert.equal(me(b).anim, 'walk');
});

test('grafika: slab uredjaj u auto = nisko (bez kontura, LOD za sve), lepo = konture', () => {
  assert.deepEqual(
    [gfxSettings('auto', 3, true).outline, gfxSettings('auto', 3, true).scale, gfxSettings('auto', 3, true).hordeLod],
    [false, 1, 'all'],
  );
  assert.equal(gfxSettings('high', 3, true).outline, true);
  assert.equal(gfxSettings('high', 3).scale, 1.75);
  assert.equal(gfxSettings('low', 1).outline, false);
  // auto na jakom uredjaju krece od srednjeg nivoa (bez senki), pa ga autoquality menja po vremenu frejma
  assert.deepEqual([gfxSettings('auto', 3).scale, gfxSettings('auto', 3).render], [1.25, 'low']);
  assert.equal(gfxSettings('medium', 3).outline, true);
  assert.equal(gfxSettings('high', 3).render, 'high');
});

test('grafika telefona: podrazumevano auto, pamti se samo poznat izbor', () => {
  const m = new Map(),
    store = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  assert.equal(loadGfx(store), 'auto');
  saveGfx('high', store);
  assert.equal(loadGfx(store), 'high');
  saveGfx('ultra', store);
  assert.equal(loadGfx(store), 'auto');
});

test('dodatni tekstovi: isti kljucevi sr/en, bez praznih', () => {
  assert.deepEqual(Object.keys(extraEn).sort(), Object.keys(extraSr).sort());
  for (const d of [extraSr, extraEn]) assert.ok(Object.values(d).every(v => typeof v === 'string' && v.length));
});

test('predmeti: ikonica, retkost i recept iz svih mesta u pogledu; delovi u torbi su oznaceni', () => {
  const raw = mockView('tower');
  const m = itemMeta(raw);
  assert.equal(m.get('mac-munje').rarity, 'epski');
  assert.equal(m.get('kruna').rarity, 'legendarni');
  assert.equal(m.get('mac').rarity, 'obican', 'bez retkosti = obican');
  assert.equal(m.get('mac').icon, 'mac', 'bez ikonice: id predmeta');
  const parts = recipeParts(m.get('mac-munje').recipe, parseView(raw).inv);
  assert.deepEqual(
    parts.map(p => [p.id, p.owned]),
    [
      ['mac', true],
      ['cizme', false],
    ],
  );
  // dva ista dela trose dva predmeta iz torbe
  assert.deepEqual(
    recipeParts([{ id: 'a' }, { id: 'a' }], [{ id: 'a' }, null]).map(p => p.owned),
    [true, false],
  );
  const bad = itemMeta({ inv: [{ id: 'x', rarity: 'bozanski', icon: '../../etc', recipe: ['__proto__', 'y'] }] });
  assert.deepEqual(bad.get('x'), { icon: 'x', rarity: 'obican', recipe: [{ id: 'y', name: 'y' }] });
});

test('ikonice: redovi + paleta (objekat ili niz), los podatak = null, crtanje celim pikselima', () => {
  const ic = normalizeIcon({ default: { rows: ['.a', 'b.'], palette: { a: '#ff0000', b: '#00ff00', c: 'red' } } });
  assert.deepEqual(ic.palette, { a: '#ff0000', b: '#00ff00' });
  assert.equal(normalizeIcon({ rows: ['01'], palette: ['#000', '#fff'] }).palette['1'], '#fff');
  for (const bad of [null, {}, { rows: [] }, { rows: 'ab' }]) assert.equal(normalizeIcon(bad), null);
  const calls = [];
  const ctx = { set fillStyle(c) {}, fillRect: (...a) => calls.push(a) };
  assert.equal(paintIcon(ctx, ic, 32), 16);
  assert.deepEqual(calls, [
    [16, 0, 16, 16],
    [0, 16, 16, 16],
  ]);
  assert.ok(paintIcon(ctx, null, 24) >= 1, 'opsta ikonica');
  assert.equal(rarityOf('epski'), 'epski');
  assert.equal(rarityOf('x'), 'obican');
});

test('zgrade uz staze: stanja za 3D (bld) i dugme Popravi / Podigni ponovo sa cenom', () => {
  const ext = parseViewExt({
    bld: [['dubrava-1', 1], ['predstraza-3-1', 2], ['los', 7], 'x'],
    towers: [
      {
        id: 'predstraza-3-1',
        kind: 'outpost',
        name: 'u močvari (3. staza)',
        hp: 0,
        maxHp: 1,
        near: true,
        repair: 220,
        broken: true,
      },
      { id: 'dubrava-2', kind: 'house', name: 'Dubrava', hp: 0.5, maxHp: 1, near: true, repair: 40 },
      { id: 'odbrana-1', hp: 0.5, maxHp: 1, near: true, repair: 120 },
    ],
  });
  assert.deepEqual(ext.bld, [
    ['dubrava-1', 1],
    ['predstraza-3-1', 2],
  ]);
  const keys = contextActions(ext, 1000).map(a => a.key);
  assert.deepEqual(keys, ['act.rebuild', 'act.repairBuilding', 'act.repairTower']);
  assert.equal(contextActions(ext, 100)[0].off, true, 'nema zlata za podizanje');
});
