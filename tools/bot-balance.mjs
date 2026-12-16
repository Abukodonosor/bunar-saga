// Merenje balansa botovima: cela partija po modu, tezini i broju igraca (bez browsera i servera).
// Upotreba: node tools/bot-balance.mjs --mode=opsada|td --levels=1,3,5 --players=1,4,8 --seeds=7
import index from '../public/content/index.js';
import { createRegistry } from '../public/engine/content/registry.js';
import { createNav } from '../public/engine/world/nav.js';
import { createSiege, siegeTick, STEP, takeEvents } from '../public/engine/sim/siege.js';
import { createBots, botsThink, thinkDue } from '../public/engine/sim/bot.js';
import { realSec } from '../public/engine/sim/tempo.js';

const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const list = (k, d) => arg(k, d).split(',').map(Number);
const HEROES = ['marko', 'perun', 'vesna', 'tesla', 'biberce', 'mravojed', 'marko', 'perun'];
const content = createRegistry(index);
// TD: koliki deo stete su naneli junaci, a koliko kule (broji se iz dogadjaja 'hit')
const dealt = { hero: 0, tower: 0 };
const heroPct = () => Math.round((100 * dealt.hero) / Math.max(1, dealt.hero + dealt.tower));
const mode = arg('mode', 'opsada');
const map = content.map(content.mode(mode).map ?? 'dolina-osam');

for (const level of list('levels', '1,3,5'))
  for (const n of list('players', '1,4'))
    for (const seed of list('seeds', '7')) {
      const s = createSiege({
        content,
        nav: createNav(map),
        map,
        mode,
        difficulty: level,
        players: HEROES.slice(0, n).map((heroId, i) => ({ id: `p${i + 1}`, heroId, color: '#fff', slot: i })),
        seed,
      });
      const bots = createBots(s, Object.keys(s.players), { recall: true, push: true });
      let max = 0,
        sum = 0,
        worst = 0,
        k = 0;
      const phases = [];
      dealt.hero = dealt.tower = 0;
      for (let i = 0; i < (50 * 60) / STEP && !s.over; i++) {
        if (thinkDue(i)) botsThink(s, bots);
        const t0 = performance.now();
        siegeTick(s, STEP);
        const dt = performance.now() - t0;
        sum += dt;
        worst = Math.max(worst, dt);
        k++;
        for (const e of takeEvents(s)) {
          if (e.e === 'hit' && s.td && !e.well && !e.tower && s.byId.get(e.id)?.side === 1)
            dealt[typeof e.src === 'string' ? 'tower' : 'hero'] += e.n;
          if (e.e === 'phase') phases.push(`${e.kind}@${(realSec(s.t) / 60).toFixed(1)}`);
        }
        if (i % 30 === 0) max = Math.max(max, s.enemies.filter(e => !e.dead).length);
      }
      console.log(
        `${mode} tezina ${level} igraca ${n} seme ${seed}: ${s.over ?? 'bez kraja'} ${(realSec(s.t) / 60).toFixed(1)} min, ` +
          `bunar ${Math.round((100 * s.well.hp) / s.well.maxHp)}%, najvise cudovista ${max}, korak ${(sum / k).toFixed(2)} ms ` +
          `(najgori ${worst.toFixed(0)}) | ${
            s.td
              ? `talas ${s.td.wave}, kula ${s.td.towers.length} (${s.td.towers
                  .map(t => t.level)
                  .sort()
                  .join('')}), nivo junaka ${s.heroes.map(h => h.level).join('/')}, steta junaka ${heroPct(s)}%`
              : phases.join(' ')
          }`,
      );
    }
