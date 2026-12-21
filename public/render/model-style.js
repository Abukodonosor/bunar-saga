// Stil modela (docs/STILOVI-MODELA.md): jedan izbor po uredjaju za SVE ekrane (veliki ekran, prikaz B, portreti,
// naslovna scena, dev alati). Menja se samo crtanje; simulacija, mreza i hitbox ne znaju za stil. CISTO (node test).
export const MODEL_STYLES = Object.freeze(['pixel', 'realistic']);
export const MODEL_STYLE_KEY = 'tda.models';
export const DEFAULT_MODEL_STYLE = 'pixel';

// Zapamcena vrednost -> stil. 'hyper' je ime realisticnog stila do 2026-12-21 (zapamcen izbor ostaje).
export function parseModelStyle(v) {
  if (v === 'hyper') return 'realistic';
  return MODEL_STYLES.includes(v) ? v : DEFAULT_MODEL_STYLE;
}

const ls = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};
export function readModelStyle(store = ls()) {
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
//  'rig'    poseban glatki 3D lik (render/three/hero, junaci),
//  'inst'   isti graditelj, instanciran za horde (cudovista, bosovi),
//  'smooth' zagladjen voxel (surface nets) sa PBR klasama materijala,
//  'voxel'  originalni voxel model (uvek radi: svaki model ga ima).
// has: { rig(id), inst(id) } = postoji li graditelj za taj id. Novi stil = jedan zapis ovde + njegova mreza u voxel.js.
const SMOOTH_GROUPS = new Set(['monsters', 'bosses']);
const SMOOTH_IDS = /^(td-|barracks|icetower)/; // kule, kasarne i ledene kule: arhitektura u kamenu, drvetu i metalu
export const STYLE_PLANS = Object.freeze({
  pixel: () => 'voxel',
  realistic: (md, has) =>
    has.rig?.(md.id)
      ? 'rig'
      : has.inst?.(md.id)
        ? 'inst'
        : SMOOTH_GROUPS.has(md.meta?.group) || SMOOTH_IDS.test(md.id)
          ? 'smooth'
          : 'voxel',
});
export const planFor = (style, md, has = {}) => STYLE_PLANS[parseModelStyle(style)](md, has);
