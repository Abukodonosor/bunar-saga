// Mali WebGL2 renderer bez biblioteka. Sve instancirano (najvise dva draw poziva po obliku):
// 1) osvetljeni low-poly oblici (jedno usmereno svetlo + ambijent nebo/tlo, flat shading), neprovidni pa providni
//    prolaz (cestice, voda, stit); izmaglica van mape i laznji AO pri tlu,
// 2) blob senke (krug sa mekom ivicom racunat u shaderu, bez teksture),
// 3) billboard sprite-ovi iz pixel atlasa (likovi, trake zivota), okrenuti ka kameri,
// 4) vinjeta preko celog ekrana (samo blend, bez render target-a).
// Upotreba po frejmu: begin() -> setLook()? -> shape()/blob()/sprite() -> draw(camera). Izgled (tema) ostaje do
// sledeceg setLook-a; drawTerrain ga postavlja sam.
import { MESHES } from './meshes.js';

// Po instanci: pozicija + rotacija oko Y, velicina, boja, pa nagib (oko X, oko Z, pre rotacije oko Y) i sjaj.
// Nagib je oko osnove dela, pa krila, ruke i tockovi mogu da se okrecu oko svog zgloba.
const LIT_VS = `#version 300 es
layout(location=0) in vec3 a_pos;
layout(location=1) in vec3 a_nrm;
layout(location=2) in vec4 i_posRot;
layout(location=3) in vec3 i_scale;
layout(location=4) in vec4 i_color;
layout(location=5) in vec3 i_extra; // nagib x, nagib z, sjaj
uniform mat4 u_vp;
out vec3 v_nrm;
out vec4 v_col;
out vec3 v_wp;
out float v_glow;
vec3 tilt(vec3 p, float ax, float az) {
  float c = cos(az), s = sin(az);
  p = vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
  c = cos(ax);
  s = sin(ax);
  return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
}
void main() {
  float c = cos(i_posRot.w), s = sin(i_posRot.w);
  vec3 p = tilt(a_pos * i_scale, i_extra.x, i_extra.y);
  p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
  vec3 n = tilt(a_nrm / i_scale, i_extra.x, i_extra.y);
  v_nrm = vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z);
  v_col = i_color;
  v_glow = i_extra.z;
  v_wp = p + i_posRot.xyz;
  gl_Position = u_vp * vec4(v_wp, 1.0);
}`;
// Tackasta svetla efekata (munje, eksplozije, vatra, bunar): mali niz u uniformama, deli ga i voxel shader.
// Bez senki; meki pad sa kvadratom rastojanja i deo svetla i za lica okrenuta od izvora (da se tlo jasno obasja).
// u_expo (1 = obicno) blago zatamni scenu pred ultimate, pa svetla magije jace iskoce.
export const MAX_LIGHTS = 12;
export const LIGHT_GLSL = `
#define MAX_LIGHTS ${MAX_LIGHTS}
uniform float u_expo;
uniform int u_nl;
uniform vec4 u_lp[MAX_LIGHTS];
uniform vec3 u_lc[MAX_LIGHTS];
vec3 pointLights(vec3 n, vec3 wp) {
  vec3 acc = vec3(0.0);
  for (int i = 0; i < MAX_LIGHTS; i++) {
    if (i >= u_nl) break;
    vec3 L = u_lp[i].xyz - wp;
    float d = length(L);
    float k = clamp(1.0 - d / u_lp[i].w, 0.0, 1.0);
    acc += u_lc[i] * (k * k) * (0.4 + 0.6 * max(dot(n, L / max(d, 1e-3)), 0.0));
  }
  return acc;
}`;
const LIT_FS = `#version 300 es
precision highp float;
in vec3 v_nrm;
in vec4 v_col;
in vec3 v_wp;
in float v_glow;
uniform vec3 u_light;
uniform vec3 u_sun;
uniform vec3 u_ambSky;
uniform vec3 u_ambGround;
uniform vec3 u_fog;
uniform vec4 u_map; // centar mape xz, pola sirine/dubine
uniform vec2 u_fogRange;
${LIGHT_GLSL}
out vec4 o;
void main() {
  vec3 n = normalize(v_nrm);
  float sun = max(dot(n, -u_light), 0.0);
  vec3 amb = mix(u_ambGround, u_ambSky, n.y * 0.5 + 0.5);
  // laznji AO: bocne strane blizu tla su tamnije (zljebovi izmedju polja, kontakt modela sa tlom)
  float ao = mix(1.0, clamp(0.55 + v_wp.y * 1.1, 0.55, 1.0), 1.0 - abs(n.y));
  vec3 lit = (amb + u_sun * sun) * ao * u_expo + pointLights(n, v_wp);
  vec3 c = mix(v_col.rgb * lit, v_col.rgb, v_glow);
  // izmaglica samo van mape: dekor u daljini se stapa sa nebom, igraliste ostaje ostro
  vec2 d = max(abs(v_wp.xz - u_map.xy) - u_map.zw, 0.0);
  c = mix(c, u_fog, smoothstep(u_fogRange.x, u_fogRange.y, length(d)) * 0.85);
  o = vec4(c, v_col.a);
}`;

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

