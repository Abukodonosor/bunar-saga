// Prevod telefona za hero siege: sopstveni recnici (engine/input/lang-*.js), a izbor jezika deli sa ostatkom igre
// (logic/i18n.js pamti 'tda.lang'), pa telefon i veliki ekran govore istim jezikom posle jednog prebacivanja.
import { getLang, setLang, onLang, LANGS } from '../logic/i18n.js';
import sr from '../engine/input/lang-sr.js';
import en from '../engine/input/lang-en.js';

export const PHONE_DICTS = { sr, en };
const fill = (s, p) => String(s).replace(/\{(\w+)\}/g, (m, k) => (p[k] === undefined ? m : String(p[k])));
export const tr = (key, params = {}) => fill(PHONE_DICTS[getLang()]?.[key] ?? sr[key] ?? key, params);
export const toggleLang = () => setLang(LANGS[(LANGS.indexOf(getLang()) + 1) % LANGS.length]);
export { getLang, onLang };
