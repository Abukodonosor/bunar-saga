// Ciste odluke ekrana izbora junaka (vrteska): redosled po druzinama, krug indeksa, prevlacenje (menja junaka ili
// okrece model) i trake vrednosti 0..1. Bez DOM-a; testira se u node-u (test/phone-pick.test.js).
import { PICK_GROUPS } from '../engine/net/protocol.js';

// krug: posle poslednjeg ide prvi, pre prvog poslednji
export const wrapIndex = (i, n) => (n > 0 ? (((Math.trunc(i) || 0) % n) + n) % n : 0);

// junaci po druzinama (redom PICK_GROUPS, nepoznata na kraj), unutar druzine redom kako ih salje domacin
export function orderHeroes(heroes) {
  const rank = h => {
    const g = PICK_GROUPS.indexOf(h.group);
    return g < 0 ? PICK_GROUPS.length : g;
  };
  return (heroes ?? [])
    .map((h, i) => [h, i])
    .sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1])
    .map(([h]) => h);
}

// uzastopne druzine u (vec poredjanom) spisku: [{ group, from, n }] za naslove trake portreta
export function groupRuns(list) {
  const out = [];
  (list ?? []).forEach((h, i) => {
    const g = h.group ?? null;
    if (out.length && out.at(-1).group === g) out.at(-1).n++;
    else out.push({ group: g, from: i, n: 1 });
  });
  return out;
}

// Prevlacenje preko 3D junaka. Dok prst vuce, model se okrece; pri pustanju odlucuje: brz potez (flick) ili dug
// potez preko dela sirine = drugi junak, inace ostaje okretanje. Uspravni potez nije promena (lista se ne pomera).
export const SWIPE = Object.freeze({
  slop: 10, // px pre nego sto se potez racuna kao povlacenje (dodir ostaje dodir)
  far: 0.38, // deo sirine pozornice: toliki potez uvek menja junaka
  flick: 0.45, // px/ms: brz potez menja junaka i kad je kratak
  minFlick: 36, // px: najkraci brz potez
  ratio: 1.4, // vodoravno mora biti toliko puta vece od uspravnog
});

// 'x' | 'y' | null (jos nije odluceno)
export function gestureAxis(dx, dy, slop = SWIPE.slop) {
  if (Math.hypot(dx, dy) < slop) return null;
  return Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
}

// +1 = sledeci (prst ide ulevo), -1 = prethodni, 0 = nije promena (okretanje ili dodir)
export function swipeStep({ dx = 0, dy = 0, ms = 1, width = 360 } = {}, o = SWIPE) {
  const ax = Math.abs(dx);
  if (ax < o.slop || ax < Math.abs(dy) * o.ratio) return 0;
  const fast = ax >= o.minFlick && ax / Math.max(1, ms) >= o.flick;
  if (!fast && ax < width * o.far) return 0;
  return dx < 0 ? 1 : -1;
}

// trake vrednosti: kljuc, odakle se cita (heroInfo.stats) i kljuc teksta
export const STAT_BARS = Object.freeze([
  ['hp', 'pick.stat.hp'],
  ['dps', 'pick.stat.dps'],
  ['range', 'pick.stat.range'],
  ['speed', 'pick.stat.speed'],
  ['diff', 'pick.stat.diff'],
]);
const DIFF_MAX = 3;

// najmanja i najveca vrednost svakog kljuca medju junacima koji imaju vrednosti
export function statRanges(infos) {
  const out = {};
  for (const [k] of STAT_BARS) {
    const vs = (infos ?? []).map(i => i?.stats?.[k]).filter(v => typeof v === 'number' && Number.isFinite(v));
    out[k] = vs.length ? [Math.min(...vs), Math.max(...vs)] : [0, 0];
  }
  return out;
}

// vrednost -> 0..1 u odnosu na ostale junake; najslabiji i dalje ima vidljivu traku (FLOOR), svi isti = pola
const FLOOR = 0.15;
export function statFrac(v, [lo, hi]) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  if (hi <= lo) return 0.5;
  const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return Math.round((FLOOR + (1 - FLOOR) * t) * 1000) / 1000;
}

// [{ key, label, frac, value }] za jednog junaka; tezina je apsolutna (1..3 od 3), ostalo relativno;
// bez vrednosti (stari domacin) -> []
export function statBars(stats, ranges) {
  if (!stats) return [];
  return STAT_BARS.map(([key, label]) => ({
    key,
    label,
    value: stats[key],
    frac:
      key === 'diff' ? Math.min(1, Math.max(0, stats.diff / DIFF_MAX)) : statFrac(stats[key], ranges?.[key] ?? [0, 0]),
  }));
}
