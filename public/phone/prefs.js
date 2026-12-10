// Podesavanja telefona koja se pamte (localStorage): palice ('tda.sticks'), prikaz A/B ('tda.phone.view') i
// grafika prikaza B ('tda.phone.gfx'). CISTO: skladiste se prosledjuje (testira se u node-u sa laznim).
export const STICK_SIZES = Object.freeze({ s: 0.8, m: 1, l: 1.25 });
const STICK_DEFAULT = Object.freeze({ mode: 'floating', size: 'm', swap: false, aim: true });
export const GFX = Object.freeze(['auto', 'high', 'low']);

const ls = () => (typeof localStorage === 'undefined' ? null : localStorage);
const read = (k, store) => {
  try {
    return (store ?? ls())?.getItem(k) ?? null;
  } catch {
    return null;
  }
};
const write = (k, v, store) => {
  try {
    (store ?? ls())?.setItem(k, v);
  } catch {
    /* privatni rezim: podesavanje vazi do zatvaranja */
  }
};

export function cleanStickPrefs(o) {
  const p = o && typeof o === 'object' ? o : {};
  return {
    mode: p.mode === 'fixed' ? 'fixed' : 'floating',
    size: Object.hasOwn(STICK_SIZES, p.size) ? p.size : STICK_DEFAULT.size,
    swap: p.swap === true,
    aim: p.aim !== false,
  };
}
export function loadStickPrefs(store) {
  try {
    return cleanStickPrefs(JSON.parse(read('tda.sticks', store)));
  } catch {
    return { ...STICK_DEFAULT };
  }
}
export const saveStickPrefs = (p, store) => write('tda.sticks', JSON.stringify(cleanStickPrefs(p)), store);

export const loadView = store => (read('tda.phone.view', store) === 'B' ? 'B' : 'A');
export const saveView = (v, store) => write('tda.phone.view', v === 'B' ? 'B' : 'A', store);

export const loadGfx = store => (GFX.includes(read('tda.phone.gfx', store)) ? read('tda.phone.gfx', store) : 'auto');
export const saveGfx = (v, store) => write('tda.phone.gfx', GFX.includes(v) ? v : 'auto', store);

// Slab uredjaj (za 'auto'): malo jezgara ili memorije, ili vrlo gust ekran sa malo jezgara. Grubo, ali bez merenja.
export function weakDevice(nav = typeof navigator === 'undefined' ? {} : navigator) {
  const cores = nav.hardwareConcurrency ?? 4,
    mem = nav.deviceMemory ?? 4;
  return cores <= 4 || mem <= 3;
}

// Podesavanja crtanja prikaza B za nivo grafike: razmera piksela (pikseli platna po CSS pikselu), konture, LOD
// horde, broj efekata. dpr = devicePixelRatio uredjaja.
export function gfxSettings(level, dpr = 1, weak = false) {
  const low = level === 'low' || (level === 'auto' && weak);
  return low
    ? { low: true, scale: Math.min(dpr, 1), outline: false, hordeLod: 'all', fx: 0.4, shadows: false }
    : { low: false, scale: Math.min(dpr, 1.75), outline: true, hordeLod: 'horde', fx: 1, shadows: true };
}
