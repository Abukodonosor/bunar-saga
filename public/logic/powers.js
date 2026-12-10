// Moci cuvara: jedna po cuvaru, deluje oko kursora, ima hladjenje. CISTO.
import { hurt, slow } from './mobs.js';

// cd: hladjenje (s); r: poluprecnik (polja)
export const POWERS = {
  jez: { id: 'jez', name: 'Bodlje', cd: 25, r: 2, dmg: 40 },
  roda: { id: 'roda', name: 'Kap vode', cd: 60, clean: 10 },
  lija: { id: 'lija', name: 'Zlatni rep', cd: 50, wishes: 20 },
  meda: { id: 'meda', name: 'Rika', cd: 30, r: 3, stun: 2.5 },
};

// Primenjuje moc igraca `p` (kursor x,y) na stanje. Vraca dogadjaj ili null (nepoznata moc).
// Steta Bodlji raste sa talasom kao i zivot cudovista (state.hpMul), da moc ne zastari.
export function usePower(state, p, id) {
  const pw = POWERS[id];
  if (!pw) return null;
  const cx = p.x + 0.5,
    cz = p.y + 0.5,
    near = r => state.mobs.filter(m => m.hp > 0 && Math.hypot(m.x - cx, m.z - cz) <= r);
  if (id === 'jez') for (const m of near(pw.r)) hurt(m, Math.round(pw.dmg * (state.hpMul ?? 1)), state.time);
  else if (id === 'roda') state.clean = Math.min(state.cleanMax, state.clean + pw.clean);
  else if (id === 'lija') state.wishes += pw.wishes;
  else if (id === 'meda') for (const m of near(pw.r)) if (!m.fly) slow(m, 0, state.time + pw.stun, state.time);
  return { e: 'power', id, x: cx, z: cz, by: p.id };
}
