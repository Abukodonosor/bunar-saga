// Dogadjaji simulacije -> vizuelni efekti i zvuk (vlasnik: borbeni osecaj). Natpise radi HUD (hud.js).
import { createEffects } from '../host/effects.js';

export function createFx({ audio }) {
  let effects = createEffects();
  return {
    // nova partija: vreme simulacije krece od 0, efekti stare ne smeju da procure
    reset() {
      effects = createEffects();
    },
    event(ev, s) {
      const fx = { ...ev };
      // simulacija i stari efekti/zvuk se razlikuju u imenima i poljima: ovde se usklade
      if (ev.e === 'pulse' || ev.e === 'boom') fx.r = ev.r ?? 1.6;
      if (ev.e === 'kill') fx.type = ev.kind;
      if (ev.e === 'heal') ((fx.e = 'pulse'), (fx.r = 0.9));
      if (ev.e === 'levelup' || ev.e === 'transform') ((fx.e = 'power'), (fx.id = 'roda'));
      if (ev.e === 'spawn' && ev.boss) ((fx.e = 'boss'), (fx.type = ev.kind));
      if (ev.e === 'chain')
        for (const p of ev.pts ?? []) effects.add({ e: 'hit', x: p.x ?? p[0], z: p.z ?? p[1] }, s.t);
      effects.add(fx, s.t);
      audio.event(fx);
    },
    draw(r, s) {
      effects.draw(r, s.t);
    },
  };
}
