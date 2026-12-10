// Kratki vizuelni efekti iz dogadjaja partije (pogodak, eksplozija, talas leda, pobedjeno cudoviste, prljanje bunara).
import { hex } from '../render/gl.js';
import { TILE_TOP } from '../render/scene.js';

const C = {
  boom: hex('#8a6a48'),
  pulse: hex('#bff0ff'),
  kill: hex('#fff6d8'),
  leak: hex('#5a4026'),
  hit: hex('#ffffff'),
  build: hex('#f2c14e'),
};
const LIFE = { boom: 0.45, pulse: 0.5, kill: 0.6, leak: 0.8, hit: 0.15, build: 0.4, sell: 0.4 };

export function createEffects() {
  let list = [];
  return {
    add(ev, now) {
      if (LIFE[ev.e]) list.push({ ...ev, t0: now });
    },
    draw(r, now) {
      list = list.filter(f => now - f.t0 < LIFE[f.e]);
      for (const f of list) {
        const k = (now - f.t0) / LIFE[f.e],
          y = TILE_TOP + 0.03;
        if (f.e === 'boom') r.blob(f.x, f.z, f.r * (0.4 + k), 0.6 * (1 - k), y, C.boom);
        else if (f.e === 'pulse') r.ring(f.x, f.z, f.r * (0.3 + 0.7 * k), C.pulse, 0.9 * (1 - k), y);
        else if (f.e === 'hit') r.blob(f.x, f.z, 0.2, 0.6 * (1 - k), y + 0.4, C.hit);
        else if (f.e === 'kill') {
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2 + f.x;
            r.shape(
              'oct',
              f.x + Math.cos(a) * k * 0.6,
              y + 0.3 + k * 0.8,
              f.z + Math.sin(a) * k * 0.6,
              0.18 * (1 - k),
              0.18 * (1 - k),
              0.18 * (1 - k),
              a,
              C.kill,
            );
          }
        } else if (f.e === 'leak') r.blob(f.x, f.z, 0.6 + k, 0.7 * (1 - k), y + 0.8, C.leak);
        else if (f.e === 'build' || f.e === 'sell') r.ring(f.x + 0.5, f.y + 0.5, 0.4 + k * 0.5, C.build, 1 - k, y);
      }
    },
  };
}
