// Zum same igre u prikazu B (zum stranice ostaje ugasen, no-zoom.js): dugmad + i −, dva prsta u slobodnom delu ekrana i
// tocak misa na racunaru. Zum je mnozilac vidljive sirine u odnosu na podrazumevani pogled mape: 1 = podrazumevano,
// manje = blize, vise = dalje. CISTO (testira se u node-u); ui.js vezuje dodire, game3d.js glatko pomera kameru, a
// domacin po sirini pogleda (viewScale) salje sire snimke.
import { topBarH, abilityArc, inventoryGrid } from './layout.js';
import { VIEW_DEFAULT } from '../engine/net/snapshot.js';

// Igrac je na nekadasnjem pogledu (19 polja) bio preblizu: podrazumevani pogled je 30% siri, a u Odbrani kulama jos
// siri, jer se gleda lavirint. Opseg ide pretezno ka odaljavanju; najblize je samo malo blize od nekadasnjeg pogleda.
export const BASE = VIEW_DEFAULT; // opsada: 1,3 x 19 polja
export const TD_BASE = 1.6; // kule: 1,6 x 19 polja
export const ZOOM_NEAR = 0.7;
export const ZOOM_FAR = 2.2;
export const zoomLimits = () => ({ min: ZOOM_NEAR, max: ZOOM_FAR });
// sirina pogleda kao mnozilac nekadasnjih 19 polja (to dobijaju kamera i domacin)
export const viewScale = (z, td = false) => z * (td ? TD_BASE : BASE);
export const STEP = 1.22; // jedan pritisak dugmeta
export const WHEEL = 2 ** 0.15; // jedan zub tocka, isto kao na velikom ekranu (camera-director.js)

export const clampZoom = (z, { min, max }) =>
  typeof z === 'number' && Number.isFinite(z) ? Math.min(max, Math.max(min, z)) : 1;
// dir: -1 blize, +1 dalje; uz 1 se "zalepi", da se lako vrati na uobicajeno
export function stepZoom(z, dir, lim, k = STEP) {
  const n = z * k ** dir;
  return clampZoom((z - 1) * (n - 1) < 0 || Math.abs(n - 1) < 0.04 ? 1 : n, lim);
}

// Deo ekrana u kom dva prsta zumiraju: ispod trake gore, iznad palceva, izmedju mini-mape i torbe sa magijama.
// { x0, y0, x1, y1 } u pikselima.
export function pinchZone(w, h, { swap = false } = {}) {
  const portrait = h > w,
    arc = abilityArc(w, h, { swap }),
    bag = inventoryGrid(w, h, { swap });
  const top = topBarH(w, h),
    side = portrait ? 12 : 164; // mini-mapa i dugmad zuma (polozeno)
  // donja granica: iznad magija i torbe, i nikad u donjoj polovini gde pocivaju palci
  const bottom = Math.min(h * 0.56, portrait ? bag.top - 8 : h * 0.56);
  let x0 = side,
    x1 = portrait ? w - 12 : Math.min(arc.left, bag.left) - 8;
  if (swap && !portrait) ((x0 = Math.max(arc.right, bag.right) + 8), (x1 = w - side));
  return { x0, y0: top + (portrait ? 180 : 0), x1, y1: bottom };
}
const inside = (z, x, y) => x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1;

export const PINCH_MS = 350; // drugi prst mora da sleti ubrzo posle prvog
export const PINCH_SLOP = 14; // prvi se dotle nije pomerio (inace je to palica)

// Dva prsta: zum pocinje samo kad OBA slete u slobodnu zonu, skoro istovremeno i dok prvi miruje. Palac koji vec vodi
// palicu nikad ne postaje deo zuma. zone: () => pinchZone(...), get/set: trenutni zum.
export function createPinch({ zone, get, set, limits }) {
  let first = null, // { id, x, y, t, cx, cy }: kandidat dok ne sleti drugi prst
    pair = null; // { a, b, d0, z0 }
  const gap = p => Math.max(24, Math.hypot(p.a.cx - p.b.cx, p.a.cy - p.b.cy));
  return {
    get active() {
      return !!pair;
    },
    // vraca null ili { drop: id prvog prsta } kad zum pocinje (pozivalac tada pusta palicu tog prsta)
    down(id, x, y, t) {
      if (pair) return { drop: null }; // treci prst za vreme zuma ne radi nista
      const p = { id, x, y, t, cx: x, cy: y };
      if (!inside(zone(), x, y)) return ((first = null), null);
      const f = first;
      if (!f || t - f.t > PINCH_MS || Math.hypot(f.cx - f.x, f.cy - f.y) > PINCH_SLOP) return ((first = p), null);
      pair = { a: f, b: p };
      first = null;
      pair.d0 = gap(pair);
      pair.z0 = get();
      return { drop: f.id };
    },
    // true = prst pripada zumu (dogadjaj ne ide palicama)
    move(id, x, y) {
      if (first?.id === id) ((first.cx = x), (first.cy = y));
      const p = pair && (pair.a.id === id ? pair.a : pair.b.id === id ? pair.b : null);
      if (!p) return false;
      p.cx = x;
      p.cy = y;
      set(clampZoom((pair.z0 * pair.d0) / gap(pair), limits())); // prsti se sire = blize
      return true;
    },
    up(id) {
      if (first?.id === id) first = null;
      if (!pair || (pair.a.id !== id && pair.b.id !== id)) return false;
      pair = null;
      return true;
    },
    cancel() {
      first = pair = null;
    },
  };
}
