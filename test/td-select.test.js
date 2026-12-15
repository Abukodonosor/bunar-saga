// Panel kule na klik (docs/TD-REDIZAJN.md, odeljak 7): izbor kule ili zida klikom na tlo, prodaja (70%), unapredjenje
// (zlato, grana na prelazu na nivo 3, maksimum), razlozi kad ne moze, domet i vlasnistvo koje proverava domacin,
// mrezne poruke i determinizam.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTd, buildAt, spots, tower } from './helpers/td.js';
import { siegeCommand, viewFor } from '../public/engine/sim/siege.js';
import { parsePhoneMsg } from '../public/engine/net/protocol.js';
import { route, takesControl } from '../public/siege/route.js';
import { toPhoneView } from '../public/siege/phone-view.js';
import { parseViewExt } from '../public/phone/view-ext.js';
import { content } from './helpers/td.js';

const sel = (s, pid, m) => siegeCommand(s, pid, route(m).cmd);
const view = (s, pid = 'p1') => viewFor(s, pid).td.sel;

test('klik na kulu je bira (bilo gde na njenom otisku), klik na prazno tlo zatvara panel', () => {
  const s = makeTd({ n: 1, gold: 1000 });
  const t = tower(s, buildAt(s, 'p1', 'strelara', spots(s)[0]));
  assert.equal(view(s), null);
  for (const [dx, dz] of [
    [0.2, 0.2],
    [1.8, 1.8],
  ]) {
    assert.equal(sel(s, 'p1', { k: 'tdSel', x: t.cx + dx, z: t.cz + dz }).id, t.id);
    const v = view(s);
    assert.equal(v.id, t.id);
    assert.deepEqual([v.level, v.hp, v.maxHp, v.x, v.z], [1, Math.round(t.hp), Math.round(t.maxHp), t.x, t.z]);
    assert.ok(v.range > 0 && !v.wall);
  }
  assert.equal(sel(s, 'p1', { k: 'tdSel', x: t.cx + 6, z: t.cz + 6 }).id, null);
  assert.equal(view(s), null);
  sel(s, 'p1', { k: 'tdSel', tower: t.id });
  assert.equal(view(s).id, t.id);
  sel(s, 'p1', { k: 'tdSel', tower: null });
  assert.equal(view(s), null);
  // zid se bira isto
  const w = tower(s, buildAt(s, 'p1', 'zid', spots(s, { gap: 3 })[2]));
  sel(s, 'p1', { k: 'tdSel', x: w.x, z: w.z });
  assert.ok(view(s).wall && view(s).id === w.id);
});

test('prodaja iz panela vraca 70% ulozenog i zatvara panel; skupa kula (nivo 4+) trazi potvrdu', () => {
  const s = makeTd({ n: 1, gold: 5000 });
  const h = s.players.p1,
    t = tower(s, buildAt(s, 'p1', 'strelara', spots(s)[0]));
  sel(s, 'p1', { k: 'tdSel', tower: t.id });
  assert.ok(siegeCommand(s, 'p1', { kind: 'upgrade', tower: t.id }).ok);
  const spent = t.spent,
    before = h.gold;
  assert.equal(view(s).sell, Math.floor(spent * 0.7));
  assert.equal(view(s).sellConfirm, false);
  assert.ok(sel(s, 'p1', { k: 'sell', tower: t.id }).ok);
  assert.equal(h.gold, before + Math.floor(spent * 0.7));
  assert.equal(view(s), null, 'prodata kula vise nije izabrana');
  // nivo 4: potvrda
  const u = tower(s, buildAt(s, 'p1', 'strelara', spots(s)[0]));
  siegeCommand(s, 'p1', { kind: 'upgrade', tower: u.id });
  siegeCommand(s, 'p1', { kind: 'upgrade', tower: u.id, branch: 0 });
  siegeCommand(s, 'p1', { kind: 'upgrade', tower: u.id });
  assert.equal(u.level, 4);
  sel(s, 'p1', { k: 'tdSel', tower: u.id });
  assert.equal(view(s).sellConfirm, true);
});

