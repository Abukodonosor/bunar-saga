// Nadimak igraca, zajednicki za pocetnu stranu, telefon i veliki ekran: pamti se u browseru ('tda.nick'), uvek ociscen.
import { cleanNick } from '../logic/names.js';
const KEY = 'tda.nick';
// Tekst koji je browser sam upisivao u polje dok je imalo autocomplete="nickname" (do 2026-12-12): ne vazi kao nadimak.
const JUNK = 'nova-igra';

export function loadNick(store = globalThis.localStorage) {
  try {
    const n = cleanNick(store?.getItem(KEY) ?? '');
    if (n.toLowerCase() !== JUNK) return n;
    store.removeItem(KEY);
    return '';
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

// Polje za nadimak (pocetna, telefon, veliki ekran): cuva se samo ono sto je igrac otkucao. Browser ume sam da popuni
// polje zapamcenim tekstom (Chrome ga sinhronizuje izmedju uredjaja), pa se automatsko popunjavanje vraca na staro:
// ono stize kao „pravi" input dogadjaj bez inputType, a kucanje, lepljenje i glasovni unos ga uvek imaju.
export const isAutofill = e => e.isTrusted === true && !e.inputType;
export function nickField(input) {
  input.setAttribute('autocomplete', 'off');
  let typed = (input.value = loadNick());
  input.addEventListener(
    'input',
    e => {
      if (isAutofill(e)) {
        input.value = typed;
        e.stopImmediatePropagation();
      } else typed = input.value;
    },
    { capture: true },
  );
  return input;
}
