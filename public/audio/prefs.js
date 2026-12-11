// Podesavanja zvuka koja se pamte u localStorage 'tda.audio': jacina muzike, efekata, ukupna, nemo i
// posebni prekidaci muzika / efekti (dugmad na velikom ekranu; jacina se pamti i dok je iskljuceno).
// Zapis je SPOLJNI podatak (korisnik ga moze izmeniti), pa se sve proverava i ogranicava.
export const PREFS_KEY = 'tda.audio';
export const DEFAULT_PREFS = { music: 0.6, sfx: 0.9, volume: 0.7, muted: false, musicOn: true, sfxOn: true };

const unit = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);

export function parsePrefs(raw, defaults = DEFAULT_PREFS) {
  let o;
  try {
    o = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    o = null;
  }
  if (!o || typeof o !== 'object') return { ...defaults };
  return {
    music: unit(o.music, defaults.music),
    sfx: unit(o.sfx, defaults.sfx),
    volume: unit(o.volume, defaults.volume),
    muted: typeof o.muted === 'boolean' ? o.muted : defaults.muted,
    musicOn: typeof o.musicOn === 'boolean' ? o.musicOn : (defaults.musicOn ?? true),
    sfxOn: typeof o.sfxOn === 'boolean' ? o.sfxOn : (defaults.sfxOn ?? true),
  };
}

export const serializePrefs = p => JSON.stringify(parsePrefs(p));
