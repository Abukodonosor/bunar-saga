// Nadimak igraca, zajednicki za pocetnu stranu, telefon i veliki ekran: pamti se u browseru ('tda.nick'), uvek ociscen.
import { cleanNick } from '../logic/names.js';
const KEY = 'tda.nick';

export function loadNick(store = globalThis.localStorage) {
  try {
    return cleanNick(store?.getItem(KEY) ?? '');
  } catch {
    return '';
  }
}
// vraca ociscen nadimak ('' = ne valja, nista nije upisano)
export function saveNick(v, store = globalThis.localStorage) {
  const n = cleanNick(v);
  if (!n) return '';
  try {
    store?.setItem(KEY, n);
  } catch {
    // pamcenje nije obavezno
  }
  return n;
}
