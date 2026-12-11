// Zajednicki GLSL delovi scene (osvetljeni oblici + voxel modeli): senka iz usmerenog svetla (mesec), tackasta
// svetla, mat materijali sa proceduralnom teksturom po `mat` id-u, magla. Sve u jednom mestu, da teren, props i
// junaci izgledaju kao isti svet. Brojevi materijala su ugovor (ENGINE 7.11):
// 0 ravna boja, 1 zemlja, 2 kamen, 3 sneg, 4 blato, 5 trava, 6 kaldrma/staza, 7 drvo, 8 voda, 9 led, 10 metal.
export const MAX_LIGHTS = 16;
export const MAT = {
  flat: 0,
  dirt: 1,
  stone: 2,
  snow: 3,
  mud: 4,
  grass: 5,
  cobble: 6,
  wood: 7,
  water: 8,
  ice: 9,
  metal: 10,
};

// Sum bez tekstura (hash + value noise + fbm), dovoljno jeftin za svaki piksel terena.
export const NOISE_GLSL = `
float h21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float h31(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + 1.0), f.x), f.y);
}
float fbm(vec2 p) {
  return vnoise(p) * 0.55 + vnoise(p * 2.07 + 3.1) * 0.3 + vnoise(p * 4.31 + 7.7) * 0.15;
}`;

// Tekstura materijala: menja SVETLINU (i malo nijansu) boje instance, pa paleta nivoa i dalje odredjuje boju.
// spec: koliko materijal odbija mesec (mokro blato, voda, led, metal); ostalo je mat.
export const MATERIAL_GLSL = `
vec3 material(vec3 base, float mat, vec3 wp, vec3 n, out float spec) {
  spec = 0.0;
  int m = int(mat + 0.5);
  if (m == 0) return base;
  // projekcija: gornja lica po xz, bocna po (x+z, y)
  vec2 uv = abs(n.y) > 0.5 ? wp.xz : vec2(wp.x + wp.z, wp.y * 1.3);
  float big = fbm(uv * 0.35);
  float v = fbm(uv * 2.3);
  if (m == 1) { // zemlja: zrnca i tamni kamencici
    float peb = step(0.86, h21(floor(uv * 7.0)));
    return base * (0.72 + 0.42 * v + 0.12 * big) * (1.0 - 0.28 * peb);
  }
  if (m == 2 || m == 9) { // kamen (i led): nepravilni blokovi sa tamnim pukotinama
    vec2 g = uv * vec2(1.25, 1.7);
    g.x += floor(g.y) * 0.47;
    vec2 f = fract(g);
    float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) + (v - 0.5) * 0.06;
    float crack = 1.0 - smoothstep(0.01, 0.045, e);
    float tone = 0.78 + 0.3 * h21(floor(g));
    if (m == 9) {
      spec = 0.5;
      return mix(base * (1.0 + 0.12 * v), base * 0.55, crack * 0.6);
    }
    return base * tone * (0.82 + 0.3 * v) * (1.0 - 0.4 * crack);
  }
  if (m == 3) { // sneg: meki nanosi, plavicaste udubine, retko svetlucanje
    float drift = fbm(uv * 0.9);
    float sparkle = step(0.992, h21(floor(wp.xz * 24.0)));
    return base * (0.86 + 0.16 * drift) * mix(vec3(0.82, 0.88, 1.0), vec3(1.0), smoothstep(0.3, 0.8, drift)) + sparkle * 0.35;
  }
  if (m == 4) { // blato: tamno, barice koje se presijavaju
    float pud = smoothstep(0.55, 0.7, big + v * 0.3);
    spec = pud * 0.7;
    return base * (0.62 + 0.3 * v) * (1.0 - 0.3 * pud);
  }
  if (m == 5) { // trava: busenje i vlati
    float blades = vnoise(vec2(uv.x * 16.0, uv.y * 16.0 + uv.x * 3.0));
    return base * (0.66 + 0.3 * v + 0.22 * blades) * mix(vec3(0.92, 0.95, 0.85), vec3(1.0), big);
  }
  if (m == 6) { // kaldrma: zaobljeno kamenje, malter izmedju
    vec2 g = uv * 3.4 + vec2(vnoise(uv * 1.3), vnoise(uv * 1.3 + 5.0)) * 0.6;
    g.x += floor(g.y) * 0.5;
    vec2 f = fract(g) - 0.5;
    float d = length(f * vec2(1.0, 1.15)) + (v - 0.5) * 0.15;
    float stone = 1.0 - smoothstep(0.36, 0.5, d);
    float tone = 0.78 + 0.3 * h21(floor(g));
    return mix(base * 0.55, base * tone * (0.9 + 0.2 * v) * (1.05 - 0.3 * d), stone);
  }
  if (m == 7) { // drvo: daske i godovi
    vec2 g = vec2(uv.x * 0.7, uv.y * 3.2);
    float seam = 1.0 - smoothstep(0.0, 0.06, min(fract(g.y), 1.0 - fract(g.y)));
    float grain = vnoise(vec2(g.x * 2.0 + h21(vec2(floor(g.y))) * 9.0, fract(g.y) * 14.0));
    return base * (0.76 + 0.28 * grain) * (1.0 - 0.45 * seam);
  }
  if (m == 8) { // voda: talasici, odsjaj meseca
    spec = 1.0;
    float w = vnoise(uv * 1.6 + vec2(u_time * 0.25, u_time * 0.18)) + vnoise(uv * 3.1 - vec2(u_time * 0.3, 0.0)) * 0.5;
    return base * (0.75 + 0.3 * w);
  }
  // 10 metal: sitna zrnca, malo sjaja
  spec = 0.55;
  return base * (0.82 + 0.22 * fbm(uv * 9.0));
}`;

