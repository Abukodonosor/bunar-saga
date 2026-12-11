// Pojacani talasi visih tezina: dodatne cete (rotiraju kroz spisak moda), elitna cudovista, jaci super-creep i horde
// sa strane koje idu pravo na kapije i bunar. Koliko je sta jako kaze tezina (s.level.surge, content/levels), a od
// cega se cete sastoje kaze mod (mode.surge). Tezina bez `surge` (prva) ne prolazi kroz ovaj fajl, pa je talas
// tacno onaj iz moda, sa istim redom slucajnih brojeva.

const spec = s => s.mode.surge || {};
export const surgeOf = s => s.level?.surge || null;
// Velicina dodatnih grupa u ovom modu: `size` moda, a sam igrac (koji i brani i napada) dobija `solo` deo.
export const surgeSize = s => (spec(s).size ?? 1) * (s.heroes.length < 2 ? (spec(s).solo ?? 1) : 1);

// Cete koje su na redu u talasu w: svaka staza dobija drugu, pa se sastav menja i po talasima i po stazama.
export function squadFor(s, w, lane = 0) {
  const list = (spec(s).squads || []).filter(q => w >= (q.from ?? 0));
  return list.length ? list[(w + lane) % list.length] : null;
}

// Gornja granica zivih cudovista za dodatne grupe (performanse): puna bojna mapa ne dobija jos jednu hordu.
export function roomLeft(s) {
  let n = 0;
  for (const e of s.enemies) if (!e.dead) n++;
  return Math.max(0, (spec(s).cap ?? 350) - n);
}

// Svako k-to cudoviste je elitno (k iz tezine); brojac umesto kocke, da ih u svakom talasu bude koliko treba.
export function nextChampion(s) {
  const c = (surgeOf(s)?.champion || 0) * (s.heroes.length < 2 ? (spec(s).solo ?? 1) : 1);
  if (!c) return false;
  s.champAcc = (s.champAcc || 0) + c;
  if (s.champAcc < 1) return false;
  s.champAcc -= 1;
  return true;
}

// Mnozioci elitnog cudovista (podatak moda), preko vec izracunatog rasta talasa.
export function championScale(s, sc) {
  const m = spec(s).champion || {};
  const out = { ...sc };
  for (const k of ['hp', 'dmg', 'gold', 'xp']) out[k] = (sc[k] ?? 1) * (m[k] ?? 1);
  return out;
}

// Talasi koji se dodatno jacaju kako partija odmice (mod sa kulama: kule rastu brze od talasa): `ramp` = talas od kog
// su dodatne cete pune velicine, `late` = koliko zivota vise po talasu na tezini sa cetom velicine 1.
export const ramp = (s, n) => Math.min(1, n / (spec(s).ramp ?? 1));
export const lateHp = (s, w) => 1 + (spec(s).late ?? 0) * (surgeOf(s)?.squad ?? 0) * w;

export const superEvery = (s, every) => Math.min(every, surgeOf(s)?.superEvery ?? every);

// Horda sa strane u talasu w: zatvorene staze sa kojih krece (redom, svaki put druge), ili [] kad nije na redu.
export function flankLanes(s, w) {
  const S = surgeOf(s);
  if (!S?.flankEvery || (w + 1) % S.flankEvery !== 0) return [];
  const open = new Set(s.dir.lanes.map(L => L.lane.id));
  const closed = s.map.lanes.filter(l => !open.has(l.id)).sort((a, b) => a.order - b.order);
  // sve staze su otvorene (8 igraca): druga horda dolazi istim stazama
  const from = closed.length ? closed : s.dir.lanes.map(L => L.lane);
  const start = Math.floor((w + 1) / S.flankEvery) - 1;
  return Array.from({ length: Math.min(S.flankLanes, from.length) }, (_, i) => from[(start + i) % from.length]);
}
