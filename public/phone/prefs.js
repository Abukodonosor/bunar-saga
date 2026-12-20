// Podesavanja telefona koja se pamte (localStorage): palice ('tda.sticks'), prikaz A/B ('tda.phone.view') i
// grafika ('tda.gfx', isti kljuc kao veliki ekran, ENGINE.md 7.11). CISTO: skladiste se prosledjuje (testira se u node-u).
export const STICK_SIZES = Object.freeze({ s: 0.8, m: 1, l: 1.25 });
const STICK_DEFAULT = Object.freeze({ mode: 'floating', size: 'm', swap: false, aim: true });
// telefon podrazumevano bira sam (auto): krene od low/medium po uredjaju i menja nivo po vremenu frejma (cilj 30 fps)
export const GFX = Object.freeze(['auto', 'low', 'high']);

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

// zum prikaza B ('tda.zoom'): pamti se po uredjaju; granice zavise od mape, pa ih proverava zoom.js
export const loadZoom = store => {
  const v = Number(read('tda.zoom', store) ?? 1);
  return v > 0 && v < 10 ? v : 1;
};
export const saveZoom = (v, store) => write('tda.zoom', String(Math.round(v * 100) / 100), store);

const gfxOk = v => (GFX.includes(v) ? v : 'auto');
export const loadGfx = store => gfxOk(read('tda.gfx', store));
export const saveGfx = (v, store) => write('tda.gfx', gfxOk(v), store);

// izbor junaka ('tda.pick'): posle ponovnog ulaska telefon ga sam posalje domacinu
export const loadPick = store => {
  const v = read('tda.pick', store);
  return typeof v === 'string' && /^[A-Za-z0-9_.-]{1,32}$/.test(v) ? v : null;
};
export const savePick = (id, store) => write('tda.pick', String(id ?? ''), store);

// Slab uredjaj (za 'auto'): malo jezgara ili memorije, ili vrlo gust ekran sa malo jezgara. Grubo, ali bez merenja.
export function weakDevice(nav = typeof navigator === 'undefined' ? {} : navigator) {
  const cores = nav.hardwareConcurrency ?? 4,
    mem = nav.deviceMemory ?? 4;
  return cores <= 4 || mem <= 3;
}

// Podesavanja crtanja prikaza B za nivo grafike: razmera piksela (pikseli platna po CSS pikselu), konture, LOD
// horde, broj efekata. dpr = devicePixelRatio uredjaja.
// 'auto' bez merenja (pre prvih frejmova): slab uredjaj low, ostali medium. `render` = nivo renderera (render/three/look.js LEVELS).
export function gfxSettings(level, dpr = 1, weak = false) {
  const L = level === 'auto' ? (weak ? 'low' : 'medium') : level;
  if (L === 'low')
    return {
      low: true,
      scale: Math.min(dpr, 1),
      outline: false,
      hordeLod: 'all',
      fx: 0.4,
      shadows: false,
      render: 'low',
    };
  if (L === 'medium')
    return {
      low: false,
      scale: Math.min(dpr, 1.25),
      outline: true,
      hordeLod: 'all',
      fx: 0.7,
      shadows: false,
      render: 'low',
    };
  return {
    low: false,
    scale: Math.min(dpr, 1.75),
    outline: true,
    hordeLod: 'horde',
    fx: 1,
    shadows: true,
    render: 'high',
  };
}