function program(gl, vs, fs) {
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const name = gl.getActiveUniform(p, i).name;
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
}

// Niz instanci koji raste po potrebi (bez alokacije svaki frejm).
function batch(stride) {
  let data = new Float32Array(stride * 64),
    n = 0;
  return {
    stride,
    get n() {
      return n;
    },
    get data() {
      return data;
    },
    reset: () => (n = 0),
    push(...v) {
      const i = this.slot(); // slot() moze da zameni niz: tek posle njega uzmi `data`
      data.set(v, i);
    },
    // mesto za jos jednu instancu (pomeraj u data); bez pravljenja niza po pozivu (cestice, horde)
    slot() {
      if ((n + 1) * stride > data.length) {
        const bigger = new Float32Array(data.length * 2);
        bigger.set(data);
        data = bigger;
      }
      return n++ * stride;
    },
  };
}

// Atributi instanci: [location, broj float-ova] redom u baferu.
function instanceVao(gl, base, attrs) {
  const vao = gl.createVertexArray(),
    buf = gl.createBuffer();
  gl.bindVertexArray(vao);
  base();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  const stride = attrs.reduce((s, [, n]) => s + n, 0) * 4;
  let off = 0;
  for (const [loc, n] of attrs) {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, off);
    gl.vertexAttribDivisor(loc, 1);
    off += n * 4;
  }
  gl.bindVertexArray(null);
  return { vao, buf };
}

const SHADOW = [0.05, 0.08, 0.1];

// Podrazumevani izgled (svetlo, nebo, izmaglica); teme ga menjaju preko setLook.
export const DEFAULT_LOOK = {
  sky: [0.53, 0.72, 0.86],
  light: [-0.45, -0.8, -0.35],
  sun: [0.75, 0.71, 0.64],
  ambSky: [0.62, 0.68, 0.78],
  ambGround: [0.42, 0.38, 0.45],
  fog: [0.62, 0.78, 0.9],
  fogNear: 3,
  fogFar: 14,
  vignette: 0.25,
  vignetteColor: [0.05, 0.07, 0.12],
};

