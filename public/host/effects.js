// Kratki vizuelni efekti iz dogadjaja partije: mrlje i prstenovi na tlu + cestice (prasina, iskre, para leda,
// oblacic i zvezdice pobedjenog cudovista, kapljice blata, sjaj gradnje, bosovi i moci cuvara).
// API: add(ev, now) kad stigne dogadjaj; draw(r, now) svaki frejm. draw sam pomera cestice za (now - prosli now),
// pa nema posebnog update-a; vreme je vreme partije (pauza zamrzne efekte). clear() brise sve (nova partija).
import { hex } from '../render/common.js';
import { TILE_TOP } from '../render/scene.js';
import { createParticles, emit, updateParticles, drawParticles } from '../render/particles.js';

const C = {
  boom: hex('#8a6a48'),
  dust: hex('#b8a080'),
  rock: hex('#7c776e'),
  pulse: hex('#bff0ff'),
  mist: hex('#d8f6ff'),
  ice: hex('#9fe3ff'),
  kill: hex('#fff6d8'),
  star: hex('#ffe066'),
  leak: hex('#5a4026'),
  mud: hex('#6b4a2a'),
  hit: hex('#ffffff'),
  spark: hex('#fff0a0'),
  build: hex('#f2c14e'),
  sell: hex('#ffe9a0'),
  soot: hex('#3a3046'),
  metal: hex('#a8b0bc'),
  leaf: hex('#7fbf3f'),
  boss: hex('#c060ff'),
  slime: hex('#6a9a3e'),
  bark: hex('#6b4528'),
  bolt: hex('#fff7a8'),
  storm: hex('#9fd8ff'),
  spike: hex('#c9a46a'),
  water: hex('#6cc4ff'),
  gold: hex('#ffd34e'),
  roar: hex('#f0d0a0'),
};
const LIFE = {
  boom: 0.45,
  pulse: 0.5,
  kill: 0.6,
  leak: 0.8,
  hit: 0.15,
  build: 0.5,
  sell: 0.5,
  boss: 1.4,
  bossSkill: 1.0,
  power: 1.0,
};
// boja ostataka pobedjenog cudovista po tipu
const KILL_BITS = {
  mud: C.mud,
  quick: C.leaf,
  armor: C.metal,
  soot: C.soot,
  queen: C.slime,
  stump: C.bark,
  eagle: C.storm,
};

