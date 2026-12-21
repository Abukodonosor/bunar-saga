// Stil modela (docs/STILOVI-MODELA.md): jedan izbor po uredjaju za SVE ekrane (veliki ekran, prikaz B, portreti,
// naslovna scena, dev alati). Menja se samo crtanje; simulacija, mreza i hitbox ne znaju za stil. CISTO (node test).
export const MODEL_STYLES = Object.freeze(['pixel', 'realistic']);
export const MODEL_STYLE_KEY = 'tda.models';
export const DEFAULT_MODEL_STYLE = 'pixel';

// Zapamcena vrednost -> stil. 'hyper' je ime realisticnog stila do 2026-12-21 (zapamcen izbor ostaje).
export function parseModelStyle(v) {
  if (v === 'hyper') return 'realistic';
  return MODEL_STYLES.includes(v) ? v : DEFAULT_MODEL_STYLE;
}

const ls = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};
export function readModelStyle(store = ls()) {
  try {
    return parseModelStyle(store?.getItem(MODEL_STYLE_KEY) ?? null);
  } catch {
    return DEFAULT_MODEL_STYLE;
  }
}
export function saveModelStyle(v, store = ls()) {
  const s = parseModelStyle(v);
  try {
    store?.setItem(MODEL_STYLE_KEY, s);
  } catch {
    // privatni rezim: vazi do zatvaranja
  }
  return s;
}
// sledeci (d = 1) ili prethodni (d = -1) stil, u krug
export const nextModelStyle = (s, d = 1) => {
  const i = MODEL_STYLES.indexOf(parseModelStyle(s));
  return MODEL_STYLES[(i + d + MODEL_STYLES.length) % MODEL_STYLES.length];
};