export const hex = s => {
  const v = parseInt(s.slice(1), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
};

// Naknadni prolaz: tamna kontura (1-2 px) oko svega sto je blize kameri od suseda, u tamnijoj nijansi BOJE
// tog bliskog objekta (kao 1px obris u Adventure Pack-u). Radi preko dubine celog ekrana, pa cena ne zavisi od
// broja cudovista.
const POST_VS = `#version 300 es
out vec2 v_uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
const POST_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_color;
uniform sampler2D u_depth;
uniform vec2 u_px;
uniform vec2 u_nf;
uniform float u_strength;
out vec4 o;
float lin(float d) { float z = d * 2.0 - 1.0; return 2.0 * u_nf.x * u_nf.y / (u_nf.y + u_nf.x - z * (u_nf.y - u_nf.x)); }
void main() {
  vec4 c = texture(u_color, v_uv);
  float dc = lin(texture(u_depth, v_uv).r);
  vec2 offs[4] = vec2[4](vec2(u_px.x, 0.0), vec2(-u_px.x, 0.0), vec2(0.0, u_px.y), vec2(0.0, -u_px.y));
  float best = dc;
  vec3 edge = c.rgb;
  for (int i = 0; i < 4; i++) {
    vec2 uv = v_uv + offs[i];
    float dn = lin(texture(u_depth, uv).r);
    // sused je znatno blizi: ovaj piksel je odmah iza ivice bliskog objekta -> obris u njegovoj tamnoj boji
    if (dc - dn > max(0.06, dc * 0.025) && dn < best) {
      best = dn;
      edge = texture(u_color, uv).rgb * 0.32;
    }
  }
  o = vec4(mix(c.rgb, edge, best < dc ? u_strength : 0.0), 1.0);
}`;

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true });
  if (!gl) throw new Error('WebGL2 nije dostupan u ovom browseru.');
  const lit = program(gl, LIT_VS, LIT_FS),
    blobP = program(gl, BLOB_VS, BLOB_FS),
    spriteP = program(gl, SPRITE_VS, SPRITE_FS),
    vigP = program(gl, VIG_VS, VIG_FS),
    vigVao = gl.createVertexArray(),
    postP = program(gl, POST_VS, POST_FS),
    decalP = program(gl, DECAL_VS, DECAL_FS),
    flashP = program(gl, VIG_VS, FLASH_FS);
  // svetla efekata: [x, y, z, poluprecnik] i [r, g, b] (boja * jacina) po svetlu; puni ih setLights svaki frejm
  const lightPos = new Float32Array(MAX_LIGHTS * 4),
    lightCol = new Float32Array(MAX_LIGHTS * 3),
    flash = [0, 0, 0, 0];
  let nLights = 0,
    expo = 1,
    lastCam = null;
  let look = DEFAULT_LOOK,
    lookSrc = null,
    post = null, // { outline } ili null (bez naknadnog prolaza, kao ranije)
    fbo = null;
  const passes = []; // dodatni prolazi (npr. voxel modeli) posle punih oblika, dele dubinu sa scenom
  // Ekran u teksturu boje + dubine (za konture); pravi se iznova samo kad se promeni velicina platna.
  function target() {
    const w = canvas.width,
      h = canvas.height;
    if (fbo && fbo.w === w && fbo.h === h) return fbo;
    if (fbo) (gl.deleteFramebuffer(fbo.fb), gl.deleteTexture(fbo.color), gl.deleteTexture(fbo.depth));
    const tex = (internal, format, type) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null);
      for (const [k, v] of [
        [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
        [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    };
    const color = tex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE),
      depth = tex(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT),
      fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    fbo = { fb, color, depth, w, h };
    return fbo;
  }
  const map = [0, 0, 1e4, 1e4];

  const staticBuffer = data => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return b;
  };

  // Oblici: po obliku dva VAO-a (neprovidni i providni prolaz), isti raspored instanci.
  const shapes = {};
  for (const [name, mesh] of Object.entries(MESHES)) {
    const vb = staticBuffer(mesh);
    const layer = () => ({
      ...instanceVao(gl, () => {
        gl.bindBuffer(gl.ARRAY_BUFFER, vb);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      }, [
        [2, 4],
        [3, 3],
        [4, 4],
        [5, 3],
      ]),
      batch: batch(14),
    });
    // add: sjaj koji se SABIRA sa slikom (iskre, munje, plamen) - svetli i preko svetle trave
    shapes[name] = { count: mesh.length / 6, solid: layer(), glass: layer(), add: layer(), layer };
  }
  // Staticki slojevi (teren): instance se salju jednom, crtaju se svaki frejm u neprovidnom prolazu dok su vidljivi.
  const statics = new Set();
  const drawShapes = key => {
    for (const s of Object.values(shapes)) {
      const l = s[key];
      if (!l.batch.n) continue;
      upload(l.batch, l.buf);
      gl.bindVertexArray(l.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, s.count, l.batch.n);
    }
  };

  const quadCorners = (xs, ys) =>
    staticBuffer(
      new Float32Array([xs[0], ys[0], xs[1], ys[0], xs[1], ys[1], xs[0], ys[0], xs[1], ys[1], xs[0], ys[1]]),
    );
  const cornerAttr = vb => () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
  };
  const blobAttrs = [
    [1, 4],
    [2, 4],
  ];
  const blobs = { ...instanceVao(gl, cornerAttr(quadCorners([-1, 1], [-1, 1])), blobAttrs), batch: batch(8) };
  const rings = { ...instanceVao(gl, cornerAttr(quadCorners([-1, 1], [-1, 1])), blobAttrs), batch: batch(8) };
  const spriteAttrs = [
    [1, 3],
    [2, 2],
    [3, 4],
    [4, 4],
  ];
  const sprites = { ...instanceVao(gl, cornerAttr(quadCorners([-0.5, 0.5], [0, 1])), spriteAttrs), batch: batch(13) };
  // natpisi preko svega (brojevi stete): crtaju se posle konture, bez dubine
  const overlay = { ...instanceVao(gl, cornerAttr(quadCorners([-0.5, 0.5], [0, 1])), spriteAttrs), batch: batch(13) };
  const decalAttrs = [
    [1, 4],
    [2, 4],
    [3, 4],
  ];
  const decals = { ...instanceVao(gl, cornerAttr(quadCorners([-1, 1], [-1, 1])), decalAttrs), batch: batch(12) };
  const decalsAdd = { ...instanceVao(gl, cornerAttr(quadCorners([-1, 1], [-1, 1])), decalAttrs), batch: batch(12) };
  const setLightUniforms = (u, cam) => {
    gl.uniform1f(u.u_expo, expo);
    gl.uniform1i(u.u_nl, nLights);
    if (nLights) {
      gl.uniform4fv(u['u_lp[0]'], lightPos);
      gl.uniform3fv(u['u_lc[0]'], lightCol);
    }
    return cam;
  };

  const put = (b, x, y, z, sx, sy, sz, rot, c, a, rx, rz, glow) => {
    const i = b.slot(),
      d = b.data;
    d[i] = x;
    d[i + 1] = y;
    d[i + 2] = z;
    d[i + 3] = rot;
    d[i + 4] = sx;
    d[i + 5] = sy;
    d[i + 6] = sz;
    d[i + 7] = c[0];
    d[i + 8] = c[1];
    d[i + 9] = c[2];
    d[i + 10] = a;
    d[i + 11] = rx;
    d[i + 12] = rz;
    d[i + 13] = glow;
  };
  const spritePut = (b, x, y, z, w, h, rect, tint) => {
    const [W, H] = atlasSize,
      i = b.slot(),
      d = b.data;
    d[i] = x;
    d[i + 1] = y;
    d[i + 2] = z;
    d[i + 3] = w;
    d[i + 4] = h;
    d[i + 5] = rect[0] / W;
    d[i + 6] = rect[1] / H;
    d[i + 7] = (rect[0] + rect[2]) / W;
    d[i + 8] = (rect[1] + rect[3]) / H;
    d[i + 9] = tint[0];
    d[i + 10] = tint[1];
    d[i + 11] = tint[2];
    d[i + 12] = tint[3];
  };
  let atlas = null,
    atlasSize = [1, 1];
  const upload = (b, buf) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, b.data.subarray(0, b.n * b.stride), gl.DYNAMIC_DRAW);
  };

  return {
    gl,
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2),
        w = Math.round(canvas.clientWidth * dpr),
        h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      return w / Math.max(1, h);
    },
    // Atlas pixel sprite-ova (canvas). Koordinate u sprite() su u pikselima atlasa.
    setAtlas(img) {
      atlas ??= gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, atlas);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      atlasSize = [img.width, img.height];
    },
    begin() {
      for (const s of Object.values(shapes)) (s.solid.batch.reset(), s.glass.batch.reset(), s.add.batch.reset());
      blobs.batch.reset();
      rings.batch.reset();
      sprites.batch.reset();
      overlay.batch.reset();
      decals.batch.reset();
      decalsAdd.batch.reset();
    },
    // Izgled scene (tema): delovi koji nedostaju ostaju podrazumevani. `size` je {w, h} mape (za izmaglicu).
    setLook(l = {}, size = null) {
      // zove se svaki frejm sa istom temom: novi objekat samo kad se tema promeni
      if (l !== lookSrc) ((look = { ...DEFAULT_LOOK, ...l }), (lookSrc = l));
      if (size) ((map[0] = map[2] = size.w / 2), (map[1] = map[3] = size.h / 2));
    },
    // Oblik: ime iz MESHES, pozicija osnove, velicina, rotacija oko Y, boja [r,g,b] (0-1).
    // a < 1 ide u providni prolaz; rx/rz nagib oko osnove (rad); glow 0-1 = koliko ne zavisi od svetla.
    shape(name, x, y, z, sx, sy, sz, rot, c, a = 1, rx = 0, rz = 0, glow = 0) {
      put(shapes[name][a < 0.999 ? 'glass' : 'solid'].batch, x, y, z, sx, sy, sz, rot, c, a, rx, rz, glow);
    },
    // Isto kao shape, ali svetlo koje se sabira sa slikom (bez senke, ne pise dubinu): iskre, munje, plamen, sjaj.
    glow(name, x, y, z, sx, sy, sz, rot, c, a = 1, rx = 0, rz = 0) {
      put(shapes[name].add.batch, x, y, z, sx, sy, sz, rot, c, a, rx, rz, 1);
    },
    // Nalepnica na tlu: centar, pola sirine (x) i pola duzine (lokalno z), rotacija oko Y (lokalno +z ide u
    // (sin rot, cos rot)), kind/p kao u DECAL_FS, boja [r,g,b], providnost; add = svetlo koje se sabira.
    decal(x, y, z, hw, hl, rot, kind, p, c, a = 1, add = false) {
      const b = (add ? decalsAdd : decals).batch,
        i = b.slot(),
        d = b.data;
      d[i] = x;
      d[i + 1] = y;
      d[i + 2] = z;
      d[i + 3] = rot;
      d[i + 4] = hw;
      d[i + 5] = hl;
      d[i + 6] = kind;
      d[i + 7] = p;
      d[i + 8] = c[0];
      d[i + 9] = c[1];
      d[i + 10] = c[2];
      d[i + 11] = a;
    },
    // Svetla efekata za ovaj frejm: pos [x,y,z,poluprecnik]*n, col [r,g,b]*n (vec pomnozeno jacinom).
    setLights(pos, col, n) {
      nLights = Math.max(0, Math.min(MAX_LIGHTS, n));
      for (let i = 0; i < nLights * 4; i++) lightPos[i] = pos[i];
      for (let i = 0; i < nLights * 3; i++) lightCol[i] = col[i];
    },
    // Ekran: bljesak [r,g,b,a] (sabira se preko slike) i ekspozicija scene (1 = obicno, manje = tamnije).
    setScreen(f = null, e = 1) {
      if (f) for (let i = 0; i < 4; i++) flash[i] = f[i];
      else flash[3] = 0;
      expo = e;
    },
    // svetla i ekspozicija za druge prolaze (voxel modeli koriste iste uniforme)
    lightUniforms: setLightUniforms,
    // kamera poslednjeg crtanja (zum za efekte koji moraju da se vide i iz daleka)
    get cam() {
      return lastCam;
    },
    // Staticki sloj oblika `name`: set(data, n) salje n instanci (14 float-ova po instanci, isti raspored kao
    // shape(): x, y, z, rot, sx, sy, sz, r, g, b, a, rx, rz, glow) jednom; `visible` ukljucuje crtanje (odsecanje
    // van kamere); dispose() oslobadja bafer. Za teren koji se ne menja, da se ne salje ponovo svaki frejm.
    staticLayer(name) {
      const s = shapes[name],
        { vao, buf } = s.layer();
      const st = {
        vao,
        count: s.count,
        n: 0,
        visible: true,
        set(data, n = data.length / 14) {
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 14), gl.STATIC_DRAW);
          st.n = n;
        },
        dispose() {
          statics.delete(st);
          gl.deleteBuffer(buf);
          gl.deleteVertexArray(vao);
        },
      };
      statics.add(st);
      return st;
    },
    // Mrlja na tlu (senka ili efekat), boja [r,g,b] (0-1).
    blob(x, z, r, alpha = 0.35, y = 0.02, c = SHADOW) {
      blobs.batch.push(x, y, z, r, c[0], c[1], c[2], alpha);
    },
    // Prsten na tlu (domet kule, talas leda).
    ring(x, z, r, c, alpha = 0.8, y = 0.03) {
      rings.batch.push(x, y, z, r, c[0], c[1], c[2], alpha);
    },
    // Sprite: osnova na (x,y,z), velicina u svetu, pravougaonik u atlasu [sx, sy, sw, sh], boja [r,g,b,a].
    sprite(x, y, z, w, h, rect, tint = [1, 1, 1, 1]) {
      spritePut(sprites.batch, x, y, z, w, h, rect, tint);
    },
    // Sprite preko svega (posle konture, bez dubine, glatko bledi): brojevi stete, oznake.
    overlaySprite(x, y, z, w, h, rect, tint = [1, 1, 1, 1]) {
      spritePut(overlay.batch, x, y, z, w, h, rect, tint);
    },
    // Dodatni prolaz crtanja: fn(cam, look) se zove posle punih oblika (deli dubinu, pa se sve pravilno preklapa).
    addPass(fn) {
      passes.push(fn);
      return () => passes.splice(passes.indexOf(fn), 1);
    },
    get look() {
      return look;
    },
    // granice mape [cx, cz, pola sirine, pola dubine] za izmaglicu: dodatni prolazi je racunaju isto kao teren
    get mapRect() {
      return map;
    },
    // Naknadni prolaz: { outline: 0-1 } ukljucuje konture; null iskljucuje.
    setPost(p) {
      post = p;
    },
    draw(cam, clear = look.sky) {
      const usePost = post && post.outline > 0;
      if (usePost) gl.bindFramebuffer(gl.FRAMEBUFFER, target().fb);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(clear[0], clear[1], clear[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);

      gl.useProgram(lit.p);
      gl.uniformMatrix4fv(lit.u.u_vp, false, cam.vp);
      gl.uniform3fv(lit.u.u_light, look.light);
      gl.uniform3fv(lit.u.u_sun, look.sun);
      gl.uniform3fv(lit.u.u_ambSky, look.ambSky);
      gl.uniform3fv(lit.u.u_ambGround, look.ambGround);
      gl.uniform3fv(lit.u.u_fog, look.fog);
      gl.uniform4fv(lit.u.u_map, map);
      gl.uniform2f(lit.u.u_fogRange, look.fogNear, look.fogFar);
      lastCam = setLightUniforms(lit.u, cam);
      drawShapes('solid');
      for (const st of statics) {
        if (!st.visible || !st.n) continue;
        gl.bindVertexArray(st.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, st.count, st.n);
      }
      for (const fn of passes) fn(cam, look);

      if (sprites.batch.n && atlas) {
        gl.useProgram(spriteP.p);
        gl.uniformMatrix4fv(spriteP.u.u_vp, false, cam.vp);
        gl.uniform3fv(spriteP.u.u_right, cam.right);
        gl.uniform3fv(spriteP.u.u_up, cam.up);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, atlas);
        gl.uniform1i(spriteP.u.u_tex, 0);
        gl.uniform1f(spriteP.u.u_cut, 0.5);
        upload(sprites.batch, sprites.buf);
        gl.bindVertexArray(sprites.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, sprites.batch.n);
      }

      // senke posle svega neprovidnog: ne pisu dubinu, pa se ne seku medjusobno
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(blobP.p);
      gl.uniformMatrix4fv(blobP.u.u_vp, false, cam.vp);
      for (const [b, ring] of [
        [blobs, 0],
        [rings, 1],
      ]) {
        if (!b.batch.n) continue;
        gl.uniform1f(blobP.u.u_ring, ring);
        upload(b.batch, b.buf);
        gl.bindVertexArray(b.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, b.batch.n);
      }
      const drawDecals = b => {
        if (!b.batch.n) return;
        upload(b.batch, b.buf);
        gl.bindVertexArray(b.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, b.batch.n);
      };
      if (decals.batch.n || decalsAdd.batch.n) {
        gl.useProgram(decalP.p);
        gl.uniformMatrix4fv(decalP.u.u_vp, false, cam.vp);
        drawDecals(decals);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        drawDecals(decalsAdd);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }
      // providni oblici (cestice, voda, stit) posle senki, da senke ne padaju preko njih; zadnja lica se ne crtaju
      gl.useProgram(lit.p);
      gl.enable(gl.CULL_FACE);
      drawShapes('glass');
      // sjaj se sabira (redosled nije bitan), pa ide poslednji
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      drawShapes('add');
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.CULL_FACE);
      gl.depthMask(true);
      if (usePost) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        gl.useProgram(postP.p);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, fbo.color);
        gl.uniform1i(postP.u.u_color, 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, fbo.depth);
        gl.uniform1i(postP.u.u_depth, 1);
        const px = Math.max(1, Math.round(Math.min(window.devicePixelRatio || 1, 2)));
        gl.uniform2f(postP.u.u_px, px / canvas.width, px / canvas.height);
        gl.uniform2f(postP.u.u_nf, cam.near ?? 0.5, cam.far ?? 200);
        gl.uniform1f(postP.u.u_strength, post.outline);
        gl.bindVertexArray(vigVao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.activeTexture(gl.TEXTURE0);
        gl.enable(gl.BLEND);
      }
      if (look.vignette > 0) {
        gl.disable(gl.DEPTH_TEST);
        gl.useProgram(vigP.p);
        gl.uniform1f(vigP.u.u_vig, look.vignette);
        gl.uniform3fv(vigP.u.u_vigColor, look.vignetteColor);
        gl.bindVertexArray(vigVao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      if (flash[3] > 0.003) {
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.useProgram(flashP.p);
        gl.uniform4fv(flashP.u.u_c, flash);
        gl.bindVertexArray(vigVao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }
      if (overlay.batch.n && atlas) {
        gl.useProgram(spriteP.p);
        gl.uniformMatrix4fv(spriteP.u.u_vp, false, cam.vp);
        gl.uniform3fv(spriteP.u.u_right, cam.right);
        gl.uniform3fv(spriteP.u.u_up, cam.up);
        gl.uniform1f(spriteP.u.u_cut, 0.02);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, atlas);
        gl.uniform1i(spriteP.u.u_tex, 0);
        upload(overlay.batch, overlay.buf);
        gl.bindVertexArray(overlay.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, overlay.batch.n);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
    },
  };
}
