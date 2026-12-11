// Prevod telefona za hero siege: sopstveni recnici (engine/input/lang-*.js + lang-extra.js), a izbor jezika deli sa
// ostatkom igre (logic/i18n.js pamti 'tda.lang'), pa telefon i veliki ekran govore istim jezikom posle jednog prebacivanja.
import { getLang, setLang, onLang, LANGS } from '../logic/i18n.js';
import sr from '../engine/input/lang-sr.js';
import en from '../engine/input/lang-en.js';
import { extraSr, extraEn } from './lang-extra.js';

export const PHONE_DICTS = { sr: { ...extraSr, ...sr }, en: { ...extraEn, ...en } };
const fill = (s, p) => String(s).replace(/\{(\w+)\}/g, (m, k) => (p[k] === undefined ? m : String(p[k])));
export const tr = (key, params = {}) =>
  fill(PHONE_DICTS[getLang()]?.[key] ?? PHONE_DICTS.sr[key] ?? key, params).trim();
export const toggleLang = () => setLang(LANGS[(LANGS.indexOf(getLang()) + 1) % LANGS.length]);
export { getLang, setLang, onLang, LANGS };
