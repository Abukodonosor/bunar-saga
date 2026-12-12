// Nadimci igraca (CISTO, bez importa: koristi ga i server.cjs preko require). Ista pravila na telefonu, domacinu i serveru.
// Dozvoljeno: slova (i č ć š ž đ), cifre, razmak i crtica; 2-16 znakova; bez HTML-a; prost filter ruznih reci.
export const NAME_MAX = 16;
export const NAME_MIN = 2;
// Prost filter (sr/en): poredi se tekst bez dijakritika, razmaka i crtica, sa ciframa kao slovima (1 -> i, 0 -> o).
const BAD = [
  'kurac',
  'picka',
  'pizda',
  'jebem',
  'jebo',
  'jebi',
  'govno',
  'sranje',
  'kurva',
  'peder',
  'debil',
  'kreten',
  'fuck',
  'shit',
  'bitch',
  'cunt',
  'dick',
  'asshole',
  'pussy',
  'nigger',
  'nigga',
  'whore',
  'slut',
];
const flat = s =>
  s
    .toLowerCase()
    .replace(/[čć]/g, 'c')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z')
    .replace(/đ/g, 'dj')
    .replace(/[0]/g, 'o')
    .replace(/[1!]/g, 'i')
    .replace(/[3]/g, 'e')
    .replace(/[4@]/g, 'a')
    .replace(/[5$]/g, 's')
    .replace(/[\s-]/g, '');
export const isRude = s => BAD.some(w => flat(String(s ?? '')).includes(w));

// Ociscen nadimak ('' ako ne ostane nista ili je ruzan).
export function cleanName(v) {
  const s = String(v ?? '')
    .normalize('NFC') // i18n-ok (id)
    .replace(/[^A-Za-z0-9ČĆŠŽĐčćšžđ -]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/-{2,}/g, '-')
    .trim()
    .slice(0, NAME_MAX)
    .trim();
  return isRude(s) ? '' : s;
}
// Nadimak za ulazak u lobi ili sobu: kao cleanName, ali kraci od 2 znaka ne vazi ('' = nema nadimka).
export const cleanNick = v => {
  const s = typeof v === 'string' ? cleanName(v.slice(0, 200)) : '';
  return s.length >= NAME_MIN ? s : '';
};
// Nadimak koji se ne ponavlja u sobi: zauzet dobija broj (Ana, Ana 2, Ana 3). taken = imena ostalih igraca.
export function freeNick(nick, taken) {
  if (!nick) return '';
  const used = new Set([...taken].map(n => String(n ?? '').toLowerCase()));
  if (!used.has(nick.toLowerCase())) return nick;
  for (let n = 2; ; n++) {
    const end = ` ${n}`,
      c = nick.slice(0, NAME_MAX - end.length).trim() + end;
    if (!used.has(c.toLowerCase())) return c;
  }
}

// Ime sobe na listi (Svet lobi): ista slova i isti filter, samo duze; '' = soba dobija podrazumevano ime.
export const ROOM_NAME_MAX = 24;
export function cleanRoomName(v) {
  const s = String(v ?? '')
    .slice(0, 200) // spoljni podatak: ne obradjuj ogroman tekst
    .normalize('NFC') // i18n-ok (id)
    .replace(/[^A-Za-z0-9ČĆŠŽĐčćšžđ -]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/-{2,}/g, '-')
    .trim()
    .slice(0, ROOM_NAME_MAX)
    .trim();
  return isRude(s) ? '' : s;
}
// PIN privatne sobe: 4-8 cifara, inace null (soba bez PIN-a)
export const cleanPin = v => (typeof v === 'string' && /^\d{4,8}$/.test(v) ? v : null);

// Server: poruka sa imenom je ispravna samo ako je vec ociscena (inace se odbacuje).
export const isValidName = v => typeof v === 'string' && v.length <= NAME_MAX && cleanName(v) === v;

// Isti nadimci u sobi dobijaju broj: Ana, Ana 2, Ana 3 (prazna mesta ostaju prazna: 'Igrac n' daje prikaz).
export function uniqueNames(names) {
  const seen = new Map();
  return names.map(n => {
    if (!n) return n;
    const k = n.toLowerCase(),
      c = (seen.get(k) ?? 0) + 1;
    seen.set(k, c);
    return c === 1 ? n : `${n.slice(0, NAME_MAX - 2).trim()} ${c}`;
  });
}
