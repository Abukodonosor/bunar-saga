// Strana sveta ulaza u odnosu na sredinu mape (sever = manje z, kao na mini-mapi) i tekst najave sledece kapije
// („Talas 3: otvara se SEVERNA kapija za 20 s"). CISTO: koriste ga simulacija, veliki ekran i telefon.

const SHORT = {
  sr: ['S', 'SI', 'I', 'JI', 'J', 'JZ', 'Z', 'SZ'],
  en: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
};
const NAME = {
  sr: ['SEVERNA', 'SEVEROISTOČNA', 'ISTOČNA', 'JUGOISTOČNA', 'JUŽNA', 'JUGOZAPADNA', 'ZAPADNA', 'SEVEROZAPADNA'],
  en: ['NORTH', 'NORTH-EAST', 'EAST', 'SOUTH-EAST', 'SOUTH', 'SOUTH-WEST', 'WEST', 'NORTH-WEST'],
};

// 0 sever, 1 severoistok, ... 7 severozapad (osam strana po 45 stepeni)
export function sideOf(x, z, cx, cz) {
  const a = Math.atan2(x - cx, cz - z); // 0 = sever (gore), raste u smeru kazaljke
  return ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
}
export const sideShort = (i, lang = 'sr') => (SHORT[lang] ?? SHORT.sr)[i] ?? '';
export const sideName = (i, lang = 'sr') => (NAME[lang] ?? NAME.sr)[i] ?? '';

// Najava: n = talas, sides = strane ulaza koji se otvaraju, t = sekundi do otvaranja (null = posle tekuceg talasa)
export function gateText(lang, n, sides, t = null) {
  const names = [...new Set(sides)].map(i => sideName(i, lang));
  const list =
    names.length > 1
      ? `${names.slice(0, -1).join(', ')} ${lang === 'en' ? 'and' : 'i'} ${names.at(-1)}`
      : (names[0] ?? '');
  const many = names.length > 1;
  if (lang === 'en') {
    const what = `${list} ${many ? 'gates open' : 'gate opens'}`;
    return t === null ? `Wave ${n}: the ${what}` : `Wave ${n}: the ${what} in ${Math.ceil(t)} s`;
  }
  const what = `otvara${many ? 'ju' : ''} se ${list} ${many ? 'kapije' : 'kapija'}`;
  return t === null ? `Talas ${n}: ${what}` : `Talas ${n}: ${what} za ${Math.ceil(t)} s`;
}
