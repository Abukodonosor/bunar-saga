// GLSL koji Three engine koristi uz svoje materijale: oblici na tlu (senke, prstenovi, nalepnice), sprite-ovi,
// bljesak i vinjeta (RawShaderMaterial u renderer.js), i sum + pogadjanje materijala terena (materials.js).
const BLOB_VS = `#version 300 es
layout(location=0) in vec2 a_corner;
layout(location=1) in vec4 i_blob; // x, y, z, poluprecnik
layout(location=2) in vec4 i_color;
uniform mat4 u_vp;
out vec2 v_uv;
out vec4 v_c;
void main() {
  v_uv = a_corner;
  v_c = i_color;
  gl_Position = u_vp * vec4(i_blob.x + a_corner.x * i_blob.w, i_blob.y, i_blob.z + a_corner.y * i_blob.w, 1.0);
}`;
const BLOB_FS = `#version 300 es
precision mediump float;
in vec2 v_uv;
in vec4 v_c;
uniform float u_ring;
out vec4 o;
void main() {
  float d = length(v_uv);
  // u_ring = 0: meka mrlja (senka); u_ring = 1: prsten (domet, talas leda, eksplozija)
  float blob = 1.0 - smoothstep(0.35, 1.0, d);
  float ring = smoothstep(0.78, 0.9, d) * (1.0 - smoothstep(0.94, 1.0, d)) + 0.1 * (1.0 - smoothstep(0.9, 1.0, d));
  o = vec4(v_c.rgb, v_c.a * mix(blob, ring, u_ring));
}`;

const SPRITE_VS = `#version 300 es
layout(location=0) in vec2 a_corner; // x u [-0.5, 0.5], y u [0, 1]
layout(location=1) in vec3 i_pos;
layout(location=2) in vec2 i_size;
layout(location=3) in vec4 i_uv;
layout(location=4) in vec4 i_tint;
uniform mat4 u_vp;
uniform vec3 u_right;
uniform vec3 u_up;
out vec2 v_uv;
out vec4 v_tint;
void main() {
  v_uv = mix(i_uv.xy, i_uv.zw, vec2(a_corner.x + 0.5, 1.0 - a_corner.y));
  v_tint = i_tint;
  vec3 p = i_pos + u_right * a_corner.x * i_size.x + u_up * a_corner.y * i_size.y;
  gl_Position = u_vp * vec4(p, 1.0);
}`;
const SPRITE_FS = `#version 300 es
precision mediump float;
in vec2 v_uv;
in vec4 v_tint;
uniform sampler2D u_tex;
uniform float u_cut; // 0.5 u sceni (bez blend-a); malo za natpise preko svega (blede glatko)
out vec4 o;
void main() {
  vec4 c = texture(u_tex, v_uv) * v_tint;
  if (c.a < u_cut) discard;
  o = c;
}`;

// Nalepnice na tlu (decal): pravougaonik okrenut oko Y, oblik se racuna u shaderu (bez teksture).
// kind: 0 meka mrlja, 1 prsten (p = debljina), 2 pravougaonik (p = popuna, ivica jaca), 3 isecak/kupa
// (p = pola ugla, napred je lokalni +z), 4 isprekidan prsten koji se okrece (p = faza), 5 tanka pukotina/crta.
const DECAL_VS = `#version 300 es
layout(location=0) in vec2 a_corner;
layout(location=1) in vec4 i_pos; // x, y, z, rot
layout(location=2) in vec4 i_shape; // pola sirine, pola duzine, kind, p
layout(location=3) in vec4 i_color;
uniform mat4 u_vp;
out vec2 v_uv;
out vec4 v_c;
out vec2 v_k;
void main() {
  v_uv = a_corner;
  v_c = i_color;
  v_k = i_shape.zw;
  float c = cos(i_pos.w), s = sin(i_pos.w);
  vec2 q = a_corner * i_shape.xy;
  gl_Position = u_vp * vec4(i_pos.x + c * q.x + s * q.y, i_pos.y, i_pos.z - s * q.x + c * q.y, 1.0);
}`;
const DECAL_FS = `#version 300 es
precision mediump float;
in vec2 v_uv;
in vec4 v_c;
in vec2 v_k;
out vec4 o;
void main() {
  float d = length(v_uv), k = v_k.x, p = v_k.y, a;
  if (k < 0.5) a = 1.0 - smoothstep(0.15, 1.0, d);
  else if (k < 1.5) {
    float inner = 1.0 - p;
    a = smoothstep(inner - 0.05, inner + 0.02, d) * (1.0 - smoothstep(0.95, 1.0, d));
    a += 0.18 * d * d * (1.0 - smoothstep(0.95, 1.0, d));
  } else if (k < 2.5) {
    vec2 q = abs(v_uv);
    float e = max(q.x, q.y * 0.98);
    a = (1.0 - smoothstep(0.93, 1.0, e)) * (p + (1.0 - p) * smoothstep(0.78, 0.95, q.x));
  } else if (k < 3.5) {
    float ang = abs(atan(v_uv.x, v_uv.y));
    float inside = (1.0 - smoothstep(p - 0.02, p + 0.02, ang)) * (1.0 - smoothstep(0.96, 1.0, d));
    float edge = max(smoothstep(0.84, 0.96, d), smoothstep(p - 0.1, p - 0.01, ang));
    a = inside * (0.28 + 0.72 * edge);
  } else if (k < 4.5) {
    float ang = atan(v_uv.y, v_uv.x) / 6.2831853;
    float dash = step(0.45, fract(ang * 20.0 + p));
    a = smoothstep(0.84, 0.9, d) * (1.0 - smoothstep(0.96, 1.0, d)) * (0.3 + 0.7 * dash) + 0.08 * d * d * step(d, 1.0);
  } else {
    a = (1.0 - smoothstep(0.2, 1.0, abs(v_uv.x))) * (1.0 - smoothstep(0.7, 1.0, abs(v_uv.y)));
  }
  o = vec4(v_c.rgb, v_c.a * clamp(a, 0.0, 1.0));
}`;

// Bljesak preko celog ekrana (ultimate, preobrazaj): dodaje svetlo, meko ka ivicama.
const FLASH_FS = `#version 300 es
precision mediump float;
in vec2 v_p;
uniform vec4 u_c;
out vec4 o;
void main() {
  o = vec4(u_c.rgb, u_c.a * (1.0 - 0.45 * smoothstep(0.2, 1.5, length(v_p))));
}`;

// Vinjeta: jedan trougao preko celog ekrana, bez render target-a (samo blend preko gotove slike).
const VIG_VS = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 v_p;
void main() {
  v_p = P[gl_VertexID];
  gl_Position = vec4(v_p, 0.0, 1.0);
}`;
const VIG_FS = `#version 300 es
precision mediump float;
in vec2 v_p;
uniform float u_vig;
uniform vec3 u_vigColor;
out vec4 o;
void main() {
  float d = length(v_p * vec2(0.85, 1.0));
  o = vec4(u_vigColor, u_vig * smoothstep(0.55, 1.45, d));
}`;

export const GROUND_GLSL = { BLOB_VS, BLOB_FS, SPRITE_VS, SPRITE_FS, DECAL_VS, DECAL_FS, FLASH_FS, VIG_VS, VIG_FS };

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
