// Postenost bosova (docs/BOSOVI.md): smrtonosan udarac je dozvoljen samo kao kazna za neispostovanu caku, i samo uz
// jasno upozorenje (odlozen udar `delay` >= LETHAL_T, ili mehanika iz biblioteke sa najavom >= MIN_T). Za svakog
// bosa, svaku magiju, tezine 1-3, nivoe junaka 10/15/20 i junake sa malo i mnogo zivota racuna se najveca steta
// jednog udarca (sa skaliranjem tezinom i najjacom fazom) naspram stvarnog zivota junaka. Obican napad bosa nikad ne
// ubija iz jednog udarca. Izvestaj (koji boss ima smrtonosne udarce i sta ih najavljuje) ide u konzolu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSiege, content } from './helpers/world.js';
import { giveXp, xpToNext } from '../public/engine/sim/heroes.js';
import { armorMult } from '../public/engine/sim/units.js';
import { bossScale } from '../public/engine/sim/director.js';
import { MECHS, MIN_T } from '../public/engine/sim/boss-mech.js';

const LETHAL_T = 1.2; // najkrace upozorenje pred smrtonosan udarac (s)
const HEROES = content.heroes.filter(h => !h.draft).map(h => h.id);
const ARENA_WAVE = 40; // botovi (4 igraca, tezina 2) stizu u arenu oko 40. talasa; bos tada udara ~2,6x jace

// najjaci pojedinacni udarac magije (atk * steta bosa) i najkrace upozorenje koje ga najavljuje
function strikes(effects, warn = 0, out = []) {
  for (const e of effects ?? []) {
    if (e.type === 'damage') out.push({ atk: e.atk ?? 0, warn });
    if (MECHS.includes(e.type) && e.type !== 'alert') out.push({ mech: e.type, pct: e.pct ?? 0.4, warn: e.t ?? MIN_T });
    const w = e.type === 'delay' ? Math.max(warn, e.t ?? 0.6) : warn;
    strikes(e.effects, w, out);
  }
  return out;
}

function heroAt(s, h, level) {
  for (let k = 0; k < 200 && h.level < level; k++) giveXp(s, h, xpToNext(s, h.level) + 1);
  h.hp = h.maxHp;
  return h;
}

test('nijedan boss nema smrtonosan udarac bez jasnog upozorenja (tezine 1-3)', () => {
  const report = [],
    bad = [];
  for (const boss of content.bosses.filter(b => b.boss))
    for (const diff of [1, 2, 3]) {
      const s = makeSiege({ heroes: HEROES, quiet: true, difficulty: diff });
      s.dir.wave = ARENA_WAVE;
      const sc = bossScale(s);
      const mult = Math.max(1, ...(boss.phases ?? []).map(p => p.mult?.dmg ?? 1));
      const dmg = boss.dmg * sc.dmg * mult;
      for (const level of [12, 20, 30])
        for (const h of s.heroes) {
          heroAt(s, h, level);
          const taken = armorMult(h.armor || 0) * (s.mods.dmgTaken || 1);
          // obican napad
          if (dmg * taken >= h.maxHp)
            bad.push(
              `${boss.id} tezina ${diff}: obican napad ${Math.round(dmg * taken)} ubija ${h.heroId} (${Math.round(h.maxHp)}) na nivou ${level}`,
            );
          for (const ab of boss.abilities ?? [])
            for (const st of strikes(ab.effects)) {
              const hit = st.mech ? h.maxHp * st.pct : st.atk * dmg * taken;
              if (hit < h.maxHp) continue;
              const ok = st.mech ? st.warn >= MIN_T : st.warn >= LETHAL_T;
              if (level === 12)
                report.push(`${boss.id}/${ab.id}: ${st.mech ?? 'udarac'} (tezina ${diff}), najava ${st.warn} s`);
              if (!ok)
                bad.push(
                  `${boss.id}/${ab.id} tezina ${diff}: ${Math.round(hit)} ubija ${h.heroId} (${Math.round(h.maxHp)}) nivo ${level} uz najavu ${st.warn} s`,
                );
            }
        }
    }
  console.log(`smrtonosni udarci (sa najavom):\n  ${[...new Set(report)].join('\n  ') || 'nema'}`);
  assert.deepEqual([...new Set(bad.map(b => b.replace(/ \d+ ubija.*/, '')))], [], bad.slice(0, 12).join('\n'));
});
