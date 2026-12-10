// Izgled magija (VFX) kao podatak. Jedan fajl po junaku (`<heroId>.js`), kljuc je id magije; junak bez zapisa
// (ili magija bez zapisa) dobija OPSTI izgled po oznaci (tag) i vrsti efekata, pa i novi junaci odmah izgledaju dobro.
//
// Zapis junaka:
//   { hero, color, slash?, abilities: { [abilityId]: Spec }, zones?: { [zoneKind]: ZoneLook },
//     booms?: { [zoneKind]: Step[] }, transform?: Step[] }
// Spec = { style?, steps: Step[] } ili samo Step[]. `style` je ime iz STYLES (boje za korake bez boje).
// Step = { fx, at?, delay?, ...parametri }:
//   at: 'caster' (gde je bacac bio) | 'self' (bacac i dok se krece) | 'point' (tacka cilja) | 'target' (meta) |
//       'end' (kraj linije) | 'mid' (sredina linije). Podrazumevano: tacka za point/enemy magije, bacac za self.
//   delay: sekunde posle bacanja. r: poluprecnik (broj) ili rk: deo poluprecnika magije (1 = ceo krug magije).
//   color/color2: '#rrggbb' ili niz boja (cestice biraju nasumicno); izostavljeno = boja stila.
// Vrste koraka (fx):
//   bolt    munja sa neba: { w, h, branches, count, spread, dur }
//   arc     munja od bacaca do tacke: { w, dur }
//   shock   talas po tlu koji se siri: { r|rk, w, dur, dust }
//   decal   mrlja/prsten na tlu: { kind: 'disc'|'ring'|'scorch'|'dash', r|rk, dur, add }
//   crack   pukotine iz centra: { n, r|rk, dur }
//   burst   cestice: { n, mesh, speed, up, size, life, gravity, drag, add, stretch, spread, y, along }
//   emit    cestice tokom vremena: { dur, rate, rain?, ...kao burst }
//   column  stub svetla: { r, h, dur }
//   halo    prsten koji se dize: { r, h, dur, n }
//   spikes  siljci/koren iz zemlje: { n, r|rk, mesh, h, dur, ring }
//   swirl   cestice koje kruze i dizu se: { n, r|rk, mesh, size, dur, rise, spin }
//   beam    snop od bacaca u smeru nisana: { len|'line', w, dur, solid, tip }
//   slash   zamah oruzja u luku: { r|rk, arc (stepeni), dur, turns, h }
//   dome    mehur stita: { r, dur }
//   lob     telo koje leti u luku do tacke: { dur, size, mesh, h }
//   light   tackasto svetlo: { i (jacina), r (domet), dur, y, flicker }
//   flash   bljesak ekrana: { a } (ogranicen; iskljucen u "manje efekata")
//   dim     zatamni scenu pa vrati (ultimate): { to, dur }
//   shake   drmanje kamere: { amp, dur }
//   sfx     zvuk: { name }
// ZoneLook = { color, color2, fill, edge: 'dash'|'ring', spin, emit: { rate, ...burst }, light: { i, r, flicker },
//              every: { t, steps } (koraci na nasumicnoj tacki zone svakih t sekundi) }
import marko from './marko.js';
import biberce from './biberce.js';
import perun from './perun.js';
import vesna from './vesna.js';
import tesla from './tesla.js';
import mravojed from './mravojed.js';

export const HERO_VFX = Object.fromEntries([marko, biberce, perun, vesna, tesla, mravojed].map(v => [v.hero, v]));

