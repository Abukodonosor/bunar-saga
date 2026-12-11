// Pixel ikonice predmeta (docs/ENGINE.md 7.11): podatak u content/icons/<id>.js = redovi + paleta, ista ikonica na
// telefonu i velikom ekranu. Telefon ih ucitava tek kad zatrebaju (dinamicki import), crta jednom u malo platno i
// pamti; kad ikonice nema (jos nije napravljena), crta se opsta kesa. normalizeIcon i paintIcon su CISTI.
import { safeId } from '../engine/net/protocol.js';

export const RARITIES = Object.freeze(['obican', 'redak', 'epski', 'legendarni']);
export const rarityOf = r => (RARITIES.includes(r) ? r : 'obican');

const COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
// opsta ikonica: kesa sa zlatnom vrpcom
const GENERIC = {
  rows: [
    '....kkkk....',
    '...kyyyyk...',
    '....kyyk....',
    '...kbbbbk...',
    '..kbbbbbbk..',
    '.kbbbbbbbbk.',
    '.kbbbybbbbk.',
    '.kbbyyybbbk.',
    '.kbbbybbbbk.',
    '.kbbbbbbbbk.',
    '..kbbbbbbk..',
    '...kkkkkk...',
  ],
  palette: { k: '#1a1410', y: '#d9a441', b: '#6b4a2e' },
};

// { rows: ['..ab..', ...], palette: { a: '#rrggbb' } } ili palette kao niz (cifre u redovima) -> isti oblik;
// los podatak -> null. Najvise 32x32, '.' i ' ' su providni.
export function normalizeIcon(d) {
  const src = d?.default ?? d?.icon ?? d;
  if (!src || !Array.isArray(src.rows) || !src.rows.length) return null;
  const rows = src.rows.slice(0, 32).map(r => (typeof r === 'string' ? r.slice(0, 32) : ''));
  const pal = {};
  const p = src.palette;
  if (Array.isArray(p)) p.forEach((c, i) => typeof c === 'string' && COLOR_RE.test(c) && (pal[String(i)] = c));
  else if (p && typeof p === 'object')
    for (const k of Object.keys(p)) if (k.length === 1 && COLOR_RE.test(p[k])) pal[k] = p[k];
  return { rows, palette: pal, w: Math.max(...rows.map(r => r.length)), h: rows.length };
}

// crta ikonicu u 2D kontekst velicine size x size (celi pikseli, centrirano)
export function paintIcon(ctx, icon, size) {
  const ic = icon ?? normalizeIcon(GENERIC);
  const px = Math.max(1, Math.floor(size / Math.max(ic.w, ic.h)));
  const ox = Math.floor((size - ic.w * px) / 2),
    oy = Math.floor((size - ic.h * px) / 2);
  ic.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = ic.palette[row[x]];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(ox + x * px, oy + y * px, px, px);
    }
  });
  return px;
}

const cache = new Map(); // id -> Promise<icon|null>
const load = id => {
  const safe = safeId(id);
  if (!safe) return Promise.resolve(null);
  if (!cache.has(safe))
    cache.set(
      safe,
      import(`../content/icons/${safe}.js`).then(normalizeIcon).catch(() => null), // nema ikonice: opsta
    );
  return cache.get(safe);
};

// nacrtana ikonica po (id, velicina): pogled stize 10x/s i paneli se crtaju iznova, pa se pikseli crtaju samo jednom
const bitmaps = new Map();
function bitmap(id, px) {
  const key = `${id}@${px}`;
  let b = bitmaps.get(key);
  if (!b) {
    const c = document.createElement('canvas');
    c.width = c.height = px;
    paintIcon(c.getContext('2d'), null, px);
    b = {
      c,
      ready: load(id).then(ic => {
        if (!ic) return false;
        const g = c.getContext('2d');
        g.clearRect(0, 0, px, px);
        paintIcon(g, ic, px);
        return true;
      }),
    };
    bitmaps.set(key, b);
  }
  return b;
}

// <canvas> sa gotovom ikonicom (podatak u ruci, bez ucitavanja): ikonice trake telefona (hud-icons.js)
export function glyphEl(icon, size = 24) {
  const c = document.createElement('canvas');
  const px = Math.round(size * Math.min(2, globalThis.devicePixelRatio || 1));
  c.width = c.height = px;
  c.className = 'glyph';
  c.style.width = c.style.height = `${size}px`;
  paintIcon(c.getContext('2d'), normalizeIcon(icon), px);
  return c;
}

// <canvas> sa ikonicom (odmah opsta, zameni se kad stigne prava); rarity boji okvir (CSS klasa)
export function iconEl(id, { size = 32, rarity = 'obican' } = {}) {
  const c = document.createElement('canvas');
  const px = Math.round(size * Math.min(2, globalThis.devicePixelRatio || 1));
  c.width = c.height = px;
  c.className = `icon rar-${rarityOf(rarity)}`;
  c.style.width = c.style.height = `${size}px`;
  const g = c.getContext('2d');
  const b = bitmap(id, px);
  g.drawImage(b.c, 0, 0);
  b.ready.then(ok => ok && (g.clearRect(0, 0, px, px), g.drawImage(b.c, 0, 0)));
  return c;
}