// Teren bez materijala (mat 0) dok ga nivo ne oznaci: materijal i tamna paleta se pogode iz boje (zelena = trava,
// siva = kamen, bela = sneg, plava = voda, smedja = zemlja, svetla peskovita = kaldrma). Svetlina polja se cuva kao
// mala varijacija, pa ostaje reljef, ali nestaje vedra sahovnica. Ukljucuje se samo za staticne slojeve (u_autoMat).
export const AUTOMAT_GLSL = `
float autoMat(inout vec3 c) {
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  float sat = (mx - mn) / max(mx, 1e-3), l = dot(c, vec3(0.299, 0.587, 0.114));
  float k = 0.86 + 0.4 * (l - 0.5);
  if (c.b > c.r * 1.08 && c.b > c.g * 0.98 && sat > 0.2) { c = vec3(0.10, 0.17, 0.23) * (0.8 + 0.5 * l); return 8.0; }
  if (l > 0.8 && sat < 0.16) { c = vec3(0.78, 0.82, 0.88) * (0.92 + 0.1 * l); return 3.0; }
  if (sat < 0.17) { c = vec3(0.33, 0.35, 0.38) * k * (0.7 + 0.5 * l); return 2.0; }
  if (c.g >= c.r && c.g >= c.b) { c = vec3(0.21, 0.27, 0.19) * k; return 5.0; }
  if (l > 0.55) { c = vec3(0.40, 0.37, 0.33) * k; return 6.0; }
  c = vec3(0.29, 0.24, 0.19) * k;
  return 1.0;
}`;