// Stilovi po oznaci magije: boje, cestice i zvuk opsteg izgleda.
export const STYLES = {
  lightning: { color: '#9fdcff', color2: '#ffffff', mesh: 'box', sfx: 'zap', bolt: true },
  nature: { color: '#7fd35a', color2: '#ffb3d1', mesh: 'oct', sfx: 'roots', spikes: '#6b4528' },
  fire: { color: '#ff8a2a', color2: '#ffd24a', mesh: 'oct', sfx: 'boom', scorch: true },
  physical: { color: '#f3e2b8', color2: '#b8a080', mesh: 'box', sfx: 'slam', dust: true },
  dark: { color: '#a05fe0', color2: '#3a2050', mesh: 'oct', sfx: 'puff' },
  light: { color: '#fff1a8', color2: '#ffffff', mesh: 'star', sfx: 'chime' },
  ice: { color: '#bfefff', color2: '#ffffff', mesh: 'oct', sfx: 'frost' },
  water: { color: '#5cb8ff', color2: '#d8f6ff', mesh: 'ball', sfx: 'splash' },
  wind: { color: '#d8f4ec', color2: '#9fd8c8', mesh: 'box', sfx: 'whoosh' },
  earth: { color: '#b08a5a', color2: '#7c776e', mesh: 'box', sfx: 'slam', dust: true, spikes: '#8a7458' },
  thread: { color: '#d8ccff', color2: '#ffffff', mesh: 'box', sfx: 'chime' },
};
// oznake sadrzaja -> stil (prva koja se poklopi)
const TAG_STYLE = {
  lightning: 'lightning',
  thunder: 'lightning',
  electric: 'lightning',
  nature: 'nature',
  plant: 'nature',
  poison: 'nature',
  fire: 'fire',
  burn: 'fire',
  sun: 'light',
  light: 'light',
  holy: 'light',
  dark: 'dark',
  curse: 'dark',
  trick: 'dark',
  shadow: 'dark',
  ice: 'ice',
  frost: 'ice',
  cold: 'ice',
  water: 'water',
  rain: 'water',
  wind: 'wind',
  air: 'wind',
  storm: 'wind',
  earth: 'earth',
  stone: 'earth',
  heavy: 'physical',
  physical: 'physical',
  thread: 'thread',
  fate: 'thread',
};

export function styleOf(ab) {
  for (const t of ab?.tags ?? []) if (TAG_STYLE[t]) return TAG_STYLE[t];
  const types = (ab?.effects ?? []).map(e => e.type);
  if (types.includes('heal') || types.includes('shield')) return 'light';
  return 'physical';
}

// Projektili (osnovni napadi i kule): boja jezgra, sjaj, rep i svetlo.
export const PROJECTILES = {
  munja: { color: '#bfe9ff', core: '#ffffff', size: 0.26, trail: 7, spark: 14, light: 2.2, mesh: 'oct', zig: true },
  iskra: { color: '#ffe08a', core: '#ffffff', size: 0.22, trail: 6, spark: 10, light: 1.6, mesh: 'oct', zig: true },
  latica: { color: '#ffb3d1', core: '#fff0f6', size: 0.24, trail: 6, spark: 6, light: 0.8, mesh: 'star', spin: 9 },
  strela: { color: '#e8d6a8', core: '#fff8e0', size: 0.16, trail: 5, spark: 0, light: 0, mesh: 'box', streak: true },
  kost: { color: '#efe6d0', core: '#ffffff', size: 0.2, trail: 4, spark: 0, light: 0, mesh: 'box', spin: 12 },
  kap: { color: '#4aa3df', core: '#d8f6ff', size: 0.22, trail: 6, spark: 4, light: 0.8, mesh: 'ball' },
  kletva: { color: '#9b5fd0', core: '#e0c0ff', size: 0.26, trail: 7, spark: 8, light: 1.2, mesh: 'oct' },
  led: { color: '#cfefff', core: '#ffffff', size: 0.24, trail: 6, spark: 6, light: 1.0, mesh: 'oct' },
  kugla: { color: '#c060ff', core: '#f0d0ff', size: 0.24, trail: 6, spark: 4, light: 0.9, mesh: 'ball' },
};
Object.assign(PROJECTILES, {
  stena: {
    color: '#8a8478',
    core: '#b8b0a0',
    size: 0.42,
    trail: 4,
    spark: 3,
    light: 0,
    mesh: 'box',
    spin: 5,
    solid: true,
  },
  sunce: { color: '#ffb02a', core: '#fff4c0', size: 0.3, trail: 8, spark: 14, light: 2.4, mesh: 'ball' },
  svetlost: { color: '#fff1a8', core: '#ffffff', size: 0.28, trail: 8, spark: 10, light: 2, mesh: 'star', spin: 8 },
  vetar: { color: '#cfeee6', core: '#ffffff', size: 0.2, trail: 8, spark: 4, light: 0, mesh: 'box', streak: true },
  nit: { color: '#d8ccff', core: '#ffffff', size: 0.14, trail: 9, spark: 3, light: 0.6, mesh: 'box', streak: true },
  baklja: { color: '#ff7a1a', core: '#ffd24a', size: 0.3, trail: 8, spark: 18, light: 2.4, mesh: 'oct', spin: 10 },
});
export const PROJECTILE_DEFAULT = PROJECTILES.kugla;

