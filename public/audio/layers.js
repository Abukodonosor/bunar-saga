// Jacina borbe -> koliko glasno svira svaki sloj teme, i ublazavanje skokova jacine. CISTO (bez WebAudio).
import { LAYERS } from './themes.js';

const FADE_W = 0.14; // sloj ne upada naglo: od praga do pune jacine je ovoliko jacine borbe
const clamp01 = v => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

// Tema ima svoj opseg: bos nikad ne svira tiho kao predvorje, pobeda i poraz su fiksni.
export function themeIntensity(def, raw) {
  const [lo, hi] = def.intensity || [0, 1];
  return lo + (hi - lo) * clamp01(raw);
}

// Relativna jacina sloja kad je potpuno "ukljucen" (mix teme); slojevi koji udaraju idu malo nize od pada.
export const LAYER_MIX = {
  drone: 0.5,
  pad: 0.55,
  bass: 0.8,
  riff: 0.8,
  perc: 0.9,
  lead: 0.75,
  counter: 0.5,
  choir: 0.6,
  hits: 0.7,
};

// { sloj: 0..1 } za efektivnu jacinu e (vec u opsegu teme). Svaki sloj raste monotono sa e.
export function layerLevels(def, e) {
  const out = {};
  for (const l of LAYERS) {
    const th = def.inst?.[l] ? def.at?.[l] : undefined;
    out[l] = th === undefined ? 0 : th <= 0 ? 1 : clamp01((e - th) / FADE_W + 0.15);
  }
  return out;
}

// Prati ciljnu jacinu: borba se pali brzo (~1.2 s), a smiruje sporo (~5 s), da muzika ne "pumpa" izmedju talasa.
export function smoothIntensity(cur, target, dt, { up = 1.2, down = 5 } = {}) {
  const tau = target > cur ? up : down;
  return cur + (target - cur) * (1 - Math.exp(-Math.max(0, dt) / tau));
}

// Veliki efekti (magije, ult, bos) kratko stisaju muziku da se cuju; null = bez stisavanja.
// depth: na koliko pada muzika (0..1), hold: koliko dugo drzi pre nego sto se vrati (s).
const DUCK = {
  ult: [0.4, 0.9],
  transform: [0.4, 1.2],
  boss: [0.45, 1.2],
  won: [0.35, 1.4],
  lost: [0.35, 1.4],
  thunder: [0.5, 0.8],
  slam: [0.6, 0.5],
  wave: [0.7, 0.5],
  leak: [0.75, 0.3],
  roots: [0.7, 0.5],
  zap: [0.75, 0.3],
};
export function duckFor(name) {
  if (DUCK[name]) return { depth: DUCK[name][0], hold: DUCK[name][1] };
  if (/^(skill_|power_)/.test(name || '')) return { depth: 0.6, hold: 0.6 };
  return null;
}
