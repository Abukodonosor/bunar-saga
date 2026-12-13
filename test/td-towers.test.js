// Kule TD moda (docs/TD-REDIZAJN.md): podaci, grane, veze sa junacima, dvostruki stit bosa, rusenje i popravka, podrska.
import test from 'node:test';
import assert from 'node:assert/strict';
import { content, index, makeTd, run, buildAt, spots, tower } from './helpers/td.js';
import { createRegistry } from '../public/engine/content/registry.js';
import { validate } from '../public/engine/content/schema.js';
import { siegeCommand, takeEvents, viewFor } from '../public/engine/sim/siege.js';
import { spawnEnemy } from '../public/engine/sim/spawn.js';
import { damage, rebuild } from '../public/engine/sim/units.js';
import { maxLevel, levelRow, powerOf, refreshBonds, hurtTower } from '../public/engine/sim/td-towers.js';
import { modelHeight } from '../public/engine/voxel/builder.js';
import { meshPart } from '../public/engine/voxel/mesh.js';

const T = content.mode('td').td;
const cmd = (s, kind, o = {}, pid = 'p1') => siegeCommand(s, pid, { kind, ...o });
// miran teren: talasi ne krecu, Bunar ne puca
const calm = opts => {
  const s = makeTd({ gold: 1e6, ...opts });
  s.td.t = 1e9;
  s.well.dmg = 0;
  takeEvents(s);
  return s;
};
const dummy = (s, x, z, kind = 'bauk') => {
  const e = spawnEnemy(s, kind, x, z);
  e.speed = 0;
  e.dmg = 0;
  e.hp = e.maxHp = 1e6;
  e.armor = 0;
  return e;
};
// steta koju kula nanese nepomicnoj meti za `sec` sekundi (junak je daleko)
function dealt(s, t, sec, kind) {
  const e = dummy(s, t.x + 2.2, t.z, kind);
  s.heroes[0].x = s.heroes[0].z = s.w / 2;
  run(s, sec);
  return 1e6 - e.hp;
}

test('podaci: 12 vrsta i kip, po 5 nivoa, dve grane; cena i snaga rastu; pokvaren podatak se vidi', () => {
  assert.deepEqual(validate(content), []);
  assert.equal(T.towers.length, 13);
  for (const t of T.towers) {
    assert.equal(maxLevel(t), 5, t.id);
    for (const b of t.branches ? [0, 1] : [null])
      for (let L = 2; L <= 5; L++)
        assert.ok(levelRow(t, L, b).cost > levelRow(t, L - 1, b).cost, `${t.id} grana ${b} nivo ${L}`);
  }
  // svi junaci imaju dve postojece omiljene vrste
  for (const h of content.heroes.filter(x => !x.draft)) assert.equal(T.favorites[h.id]?.length, 2, h.id);
  const m = content.mode('td');
  const broken = fn => {
    const td = structuredClone(m.td);
    fn(td);
    return validate(createRegistry({ ...index, modes: [content.mode('opsada'), { ...m, td }] })).join(' | ');
  };
  assert.match(
    broken(td => (td.towers[0].effect.type = 'laser')),
    /effect\.type/,
  );
  assert.match(
    broken(td => td.towers[0].branches.pop()),
    /dve grane/,
  );
  assert.match(
    broken(td => (td.favorites.marko = ['nema'])),
    /nepoznata kula/,
  );
  assert.match(
    broken(td => (td.lanes.open[0].n = [1])),
    /lanes\.open/,
  );
});

test('modeli: tri po vrsti, svaki visi, deo koji se pomera, u budzetu lica', () => {
  for (const t of T.towers) {
    const hs = [1, 2, 3].map(L => {
      const md = content.model(`${t.model}-${L}`);
      assert.ok(md.anims.idle && md.anims.attack?.loop === false && md.parts.some(p => p.name === 'top'), md.id);
      assert.equal(md.parts[0].size[0] * md.voxel, 2, `${md.id}: 2 polja`);
      assert.ok(md.parts.reduce((a, p) => a + meshPart(p, md.palette).faces, 0) < 7500, md.id);
      return modelHeight(md) * md.voxel;
    });
    assert.ok(hs[0] < hs[1] && hs[1] < hs[2] && hs[2] < 4, `${t.id}: ${hs}`);
  }
});

