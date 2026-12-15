// Brzi auto-test: botovi odigraju ~5 minuta vremena simulacije na svakoj mapi iz lobija (po mod), za 1 i 4 igraca.
// Za svaku: greske (izuzeci), zaglavljena cudovista i junaci, Bunar, ubistva, prosecan i najgori korak simulacije,
// prvi boss / dogadjaj / talas, i validacija mape. Bez browsera i servera.
// Upotreba: node tools/quick-check.mjs [--min=5] [--players=1,4] [--seed=7]
import index from '../public/content/index.js';
import { createRegistry } from '../public/engine/content/registry.js';
import { createNav, validateMap } from '../public/engine/world/nav.js';
import { createSiege, siegeTick, STEP, takeEvents } from '../public/engine/sim/siege.js';
import { createBots, botsThink, thinkDue } from '../public/engine/sim/bot.js';
import { realSec } from '../public/engine/sim/tempo.js';

const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const MIN = Number(arg('min', '5'));
const PLAYERS = arg('players', '1,4').split(',').map(Number);
const SEED = Number(arg('seed', '7'));
const HEROES = ['marko', 'perun', 'vesna', 'tesla'];
const content = createRegistry(index);
const STUCK_S = 20; // cudoviste ili junak koji se toliko sekundi igre nije pomerio (a nije u borbi) je zaglavljen

// mape koje lobi nudi: po jedna po modu (mod bira mapu)
const runs = content.modes.map(m => ({ mode: m.id, map: content.map(m.map ?? 'dolina-osam') }));
const rows = [];
for (const { mode, map } of runs)
  for (const n of PLAYERS) {
    const r = { mode, map: map.id, players: n, errors: [], valid: validateMap(map) };
    try {
      const s = createSiege({
        content,
        nav: createNav(map),
        map,
        mode,
        difficulty: 1,
        players: HEROES.slice(0, n).map((heroId, i) => ({ id: `p${i + 1}`, heroId, color: '#fff', slot: i })),
        seed: SEED,
      });
      const bots = createBots(s, Object.keys(s.players), { recall: true, push: true });
      const last = new Map(), // id -> { x, z, t } poslednji pomeraj
        hitAt = new Map(); // id -> poslednji udarac koji je naneo
      let sum = 0,
        worst = 0,
        k = 0,
        kills = 0,
        stuckMobs = 0,
        stuckHeroes = 0;
      const first = {};
      const steps = Math.round((MIN * 60) / STEP);
      for (let i = 0; i < steps && !s.over; i++) {
        if (thinkDue(i)) botsThink(s, bots);
        const t0 = performance.now();
        siegeTick(s, STEP);
        const dt = performance.now() - t0;
        sum += dt;
        worst = Math.max(worst, dt);
        k++;
        const T = realSec(s.t);
        for (const ev of takeEvents(s)) {
          if (ev.e === 'hit' && ev.src) hitAt.set(ev.src, T); // udara nesto: nije zaglavljen
          if (ev.e === 'kill') kills++;
          if (ev.e === 'boss' && ev.kind === 'enter') first.boss ??= Math.round(T);
          if (ev.e === 'event') first.event ??= Math.round(T);
          if (ev.e === 'wave') first.wave ??= Math.round(T);
        }
        // zaglavljeni: jednom u sekundi igre
        if (i % Math.round(1 / STEP) === 0)
          for (const u of [...s.enemies, ...s.heroes]) {
            if (u.dead) {
              last.delete(u.id);
              continue;
            }
            const p = last.get(u.id);
            // ne racuna se: neutralni logor (ceka namerno), ko je udario u poslednjih 5 s, junak kod Bunara (bot ceka)
            const busy =
              T - (hitAt.get(u.id) ?? -1e9) < 5 ||
              u.camp !== undefined ||
              u.def?.behavior === 'still' ||
              (u.type === 'hero' && Math.hypot(u.x - s.well.x, u.z - s.well.z) < 12);
            if (!p || Math.hypot(u.x - p.x, u.z - p.z) > 0.3 || busy)
              last.set(u.id, { x: u.x, z: u.z, t: T, flagged: false });
            else if (T - p.t > STUCK_S && !p.flagged) {
              p.flagged = true;
              if (u.type === 'hero') stuckHeroes++;
              else stuckMobs++;
              if (process.env.DBG && (stuckMobs + stuckHeroes) % 25 === 1)
                console.log(
                  '  zaglavljen?',
                  u.type,
                  u.kind ?? u.heroId,
                  Math.round(u.x),
                  Math.round(u.z),
                  u.area,
                  u.camp ? 'logor' : '',
                  u.lane ?? '',
                  u.state ?? '',
                  u.atkT > 0 ? 'napada' : '',
                );
            }
          }
      }
      Object.assign(r, {
        min: Math.round(realSec(s.t) / 6) / 10,
        over: s.over || null,
        well: Math.round((100 * s.well.hp) / s.well.maxHp),
        kills,
        stepAvg: Math.round((sum / k) * 100) / 100,
        stepWorst: Math.round(worst * 10) / 10,
        stuckMobs,
        stuckHeroes,
        first,
      });
    } catch (e) {
      r.errors.push(`${e.name}: ${e.message}`);
    }
    rows.push(r);
    console.log(
      `${r.mode.padEnd(7)} ${r.map.padEnd(11)} igraca ${n}: ${r.errors.length ? `GRESKA ${r.errors[0]}` : 'bez gresaka'}, ` +
        `mapa ${r.valid.length ? `NEVALIDNA (${r.valid[0]})` : 'validna'}, ${r.min} min${r.over ? ` (${r.over})` : ''}, ` +
        `Bunar ${r.well}%, ubistava ${r.kills}, korak ${r.stepAvg} ms (najgori ${r.stepWorst}), ` +
        `zaglavljenih cudovista ${r.stuckMobs}, junaka ${r.stuckHeroes}, prvi talas ${r.first?.wave ?? '-'} s, ` +
        `dogadjaj ${r.first?.event ?? '-'} s, boss ${r.first?.boss ?? '-'} s`,
    );
  }
process.exitCode = rows.some(r => r.errors.length || r.valid.length) ? 1 : 0;