// Projektili magija (skillshot, efekat `missile`) bez zapisa: jezgro u boji stila, rep, svetlo.
export function missileDefault(style) {
  const st = STYLES[style] ?? STYLES.physical;
  return {
    color: st.color,
    core: st.color2,
    size: 0.4,
    trail: 9,
    spark: 16,
    light: style === 'physical' || style === 'earth' ? 0.6 : 2.2,
    mesh: st.mesh === 'box' ? 'oct' : st.mesh,
    zig: style === 'lightning',
  };
}

// Zidovi (efekat `wall`) bez zapisa: blokovi duz zida po stilu (kamen, trnje, svetlo, vetar...).
export function wallDefault(style) {
  const st = STYLES[style] ?? STYLES.physical;
  if (style === 'nature') return { mesh: 'cone', color: ['#6b4528', '#4f7a2a', '#5a3a20'], h: 1.3, glow: 0 };
  if (style === 'earth' || style === 'physical')
    return { mesh: 'box', color: ['#6a6660', '#7c776e', '#5a564f'], h: 1.2, glow: 0 };
  if (style === 'ice') return { mesh: 'oct', color: ['#bfefff', '#9fd8f0'], h: 1.5, glow: 0.4, alpha: 0.8 };
  return { mesh: 'box', color: [st.color, st.color2], h: 1.6, glow: 1, alpha: 0.4, add: true };
}

// Zone bez zapisa: izgled po stilu magije koja ih je napravila.
export function zoneDefault(style) {
  const st = STYLES[style] ?? STYLES.physical;
  return {
    color: st.color,
    color2: st.color2,
    fill: 0.16,
    edge: 'dash',
    spin: 0.25,
    emit: { rate: 10, mesh: st.mesh, size: 0.12, life: 0.9, up: 1.4, add: style !== 'physical' && style !== 'earth' },
    light: {
      i: style === 'physical' || style === 'earth' ? 0 : 1.1,
      r: 5,
      flicker: style === 'lightning' ? 0.5 : 0.15,
    },
    every: st.bolt ? { t: 0.5, steps: [{ fx: 'bolt', w: 0.12, h: 6, dur: 0.18, branches: 1 }] } : null,
  };
}

// Geometrija magije za indikator i efekte: { shape, r, len, w, angle, at, range }. Koristi `aim` iz podataka
// (ENGINE 7.9) kad postoji, inace je izvodi iz efekata.
const n = (v, L = 1) =>
  typeof v === 'number' ? v : v && typeof v === 'object' ? (v.base || 0) + (v.perLevel || 0) * (L - 1) : 0;