test('svaka kula u svakoj grani i na svakom nivou radi svoj posao', () => {
  for (const def of T.towers) {
    for (const branch of def.branches ? [0, 1] : [0]) {
      const s = calm({ heroes: ['vesna'] });
      s.heroes[0].level = 10;
      const t = tower(s, buildAt(s, 'p1', def.id, spots(s, { trap: !!def.trap })[0]));
      assert.ok(t, def.id);
      for (let L = 2; L <= 5; L++)
        assert.ok(
          cmd(s, 'upgrade', { tower: t.id, ...(L === 3 && def.branches ? { branch } : {}) }).ok,
          `${def.id} ${L}`,
        );
      assert.equal(t.level, 5);
      const name = `${def.id}/${def.branches?.[branch].id ?? ''}`;
      const type = t.ef.type,
        h = s.heroes[0];
      if (['aura'].includes(type)) {
        const o = tower(
          s,
          buildAt(
            s,
            'p1',
            'strelara',
            spots(s).find(c => Math.hypot(c.x - t.x, c.z - t.z) < 6),
          ),
        );
        refreshBonds(s);
        assert.ok(o.aura > 0 && h.buffs.some(b => b.td && b.v > 0), name);
      } else if (type === 'heal') {
        h.x = t.x;
        h.z = t.z;
        h.hp = 10;
        s.well.hp = s.well.maxHp / 2;
        s.well.regen = 0;
        run(s, 3);
        assert.ok(h.hp > 60 && s.well.hp > s.well.maxHp / 2, name);
      } else if (type === 'summon') {
        s.td.state = 'wave';
        s.td.open = [99]; // talas traje
        s.td.lanes[0].queue.push({ kind: 'bauk', wave: 99 });
        s.td.spawnT = 1e9;
        run(s, 16);
        assert.ok(s.summons.filter(m => m.home === t).length >= 1, name);
        assert.ok(t.pets.length <= t.st.max, name);
      } else if (type === 'income') {
        s.td.state = 'wave';
        s.td.lanes[0].queue.push({ kind: 'bauk', wave: 99 });
        s.td.open = [99];
        s.td.spawnT = 1e9;
        const g = h.gold;
        run(s, 11);
        assert.ok(h.gold > g, name);
      } else assert.ok(dealt(s, t, 6) > 200, `${name}: steta`);
    }
  }
});

test('grana: na nivou 3 mora da se izabere, izbor je trajan i menja ponasanje', () => {
  const s = calm();
  const t = tower(s, buildAt(s, 'p1', 'strelara', spots(s)[0]));
  assert.ok(cmd(s, 'upgrade', { tower: t.id }).ok);
  assert.equal(cmd(s, 'upgrade', { tower: t.id }).reason, 'branch');
  const v = viewFor(s, 'p1').td.here;
  assert.equal(v.up, null);
  assert.deepEqual(
    v.branches.map(b => b.id),
    ['sokolovo-oko', 'krilolom'],
  );
  assert.ok(cmd(s, 'upgrade', { tower: t.id, branch: 0 }).ok);
  assert.ok(t.range > 10, 'snajper');
  assert.ok(cmd(s, 'upgrade', { tower: t.id, branch: 1 }).ok);
  assert.equal(t.branch, 0, 'kasniji izbor ne menja granu');
  assert.ok(cmd(s, 'upgrade', { tower: t.id }).ok);
  assert.equal(cmd(s, 'upgrade', { tower: t.id }).reason, 'maxLevel');
  assert.equal(t.model, 'td-strelara-3');
  // krilolom je protiv letaca mnogo jaci nego protiv pesaka
  const k = tower(s, buildAt(s, 'p1', 'strelara', spots(s, { gap: 30 })[1]));
  for (const branch of [undefined, 1]) cmd(s, 'upgrade', { tower: k.id, branch });
  assert.ok(dealt(s, k, 6, 'ala') > dealt(calm(), k, 0) + 1, 'gadja letece');
});

test('veze: junak blizu, omiljena vrsta (jaca i jeftinija) i magija iste prirode pune kulu', () => {
  const s = calm({ heroes: ['perun'] });
  const h = s.players.p1;
  const spot = spots(s)[0];
  h.gold = 1000;
  const t = tower(s, buildAt(s, 'p1', 'perunov-hrast', spot));
  assert.equal(h.gold, 1000 - Math.round(110 * 0.9), 'omiljena je 10% jeftinija');
  refreshBonds(s);
  assert.equal(powerOf(s, t), 1 + T.bonds.near.power + T.bonds.fav.power);
  h.x = h.z = s.w / 2;
  refreshBonds(s);
  assert.equal(powerOf(s, t), 1 + T.bonds.fav.power, 'daleko: bez bonusa blizine');
  // Perunova munja pored kule
  h.x = t.x + 3;
  h.z = t.z;
  dummy(s, t.x + 5, t.z);
  rebuild(s);
  h.tal = null; // sve magije otvorene
  const slot = h.def.abilities.findIndex(a => a.tags?.includes('lightning'));
  assert.ok(cmd(s, 'cast', { slot }).ok);
  assert.ok(t.chargeT > 0 && powerOf(s, t) > 1.5, 'napunjena');
  assert.ok(takeEvents(s).some(e => e.e === 'maze' && e.kind === 'charge'));
  run(s, T.bonds.charge.t + 1);
  assert.ok(t.chargeT <= 0, 'punjenje prolazi');
  // kamenomet ne voli munju
  h.gold = 1000;
  const k = tower(s, buildAt(s, 'p1', 'kamenomet', spots(s, { gap: 9 })[1]));
  h.cds.fill(0);
  cmd(s, 'cast', { slot });
  assert.ok(!(k.chargeT > 0));
});

