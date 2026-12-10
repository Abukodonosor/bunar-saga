// Atlas pixel sprite-ova: cuvari u prvom redu, pa beli piksel (trake zivota, obojeni pravougaonici).
import { CHARS, SPRITE_W, SPRITE_H, guardianPixels } from '../logic/chars.js';

export const WHITE = [CHARS.length * SPRITE_W + 1, 1, 1, 1];
export const charRect = i => [i * SPRITE_W, 0, SPRITE_W, SPRITE_H];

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

export function buildAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = CHARS.length * SPRITE_W + 4;
  canvas.height = SPRITE_H;
  const ctx = canvas.getContext('2d');
  CHARS.forEach((c, i) => paintPixels(ctx, guardianPixels(c), i * SPRITE_W, 0));
  ctx.fillStyle = '#fff';
  ctx.fillRect(WHITE[0] - 1, 0, 3, 3);
  return canvas;
}
