// Teme za voxel teren: boje tla, vode, stena, zidova i izgled scene (svetlo, nebo, izmaglica) po oblasti. Samo
// podaci. Art direkcija je DARK FANTASY (ENGINE.md 7.11): sumrak, nisko hladno-toplo svetlo, prigusene mat boje,
// tamni kamen, sneg na visinama, blato u mocvari, magla. Bez sahovnice: ton tla dolazi iz mrlja (teren), a tekstura
// iz materijala u shaderu. Teme koje ovde nisu opisane dolaze iz render/themes.js (stara TD verzija) uz BASE.
import { THEMES } from '../../render/themes.js';
import { hex } from '../../render/common.js';

const conv = o =>
  Object.fromEntries(
    Object.entries(o).map(([k, v]) => [
      k,
      typeof v === 'string' && v[0] === '#'
        ? hex(v)
        : Array.isArray(v) && typeof v[0] === 'string'
          ? v.map(hex)
          : v && typeof v === 'object' && !Array.isArray(v)
            ? conv(v)
            : v,
    ]),
  );

// Zajednicko svim temama (svaka tema prepisuje sta joj treba). Sumrak: nebo plavo-sivo, sunce nisko i toplo,
// ambijent hladan i taman, jaka vinjeta.
const BASE = {
  grassA: '#46553a',
  grassB: '#4f5e40',
  path: '#6e5a46',
  pathDark: '#5a4838',
  cobble: '#6e6b66',
  soil: '#3d3028',
  soilDark: '#29201b',
  water: '#2e5266',
  waterDeep: '#1b3344',
  foam: '#a9c0ca',
  rock: '#696d74',
  rockDark: '#46494f',
  cliff: '#5e6269',
  snow: '#d6dde6',
  trunk: '#4a382c',
  leaf: '#34493a',
  leaf2: '#3f5642',
  tuft: '#3e4d34',
  flowers: ['#b9b2a6', '#a8986a', '#8a5a66', '#6a7896'],
  moss: '#45553a',
  stone: '#7b7770',
  stoneDark: '#5d5a55',
  wall: '#7f7a72',
  wallTop: '#6c6862',
  roof: '#5e3430',
  beam: '#3f3028',
  bed: '#3a3428',
  wheat: '#8f8156',
  plank: '#5e4a3a',
  glow: '#ffb35a',
  look: {
    sky: '#3a4458',
    fog: '#465066',
    light: [-0.5, -0.62, -0.6],
    sun: '#bfa08a',
    ambSky: '#5f6b88',
    ambGround: '#2c2834',
    fogNear: 4,
    fogFar: 20,
    vignette: 0.42,
    vignetteColor: '#05060c',
  },
};