test('unapredjenje: trosi zlato i menja stanje, na nivou 2 bira granu, razlozi kad ne moze', () => {
  const s = makeTd({ n: 1, gold: 5000 });
  const h = s.players.p1,
    t = tower(s, buildAt(s, 'p1', 'strelara', spots(s)[0]));
  sel(s, 'p1', { k: 'tdSel', tower: t.id });
  let v = view(s);
  assert.equal(v.upWhy, null);
  assert.ok(v.gain && v.gain.dmg > 0 && v.gain.hp > 0, JSON.stringify(v.gain));
  const g0 = h.gold,
    dmg = t.dmg;
  assert.ok(sel(s, 'p1', { k: 'upgrade', tower: t.id }).ok);
  assert.equal(h.gold, g0 - v.up);
  assert.ok(t.level === 2 && t.dmg > dmg);
  // prelaz na nivo 3: dve grane sa cenom, bez obicnog „Unapredi"
  v = view(s);
  assert.equal(v.up, null);
  assert.equal(v.branches.length, 2);
  assert.equal(sel(s, 'p1', { k: 'upgrade', tower: t.id }).reason, 'branch', 'bez izbora grane ne moze');
  assert.ok(sel(s, 'p1', { k: 'upgrade', tower: t.id, branch: 1 }).ok);
  assert.equal(t.branch, 1);
  assert.equal(view(s).name, t.def.branches[1].name);
  // nema zlata
  h.gold = 0;
  assert.equal(view(s).upWhy, 'noGold');
  assert.equal(sel(s, 'p1', { k: 'upgrade', tower: t.id }).reason, 'noGold');
  h.gold = 1e6;
  while (t.level < view(s).max) assert.ok(sel(s, 'p1', { k: 'upgrade', tower: t.id }).ok);
  assert.equal(view(s).upWhy, 'maxLevel');
  assert.equal(view(s).gain, null);
  assert.equal(sel(s, 'p1', { k: 'upgrade', tower: t.id }).reason, 'maxLevel');
});

test('domacin proverava domet i vlasnistvo: panel kaze zasto, komanda se odbija', () => {
  const s = makeTd({ n: 2, gold: 5000 });
  const [h] = s.heroes,
    t = tower(s, buildAt(s, 'p1', 'strelara', spots(s)[0]));
  // drugi igrac stoji uz kulu: sme da unapredi, ne sme da proda tudju
  Object.assign(s.players.p2, { x: h.x, z: h.z });
  sel(s, 'p2', { k: 'tdSel', tower: t.id });
  const o = view(s, 'p2');
  assert.deepEqual([o.sell, o.sellWhy, o.upWhy], [null, 'owner', null]);
  assert.equal(sel(s, 'p2', { k: 'sell', tower: t.id }).reason, 'owner');
  // daleko: gleda se, ali ne radi
  sel(s, 'p1', { k: 'tdSel', tower: t.id });
  h.x = t.x + 20;
  const v = view(s);
  assert.deepEqual([v.near, v.upWhy, v.sellWhy], [false, 'far', 'far']);
  assert.equal(sel(s, 'p1', { k: 'sell', tower: t.id }).reason, 'far');
  assert.equal(sel(s, 'p1', { k: 'upgrade', tower: t.id }).reason, 'far');
  assert.ok(s.td.byId.has(t.id));
});

test('poruke: tdSel po id-u, po tacki u granicama mape, null; lose se odbija; ne gasi Auto', () => {
  const b = { bounds: { w: 176, h: 176 } };
  assert.deepEqual(parsePhoneMsg({ k: 'tdSel', tower: 'td-3', x: 1 }, b), { k: 'tdSel', tower: 'td-3' });
  assert.deepEqual(parsePhoneMsg({ k: 'tdSel', tower: null }, b), { k: 'tdSel', tower: null });
  assert.deepEqual(parsePhoneMsg({ k: 'tdSel', x: 10.26, z: 20.04 }, b), { k: 'tdSel', x: 10.3, z: 20 });
  for (const bad of [
    { k: 'tdSel', x: -1, z: 5 },
    { k: 'tdSel', x: 500, z: 5 },
    { k: 'tdSel', x: '3', z: 5 },
    { k: 'tdSel', tower: { a: 1 } },
    { k: 'tdSel' },
  ])
    assert.equal(parsePhoneMsg(bad, b), null, JSON.stringify(bad));
  assert.equal(parsePhoneMsg({ k: 'tdSel', x: 1, z: 1 }), null, 'bez granica mape nema tacke');
  assert.deepEqual(route({ k: 'tdSel', x: 3, z: 4 }).cmd, { kind: 'select', x: 3, z: 4 });
  assert.equal(takesControl(route({ k: 'tdSel', tower: 'td-1' })), false);
  // izabrana kula stize do telefona cela
  const s = makeTd({ n: 1, gold: 1000 });
  const t = tower(s, buildAt(s, 'p1', 'strelara', spots(s)[0]));
  sel(s, 'p1', { k: 'tdSel', tower: t.id });
  const e = parseViewExt(toPhoneView(viewFor(s, 'p1'), { content, mapW: s.w, mapH: s.h })).td.sel;
  const v = view(s);
  assert.deepEqual(
    [e.id, e.level, e.hp, e.maxHp, e.range, e.x, e.z, e.sell, e.up, e.upWhy, e.sellConfirm, e.near, e.gain],
    [v.id, v.level, v.hp, v.maxHp, v.range, v.x, v.z, v.sell, v.up, v.upWhy, v.sellConfirm, v.near, v.gain],
  );
});

