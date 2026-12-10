// Pixel ikonice kao podatak: `{ id, rows: ['..ab..', ...], palette: { a: '#rrggbb', ... } }`. Svaki znak u redu je
// kljuc palete; '.' i ' ' su providni. Isto crtanje za veliki ekran i telefon.
// Cisto jezgro (iconPixels, validateIcon, parseColor) radi u node-u za testove; DOM deo (iconUrl, iconHtml) pravi
// canvas jednom po ikonici i velicini i pamti dataURL, pa HUD koji se osvezava svaki frejm ne crta ponovo.

export const ICON_SIZE = 16;
export const TRANSPARENT = new Set(['.', ' ']);
// tamna kontura oko silueta: ikonica ostaje citljiva i na svetloj i na tamnoj pozadini
export const OUTLINE = '#0b0a0e';

const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

// '#abc' | '#aabbcc' | '#aabbccdd' -> [r, g, b, a] ili null
export function parseColor(hex) {
  if (typeof hex !== 'string' || !HEX_RE.test(hex)) return null;
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map(c => c + c).join('');
  const n = [0, 2, 4, 6].map(i => (i < h.length ? parseInt(h.slice(i, i + 2), 16) : 255));
  return n;
}

// Greske u podatku ikonice (prazan niz = ispravna). Koristi je validator sadrzaja.
export function validateIcon(icon) {
  const errs = [];
  if (!icon || typeof icon !== 'object') return ['ikonica nije objekat'];
  const { rows, palette } = icon;
  if (!Array.isArray(rows) || !rows.length) return ['rows je neprazan niz stringova'];
  if (!palette || typeof palette !== 'object') return ['palette nedostaje'];
  const w = rows[0]?.length ?? 0;
  if (rows.length !== ICON_SIZE || w !== ICON_SIZE) errs.push(`ikonica mora biti ${ICON_SIZE}x${ICON_SIZE}`);
  for (const [k, v] of Object.entries(palette)) {
    if (k.length !== 1 || TRANSPARENT.has(k)) errs.push(`los kljuc palete ${JSON.stringify(k)}`);
    if (!parseColor(v)) errs.push(`losa boja ${k}: ${v}`);
  }
  let solid = 0;
  rows.forEach((r, y) => {
    if (typeof r !== 'string' || r.length !== w) return errs.push(`red ${y} nije duzine ${w}`);
    for (const c of r) {
      if (TRANSPARENT.has(c)) continue;
      solid++;
      if (!(c in palette)) errs.push(`red ${y}: znak ${JSON.stringify(c)} nije u paleti`);
    }
  });
  if (solid < 12) errs.push('ikonica je skoro prazna');
  return [...new Set(errs)];
}

// Ikonica -> RGBA pikseli { w, h, data }. outline: boja konture (false = bez konture) za providne piksele koji
// dodiruju siluetu (4 suseda). Pogresan znak se crta providno (validator ga prijavljuje).
export function iconPixels(icon, { outline = OUTLINE } = {}) {
  const rows = icon?.rows ?? [],
    h = rows.length,
    w = rows[0]?.length ?? 0;
  const data = new Uint8ClampedArray(w * h * 4);
  const cols = {};
  for (const [k, v] of Object.entries(icon?.palette ?? {})) cols[k] = parseColor(v);
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !!cols[rows[y][x]];
  const line = outline ? parseColor(outline) : null;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let c = cols[rows[y][x]];
      if (!c && line && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) c = line;
      if (c) data.set(c, (y * w + x) * 4);
    }
  return { w, h, data };
}

// ---------------- DOM: canvas -> dataURL, kesirano po (ikonica, uvecanje)
const cache = new WeakMap(); // ikonica -> Map(uvecanje -> dataURL)

// dataURL ikonice uvecane `scale` puta celim brojem (ostro, bez zamucenja); '' bez DOM-a ili bez ikonice
export function iconUrl(icon, scale = 1) {
  if (!icon || typeof document === 'undefined') return '';
  let byScale = cache.get(icon);
  if (!byScale) cache.set(icon, (byScale = new Map()));
  if (byScale.has(scale)) return byScale.get(scale);
  const { w, h, data } = iconPixels(icon);
  const c = document.createElement('canvas');
  c.width = w * scale;
  c.height = h * scale;
  const g = c.getContext('2d');
  const img = g.createImageData(w * scale, h * scale);
  for (let y = 0; y < h * scale; y++)
    for (let x = 0; x < w * scale; x++) {
      const i = ((Math.floor(y / scale) * w + Math.floor(x / scale)) * 4) | 0;
      img.data.set(data.subarray(i, i + 4), (y * w * scale + x) * 4);
    }
  g.putImageData(img, 0, 0);
  const url = c.toDataURL('image/png');
  byScale.set(scale, url);
  return url;
}

// <img> kao HTML string (za HUD koji pise innerHTML); px = prikazana velicina u CSS pikselima
export function iconHtml(icon, px = 32, cls = 'px-icon') {
  const src = iconUrl(icon, Math.max(1, Math.ceil(px / ICON_SIZE)));
  if (!src) return `<span class="${cls} none" style="width:${px}px;height:${px}px"></span>`;
  return `<img class="${cls}" src="${src}" width="${px}" height="${px}" alt="" draggable="false">`;
}

// Retkost predmeta: redosled (za sortiranje) i boje okvira (HUD i galerija dele iste tonove).
export const RARITIES = ['obican', 'redak', 'epski', 'legendarni'];
export const RARITY_COLOR = { obican: '#8b8f98', redak: '#4f8fd0', epski: '#a35fd6', legendarni: '#d79a3a' };
export const rarityRank = r => Math.max(0, RARITIES.indexOf(r));
