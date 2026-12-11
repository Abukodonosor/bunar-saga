// Stanje opsade -> jacina borbe za muziku (0..1) i tema koja treba da svira. CISTO: cita samo polja stanja
// (s.heroes, s.enemies, s.well, s.area, s.over, s.dir.phase, s.mode.phases), nista ne menja.
//
// Jacina = mesavina (svaki deo zasicen eksponencijalno, pa hiljadu protivnika nije 30 puta glasnije od trideset):
//   12%  koliko ih je uopste na polju (u aktivnoj oblasti)
//   45%  koliko ih je blizu zivih junaka (NEAR), bos se racuna kao sest
//   25%  koliko ih je oko bunara (WELL_R)
//   10%  koliko je bunar ostecen
//   10%  koliko je junaka palo
//   +30% dok je bos ziv
export const NEAR = 9;
export const WELL_R = 10;
const BOSS_W = 6;

const sat = (x, k) => 1 - Math.exp(-x / k);
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

export function combatIntensity(s) {
  if (!s || s.over) return 0;
  const area = s.area ?? 'main',
    all = (s.heroes || []).filter(h => (h.area ?? area) === area),
    heroes = all.filter(h => !h.dead),
    well = area === 'main' ? s.well : null;
  let total = 0,
    near = 0,
    atWell = 0,
    boss = false;
  for (const e of s.enemies || []) {
    if (!e || e.dead || (e.area ?? 'main') !== area) continue;
    const w = e.boss ? BOSS_W : 1;
    total++;
    if (e.boss) boss = true;
    for (const h of heroes)
      if (d2(e, h) < NEAR * NEAR) {
        near += w;
        break;
      }
    if (well && d2(e, well) < WELL_R * WELL_R) atWell += w;
  }
  const hpLoss = well && well.maxHp > 0 ? Math.max(0, 1 - well.hp / well.maxHp) : 0,
    fallen = all.length ? (all.length - heroes.length) / all.length : 0;
  const i =
    0.12 * sat(total, 30) +
    0.45 * sat(near, 10) +
    0.25 * sat(atWell, 6) +
    0.1 * hpLoss +
    0.1 * fallen +
    (boss ? 0.3 : 0);
  return Math.max(0, Math.min(1, i));
}

const bossAlive = s => (s.enemies || []).some(e => e && e.boss && !e.dead && (e.area ?? 'main') === (s.area ?? 'main'));
// faze u kojima se tek gradi i farma: mirnija tema; sve ostalo (kule, finale, arene, opstanak, lov...) je napad
const CALM = new Set(['lanes', 'farm']);

// Koja tema svira: predvorje bez partije, pobeda/poraz na kraju, bos dok je ziv, inace po vrsti faze.
export function musicThemeFor(s) {
  if (!s) return 'lobby';
  if (s.over) return s.over === 'won' ? 'pobeda' : 'poraz';
  if (bossAlive(s)) return 'boss';
  const kind = s.mode?.phases?.[s.dir?.phase]?.kind;
  // TD: dok se gradi izmedju talasa svira mirnija tema
  if (s.td?.state === 'build') return 'staze';
  return !kind || CALM.has(kind) ? 'staze' : 'napad';
}
