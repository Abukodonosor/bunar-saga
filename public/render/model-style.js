// Stil modela (docs/STILOVI-MODELA.md): jedan izbor po uredjaju za SVE ekrane (veliki ekran, prikaz B, portreti,
// naslovna scena, dev alati). Menja se samo crtanje; simulacija, mreza i hitbox ne znaju za stil. CISTO (node test).
import { PLAYER_CHOICES, FIXED_MODEL_STYLE } from './choices.js';

export const MODEL_STYLES = Object.freeze(['pixel', 'wc3']);
export const MODEL_STYLE_KEY = 'tda.models';
export const DEFAULT_MODEL_STYLE = 'pixel';

// Zapamcena vrednost -> stil. Realisticni stil ('realistic', ranije 'hyper') je uklonjen 2026-12-22: takav zapamcen
// izbor (i svaki nepoznat) postaje podrazumevani.
export function parseModelStyle(v) {
  return MODEL_STYLES.includes(v) ? v : DEFAULT_MODEL_STYLE;
}

const ls = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};
// Stil koji igra sada crta: dok je izbor sakriven (render/choices.js) uvek isti, bez obzira na zapamceno.
export function readModelStyle(store = ls()) {
  return PLAYER_CHOICES.modelStyle ? readSavedModelStyle(store) : FIXED_MODEL_STYLE;
}
// Zapamcen izbor igraca (cita ga igra samo kad je izbor vidljiv).
export function readSavedModelStyle(store = ls()) {
  try {
    return parseModelStyle(store?.getItem(MODEL_STYLE_KEY) ?? null);
  } catch {
    return DEFAULT_MODEL_STYLE;
  }
}
export function saveModelStyle(v, store = ls()) {
  const s = parseModelStyle(v);
  try {
    store?.setItem(MODEL_STYLE_KEY, s);
  } catch {
    // privatni rezim: vazi do zatvaranja
  }
  return s;
}
// Ekran sa svojim voxel rendererom (prikaz B, portreti, naslovna scena, dev alati): zapamcen stil odmah, pa promena
// iz drugog taba istog uredjaja (dogadjaj 'storage'). Vraca funkciju koja prestaje da prati.
export function followModelStyle(vox, win = globalThis) {
  vox.setModelStyle(readModelStyle());
  if (!PLAYER_CHOICES.modelStyle) return () => {};
  const on = e => {
    if (e.key === MODEL_STYLE_KEY) vox.setModelStyle(parseModelStyle(e.newValue));
  };
  win.addEventListener?.('storage', on);
  return () => win.removeEventListener?.('storage', on);
}
// sledeci (d = 1) ili prethodni (d = -1) stil, u krug
export const nextModelStyle = (s, d = 1) => {
  const i = MODEL_STYLES.indexOf(parseModelStyle(s));
  return MODEL_STYLES[(i + d + MODEL_STYLES.length) % MODEL_STYLES.length];
};

// Registar stilova: kako se model crta u stilu. Rezultat je put u render/three/voxel.js:
//  'wc3'    low-poly iz istih voxela (render/three/lowpoly.js) sa WC3 proporcijama (WC3_SHAPE),
//  'voxel'  originalni voxel model (uvek radi: svaki model ga ima).
// Novi stil = jedan zapis ovde + njegova mreza u voxel.js (MESHERS).
const WC3_GROUPS = new Set(['heroes', 'monsters', 'bosses']);
// WC3 proporcije: razmera dela oko njegovog pivota [x, y, z], mnozi se sa razmerom iz animacije. Deca dela (kapa na
// glavi, oruzje u ruci) idu sa njim. Samo izgled: hitbox i simulacija ne znaju za ovo.
export const WC3_SHAPE = Object.freeze({
  head: [1.32, 1.32, 1.32],
  // bosovi sa vise glava (zmaj) i odvojenom vilicom
  headL: [1.25, 1.25, 1.25],
  headC: [1.25, 1.25, 1.25],
  headR: [1.25, 1.25, 1.25],
  armL: [1.3, 1.08, 1.3],
  armR: [1.3, 1.08, 1.3],
  foreL: [1.3, 1.08, 1.3],
  foreR: [1.3, 1.08, 1.3],
  handL: [1.3, 1.3, 1.3],
  handR: [1.3, 1.3, 1.3],
  padL: [1.4, 1.4, 1.4],
  padR: [1.4, 1.4, 1.4],
  shoulderL: [1.4, 1.4, 1.4],
  shoulderR: [1.4, 1.4, 1.4],
  torso: [1.14, 1, 1.12],
});
// Junak u WC3 stilu ima vecu glavu, pa bi oruzje podignuto uz rame stajalo preko lica. U mirovanju i hodu (ne u
// napadu i magiji) drzani deo se nagne nazad preko ramena, a ruka koja ga drzi se spusti; mereno test/helpers/face-cover.js
// (najgore lice 35% -> 14%, Marko 26% -> ispod 10%).
export const WC3_REST = Object.freeze({ anims: ['idle', 'walk'], heldRx: 45, armK: 0.4, groups: ['heroes'] });
const ARM = /^arm[LR]$/,
  LIMB = /^(arm|fore|hand)[LR]?$/;
const restInfo = new WeakMap(); // model -> { held: Set, arms: Set }
// delovi zakaceni ispod ruke (oruzje, baklja, kugla...) i ruke koje ih drze
export function heldOf(md) {
  let r = restInfo.get(md);
  if (r) return r;
  const by = new Map(md.parts.map(p => [p.name, p]));
  r = { held: new Set(), arms: new Set() };
  for (const p of md.parts) {
    if (LIMB.test(p.name)) continue;
    for (let q = by.get(p.parent); q; q = by.get(q.parent))
      if (ARM.test(q.name)) {
        r.held.add(p.name);
        r.arms.add(q.name);
        break;
      }
  }
  restInfo.set(md, r);
  return r;
}
// Poza dela u WC3 stilu: proporcije (WC3_SHAPE) i mirovanje oruzja (WC3_REST). `out` je objekat koji se puni (bez
// alokacije po pozivu); vraca `p` neizmenjen kad se nista ne menja.
export function wc3Pose(md, anim, name, p, out) {
  const k = WC3_SHAPE[name],
    rest = WC3_REST.groups.includes(md.meta?.group) && WC3_REST.anims.includes(anim) ? heldOf(md) : null,
    held = rest?.held.has(name),
    arm = rest?.arms.has(name);
  if (!k && !held && !arm) return p;
  const rx = p?.rx ?? 0;
  out.rx = held ? rx + WC3_REST.heldRx : arm ? rx * WC3_REST.armK : rx;
  out.ry = p?.ry ?? 0;
  out.rz = p?.rz ?? 0;
  out.x = p?.x ?? 0;
  out.y = p?.y ?? 0;
  out.z = p?.z ?? 0;
  out.sx = (p?.sx ?? 1) * (k ? k[0] : 1);
  out.sy = (p?.sy ?? 1) * (k ? k[1] : 1);
  out.sz = (p?.sz ?? 1) * (k ? k[2] : 1);
  return out;
}
export const STYLE_PLANS = Object.freeze({
  pixel: () => 'voxel',
  // WC3: junaci, cudovista (i LOD horde) i bosovi; predmeti i kule ostaju voxel
  wc3: md => (WC3_GROUPS.has(md.meta?.group) ? 'wc3' : 'voxel'),
});
export const planFor = (style, md) => STYLE_PLANS[parseModelStyle(style)](md);