// Osvetljenje scene: ambijent nebo/tlo, mesec sa senkom (PCF), tackasta svetla, odsjaj (samo mokri materijali),
// izmaglica van mape. u_expo: ekspozicija (magija je ume zatamniti pre ultimate-a).
export const SCENE_GLSL = `
#define MAX_LIGHTS ${MAX_LIGHTS}
uniform vec3 u_light;
uniform vec3 u_sun;
uniform vec3 u_ambSky;
uniform vec3 u_ambGround;
uniform vec3 u_fog;
uniform vec4 u_map;
uniform vec2 u_fogRange;
uniform vec3 u_eye;
uniform float u_time;
uniform float u_expo;
uniform int u_nl;
uniform vec4 u_lp[MAX_LIGHTS];
uniform vec3 u_lc[MAX_LIGHTS];
uniform mat4 u_shadowVP;
uniform highp sampler2DShadow u_shadow;
uniform vec2 u_shadowPx; // velicina teksela senke; x = 0 iskljucuje senke
uniform float u_autoMat;
${NOISE_GLSL}
${MATERIAL_GLSL}
${AUTOMAT_GLSL}
float shadowAt(vec3 wp, vec3 n) {
  if (u_shadowPx.x <= 0.0) return 1.0;
  float ndl = dot(n, -u_light);
  vec4 p = u_shadowVP * vec4(wp + n * 0.05, 1.0);
  vec3 q = p.xyz / p.w * 0.5 + 0.5;
  if (q.x <= 0.0 || q.x >= 1.0 || q.y <= 0.0 || q.y >= 1.0 || q.z >= 1.0) return 1.0;
  float bias = 0.0008 + 0.0025 * (1.0 - clamp(ndl, 0.0, 1.0));
  float z = q.z - bias;
  vec2 o = u_shadowPx * 1.25;
  float s = texture(u_shadow, vec3(q.xy, z)) * 2.0;
  s += texture(u_shadow, vec3(q.xy + vec2(o.x, o.y), z));
  s += texture(u_shadow, vec3(q.xy + vec2(-o.x, o.y), z));
  s += texture(u_shadow, vec3(q.xy + vec2(o.x, -o.y), z));
  s += texture(u_shadow, vec3(q.xy + vec2(-o.x, -o.y), z));
  return s / 6.0;
}
vec3 pointLights(vec3 n, vec3 wp, vec3 base) {
  vec3 acc = vec3(0.0);
  for (int i = 0; i < MAX_LIGHTS; i++) {
    if (i >= u_nl) break;
    vec3 L = u_lp[i].xyz - wp;
    float d = length(L);
    float k = clamp(1.0 - d / u_lp[i].w, 0.0, 1.0);
    acc += u_lc[i] * (k * k) * (0.35 + 0.65 * max(dot(n, L / max(d, 1e-3)), 0.0));
  }
  return acc;
}
// ao: zapeceni AO (voxel) ili laznji AO pri tlu; rim: svetlo sa ivice (citljivost jedinica u mraku)
vec3 shade(vec3 base, vec3 n, vec3 wp, float glow, float ao, float rim, float spec) {
  float ndl = max(dot(n, -u_light), 0.0);
  float sh = ndl > 0.0 ? shadowAt(wp, n) : 0.0;
  vec3 amb = mix(u_ambGround, u_ambSky, n.y * 0.5 + 0.5) * ao;
  vec3 lit = (amb + u_sun * ndl * sh) * u_expo + pointLights(n, wp, base);
  vec3 c = base * lit;
  vec3 view = normalize(u_eye - wp);
  if (spec > 0.0) {
    vec3 hv = normalize(view - u_light);
    c += u_sun * spec * pow(max(dot(n, hv), 0.0), 40.0) * sh * 1.4;
  }
  if (rim > 0.0) {
    float r = pow(1.0 - max(dot(n, view), 0.0), 2.5);
    // hladno belo svetlo sa ivice ne zavisi samo od meseca: silueta se vidi i u senci
    c += rim * r * (u_sun * 0.9 + u_ambSky * 0.6 + vec3(0.28, 0.31, 0.38));
  }
  c = mix(c, base * 1.1 + 0.04, glow);
  // izmaglica samo van mape: dekor u daljini se stapa sa noci, igraliste ostaje ostro
  vec2 out_ = max(abs(wp.xz - u_map.xy) - u_map.zw, 0.0);
  return mix(c, u_fog, smoothstep(u_fogRange.x, u_fogRange.y, length(out_)) * 0.9);
}`;

// Dubina iz svetla (senka): samo polozaj, bez boje.
export const DEPTH_FS = `#version 300 es
precision mediump float;
void main() {}`;
