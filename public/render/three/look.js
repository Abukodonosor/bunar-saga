// Art direkcija Three backenda: realisticna fantazija (docs/THREE-REALISTIC.md). Prevodi izgled igre (tema oblasti
// `look` + raspolozenje `mood`, isti podaci kao za stari renderer) u svetlo, nebo, maglu i obradu slike. CISTO (samo
// brojevi, bez Three-a), testira se u node-u.
//
// Ideja: ista paleta i smer svetla kao u igri, ali "plavi cas": mesec je hladan i nizak sa dugim mekim senkama,
// nebo daje plavicast ambijent, a toplo dolazi od tackastih svetala (baklje, Bunar, magije). Nocni grading starog
// renderera (zasicenje, kontrast, tonovi senki i svetla) se cuva, bloom je jaci jer u HDR-u svetli samo magija.

const norm = v => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const mul = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Podesavanja po nivou grafike: senka, broj tackastih svetala (stalan, da se shaderi ne prevode), obrada slike, gustina
// ukrasa (trava, magla) i razmera rezolucije.
export const LEVELS = {
  high: { shadow: 2048, lights: 12, msaa: 4, bloom: true, grade: true, dress: 1, dpr: 1.5 },
  medium: { shadow: 1024, lights: 6, msaa: 2, bloom: true, grade: true, dress: 0.35, dpr: 1 },
  low: { shadow: 0, lights: 2, msaa: 0, bloom: false, grade: false, dress: 0, dpr: 0.75 },
};
export const levelOf = gfx => LEVELS[gfx] ?? LEVELS.high;

// Nivo posle grafickih opcija igraca (common.js GFX_OPTIONS): opcija samo gasi ono sto nivo ima, nikad ne pali vise.
// grass/motes/mist su gustine ukrasa livade (trava, svici i iskre, magla pri tlu), inace iste kao `dress`.
export function applyOptions(lv, o = {}) {
  const off = k => o[k] === false;
  return {
    ...lv,
    shadow: off('shadows') ? 0 : lv.shadow,
    bloom: lv.bloom && !off('bloom'),
    grade: lv.grade && !off('grade'),
    msaa: off('aa') ? 0 : lv.msaa,
    grass: off('grass') ? 0 : lv.dress,
    motes: off('motes') ? 0 : lv.dress,
    mist: off('mist') ? 0 : lv.dress,
  };
}

// Three deli difuzno svetlo sa pi (Lambert), stari renderer nije: ista boja svetla daje istu svetlinu pomnozena sa pi.
const PI = Math.PI;

// look: tema (DEFAULT_LOOK + oblast), mood: MOODS.* iz render/common.js. Vraca sve sto renderer postavlja jednom po frejmu.
export function sceneParams(look, mood) {
  const night = !!mood?.grade?.tone;
  const L = norm(mood?.light ?? look.light);
  // mesec malo nize nego u starom rendereru: duze senke, vise oblika na reljefu
  const dir = night ? norm([L[0], L[1] * 0.8, L[2]]) : L;
  let sun = mood?.sun ? mul(look.sun, mood.sun) : look.sun;
  let sky = mood?.amb ? mul(look.ambSky, mood.amb) : look.ambSky;
  let ground = mood?.amb ? mul(look.ambGround, mood.amb) : look.ambGround;
  const fog = mood?.fog ?? look.fog;
  if (night) {
    // plavi cas: hladniji mesec, ambijent nebo plavo-ljubicast, tlo toplije (odsjaj zemlje)
    sun = mul(sun, [0.92, 0.98, 1.12]);
    sky = lerp(sky, [0.32, 0.38, 0.6], 0.35);
    ground = lerp(ground, [0.24, 0.2, 0.18], 0.3);
  }
  const g = mood?.grade ?? {};
  return {
    dir,
    // jak mesec, slabiji ambijent: senke i oblik se vide (stari renderer je bio ravniji)
    sun: { color: sun, intensity: PI * (night ? 1.5 : 1.1) },
    hemi: { sky, ground, intensity: PI * (night ? 0.42 : 0.7) },
    // IBL iz proceduralnog neba: samo odsjaji (metal, voda, led) i malo punjenja senki
    env: night ? 0.3 : 0.45,
    sky: lerp(mood?.sky ?? look.sky, [0.05, 0.06, 0.12], night ? 0.3 : 0),
    fog,
    fogRange: [look.fogNear, look.fogFar],
    haze: night ? 0.005 : 0.003,
    mistColor: night ? [0.3, 0.36, 0.5] : [0.7, 0.75, 0.82],
    rim: mul(lerp(sun, [0.6, 0.66, 0.85], 0.5), [0.9, 0.95, 1.1]),
    exposure: (g.expo ?? 1) * (night ? 1.05 : 1),
    grade: {
      sat: g.sat ?? 1,
      con: g.con ?? 0,
      shadow: g.shadow ?? [1, 1, 1],
      high: g.high ?? [1, 1, 1],
    },
    bloom: { strength: night ? 0.45 : 0.3, threshold: 1.1, radius: 0.5 },
    vignette: g.vig ?? look.vignette ?? 0,
    vignetteColor: g.vigColor ?? look.vignetteColor ?? [0, 0, 0],
  };
}