// Mali deterministicki generator (efekti izgledaju isto pri ponovnom pustanju, a ne zavise od Math.random).
function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createEffects({ max = 900 } = {}) {
  const pool = createParticles(max, { floor: TILE_TOP }),
    rnd = rng(7),
    y0 = TILE_TOP + 0.03;
  let list = [],
    last = null;
  const between = (a, b) => a + (b - a) * rnd();

  // n cestica rasutih u krug: brzina u stranu `out`, nagore `up`; ostalo ide pravo u emit
  function burst(n, x, y, z, out, up, o) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2,
        v = out * (0.5 + rnd() * 0.5);
      emit(pool, {
        x: x + Math.cos(a) * (o.spread ?? 0) * rnd(),
        y,
        z: z + Math.sin(a) * (o.spread ?? 0) * rnd(),
        vx: Math.cos(a) * v,
        vy: up * (0.6 + rnd() * 0.6),
        vz: Math.sin(a) * v,
        spin: between(-6, 6),
        rot: rnd() * 6,
        ...o,
        life: (o.life ?? 1) * (0.7 + rnd() * 0.5),
        size: (o.size ?? 0.1) * (0.7 + rnd() * 0.6),
      });
    }
  }
  const stars = (n, x, y, z, color, o = {}) =>
    burst(n, x, y, z, 1.4, 2.2, {
      mesh: 'star',
      color,
      glow: 0.9,
      size: 0.24,
      size1: 0.02,
      life: 0.7,
      gravity: 3,
      drag: 1,
      fade: false,
      tilt: Math.PI / 2,
      spin: 0,
      ...o,
    });
  const ring = (n, x, z, rad, o) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.3;
      emit(pool, { x: x + Math.cos(a) * rad, z: z + Math.sin(a) * rad, rot: -a, ...o });
    }
  };

  const spawn = {
    boom(ev) {
      burst(14, ev.x, y0 + 0.1, ev.z, 1.6, 1.2, {
        mesh: 'ball',
        color: C.dust,
        size: 0.3,
        size1: 0.6,
        life: 0.8,
        drag: 2.5,
        gravity: -0.3,
        alpha: 0.7,
        spread: 0.3,
      });
      burst(6, ev.x, y0 + 0.2, ev.z, 2, 3, {
        mesh: 'oct',
        color: C.rock,
        size: 0.12,
        size1: 0.05,
        life: 0.9,
        gravity: 9,
        fade: false,
      });
    },
    hit(ev) {
      burst(7, ev.x, y0 + 0.45, ev.z, 2.5, 1.5, {
        mesh: 'box',
        color: C.spark,
        size: 0.09,
        size1: 0.02,
        life: 0.35,
        gravity: 6,
        glow: 1,
        fade: false,
      });
    },
    pulse(ev) {
      ring(18, ev.x, ev.z, 0.35, {
        y: y0 + 0.1,
        mesh: 'ball',
        color: C.mist,
        size: 0.25,
        size1: 0.55,
        life: 0.9,
        alpha: 0.5,
        drag: 2,
        gravity: -0.2,
      });
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2,
          v = (ev.r ?? 2.5) * 1.6;
        emit(pool, {
          x: ev.x,
          y: y0 + 0.15,
          z: ev.z,
          vx: Math.cos(a) * v,
          vz: Math.sin(a) * v,
          vy: 0.3,
          drag: 2.2,
          mesh: 'ball',
          color: C.mist,
          size: 0.2,
          size1: 0.45,
          life: 0.8,
          alpha: 0.45,
          gravity: -0.3,
        });
      }
      burst(6, ev.x, y0 + 0.7, ev.z, 1, 2, {
        mesh: 'oct',
        color: C.ice,
        size: 0.1,
        size1: 0.02,
        life: 0.6,
        gravity: 5,
        glow: 0.7,
        fade: false,
      });
    },
    kill(ev) {
      const y = ev.fly ? 1.2 : y0 + 0.3;
      burst(9, ev.x, y, ev.z, 1.2, 0.8, {
        mesh: 'ball',
        color: C.kill,
        size: 0.3,
        size1: 0.55,
        life: 0.6,
        drag: 3,
        gravity: -0.6,
        alpha: 0.8,
        spread: 0.15,
      });
      burst(6, ev.x, y, ev.z, 1.5, 2.2, {
        mesh: 'oct',
        color: KILL_BITS[ev.type] ?? C.mud,
        size: 0.1,
        size1: 0.03,
        life: 0.7,
        gravity: 8,
        fade: false,
      });
      stars(5, ev.x, y + 0.2, ev.z, C.star);
    },
    leak(ev) {
      burst(14, ev.x, y0 + 0.9, ev.z, 1.6, 3.2, {
        mesh: 'ball',
        color: C.mud,
        size: 0.12,
        size1: 0.07,
        life: 0.9,
        gravity: 9,
        fade: false,
        spread: 0.3,
      });
      burst(5, ev.x, y0 + 0.8, ev.z, 0.6, 0.8, {
        mesh: 'ball',
        color: C.leak,
        size: 0.35,
        size1: 0.7,
        life: 0.8,
        drag: 2,
        gravity: -0.3,
        alpha: 0.55,
      });
    },
    build(ev) {
      const x = ev.x + 0.5,
        z = ev.y + 0.5;
      ring(10, x, z, 0.45, {
        y: y0 + 0.05,
        vy: 0.4,
        mesh: 'ball',
        color: C.dust,
        size: 0.18,
        size1: 0.35,
        life: 0.6,
        alpha: 0.6,
        drag: 1.5,
      });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        emit(pool, {
          x: x + Math.cos(a) * 0.4,
          y: y0 + 0.2,
          z: z + Math.sin(a) * 0.4,
          vx: -Math.sin(a) * 0.8,
          vz: Math.cos(a) * 0.8,
          vy: 1.6 + rnd(),
          mesh: 'star',
          color: C.build,
          size: 0.22,
          size1: 0.02,
          life: 0.9,
          glow: 1,
          fade: false,
          tilt: Math.PI / 2,
          drag: 1,
        });
      }
    },
    sell(ev) {
      const x = ev.x + 0.5,
        z = ev.y + 0.5;
      burst(8, x, y0 + 0.4, z, 0.9, 3.2, {
        mesh: 'cyl',
        color: C.gold,
        size: 0.16,
        size1: 0.1,
        life: 0.9,
        gravity: 8,
        fade: false,
        glow: 0.4,
        tilt: Math.PI / 2,
      });
      stars(5, x, y0 + 0.4, z, C.sell);
      ring(8, x, z, 0.45, {
        y: y0 + 0.05,
        vy: 0.3,
        mesh: 'ball',
        color: C.dust,
        size: 0.18,
        size1: 0.35,
        life: 0.5,
        alpha: 0.5,
        drag: 1.5,
      });
    },
    boss(ev) {
      if (!Number.isFinite(ev.x) || !Number.isFinite(ev.z)) return;
      burst(24, ev.x, y0 + 0.3, ev.z, 3, 2.5, {
        mesh: 'oct',
        color: C.boss,
        size: 0.14,
        size1: 0.02,
        life: 1.1,
        gravity: 2,
        glow: 0.9,
        drag: 1.2,
        fade: false,
      });
      burst(14, ev.x, y0 + 0.2, ev.z, 1.5, 0.6, {
        mesh: 'ball',
        color: C.soot,
        size: 0.45,
        size1: 0.9,
        life: 1.2,
        alpha: 0.6,
        drag: 1.5,
        gravity: -0.5,
        spread: 0.4,
      });
    },
    bossSkill(ev) {
      if (!Number.isFinite(ev.x) || !Number.isFinite(ev.z)) return;
      if (ev.boss === 'queen') {
        burst(18, ev.x, y0 + 0.3, ev.z, 2.2, 3, {
          mesh: 'ball',
          color: C.slime,
          size: 0.14,
          size1: 0.08,
          life: 0.9,
          gravity: 8,
          fade: false,
          spread: 0.4,
        });
        burst(8, ev.x, y0 + 0.1, ev.z, 1.2, 0.5, {
          mesh: 'ball',
          color: C.mud,
          size: 0.4,
          size1: 0.8,
          life: 0.9,
          alpha: 0.5,
          drag: 2,
          spread: 0.5,
        });
      } else if (ev.boss === 'stump') {
        // korenje izbija iz zemlje u krugu dometa sposobnosti
        ring(14, ev.x, ev.z, 2.6, {
          y: y0 - 0.1,
          vy: 2.5,
          gravity: 6,
          mesh: 'pyr',
          color: C.bark,
          size: 0.28,
          size1: 0.18,
          life: 0.8,
          fade: false,
        });
        burst(12, ev.x, y0 + 1, ev.z, 1.5, 1.5, {
          mesh: 'oct',
          color: C.leaf,
          size: 0.12,
          size1: 0.06,
          life: 1.1,
          gravity: 1.5,
          drag: 1.5,
          fade: false,
          spread: 1,
        });
      } else {
        burst(16, ev.x, 2.2, ev.z, 3, 1, {
          mesh: 'box',
          color: C.bolt,
          size: 0.08,
          size1: 0.01,
          life: 0.5,
          gravity: 4,
          glow: 1,
          fade: false,
        });
        burst(10, ev.x, 1.8, ev.z, 1.2, 0.4, {
          mesh: 'ball',
          color: C.storm,
          size: 0.4,
          size1: 0.9,
          life: 0.9,
          alpha: 0.4,
          glow: 0.5,
          drag: 2,
          spread: 0.6,
        });
      }
    },
    power(ev) {
      if (!Number.isFinite(ev.x) || !Number.isFinite(ev.z)) return;
      if (ev.id === 'jez') {
        // bodlje: siljci izlecu iz tla u krugu 2
        for (const rad of [0.8, 1.6])
          ring(Math.round(rad * 9), ev.x, ev.z, rad, {
            y: y0 - 0.05,
            vy: 3.5,
            gravity: 10,
            mesh: 'cone',
            color: C.spike,
            size: 0.22,
            size1: 0.16,
            life: 0.7,
            fade: false,
          });
        stars(6, ev.x, y0 + 0.5, ev.z, C.spike);
      } else if (ev.id === 'roda') {
        for (let i = 0; i < 24; i++)
          emit(pool, {
            x: ev.x + between(-1.2, 1.2),
            y: 2.5 + rnd() * 1.5,
            z: ev.z + between(-1.2, 1.2),
            vy: -2,
            gravity: 6,
            mesh: 'ball',
            color: C.water,
            size: 0.12,
            size1: 0.08,
            life: 1.1,
            glow: 0.3,
            alpha: 0.85,
          });
        stars(6, ev.x, y0 + 0.6, ev.z, C.water);
      } else if (ev.id === 'lija') {
        burst(14, ev.x, y0 + 0.4, ev.z, 1.2, 3.8, {
          mesh: 'cyl',
          color: C.gold,
          size: 0.18,
          size1: 0.12,
          life: 1.0,
          gravity: 8,
          fade: false,
          glow: 0.5,
          tilt: Math.PI / 2,
        });
        stars(10, ev.x, y0 + 0.6, ev.z, C.gold);
      } else {
        // rika: talas prasine koji se siri do 3 polja
        for (let i = 0; i < 28; i++) {
          const a = (i / 28) * Math.PI * 2;
          emit(pool, {
            x: ev.x,
            y: y0 + 0.15,
            z: ev.z,
            vx: Math.cos(a) * 4.5,
            vz: Math.sin(a) * 4.5,
            vy: 0.4,
            drag: 1.6,
            mesh: 'ball',
            color: C.roar,
            size: 0.3,
            size1: 0.6,
            life: 0.9,
            alpha: 0.6,
          });
        }
      }
    },
  };

  return {
    particles: pool,
    add(ev, now) {
      if (!LIFE[ev.e]) return;
      list.push({ ...ev, t0: now });
      spawn[ev.e]?.(ev);
    },
    clear() {
      list = [];
      pool.data.fill(0);
      last = null;
    },
    draw(r, now) {
      // vreme se vratilo unazad (nova partija): stari efekti vise ne vaze
      if (last !== null && now < last - 0.5) this.clear();
      updateParticles(pool, last === null ? 0 : Math.min(0.1, Math.max(0, now - last)));
      last = now;
      list = list.filter(f => now - f.t0 < LIFE[f.e] && now >= f.t0 - 0.01);
      for (const f of list) {
        const k = Math.max(0, (now - f.t0) / LIFE[f.e]),
          y = y0;
        if (f.e === 'boom') r.blob(f.x, f.z, f.r * (0.4 + k), 0.6 * (1 - k), y, C.boom);
        else if (f.e === 'pulse') r.ring(f.x, f.z, f.r * (0.3 + 0.7 * k), C.pulse, 0.9 * (1 - k), y);
        else if (f.e === 'hit') r.blob(f.x, f.z, 0.2, 0.6 * (1 - k), y + 0.4, C.hit);
        else if (f.e === 'kill') r.blob(f.x, f.z, 0.5 * (1 - k), 0.4 * (1 - k), y);
        else if (f.e === 'leak') r.blob(f.x, f.z, 0.6 + k, 0.7 * (1 - k), y + 0.8, C.leak);
        else if (f.e === 'build' || f.e === 'sell') r.ring(f.x + 0.5, f.y + 0.5, 0.4 + k * 0.5, C.build, 1 - k, y);
        else if (!Number.isFinite(f.x) || !Number.isFinite(f.z)) continue;
        else if (f.e === 'boss') {
          // stub svetla na kapiji: providan valjak koji se siri i bledi
          r.shape(
            'cyl',
            f.x,
            y,
            f.z,
            0.6 + k * 1.6,
            4 * (1 - k * 0.5),
            0.6 + k * 1.6,
            0,
            C.boss,
            0.55 * (1 - k),
            0,
            0,
            1,
          );
          r.ring(f.x, f.z, 0.5 + k * 2.5, C.boss, 1 - k, y);
        } else if (f.e === 'bossSkill') {
          const col = f.boss === 'queen' ? C.slime : f.boss === 'stump' ? C.bark : C.storm;
          r.ring(f.x, f.z, (f.boss === 'stump' ? 3 : 1.5) * (0.3 + 0.7 * k), col, 0.9 * (1 - k), y);
        } else if (f.e === 'power') {
          const rad = { jez: 2, roda: 1.5, lija: 1.5, meda: 3 }[f.id] ?? 2,
            col = { jez: C.spike, roda: C.water, lija: C.gold, meda: C.roar }[f.id] ?? C.build;
          r.ring(f.x, f.z, rad * (0.2 + 0.8 * Math.sqrt(k)), col, 1 - k, y);
          r.blob(f.x, f.z, rad * 0.8, 0.35 * (1 - k), y, col);
        }
      }
      drawParticles(pool, r);
    },
  };
}
