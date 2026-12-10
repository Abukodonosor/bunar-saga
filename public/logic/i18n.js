// Prevod (srpski latinica / engleski). CISTO jezgro: t('kljuc', { param }) -> recnik trenutnog jezika -> srpski ->
// sam kljuc. Jezik: localStorage 'tda.lang', inace po jeziku browsera (sr/hr/bs/sh/me -> sr, ostalo -> en).
import sr from './lang/sr.js';
import en from './lang/en.js';

export const LANGS = ['sr', 'en'];
export const DICTS = { sr, en };
const KEY = 'tda.lang';

export const detectLang = nav =>
  ['sr', 'hr', 'bs', 'sh', 'me'].includes(
    String(nav ?? '')
      .toLowerCase()
      .slice(0, 2),
  )
    ? 'sr'
    : 'en';

function initial() {
  if (!globalThis.document) return 'sr';
  try {
    const v = localStorage.getItem(KEY);
    if (LANGS.includes(v)) return v;
  } catch {
    /* bez pamcenja */
  }
  return detectLang(globalThis.navigator?.language);
}
let current = initial();
const listeners = new Set();
export const getLang = () => current;
export function setLang(l) {
  if (!LANGS.includes(l) || l === current) return;
  current = l;
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* bez pamcenja */
  }
  listeners.forEach(f => f(l));
}
export const onLang = f => (listeners.add(f), () => listeners.delete(f));

const fill = (s, p) => String(s).replace(/\{(\w+)\}/g, (m, k) => (p[k] === undefined ? m : String(p[k])));
export const t = (key, params = {}) => fill(DICTS[current][key] ?? DICTS.sr[key] ?? key, params);

// HTML elementi sa data-i18n="kljuc" dobijaju prevod (poziva se posle promene jezika).
export function applyDom(root = globalThis.document) {
  root?.querySelectorAll('[data-i18n]').forEach(el => (el.textContent = t(el.dataset.i18n)));
}
