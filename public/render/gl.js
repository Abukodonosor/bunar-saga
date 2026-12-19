// Mali WebGL2 renderer bez biblioteka. Sve instancirano (najvise dva draw poziva po obliku):
// 1) osvetljeni low-poly oblici (jedno usmereno svetlo + ambijent nebo/tlo, flat shading), neprovidni pa providni
//    prolaz (cestice, voda, stit); izmaglica van mape i laznji AO pri tlu,
// 2) blob senke (krug sa mekom ivicom racunat u shaderu, bez teksture),
// 3) billboard sprite-ovi iz pixel atlasa (likovi, trake zivota), okrenuti ka kameri,
// 4) vinjeta preko celog ekrana (samo blend, bez render target-a).
// Upotreba po frejmu: begin() -> setLook()? -> shape()/blob()/sprite() -> draw(camera). Izgled (tema) ostaje do
// sledeceg setLook-a; drawTerrain ga postavlja sam.
import { MESHES } from './meshes.js';
import { SCENE_GLSL, DEPTH_FS, MAX_LIGHTS, MAT } from './shaders.js';
import { createPost, GRADE_NEUTRAL } from './post.js';
import { lookAt, multiply } from './mat4.js';

// Po instanci: pozicija + rotacija oko Y, velicina, boja, pa nagib (oko X, oko Z, pre rotacije oko Y), sjaj i
// materijal (`mat`, ENGINE 7.11). Nagib je oko osnove dela, pa krila, ruke i tockovi mogu da se okrecu oko zgloba.
const LIT_VS = `#version 300 es
layout(location=0) in vec3 a_pos;
layout(location=1) in vec3 a_nrm;
layout(location=2) in vec4 i_posRot;
layout(location=3) in vec3 i_scale;
layout(location=4) in vec4 i_color;
layout(location=5) in vec3 i_extra; // nagib x, nagib z, sjaj
layout(location=6) in float i_mat;
uniform mat4 u_vp;
out vec3 v_nrm;
out vec4 v_col;
out vec3 v_wp;
out float v_glow;
out float v_mat;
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
  v_mat = i_mat;
  v_wp = p + i_posRot.xyz;
  gl_Position = u_vp * vec4(v_wp, 1.0);
}`;
export { MAX_LIGHTS, MAT };
const LIT_FS = `#version 300 es
precision highp float;
in vec3 v_nrm;
in vec4 v_col;
in vec3 v_wp;
in float v_glow;
in float v_mat;
${SCENE_GLSL}
out vec4 o;
void main() {
  vec3 n = normalize(v_nrm);
  // laznji AO: bocne strane blizu tla su tamnije (zljebovi izmedju polja, kontakt modela sa tlom)
  float ao = mix(1.0, clamp(0.5 + v_wp.y * 1.1, 0.5, 1.0), 1.0 - abs(n.y));
  float spec, mat = v_mat;
  vec3 col = v_col.rgb;
  if (u_autoMat > 0.5 && mat < 0.5 && v_glow < 0.01) mat = autoMat(col);
  vec3 base = material(col, mat, v_wp, n, spec);
  o = vec4(shade(base, n, v_wp, v_glow, ao, 0.0, spec), v_col.a);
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

// Oblici na tlu i sprite-ovi su isti u oba backenda: Three backend (render/three) koristi ove shadere kao RawShaderMaterial.
export const GROUND_GLSL = { BLOB_VS, BLOB_FS, SPRITE_VS, SPRITE_FS, DECAL_VS, DECAL_FS, FLASH_FS, VIG_VS, VIG_FS };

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

// Raspolozenje (mood): menja svetlo BILO KOJE teme (mnozioci sunca/ambijenta, smer meseca, boja neba i magle) i
// grading posle scene. 'day' je neutralan (stare stranice izgledaju kao ranije); siege koristi 'night'.
export const MOODS = {
  day: { grade: GRADE_NEUTRAL },
  // dark fantasy (ENGINE 7.11): sumrak/noc, hladan mesec sa dugim senkama, prigusena paleta, topla svetla baklji
  night: {
    sun: [0.95, 1.0, 1.25],
    amb: [0.36, 0.39, 0.52],
    light: [-0.5, -0.62, -0.6],
    sky: [0.06, 0.07, 0.1],
    autoMat: true,
    snow: true, // fx.js pusta retke pahulje oko kamere
    fog: [0.06, 0.07, 0.1],
    grade: {
      tone: 1,
      expo: 1.3,
      sat: 0.78,
      con: 0.22,
      shadow: [0.82, 0.92, 1.12],
      high: [1.08, 1.0, 0.9],
      vig: 0.4,
      vigColor: [0.01, 0.012, 0.02],
      bloom: 0.55,
      bloomThr: 0.88,
      fog: 0.35,
      fogColor: [0.05, 0.06, 0.09],
      ssao: 0.55,
    },
  },
};

// Kvalitet grafike: 'high' (senke, bloom, SSAO, puna rezolucija), 'medium' (senke i bloom, bez SSAO, ~85%
// rezolucije) ili 'low' (bez senki i obrade, 70% rezolucije). Izbor igraca je jos i 'auto' (podrazumevano): nivo
// tada bira autoquality.js po vremenu frejma. Pamti se izbor igraca, ne trenutni automatski nivo.
const GFX_KEY = 'tda.gfx';
export const GFX_LEVELS = ['low', 'medium', 'high'];
const DPR_SCALE = { high: 1, medium: 0.85, low: 0.7 };
export function readGfx() {
  try {
    const v = globalThis.localStorage?.getItem(GFX_KEY);
    return GFX_LEVELS.includes(v) ? v : 'auto';
  } catch {
    return 'auto';
  }
}

// Ortogonalna projekcija (senka iz usmerenog svetla).
function ortho(l, r, b, t, n, f) {
  const o = new Float32Array(16);
  o[0] = 2 / (r - l);
  o[5] = 2 / (t - b);
  o[10] = -2 / (f - n);
  o[12] = -(r + l) / (r - l);
  o[13] = -(t + b) / (t - b);
  o[14] = -(f + n) / (f - n);
  o[15] = 1;
  return o;
}
const norm3 = v => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const mul3 = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true });
  if (!gl) throw new Error('WebGL2 nije dostupan u ovom browseru.');
  const lit = program(gl, LIT_VS, LIT_FS),
    litDepth = program(gl, LIT_VS, DEPTH_FS),
    blobP = program(gl, BLOB_VS, BLOB_FS),
    spriteP = program(gl, SPRITE_VS, SPRITE_FS),
    vigP = program(gl, VIG_VS, VIG_FS),
    vigVao = gl.createVertexArray(),
    decalP = program(gl, DECAL_VS, DECAL_FS),
    flashP = program(gl, VIG_VS, FLASH_FS),
    postFx = createPost(gl, program);
  // svetla efekata: [x, y, z, poluprecnik] i [r, g, b] (boja * jacina) po svetlu; puni ih setLights svaki frejm
  const lightPos = new Float32Array(MAX_LIGHTS * 4),
    lightCol = new Float32Array(MAX_LIGHTS * 3),
    flash = [0, 0, 0, 0];
  let nLights = 0,
    expo = 1,
    lastCam = null,
    frame = 0,
    gfxPref = readGfx(),
    gfx = gfxPref === 'auto' ? 'high' : gfxPref,
    mood = MOODS.day;
  const time0 = performance.now();
  let look = DEFAULT_LOOK,
    lookSrc = null,
    post = null; // { outline } ili null (bez naknadnog prolaza, kao ranije)
  const passes = []; // dodatni prolazi (npr. voxel modeli) posle punih oblika, dele dubinu sa scenom
  const shadowPasses = []; // isti modeli u mapu senke: fn(lightVP)
  // Senka: mapa dubine iz meseca, poredjenje u hardveru (sampler2DShadow + linearni filter = mek PCF)
  const SHADOW_SIZE = 2048;
  const depthTex = (size, compare) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (compare) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    }
    return t;
  };
  let shadowMap = null; // pravi se tek kad zatreba (nizak kvalitet je nema)
  const noShadow = depthTex(1, true); // sampler senke uvek mora imati teksturu dubine
  const lightVP = new Float32Array(16);
  const SHADOW_UNIT = 3;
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
        [6, 1],
      ]),
      batch: batch(15),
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
  // Uniforme scene (izgled + raspolozenje + svetla + senka) za osvetljene programe; voxel prolaz zove isto.
  let L = [0, -1, 0],
    sceneSun = [1, 1, 1],
    sceneSky = [1, 1, 1],
    sceneGround = [1, 1, 1],
    sceneFog = [0, 0, 0],
    shadowOn = false;
  function computeScene() {
    const m = mood;
    L = norm3(m.light ?? look.light);
    sceneSun = m.sun ? mul3(look.sun, m.sun) : look.sun;
    sceneSky = m.amb ? mul3(look.ambSky, m.amb) : look.ambSky;
    sceneGround = m.amb ? mul3(look.ambGround, m.amb) : look.ambGround;
    sceneFog = m.fog ?? look.fog;
  }
  const sceneUniforms = (u, cam) => {
    gl.uniform3fv(u.u_light, L);
    gl.uniform3fv(u.u_sun, sceneSun);
    gl.uniform3fv(u.u_ambSky, sceneSky);
    gl.uniform3fv(u.u_ambGround, sceneGround);
    gl.uniform3fv(u.u_fog, sceneFog);
    gl.uniform2f(u.u_fogRange, look.fogNear, look.fogFar);
    gl.uniform4fv(u.u_map, map);
    gl.uniform3fv(u.u_eye, cam.eye ?? [0, 10, 10]);
    gl.uniform1f(u.u_time, (performance.now() - time0) / 1000);
    gl.uniform1f(u.u_expo, expo);
    gl.uniform1i(u.u_nl, nLights);
    if (nLights) {
      gl.uniform4fv(u['u_lp[0]'], lightPos);
      gl.uniform3fv(u['u_lc[0]'], lightCol);
    }
    gl.uniformMatrix4fv(u.u_shadowVP, false, lightVP);
    gl.activeTexture(gl.TEXTURE0 + SHADOW_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, shadowOn ? shadowMap.tex : noShadow);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(u.u_shadow, SHADOW_UNIT);
    gl.uniform2f(u.u_shadowPx, shadowOn ? 1 / SHADOW_SIZE : 0, shadowOn ? 1 / SHADOW_SIZE : 0);
    return cam;
  };

  const put = (b, x, y, z, sx, sy, sz, rot, c, a, rx, rz, glow, mat = 0) => {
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
    d[i + 14] = mat;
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

  // Velicina platna u CSS pikselima: citanje clientWidth svakog frejma tera browser da ponovo racuna raspored
  // stranice (HUD menja DOM svakog frejma), sto je na velikom ekranu bilo ~9% vremena glavne niti. ResizeObserver
  // javi samo kad se velicina stvarno promeni.
  let cssW = canvas.clientWidth,
    cssH = canvas.clientHeight,
    observed = false;
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(es => {
      const b = es[es.length - 1].contentRect;
      cssW = b.width;
      cssH = b.height;
    }).observe(canvas);
    observed = true;
  }

  return {
    gl,
    resize() {
      if (!observed) ((cssW = canvas.clientWidth), (cssH = canvas.clientHeight));
      // nizak kvalitet: manja rezolucija (platno se razvuce), ostalo isto
      const dpr = Math.min(window.devicePixelRatio || 1, 2) * DPR_SCALE[gfx],
        w = Math.round(cssW * dpr),
        h = Math.round(cssH * dpr);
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
      frame++;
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
    // mat: materijal (MAT, ENGINE 7.11) - proceduralna tekstura u shaderu; 0 = ravna boja kao ranije.
    shape(name, x, y, z, sx, sy, sz, rot, c, a = 1, rx = 0, rz = 0, glow = 0, mat = 0) {
      put(shapes[name][a < 0.999 ? 'glass' : 'solid'].batch, x, y, z, sx, sy, sz, rot, c, a, rx, rz, glow, mat);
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
    sceneUniforms,
    lightUniforms: sceneUniforms,
    // senka: fn(lightVP) crta modele u mapu dubine iz meseca (pre glavne scene)
    addShadowPass(fn) {
      shadowPasses.push(fn);
      return () => shadowPasses.splice(shadowPasses.indexOf(fn), 1);
    },
    // broj frejma (dodatni prolazi znaju da li su vec poslali instance za senku)
    get frame() {
      return frame;
    },
    get gfx() {
      return gfx;
    },
    // trenutni nivo (automatski kvalitet ga menja tokom igre; ne pamti se)
    setGfx(q) {
      gfx = GFX_LEVELS.includes(q) ? q : 'high';
    },
    get gfxPref() {
      return gfxPref;
    },
    // izbor igraca: 'auto' ili stalni nivo (pamti se)
    setGfxPref(p) {
      gfxPref = GFX_LEVELS.includes(p) ? p : 'auto';
      if (gfxPref !== 'auto') gfx = gfxPref;
      try {
        globalThis.localStorage?.setItem(GFX_KEY, gfxPref);
      } catch {
        /* bez pamcenja */
      }
    },
    // raspolozenje scene: ime iz MOODS ili objekat istog oblika
    setMood(m) {
      mood = typeof m === 'string' ? (MOODS[m] ?? MOODS.day) : (m ?? MOODS.day);
    },
    get mood() {
      return mood;
    },
    // kamera poslednjeg crtanja (zum za efekte koji moraju da se vide i iz daleka)
    get cam() {
      return lastCam;
    },
    // Staticki sloj oblika `name`: set(data, n, mats) salje n instanci (14 float-ova po instanci, isti raspored
    // kao shape(): x, y, z, rot, sx, sy, sz, r, g, b, a, rx, rz, glow) jednom; mats = materijal po instanci
    // (Uint8Array, ENGINE 7.11) ili broj 15 kad je mat vec 15. polje u podacima; `visible` ukljucuje crtanje (odsecanje
    // van kamere); dispose() oslobadja bafer. Za teren koji se ne menja, da se ne salje ponovo svaki frejm.
    staticLayer(name) {
      const s = shapes[name],
        { vao, buf } = s.layer();
      const st = {
        vao,
        count: s.count,
        n: 0,
        visible: true,
        // stride 14 (stari raspored, materijal 0) ili 15 (poslednje polje = mat)
        // treci argument: niz materijala po instanci (mats, kao teren) ili broj (stride 15 = mat u podacima)
        set(data, n, mats = null) {
          const stride = typeof mats === 'number' ? mats : 14;
          n ??= data.length / stride;
          let out = data.subarray(0, n * 15);
          if (stride !== 15) {
            out = new Float32Array(n * 15);
            for (let i = 0; i < n; i++) {
              out.set(data.subarray(i * stride, i * stride + 14), i * 15);
              if (mats && typeof mats !== 'number') out[i * 15 + 14] = mats[i] ?? 0;
            }
          }
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, out, gl.STATIC_DRAW);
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
    // Naknadni prolaz: { outline: 0-1 } ukljucuje sliku u teksturu (kontura, SSAO, bloom, grading); null iskljucuje.
    setPost(p) {
      post = p;
    },
    draw(cam, clear = look.sky) {
      computeScene();
      const high = gfx === 'high',
        mid = gfx !== 'low', // senke i bloom i na srednjem nivou
        usePost = !!post;
      if (mood.sky) clear = mood.sky;
      // 1) senka: dubina iz meseca u kvadratu oko onoga sto kamera vidi
      shadowOn = mid && !!mood.light && cam.viewW > 0;
      if (shadowOn) {
        if (!shadowMap) {
          const tex = depthTex(SHADOW_SIZE, true),
            fb = gl.createFramebuffer();
          gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
          gl.drawBuffers([gl.NONE]);
          gl.readBuffer(gl.NONE);
          shadowMap = { tex, fb };
        }
        // kvadrat pokriva vidljivi deo (kamera je nagnuta, pa vise ka vrhu ekrana); centar se poravna na teksele
        const R = cam.viewW * 0.72 + 4,
          step = (2 * R) / SHADOW_SIZE,
          cx = Math.round((cam.cx ?? 0) / step) * step,
          cz = Math.round(((cam.cz ?? 0) - cam.viewW * 0.08) / step) * step;
        const eye = [cx - L[0] * 60, -L[1] * 60, cz - L[2] * 60],
          view = lookAt(eye, [cx, 0, cz], Math.abs(L[1]) > 0.99 ? [0, 0, -1] : [0, 1, 0]);
        lightVP.set(multiply(ortho(-R, R, -R, R, 1, 160), view));
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadowMap.fb);
        gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(1.5, 3);
        gl.useProgram(litDepth.p);
        gl.uniformMatrix4fv(litDepth.u.u_vp, false, lightVP);
        drawShapes('solid');
        for (const st of statics) {
          if (!st.n) continue;
          gl.bindVertexArray(st.vao);
          gl.drawArraysInstanced(gl.TRIANGLES, 0, st.count, st.n);
        }
        for (const fn of shadowPasses) fn(lightVP);
        gl.disable(gl.POLYGON_OFFSET_FILL);
      }
      // 2) scena (u teksturu kad ima naknadne obrade)
      if (usePost) postFx.begin(canvas.width, canvas.height);
      else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
      gl.clearColor(clear[0], clear[1], clear[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);

      gl.useProgram(lit.p);
      gl.uniformMatrix4fv(lit.u.u_vp, false, cam.vp);
      lastCam = sceneUniforms(lit.u, cam);
      drawShapes('solid');
      gl.uniform1f(lit.u.u_autoMat, mood.autoMat ? 1 : 0);
      for (const st of statics) {
        if (!st.visible || !st.n) continue;
        gl.bindVertexArray(st.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, st.count, st.n);
      }
      gl.uniform1f(lit.u.u_autoMat, 0);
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
        // 3) naknadna obrada: kontura, SSAO, bloom, izmaglica, grading, vinjeta i bljesak u jednom slaganju
        const g = mood.grade ?? GRADE_NEUTRAL,
          dist = cam.eye ? Math.hypot(cam.eye[0] - (cam.cx ?? 0), cam.eye[1], cam.eye[2] - (cam.cz ?? 0)) : 30;
        postFx.end({
          cam,
          grade: g === GRADE_NEUTRAL ? { ...g, vig: look.vignette ?? 0, vigColor: look.vignetteColor } : g,
          outline: post.outline ?? 0,
          ssao: high,
          bloom: mid,
          flash,
          px: Math.max(1, Math.round(Math.min(window.devicePixelRatio || 1, 2) * DPR_SCALE[gfx])),
          focal: canvas.height / (2 * Math.tan((cam.fovy ?? 0.6) / 2)),
          dist,
        });
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      } else {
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
      }
      gl.disable(gl.DEPTH_TEST);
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
