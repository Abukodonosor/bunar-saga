// Povratak do bunara (docs/ENGINE.md 7.3): kanalisanje `mode.recall.channel` s, prekida ga steta, palica ili magija;
// na kamenoj ploci (map.teleports) povratak je odmah. Posle povratka hladjenje `mode.recall.cd` s.
// Isto kanalisanje (stoji, prekida se) koristi i popravka kapija i kula (castle.js), preko channelBroken().
import { emit, setAnim } from './units.js';
import { fail } from './shop.js';
import { realSec } from './tempo.js';

const OK = { ok: true };
const cfg = s => s.mode.recall || {};
const MOVE = 0.15; // palica jaca od ovoga = igrac hoce da hoda

export function onPad(s, h) {
  const R = cfg(s).padR ?? 1.5;
  return (s.map.teleports || []).find(p => (h.x - p.x) ** 2 + (h.z - p.z) ** 2 <= (p.r ?? R) ** 2) || null;
}

// Zajednicko za kanalisanje: igrac pomerio palicu, junak primio stetu ili pao.
export function channelBroken(h, ch) {
  if (h.dead) return true;
  if (Math.hypot(h.input.mx, h.input.my) > MOVE) return true;
  return h.hp + (h.shield || 0) < ch.hp - 1e-6;
}

export function startRecall(s, h) {
  if (!s.mode.recall) return fail('noRecall');
  if (h.dead) return fail('dead');
  if (s.area !== 'main') return fail('inArena');
  if (h.recallCd > 0) return fail('cooldown');
  if (h.recall) return fail('busy');
  if (h.stun) return fail('stunned');
  h.job = null; // povratak prekida popravku
  if (onPad(s, h)) {
    finish(s, h);
    return { ok: true, instant: true };
  }
  h.recall = { t: cfg(s).channel ?? 3, x: h.x, z: h.z, hp: h.hp + (h.shield || 0) };
  setAnim(h, 'cast', 0.3);
  emit(s, { e: 'recall', id: h.id, phase: 'start', x: h.x, z: h.z, t: h.recall.t });
  return OK;
}

export function cancelRecall(s, h) {
  if (!h.recall) return;
  h.recall = null;
  emit(s, { e: 'recall', id: h.id, phase: 'cancel', x: h.x, z: h.z });
}

function finish(s, h) {
  const p = s.respawnPoint();
  h.recall = null;
  h.x = p.x;
  h.z = p.z;
  h.target = null;
  h.recallCd = cfg(s).cd ?? 30;
  s.dirty = true;
  emit(s, { e: 'recall', id: h.id, phase: 'done', x: h.x, z: h.z });
  emit(s, { e: 'teleport', id: h.id, to: 'well', x: h.x, z: h.z });
}

// Posle tickHero: junak koji kanalise stoji (auto-prilazenje meti ne prekida), steta i palica prekidaju.
export function tickRecall(s, h, dt) {
  if (h.recallCd > 0) h.recallCd = Math.max(0, h.recallCd - dt);
  const r = h.recall;
  if (!r) return;
  if (channelBroken(h, r) || s.area !== 'main') return cancelRecall(s, h);
  h.x = r.x;
  h.z = r.z;
  r.hp = Math.max(r.hp, h.hp + (h.shield || 0)); // obnova zivota ne racuna se kao steta kasnije
  if ((r.t -= dt) <= 0) finish(s, h);
}

export function recallView(s, h) {
  if (!s.mode.recall) return null;
  const r1 = v => Math.round(v * 10) / 10;
  const state = h.recall ? 'channel' : h.recallCd > 0 ? 'cooldown' : 'ready';
  return {
    state,
    t: r1(realSec(h.recall ? h.recall.t : h.recallCd || 0)),
    max: r1(realSec(h.recall ? (cfg(s).channel ?? 3) : (cfg(s).cd ?? 30))),
    pad: !!onPad(s, h),
    can: state === 'ready' && !h.dead && s.area === 'main',
  };
}
