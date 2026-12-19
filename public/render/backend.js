// Izbor render backenda: stari WebGL2 renderer ('gl') ili Three.js ('three', realisticna fantazija, docs/THREE-REALISTIC.md).
// Oba daju isti ugovor: createRenderer(canvas) i createVoxelRenderer(r). Redosled: `?r=three|gl` u adresi (i pamti
// se), pa zapamcen izbor, pa podrazumevani. Three se ucitava tek kad je izabran (dinamicki import), pa stari put
// ne placa njegovu velicinu.
export const BACKENDS = ['gl', 'three'];
export const DEFAULT_BACKEND = 'gl';
const KEY = 'tda.renderer';

// CISTO: `search` je location.search, `stored` zapamcena vrednost (ili null).
export function pickBackend(search = '', stored = null) {
  const q = new URLSearchParams(search).get('r');
  if (BACKENDS.includes(q)) return q;
  if (BACKENDS.includes(stored)) return stored;
  return DEFAULT_BACKEND;
}

function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// Ucita izabrani backend: { name, createRenderer, createVoxelRenderer }.
export async function loadBackend(search = globalThis.location?.search ?? '') {
  const ls = storage(),
    name = pickBackend(search, ls?.getItem(KEY) ?? null);
  try {
    if (new URLSearchParams(search).has('r')) ls?.setItem(KEY, name);
  } catch {
    // bez pamcenja: vazi samo za ovu stranicu
  }
  if (name === 'three') {
    const [r, v] = await Promise.all([import('./three/renderer.js'), import('./three/voxel.js')]);
    return { name, createRenderer: r.createRenderer, createVoxelRenderer: v.createVoxelRenderer };
  }
  const [r, v] = await Promise.all([import('./gl.js'), import('../engine/voxel/render.js')]);
  return { name, createRenderer: r.createRenderer, createVoxelRenderer: v.createVoxelRenderer };
}