export function abilityGeom(ab, level = 1, rmult = 1) {
  const range = ab?.aim?.range ?? ab?.range ?? 0;
  if (ab?.aim) {
    const a = ab.aim;
    const wall = a.shape === 'wall';
    return {
      shape: a.shape,
      r: (n(a.r ?? 2, level) || 2) * rmult,
      len: (wall ? n(a.length ?? 5, level) : (a.range ?? range)) * rmult,
      w: n(a.width ?? 1.4, level) * rmult,
      angle: a.arc ?? 90,
      at: a.shape === 'self' ? 'self' : 'point',
      range,
    };
  }
  const g = { shape: ab?.target === 'self' ? 'self' : 'point', r: 0, len: 0, w: 0, angle: 90, at: 'point', range };
  for (const e of ab?.effects ?? []) {
    if (e.shape === 'line') {
      g.shape = 'line';
      g.len = n(e.length ?? 6, level) * rmult;
      g.w = n(e.width ?? 1.2, level) * rmult;
      break;
    }
    if (e.shape === 'cone') {
      g.shape = 'cone';
      g.r = n(e.radius ?? 3, level) * rmult;
      g.angle = e.angle ?? 90;
      break;
    }
    const r =
      e.type === 'barrage'
        ? n(e.spread ?? 4, level)
        : e.radius !== undefined && e.shape !== 'allies'
          ? n(e.radius, level)
          : e.type === 'zone'
            ? n(e.radius ?? 3, level)
            : 0;
    if (r > 0 && !g.r) {
      g.r = r * rmult;
      if (ab.target !== 'self' && e.at !== 'self') g.shape = 'circle';
      else g.at = 'self';
    }
    if (e.shape === 'allies' && !g.r) {
      g.r = n(e.radius ?? 8, level);
      g.at = 'self';
    }
  }
  if (g.shape === 'self') g.at = 'self';
  if (!g.r) g.r = g.shape === 'self' ? 2 : 1.5;
  return g;
}

// Opsti izgled magije bez zapisa: od stila i vrsta efekata. Ultimate dobija zatamnjenje, bljesak i drmanje.
export function genericSteps(ab, ult = false) {
  const style = styleOf(ab),
    st = STYLES[style],
    types = new Set(),
    top = new Set((ab?.effects ?? []).map(e => e.type)),
    g = abilityGeom(ab),
    big = ult ? 1.5 : 1,
    out = [];
  // i ugnezdeni efekti (udar posle skoka, odlozen udar, pod-efekti aure) odredjuju izgled
  const walk = list => {
    for (const e of list ?? []) {
      types.add(e.type);
      walk(e.effects);
    }
  };
  walk(ab?.effects);
  const at = g.at === 'self' ? 'caster' : 'point';
  if (ult) out.push({ fx: 'dim', to: 0.62, dur: 1.1 }, { fx: 'shake', amp: 0.45, dur: 0.5 }, { fx: 'flash', a: 0.22 });
  if (g.shape === 'line') {
    out.push(
      { fx: 'beam', len: 'line', w: g.w * 0.5, dur: 0.35 },
      { fx: 'burst', along: true, n: 26 * big, speed: 1.6, up: 2, size: 0.12, life: 0.7, add: style !== 'physical' },
    );
    if (st.dust) out.push({ fx: 'burst', along: true, n: 14, mesh: 'ball', color: '#c9b08a', size: 0.35, life: 0.8 });
  } else if (g.shape === 'cone') {
    out.push({ fx: 'decal', kind: 'cone', dur: 0.4, add: true }, { fx: 'burst', n: 24 * big, speed: 5, up: 1 });
  }
  // projektil magije nosi svoj izgled (fx crta let i pogodak); ovde samo blesak na izlazu
  if (top.has('missile'))
    out.push({ fx: 'burst', at: 'caster', n: 14, speed: 3, up: 1.5, size: 0.1, life: 0.4, add: true, y: 0.9 });
  const hits =
    !top.has('missile') &&
    !top.has('wall') &&
    (types.has('damage') || types.has('knock') || types.has('barrage') || types.has('execute'));
  if (hits && g.shape !== 'line') {
    if (st.bolt) out.push({ fx: 'bolt', at, w: 0.22 * big, h: 9, dur: 0.3, branches: 2, count: ult ? 3 : 1 });
    out.push(
      { fx: 'shock', at, rk: 1, w: 0.3, dur: 0.45 * big, dust: !!st.dust },
      { fx: 'burst', at, n: 30 * big, speed: 4, up: 3, size: 0.13, life: 0.8, gravity: 6, add: !st.dust },
      { fx: 'light', at, i: 3 * big, r: g.r * 2.4 + 3, dur: 0.5 },
    );
    if (st.dust) out.push({ fx: 'crack', at, n: 7, rk: 1, dur: 1.4 });
    if (st.spikes) out.push({ fx: 'spikes', at, rk: 1, n: 10 * big, color: st.spikes, h: 1.1, dur: 1.2 });
    if (st.scorch) out.push({ fx: 'decal', at, kind: 'scorch', rk: 1, dur: 2.5 });
  }
  if (types.has('heal'))
    out.push(
      { fx: 'halo', at: 'self', r: 1.2, h: 2, dur: 0.9, n: 2, color: '#9dff8a' },
      {
        fx: 'swirl',
        at: 'self',
        n: 14,
        r: 1,
        mesh: 'star',
        size: 0.16,
        dur: 1.1,
        rise: 2.4,
        color: ['#9dff8a', '#ffffff'],
      },
    );
  if (types.has('shield')) out.push({ fx: 'dome', at: 'self', r: 1.3, dur: 1.2 });
  if (types.has('buff') && !types.has('heal'))
    out.push({ fx: 'column', at: 'self', r: 0.9, h: 3, dur: 0.6 }, { fx: 'halo', at: 'self', r: 1, h: 1.6, dur: 0.7 });
  if (types.has('summon'))
    out.push(
      { fx: 'decal', at, kind: 'ring', r: 1.4, dur: 0.9, add: true },
      { fx: 'burst', at, n: 18, mesh: 'ball', size: 0.3, life: 0.7, speed: 1.5, up: 1, color: '#e8e0f0' },
    );
  if (types.has('zone') && !hits) out.push({ fx: 'shock', at, rk: 1, w: 0.2, dur: 0.6 });
  if (types.has('pull'))
    out.push({ fx: 'burst', along: true, n: 20, speed: 0, up: 0.5, size: 0.12, life: 0.5, add: true, toCaster: 6 });
  if (top.has('leap')) out.push({ fx: 'crack', at: 'point', n: 7, rk: 1, dur: 1.4 });
  if (top.has('wall'))
    out.push({
      fx: 'burst',
      at: 'point',
      n: 20,
      speed: 2,
      up: 2,
      size: 0.3,
      size1: 0.6,
      life: 0.7,
      alpha: 0.5,
      mesh: 'ball',
      color: '#9a8a78',
    });
  if (top.has('aura')) out.push({ fx: 'decal', at: 'self', kind: 'dash', r: g.r, dur: 1.5, add: true });
  if (!out.length || (out.length === 3 && ult)) out.push({ fx: 'halo', at: 'self', r: 1.2, h: 1.8, dur: 0.6 });
  out.push({ fx: 'sfx', name: ult ? 'ult' : st.sfx });
  return { style, steps: out };
}

