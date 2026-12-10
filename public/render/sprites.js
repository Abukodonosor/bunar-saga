// Atlas pixel sprite-ova: cuvari u prvom redu, pa beli piksel (trake zivota, obojeni pravougaonici), a u drugom
// redu cifre za brojeve stete (bele sa crnim obrubom, pa ih boja sprite-a samo oboji).
import { CHARS, SPRITE_W, SPRITE_H, guardianPixels } from '../logic/chars.js';

export const WHITE = [CHARS.length * SPRITE_W + 1, 1, 1, 1];
export const charRect = i => [i * SPRITE_W, 0, SPRITE_W, SPRITE_H];

// Cifre 5x7 (kao u starim arkadama): citljive i kad su sitne. '+' za lecenje, '!' za kombinaciju/kritican udarac.
export const GLYPHS = '0123456789+!-';
const FONT = {
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
};
const GW = 12, // celija cifre: piksel znaka je 2x2, obrub 1 piksel (belo preteze, citljivo i sitno)
  GH = 16,
  GY = SPRITE_H + 1;
export const GLYPH_W = GW;
export const GLYPH_H = GH;
// pravougaonik cifre/znaka u atlasu (null za nepoznat znak)
export const glyphRect = ch => {
  const i = GLYPHS.indexOf(ch);
  return i < 0 ? null : [i * (GW + 1), GY, GW, GH];
};
// pravougaonici unapred (bez alokacije po frejmu kad se crtaju brojevi)
export const GLYPH_RECTS = Object.fromEntries([...GLYPHS].map(ch => [ch, glyphRect(ch)]));

// Crta pixel niz (redovi boja) u 2D kontekst, `scale` piksela po pikselu.
export function paintPixels(ctx, pixels, ox = 0, oy = 0, scale = 1) {
  pixels.forEach((row, y) =>
    row.forEach((c, x) => {
      if (!c) return;
      ctx.fillStyle = c;
      ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
    }),
  );
}

// Znak 5x7 (piksel 2x2) u celiji 12x16: prvo crn obrub (svaki sused upaljenog piksela), pa beli znak preko.
function paintGlyph(ctx, rows, ox, oy) {
  ctx.fillStyle = '#000';
  rows.forEach((row, y) =>
    [...row].forEach((b, x) => {
      if (b === '1') ctx.fillRect(ox + x * 2, oy + y * 2, 4, 4);
    }),
  );
  ctx.fillStyle = '#fff';
  rows.forEach((row, y) =>
    [...row].forEach((b, x) => {
      if (b === '1') ctx.fillRect(ox + x * 2 + 1, oy + y * 2 + 1, 2, 2);
    }),
  );
}

export function buildAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(CHARS.length * SPRITE_W + 4, GLYPHS.length * (GW + 1));
  canvas.height = GY + GH;
  const ctx = canvas.getContext('2d');
  CHARS.forEach((c, i) => paintPixels(ctx, guardianPixels(c), i * SPRITE_W, 0));
  ctx.fillStyle = '#fff';
  ctx.fillRect(WHITE[0] - 1, 0, 3, 3);
  [...GLYPHS].forEach((ch, i) => paintGlyph(ctx, FONT[ch], i * (GW + 1), GY));
  return canvas;
}