test('determinizam: isti izbori, prodaje i unapredjenja daju isto stanje', () => {
  const play = () => {
    const s = makeTd({ n: 2, seed: 5, gold: 3000 });
    const at = spots(s, { gap: 3 });
    const ids = [0, 1, 2].map(i => buildAt(s, i % 2 ? 'p2' : 'p1', 'strelara', at[i]).id);
    sel(s, 'p1', { k: 'tdSel', tower: ids[0] });
    sel(s, 'p1', { k: 'upgrade', tower: ids[0] });
    sel(s, 'p1', { k: 'upgrade', tower: ids[0], branch: 0 });
    buildAt(s, 'p1', 'strelara', at[2]);
    sel(s, 'p1', { k: 'sell', tower: ids[2] });
    return JSON.stringify({
      gold: s.heroes.map(h => h.gold),
      towers: s.td.towers.map(t => [t.id, t.level, t.branch, t.spent, t.cx, t.cz]),
      sel: viewFor(s, 'p1').td.sel,
    });
  };
  assert.equal(play(), play());
});

test('panel: natpisi dugmadi, potvrda skupe prodaje, razlozi i sta unapredjenje daje', async () => {
  const { tdSelModel } = await import('../public/engine/ui/td-sel.js');
  const s = makeTd({ n: 2, gold: 5000 });
  const t = tower(s, buildAt(s, 'p1', 'strelara', spots(s)[0]));
  sel(s, 'p1', { k: 'tdSel', tower: t.id });
  let m = tdSelModel(view(s), 5000);
  assert.equal(m.sell.label, `Prodaj +${view(s).sell}`);
  assert.equal(m.up.label, `Unapredi ● ${view(s).up}`);
  assert.ok(m.gain.some(x => x.startsWith('šteta +')) && m.gain.some(x => x.startsWith('život +')));
  assert.equal(tdSelModel(view(s), 5000, { lang: 'en' }).sell.label, `Sell +${view(s).sell}`);
  // bez zlata: dugme ostaje „Unapredi" sa cenom, ugaseno, uz razlog
  m = tdSelModel({ ...view(s), upWhy: 'noGold' }, 0);
  assert.deepEqual([m.up.off, m.up.why], [true, 'Nema zlata']);
  // daleko i tudja
  m = tdSelModel({ ...view(s), upWhy: 'far', sellWhy: 'far' }, 5000);
  assert.deepEqual(
    [m.up.label, m.sell.label, m.sell.off],
    ['Priđi bliže (do 4,5 polja)', 'Priđi bliže (do 4,5 polja)', true],
  );
  m = tdSelModel({ ...view(s), sell: null, sellWhy: 'owner' }, 5000);
  assert.deepEqual([m.sell.off, m.sell.label], [true, 'Prodaje je samo graditelj']);
  // skupa kula: prvi klik naoruza, drugi prodaje
  m = tdSelModel({ ...view(s), sellConfirm: true }, 5000);
  assert.equal(m.sell.label, `Prodaj +${view(s).sell}`);
  m = tdSelModel({ ...view(s), sellConfirm: true }, 5000, { armed: true });
  assert.ok(m.sell.armed && m.sell.label.startsWith('Potvrdi'));
  // grane: dva dugmeta sa imenom i cenom, bez obicnog „Unapredi"
  siegeCommand(s, 'p1', { kind: 'upgrade', tower: t.id });
  m = tdSelModel(view(s), 5000);
  assert.equal(m.up, null);
  assert.deepEqual(
    m.branches.map(b => b.label),
    t.def.branches.map((b, i) => `${b.name} ● ${view(s).branches[i].cost}`),
  );
  // najvisi nivo i popravka
  s.players.p1.gold = 1e6;
  siegeCommand(s, 'p1', { kind: 'upgrade', tower: t.id, branch: 0 });
  while (t.level < view(s).max) siegeCommand(s, 'p1', { kind: 'upgrade', tower: t.id });
  t.hp = t.maxHp / 2;
  m = tdSelModel(view(s), 1e6);
  assert.deepEqual([m.up.off, m.up.label], [true, 'Najviši nivo']);
  assert.ok(m.repair && !m.repair.off && m.repair.label.startsWith('Popravi ●'));
  // zid: bez snage i dometa
  const w = tower(s, buildAt(s, 'p1', 'zid', spots(s, { gap: 3 })[3]));
  sel(s, 'p1', { k: 'tdSel', tower: w.id });
  m = tdSelModel(view(s), 1e6);
  assert.ok(m.wall && m.power === null);
});
