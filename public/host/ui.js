// Sitni pomocnici za HTML velikog ekrana: slicica cuvara (data URL, kesirano) i ime mesta za prikaz.
import { t } from '../logic/i18n.js';
import { CHARS, SPRITE_W, SPRITE_H, guardianPixels } from '../logic/chars.js';
import { paintPixels } from '../render/sprites.js';

const cache = new Map();
export function charImg(ch) {
  if (!cache.has(ch)) {
    const c = document.createElement('canvas');
    c.width = SPRITE_W;
    c.height = SPRITE_H;
    paintPixels(c.getContext('2d'), guardianPixels(ch));
    cache.set(ch, c.toDataURL());
  }
  return cache.get(ch);
}
// Domacin = "Tastatura"; telefon bez nadimka = ime cuvara i broj mesta.
export const seatName = s => (s.pid === null ? t('lobby.host') : s.name || `${t(`char.${CHARS[s.ch].id}`)} ${s.n}`);
