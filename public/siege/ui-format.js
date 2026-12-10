// Ciste pomocne funkcije HUD-a velikog ekrana (bez DOM-a, testiraju se u node-u): imena, brojevi, vreme, redosled
// junaka, hladjenja i oblik prodavnice iz pogleda simulacije.

export const DIFFICULTIES = ['easy', 'normal', 'hard', 'extreme'];

export const clamp01 = v => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
export const pct = (v, max) => Math.round(100 * clamp01(max > 0 ? v / max : 0));

// sekunde -> "m:ss" (sat se ne prikazuje; partija je kraca)
export function clock(t) {
  const s = Math.max(0, Math.floor(Number(t) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// 950 -> "950", 1234 -> "1.2k", 25300 -> "25k": brojevi koji se citaju sa kauca
export function compact(n) {
  const v = Math.max(0, Math.round(Number(n) || 0));
  if (v < 1000) return String(v);
  if (v < 10000) return `${(Math.floor(v / 100) / 10).toFixed(1).replace(/\.0$/, '')}k`;
  if (v < 1e6) return `${Math.floor(v / 1000)}k`;
  return `${(Math.floor(v / 1e5) / 10).toFixed(1).replace(/\.0$/, '')}M`;
}

// Ime igraca i ime junaka bez dupliranja ("Perun · Perun"): bez nadimka (ili kad je nadimak isto sto i junak)
// prikazuje se samo junak.
export function displayNames(nick, heroName) {
  const n = String(nick ?? '').trim(),
    h = String(heroName ?? '').trim();
  if (!n || n.toLocaleLowerCase() === h.toLocaleLowerCase()) return { main: h || n, sub: '' };
  return { main: n, sub: h };
}

// melee | ranged: polje `class` iz sadrzaja (ENGINE.md 7.9), inace iz vrste napada
export const heroClass = def => def?.class ?? (def?.attack?.kind === 'melee' ? 'melee' : 'ranged');

// Spisak za lobi: gotovi junaci prvi, nacrti (draft) posle, a unutar grupe redosled iz sadrzaja.
export const rosterOrder = heroes => [...heroes.filter(h => !h.draft), ...heroes.filter(h => h.draft)];

// Hladjenje: deo kruga koji je jos "taman" (1 = tek bacena, 0 = spremna) i tekst sa brojem sekundi.
export const cdFrac = (cd, cdMax) => (cd > 0 && cdMax > 0 ? clamp01(cd / cdMax) : 0);
export const cdText = cd => (!(cd > 0) ? '' : cd >= 10 ? String(Math.ceil(cd)) : (Math.ceil(cd * 10) / 10).toFixed(1));

// Kratka oznaka magije za ikonicu: prva slova prve dve reci ("Udar groma" -> "UG", "Oluja" -> "OL").
export function abilityMark(name) {
  const words = String(name ?? '')
    .split(/[\s-]+/)
    .filter(w => /\p{L}/u.test(w));
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toLocaleUpperCase();
  return (words[0][0] + words[1][0]).toLocaleUpperCase();
}

// Boja ikonice po oznakama magije (prva poznata pobedjuje), da se magije razlikuju i bez slike.
const TONES = [
  ['lightning', 'storm'],
  ['thunder', 'storm'],
  ['fire', 'fire'],
  ['nature', 'nature'],
  ['wind', 'wind'],
  ['light', 'light'],
  ['ice', 'ice'],
  ['dark', 'dark'],
  ['trick', 'dark'],
  ['heavy', 'steel'],
];
export function abilityTone(tags = []) {
  for (const [tag, tone] of TONES) if (tags.includes(tag)) return tone;
  return 'steel';
}

// Prodavnice iz pogleda: nov oblik `shops: [...]` (ENGINE.md 7.1) ili stari `shop: { inReach, items }`.
export function shopsOf(view) {
  if (!view) return [];
  if (Array.isArray(view.shops))
    return view.shops.map(s => ({
      id: s.id,
      kind: s.kind,
      name: s.name ?? '',
      near: s.near !== false,
      items: (s.items ?? []).map(it => ({ ...it, book: it.book ?? it.kind === 'book' })),
    }));
  if (view.shop)
    return [
      {
        id: null,
        kind: 'shop',
        name: '',
        near: !!view.shop.inReach,
        items: (view.shop.items ?? []).map(it => ({ ...it, book: it.kind === 'book' })),
      },
    ];
  return [];
}

// Mesta u torbi za brza dugmad: `quick` iz pogleda (7.2), inace sva upotrebljiva mesta.
export function quickSlots(view) {
  if (!view) return [];
  if (Array.isArray(view.quick)) return view.quick.slice(0, 2);
  return (view.inventory ?? [])
    .map((it, i) => (it?.usable ? i : -1))
    .filter(i => i >= 0)
    .slice(0, 2);
}

// Sledeci element liste (kruzno), npr. tezina na pritisak tastera.
export const cycle = (list, v, dir = 1) => list[(list.indexOf(v) + dir + list.length) % list.length];
