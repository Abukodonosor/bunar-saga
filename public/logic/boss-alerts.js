// Natpisi mehanika bosova (engine/sim/boss-mech.js): kljuc iz podataka -> kratak tekst, isti na velikom ekranu i
// telefonu. Oblik (krug, kugla, marker) se vidi i bez boje; natpis kaze sta treba uraditi. CISTO.
const TEXT = {
  sr: {
    move: 'POMERI SE!',
    spread: 'RAŠIRITE SE!',
    stack: 'SKUPITE SE uz označenog!',
    'orb-blue': 'PLAVE OČI: uzmi plavu kuglu!',
    'orb-red': 'CRVENE OČI: uzmi crvenu kuglu!',
    safe: 'STANI U SVETLI KRUG!',
  },
  en: {
    move: 'MOVE!',
    spread: 'SPREAD OUT!',
    stack: 'STACK on the marked hero!',
    'orb-blue': 'BLUE EYES: grab a blue orb!',
    'orb-red': 'RED EYES: grab a red orb!',
    safe: 'STAND IN A LIGHT CIRCLE!',
  },
};
export const alertText = (key, lang = 'sr') => (TEXT[lang] ?? TEXT.sr)[key] ?? TEXT.sr[key] ?? String(key ?? '');
// izgled markera (veliki ekran: fx.js, telefon: draw-snap.js); ring = isprekidan ili pun okvir
export const MECH_LOOK = {
  'tg-spread': { color: '#ff4a3a', fill: 0.12, edge: 'ring' },
  'tg-stack': { color: '#ffd34e', fill: 0.22, edge: 'ring' },
  'orb-blue': { color: '#4aa8ff', color2: '#cfe9ff', fill: 0.55, edge: 'dash', light: { i: 2, r: 4 } },
  'orb-red': { color: '#ff4a4a', color2: '#ffd0d0', fill: 0.55, edge: 'dash', light: { i: 2, r: 4 } },
  safe: { color: '#7fe08a', color2: '#e0ffe4', fill: 0.28, edge: 'ring' },
};