test('kip: jedan po igracu, tek od nivoa 6, ponasa se po klasi i jaca sa junakom', () => {
  const s = calm({ n: 2, heroes: ['marko', 'tesla'] });
  const [a, b] = s.heroes;
  assert.equal(buildAt(s, 'p1', 'junakov-kip', spots(s)[0]).reason, 'heroLevel');
  a.level = b.level = 8;
  const free = spots(s, { gap: 8 });
  const ka = tower(s, buildAt(s, 'p1', 'junakov-kip', free[0])),
    kb = tower(s, buildAt(s, 'p2', 'junakov-kip', free[1]));
  assert.equal(buildAt(s, 'p1', 'junakov-kip', free[2]).reason, 'limitType');
  assert.deepEqual([ka.ef.type, kb.ef.type], ['splash', 'chain'], 'tenk i carobnjak');
  const weak = dealt(s, ka, 5);
  a.dmg *= 5;
  ka.atkT = 0;
  s.enemies.length = 0;
  rebuild(s);
  assert.ok(dealt(s, ka, 5) > weak * 1.5);
});

test('dvostruki stit: bos prima punu stetu samo kad ga udaraju i junak i kula', () => {
  const s = calm();
  const h = s.players.p1,
    t = tower(s, buildAt(s, 'p1', 'lubarda', spots(s)[0]));
  t.atkT = 1e9;
  const e = dummy(s, t.x + 3, t.z);
  e.guard = { hero: -1e9, tower: -1e9 };
  const hit = src => {
    const hp = e.hp;
    damage(s, src, e, 1000);
    return Math.round(hp - e.hp);
  };
  assert.equal(hit(t), 1000 * T.guard.tower);
  assert.equal(hit(h), 1000, 'kula ga je upravo udarila');
  assert.equal(hit(t), 1000);
  s.t += T.guard.t + 1;
  assert.equal(hit(h), 1000 * T.guard.hero);
});

test('rusenje i popravka: bos bez junaka rusi kulu, srusena ne radi, svako je popravlja', () => {
  const s = calm({ n: 2 });
  const t = tower(s, buildAt(s, 'p1', 'strelara', spots(s)[0]));
  s.heroes.forEach(h => ((h.x = s.w / 2), (h.z = s.w / 2)));
  const e = dummy(s, t.x + 1.8, t.z);
  Object.assign(e, {
    dmg: 200,
    guard: { hero: -1e9, tower: -1e9 },
    td: { lane: 0, route: 0, wave: 0, k: 0 },
    root: true,
  });
  run(s, 8);
  assert.ok(t.broken && t.hp === 0, 'srusena');
  const hp = e.hp;
  run(s, 3);
  assert.equal(e.hp, hp, 'srusena ne gadja');
  assert.equal(cmd(s, 'upgrade', { tower: t.id }).reason, 'far');
  s.enemies.length = 0;
  const o = s.players.p2;
  o.x = t.x + 2;
  o.z = t.z;
  assert.equal(cmd(s, 'upgrade', { tower: t.id }, 'p2').reason, 'broken');
  const gold = o.gold;
  assert.ok(cmd(s, 'repair', { tower: t.id }, 'p2').ok);
  assert.ok(!t.broken && t.hp === t.maxHp && o.gold < gold);
  assert.equal(cmd(s, 'repair', { tower: t.id }, 'p2').reason, 'full');
  hurtTower(s, t, 10);
  assert.equal(cmd(s, 'repair', { tower: t.id }, 'p2').reason, 'unsafe', 'ne dok je udaraju');
});

test('zamka: samo na putu, ne zatvara ga, bode ono sto prelazi', () => {
  const s = calm();
  assert.equal(buildAt(s, 'p1', 'siljci', spots(s)[0]).reason, 'offPath');
  const at = spots(s, { trap: true })[0];
  assert.equal(buildAt(s, 'p1', 'strelara', at).reason, 'path');
  const t = tower(s, buildAt(s, 'p1', 'siljci', at));
  assert.equal(s.td.grid.blocked[at.cz * s.td.grid.w + at.cx], 0);
  assert.equal(buildAt(s, 'p1', 'siljci', at).reason, 'occupied');
  const e = dummy(s, t.x, t.z);
  run(s, 2);
  assert.ok(e.hp < 1e6);
});
