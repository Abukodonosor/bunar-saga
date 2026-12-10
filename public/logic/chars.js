// Cuvari (likovi igraca): podaci + pixel crtez kao niz redova boja (null = providno). CISTO, bez canvasa:
// render/sprites.js ih pece u atlas, a telefon ih crta u malom canvasu. Crteze pravi kod (kao u Adventure Pack-u),
// pa nema slika u repou i lako se dodaje novi lik.

export const SPRITE_W = 16;
export const SPRITE_H = 20;
const OUTLINE = '#2a1f2e';

// i18n-content: imena se prevode preko kljuca `char.<id>`
export const CHARS = [
  { id: 'jez', name: 'Ježa', fur: '#7a5236', face: '#e3c49a', cape: '#3f9a54', trim: '#f2d36b' },
  { id: 'roda', name: 'Roda', fur: '#f4f1ea', face: '#f4f1ea', cape: '#3f6fc2', trim: '#f29a3a' },
  { id: 'lija', name: 'Lija', fur: '#e07b2e', face: '#fbe9d6', cape: '#7b4fb0', trim: '#f2d36b' },
  { id: 'meda', name: 'Meda', fur: '#8a5a3a', face: '#d9b48a', cape: '#c2443a', trim: '#f2d36b' },
];

// Boje igraca (mesto u sobi): kursor, okvir na telefonu, oznaka u HUD-u.
export const PLAYER_COLORS = ['#f2c14e', '#4fc3f7', '#ef5b7b', '#8bd45c', '#c08cf0', '#ff9a4a', '#5ee0c8', '#f5f5f5'];

const blank = () => Array.from({ length: SPRITE_H }, () => Array(SPRITE_W).fill(null));
const px = (g, x, y, c) => {
  if (x >= 0 && y >= 0 && x < SPRITE_W && y < SPRITE_H) g[y][x] = c;
};
const rect = (g, x, y, w, h, c) => {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(g, i, j, c);
};
const ell = (g, cx, cy, rx, ry, c) => {
  for (let j = Math.floor(cy - ry); j <= Math.ceil(cy + ry); j++)
    for (let i = Math.floor(cx - rx); i <= Math.ceil(cx + rx); i++)
      if (((i + 0.5 - cx) / rx) ** 2 + ((j + 0.5 - cy) / ry) ** 2 <= 1) px(g, i, j, c);
};
// Obrub: svako providno polje pored obojenog postaje tamno (citljivo na svakoj pozadini).
function outline(g) {
  const out = g.map(r => [...r]);
  for (let y = 0; y < SPRITE_H; y++)
    for (let x = 0; x < SPRITE_W; x++) {
      if (g[y][x]) continue;
      const near = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => g[y + dy]?.[x + dx]);
      if (near) out[y][x] = OUTLINE;
    }
  return out;
}

// Crtez cuvara gledanog spreda: ogrtac iza, telo, glava sa osobinama vrste. Stopala su u poslednjem redu.
export function guardianPixels(ch) {
  const c = typeof ch === 'number' ? CHARS[ch] : ch,
    g = blank(),
    eye = '#1b1420';
  rect(g, 3, 10, 10, 8, c.cape); // ogrtac
  rect(g, 3, 10, 10, 1, c.trim);
  const legs = c.id === 'roda' ? '#f29a3a' : c.fur;
  rect(g, 5, 16, 2, 3, legs);
  rect(g, 9, 16, 2, 3, legs);
  ell(g, 8, 13.5, 3.6, 3.6, c.fur); // telo
  ell(g, 8, 14, 2.2, 2.4, c.face); // stomak
  if (c.id === 'jez') {
    ell(g, 8, 6.5, 5.6, 5, c.fur);
    for (const x of [3, 5, 7, 9, 11]) px(g, x, 1, c.fur);
    for (const x of [2, 13]) px(g, x, 4, c.fur);
    ell(g, 8, 8, 3.4, 2.8, c.face);
    px(g, 8, 9, eye);
  } else if (c.id === 'roda') {
    ell(g, 8, 6.5, 3.8, 3.8, c.fur);
    rect(g, 3, 11, 2, 4, '#2b2b36'); // vrhovi krila
    rect(g, 11, 11, 2, 4, '#2b2b36');
    rect(g, 7, 8, 2, 4, '#f29a3a'); // kljun
    px(g, 7, 2, '#c2443a');
    px(g, 8, 2, '#c2443a');
  } else if (c.id === 'lija') {
    ell(g, 8, 7, 4.6, 3.6, c.fur);
    for (const [x, y] of [
      [4, 2],
      [4, 3],
      [5, 3],
      [11, 2],
      [11, 3],
      [10, 3],
    ])
      px(g, x, y, c.fur);
    rect(g, 5, 8, 6, 2, c.face);
    px(g, 8, 8, eye);
    rect(g, 12, 14, 2, 3, c.fur); // rep
    px(g, 13, 13, c.face);
  } else {
    ell(g, 3.8, 3.4, 1.7, 1.7, c.fur); // usi
    ell(g, 12.2, 3.4, 1.7, 1.7, c.fur);
    ell(g, 8, 7, 4.6, 4, c.fur);
    ell(g, 8, 9, 2.2, 1.6, c.face);
    px(g, 8, 8, eye);
  }
  const ey = 6;
  px(g, 6, ey, eye);
  px(g, 10, ey, eye);
  px(g, 6, ey - 1, '#ffffff');
  px(g, 10, ey - 1, '#ffffff');
  return outline(g);
}
