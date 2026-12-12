// Naslov „Bunar Saga" kao crtez (SVG): slova su nasa, pa izgleda isto na svakom uredjaju bez ijednog fonta.
// Slovo U je Bunar: u njemu svetli voda. Slovo je jedan poligon na mrezi visine 100; rupe idu preko evenodd.
const GLYPHS = {
  // [sirina, putanja]
  B: [
    70,
    'M-7 0H42L60 14V35L46 48L64 62V85L46 100H-7L0 91V9ZM18 14V41H34L42 33V21L36 14ZM18 55V86H37L46 78V65L37 55Z',
  ],
  U: [74, 'M-7 0H25L18 9V72L32 86L46 72V9L39 0H71L64 9V78L32 114L0 78V9Z'],
  N: [76, 'M-7 0H20L50 60V9L43 0H73L66 9V113L16 31V91L23 100H-7L0 91V9Z'],
  A: [78, 'M36 -14L72 91L79 100H46L52 91L47 75H25L20 91L26 100H-7L0 91ZM36 30L29 60H43Z'],
  R: [74, 'M-7 0H42L61 14V39L45 53L64 88L80 112L51 100L30 58H18V91L25 100H-7L0 91V9ZM18 14V44H35L43 36V21L36 14Z'],
  S: [68, 'M55 30L46 15H26L18 22V31L26 38L50 46L62 58V84L44 100H14L6 94L-4 102L0 68L11 85H36L44 78V67L35 59L12 51L0 40V16L18 0H44L51 6L60 -3Z'],
  G: [76, 'M59 30L48 15H29L18 26V74L29 85H41L46 80V63L37 53H72L65 62V92L47 100H20L0 81V19L20 0H46L54 6L63 -3Z'],
}; // prettier-ignore
const WATER = 'M18 46H46V72L32 86L18 72Z';

function line(word, x, y, k = 1) {
  let body = '',
    water = '',
    w = 0;
  for (const c of word) {
    const [adv, d] = GLYPHS[c];
    body += `<path transform="translate(${w})" d="${d}"/>`;
    if (c === 'U') water += `<path transform="translate(${w})" d="${WATER}"/>`;
    w += adv;
  }
  return { w: w * k, body, water, at: `translate(${x} ${y}) scale(${k})` };
}

// rows: ['BUNAR SAGA'] u jednom redu ili ['BUNAR', 'SAGA'] (uzak ekran); id mora biti jedinstven na strani
export function logoSvg(rows, id) {
  const PAD = 14,
    widths = rows.map(r => r.split(' ').reduce((s, w, i) => s + line(w, 0, 0).w + (i ? 34 : 0), 0)),
    W = Math.max(...widths) + PAD * 2,
    H = rows.length * 126 + PAD * 2;
  const parts = [];
  rows.forEach((r, i) => {
    let x = (W - widths[i]) / 2 + 4;
    for (const word of r.split(' ')) {
      const l = line(word, x, PAD + 12 + i * 126);
      parts.push(l);
      x += l.w + 34;
    }
  });
  const layer = (key, attrs) =>
    parts.map(l => (l[key] ? `<g transform="${l.at}" ${attrs}>${l[key]}</g>` : '')).join('');
  return (
    `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false"><defs>` +
    `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="-10" x2="0" y2="112">` +
    '<stop offset="0" stop-color="#fff6d2"/><stop offset=".3" stop-color="#f3cd6a"/><stop offset=".53" stop-color="#b87a26"/>' +
    '<stop offset=".55" stop-color="#f7dc8e"/><stop offset=".78" stop-color="#d79a3a"/><stop offset="1" stop-color="#7a4314"/></linearGradient>' +
    `<linearGradient id="${id}w" gradientUnits="userSpaceOnUse" x1="0" y1="44" x2="0" y2="88">` +
    '<stop offset="0" stop-color="#e6fbff"/><stop offset=".25" stop-color="#6fd6ff"/><stop offset="1" stop-color="#1b6fc4"/></linearGradient></defs>' +
    layer('body', 'fill="#0b0610" stroke="#0b0610" stroke-width="15" stroke-linejoin="round"') +
    layer('body', 'fill="#5a3110" stroke="#5a3110" stroke-width="6" stroke-linejoin="miter"') +
    layer('water', `fill="url(#${id}w)"`) +
    layer('body', `fill="url(#${id}g)" fill-rule="evenodd" stroke="#fff3c8" stroke-opacity=".55" stroke-width="1.2"`) +
    '</svg>'
  );
}