const OWN = {
  // Polje: pozne njive pod injem, tamni krovovi, topli prozori
  polje: {
    grassA: '#4d5a3c',
    grassB: '#566244',
    path: '#6f5c48',
    wheat: '#94845a',
    leaf: '#3d5038',
    leaf2: '#4a5c40',
    roof: '#5e3430',
    wall: '#9a9284',
  },
  // Dvor: dvoriste zamka, tamni kamen, hladna trava
  dvor: {
    grassA: '#435238',
    grassB: '#4b5a3e',
    cobble: '#74716b',
    stone: '#827d75',
    stoneDark: '#635f59',
    wall: '#8a857c',
    wallTop: '#77726a',
    roof: '#33405e',
    look: { sun: '#c2a48c', ambSky: '#626e8c' },
  },
  suma: {
    grassA: '#36472f',
    grassB: '#3e5034',
    path: '#5e4c3a',
    pathDark: '#4c3d2f',
    tuft: '#2f3f2a',
    leaf: '#2a3d30',
    leaf2: '#344a36',
    moss: '#3a4c30',
    stone: '#6e6a62',
    look: {
      sky: '#2e3a40',
      fog: '#36444a',
      light: [-0.55, -0.6, -0.58],
      sun: '#a89478',
      ambSky: '#4e5e66',
      ambGround: '#242a26',
      vignette: 0.48,
      vignetteColor: '#030805',
    },
  },
  mocvara: {
    grassA: '#414a32',
    grassB: '#4a5236',
    path: '#4f4433',
    pathDark: '#41372a',
    soil: '#302820',
    soilDark: '#211b16',
    water: '#2f4a3e',
    waterDeep: '#1c2e27',
    foam: '#8fa596',
    bed: '#2e2a20',
    tuft: '#4a5532',
    leaf: '#3a4630',
    leaf2: '#465236',
    trunk: '#3e3228',
    moss: '#4a5a34',
    stone: '#666656',
    roof: '#4a4a32',
    look: {
      sky: '#3a463e',
      fog: '#4a5848',
      light: [-0.4, -0.66, -0.62],
      sun: '#a49a7c',
      ambSky: '#56665a',
      ambGround: '#262a22',
      vignette: 0.48,
      vignetteColor: '#050a05',
    },
  },
  planina: {
    grassA: '#8c949c',
    grassB: '#a3abb3',
    path: '#6e6458',
    pathDark: '#5a5248',
    rock: '#61666f',
    rockDark: '#41454d',
    cliff: '#585d66',
    snow: '#dde4ec',
    water: '#335c78',
    waterDeep: '#1d3a52',
    leaf: '#253a34',
    leaf2: '#2f463e',
    tuft: '#7a838a',
    stone: '#767a82',
    roof: '#3e4658',
    look: {
      sky: '#3e4a62',
      fog: '#56627a',
      light: [-0.42, -0.62, -0.66],
      sun: '#b4aab4',
      ambSky: '#6a7896',
      ambGround: '#30303e',
      vignette: 0.38,
      vignetteColor: '#060814',
    },
  },
  // Rusevine: centralni trg, tamni stari kamen i mahovina pod sumrakom
  rusevine: {
    grassA: '#424e36',
    grassB: '#4a573b',
    path: '#685644',
    pathDark: '#574736',
    cobble: '#6c6862',
    stone: '#7a756c',
    stoneDark: '#5b5750',
    moss: '#46563a',
    tuft: '#3a4730',
    look: {
      sky: '#3c4256',
      fog: '#4a5064',
      light: [-0.55, -0.6, -0.58],
      sun: '#c49e80',
      ambSky: '#5c6480',
      ambGround: '#2c2630',
    },
  },
  // Reka: dolina sa mostovima, vlazna tamna trava, hladno plavicasto svetlo i gusta izmaglica nad vodom
  reka: {
    grassA: '#3c4c38',
    grassB: '#44553e',
    path: '#625040',
    pathDark: '#52432f',
    water: '#2a5670',
    waterDeep: '#183648',
    foam: '#b4ccd6',
    leaf: '#2e4434',
    leaf2: '#385040',
    moss: '#3e5236',
    stone: '#6a6c6e',
    look: {
      sky: '#34465a',
      fog: '#42586c',
      light: [-0.5, -0.6, -0.62],
      sun: '#a8a6b4',
      ambSky: '#5a7090',
      ambGround: '#262c34',
      vignette: 0.45,
      vignetteColor: '#040810',
    },
  },
  // Zgariste: pojas pred zamkom posle pohoda horde, pepeo, ugljen, crven odsjaj pozara i dim u vazduhu
  zgariste: {
    grassA: '#3e3a2e',
    grassB: '#474234',
    path: '#5a4838',
    pathDark: '#4a3a2c',
    cobble: '#5e5a55',
    soil: '#2a2220',
    soilDark: '#1a1514',
    tuft: '#4a4432',
    leaf: '#3a3a2c',
    leaf2: '#44432f',
    trunk: '#2c2420',
    stone: '#625e58',
    stoneDark: '#4a4642',
    moss: null,
    look: {
      sky: '#40302e',
      fog: '#52403a',
      light: [-0.48, -0.6, -0.64],
      sun: '#c88a64',
      ambSky: '#5e4c50',
      ambGround: '#2c201e',
      vignette: 0.5,
      vignetteColor: '#0c0404',
    },
  },
  // Tabor: logor kasarni zla, crna zgazena zemlja, crvenkast odsjaj vatri
  tabor: {
    grassA: '#3a3630',
    grassB: '#433d34',
    path: '#4a3a30',
    pathDark: '#3c2f27',
    cobble: '#4e4945',
    soil: '#2a201a',
    soilDark: '#1c1612',
    stone: '#57504b',
    stoneDark: '#433d39',
    rock: '#4e4a47',
    rockDark: '#363230',
    cliff: '#4a4644',
    tuft: '#46402e',
    trunk: '#2e241e',
    leaf: '#363a2c',
    leaf2: '#40442f',
    wall: '#3e3028',
    wallTop: '#33271f',
    roof: '#5a2034',
    moss: null,
    look: {
      sky: '#3e2a30',
      fog: '#4a3438',
      light: [-0.45, -0.6, -0.65],
      sun: '#c08a70',
      ambSky: '#5a4a5a',
      ambGround: '#2a1e22',
      vignette: 0.5,
      vignetteColor: '#0c0305',
    },
  },
};

const cache = new Map();
export function terrainTheme(id) {
  if (cache.has(id)) return cache.get(id);
  const known = !!OWN[id];
  const old = THEMES[id] && !known ? conv(rawOf(THEMES[id])) : {};
  const own = OWN[id] ?? {};
  const th = conv({ ...BASE, ...own, look: { ...BASE.look, ...(own.look ?? {}) } });
  // stara tema (npr. iz TD verzije) zadrzava svoje boje tla gde ih ima
  Object.assign(th, old);
  th.id = known || THEMES[id] ? id : 'dolina';
  th.moss ??= null;
  cache.set(id, th);
  return th;
}

// THEMES iz render/themes.js su vec pretvorene u [r,g,b]; vracamo ih kao hex da bi conv bio jedinstven.
const toHex = c =>
  '#' +
  c
    .map(v =>
      Math.round(v * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
function rawOf(t) {
  const out = {};
  for (const [k, v] of Object.entries(t)) {
    if (Array.isArray(v) && v.length === 3 && typeof v[0] === 'number') out[k] = toHex(v);
    else if (k === 'look' && v)
      out[k] = Object.fromEntries(
        Object.entries(v).map(([a, b]) => [a, Array.isArray(b) && b.length === 3 && a !== 'light' ? toHex(b) : b]),
      );
    else if (Array.isArray(v) && Array.isArray(v[0])) out[k] = v.map(toHex);
  }
  return out;
}