// Prelaz na nivou 10 bez posebnog zapisa: stub svetla, prsteni, iskre, bljesak.
export const TRANSFORM_DEFAULT = [
  { fx: 'dim', to: 0.55, dur: 1.6 },
  { fx: 'column', at: 'self', r: 1.6, h: 14, dur: 1.4 },
  { fx: 'halo', at: 'self', r: 1.6, h: 4, dur: 1.4, n: 4 },
  { fx: 'shock', at: 'self', r: 6, w: 0.35, dur: 0.9, dust: true, delay: 0.25 },
  { fx: 'burst', at: 'self', n: 70, mesh: 'star', speed: 5, up: 6, size: 0.2, life: 1.4, gravity: 5, add: true },
  { fx: 'light', at: 'self', i: 5, r: 10, dur: 1.6 },
  { fx: 'flash', a: 0.35, delay: 0.25 },
  { fx: 'shake', amp: 0.6, dur: 0.6, delay: 0.25 },
  { fx: 'sfx', name: 'transform' },
];
export const LEVELUP = [
  { fx: 'halo', at: 'self', r: 1, h: 2.2, dur: 0.9, n: 2, color: '#ffd34e' },
  {
    fx: 'swirl',
    at: 'self',
    n: 12,
    r: 0.9,
    mesh: 'star',
    size: 0.16,
    dur: 1,
    rise: 2.6,
    color: ['#ffd34e', '#fff6c0'],
  },
  { fx: 'light', at: 'self', i: 1.6, r: 4, dur: 0.8, color: '#ffd34e' },
];
