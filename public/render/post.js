// Naknadna obrada slike (posle cele scene): kontura, SSAO iz dubine, bloom (svetla magija i baklji se razlivaju),
// izmaglica po dubini, color grading (mrak, hladne senke, topla svetla), vinjeta i bljesak. Scena se crta u teksturu
// (RGBA16F kad uredjaj ume, pa sjaj preko 1 hrani bloom); bloom radi na cetvrtini rezolucije (jeftin i za 300+
// cudovista). Nizak kvalitet: samo kontura + grading + vinjeta (jedan prolaz).

const FULL_VS = `#version 300 es
out vec2 v_uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

// svetli delovi slike, umanjeno (4 uzorka sa linearnim filtrom = prosek 4x4 piksela)
const BRIGHT_FS = `#version 300 es
precision mediump float;
in vec2 v_uv;
uniform sampler2D u_src;
uniform vec2 u_px;
uniform float u_thr;
out vec4 o;
void main() {
  vec3 c = texture(u_src, v_uv + u_px * vec2(-1.0, -1.0)).rgb + texture(u_src, v_uv + u_px * vec2(1.0, -1.0)).rgb
         + texture(u_src, v_uv + u_px * vec2(-1.0, 1.0)).rgb + texture(u_src, v_uv + u_px * vec2(1.0, 1.0)).rgb;
  c *= 0.25;
  float l = max(c.r, max(c.g, c.b));
  o = vec4(c * smoothstep(u_thr, u_thr + 0.35, l), 1.0);
}`;

const BLUR_FS = `#version 300 es
precision mediump float;
in vec2 v_uv;
uniform sampler2D u_src;
uniform vec2 u_dir;
out vec4 o;
void main() {
  vec3 c = texture(u_src, v_uv).rgb * 0.227;
  c += (texture(u_src, v_uv + u_dir * 1.385).rgb + texture(u_src, v_uv - u_dir * 1.385).rgb) * 0.316;
  c += (texture(u_src, v_uv + u_dir * 3.231).rgb + texture(u_src, v_uv - u_dir * 3.231).rgb) * 0.07;
  o = vec4(c, 1.0);
}`;

const COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_color;
uniform sampler2D u_depth;
uniform sampler2D u_bloom;
uniform vec2 u_px;
uniform vec2 u_nf;
uniform float u_outline;
uniform float u_ssao;
uniform float u_aoPx;
uniform float u_bloomK;
uniform vec3 u_fogC;
uniform vec3 u_fogD; // pocetak, kraj (linearna dubina), jacina
uniform float u_gTone;
uniform float u_gExpo;
uniform float u_gSat;
uniform float u_gCon;
uniform vec3 u_gShadow;
uniform vec3 u_gHigh;
uniform float u_vig;
uniform vec3 u_vigC;
uniform vec4 u_flash;
out vec4 o;
float lin(float d) { float z = d * 2.0 - 1.0; return 2.0 * u_nf.x * u_nf.y / (u_nf.y + u_nf.x - z * (u_nf.y - u_nf.x)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 c = texture(u_color, v_uv).rgb;
  float raw = texture(u_depth, v_uv).r;
  float dc = lin(raw);
  // kontura: sused znatno blizi -> obris u tamnoj boji bliskog objekta
  if (u_outline > 0.0) {
    vec2 offs[4] = vec2[4](vec2(u_px.x, 0.0), vec2(-u_px.x, 0.0), vec2(0.0, u_px.y), vec2(0.0, -u_px.y));
    float best = dc;
    vec3 edge = c;
    for (int i = 0; i < 4; i++) {
      vec2 uv = v_uv + offs[i];
      float dn = lin(texture(u_depth, uv).r);
      if (dc - dn > max(0.06, dc * 0.025) && dn < best) {
        best = dn;
        edge = texture(u_color, uv).rgb * 0.25;
      }
    }
    c = mix(c, edge, best < dc ? u_outline : 0.0);
  }
  // SSAO: uzorci u spirali; blizi sused u dometu zaklanja (uglovi, podnozja zidova, gomila cudovista)
  if (u_ssao > 0.0 && raw < 1.0) {
    float rad = clamp(u_aoPx / dc, 3.0, 28.0), occ = 0.0, a0 = hash(gl_FragCoord.xy) * 6.283;
    for (int i = 0; i < 8; i++) {
      float fi = float(i) + 1.0, ang = a0 + fi * 2.39996;
      vec2 uv = v_uv + vec2(cos(ang), sin(ang)) * rad * (fi / 8.0) * u_px;
      float diff = dc - lin(texture(u_depth, uv).r);
      occ += smoothstep(0.03, 0.25, diff) * (1.0 - smoothstep(0.8, 2.2, diff));
    }
    c *= 1.0 - u_ssao * occ / 8.0;
  }
  if (u_bloomK > 0.0) c += texture(u_bloom, v_uv).rgb * u_bloomK;
  // izmaglica po dubini (daleki deo slike se gubi u noci)
  c = mix(c, u_fogC, smoothstep(u_fogD.x, u_fogD.y, dc) * u_fogD.z);
  // grading: ekspozicija, zasicenost, hladne senke / topla svetla, filmska kriva, kontrast
  c *= u_gExpo;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, u_gSat);
  c *= mix(u_gShadow, u_gHigh, smoothstep(0.05, 0.7, l));
  if (u_gTone > 0.5) c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  c = clamp(c, 0.0, 1.0);
  c = mix(c, c * c * (3.0 - 2.0 * c), u_gCon);
  // vinjeta i bljesak
  vec2 q = (v_uv - 0.5) * vec2(1.7, 1.25);
  c = mix(c, u_vigC, u_vig * smoothstep(0.35, 1.25, length(q)));
  c += u_flash.rgb * u_flash.a * (1.0 - 0.45 * smoothstep(0.2, 1.5, length(q)));
  // malo zrna da tamne povrsine ne izgledaju kao plastika
  c += (hash(gl_FragCoord.xy + fract(u_nf.y)) - 0.5) * 0.012;
  o = vec4(c, 1.0);
}`;

// Podrazumevani grading (neutralan): stare stranice (TD, alati) izgledaju kao ranije.
export const GRADE_NEUTRAL = {
  expo: 1,
  sat: 1,
  con: 0,
  shadow: [1, 1, 1],
  high: [1, 1, 1],
  vig: 0.25,
  vigColor: [0.05, 0.07, 0.12],
  bloom: 0,
  bloomThr: 0.9,
  fog: 0,
  ssao: 0,
};

export function createPost(gl, program) {
  const comp = program(gl, FULL_VS, COMPOSITE_FS),
    bright = program(gl, FULL_VS, BRIGHT_FS),
    blur = program(gl, FULL_VS, BLUR_FS),
    vao = gl.createVertexArray();
  const half = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
  let scene = null,
    bloomA = null,
    bloomB = null;

  const tex = (w, h, internal, format, type, filter) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const colorTex = (w, h) =>
    half
      ? tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR)
      : tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
  function fboOf(color, depth = null) {
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return fb;
  }
  const drop = t => {
    if (!t) return;
    gl.deleteFramebuffer(t.fb);
    gl.deleteTexture(t.color);
    if (t.depth) gl.deleteTexture(t.depth);
  };
  // Mete se prave iznova samo kad se promeni velicina platna.
  function targets(w, h) {
    if (scene && scene.w === w && scene.h === h) return;
    [scene, bloomA, bloomB].forEach(drop);
    const color = colorTex(w, h),
      depth = tex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
    scene = { w, h, color, depth, fb: fboOf(color, depth) };
    const bw = Math.max(1, w >> 2),
      bh = Math.max(1, h >> 2);
    const ca = colorTex(bw, bh),
      cb = colorTex(bw, bh);
    bloomA = { w: bw, h: bh, color: ca, fb: fboOf(ca) };
    bloomB = { w: bw, h: bh, color: cb, fb: fboOf(cb) };
  }
  const full = () => {
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const bind = (unit, t) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
  };

  return {
    // pocetak scene: crtanje ide u teksturu
    begin(w, h) {
      targets(w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fb);
      gl.viewport(0, 0, w, h);
    },
    // kraj: bloom (ako treba) pa slaganje na ekran. o: { outline, ssao, bloom, grade, cam, flash, focal, dist }
    end(o) {
      const g = o.grade;
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      const useBloom = o.bloom && g.bloom > 0;
      if (useBloom) {
        gl.useProgram(bright.p);
        gl.bindFramebuffer(gl.FRAMEBUFFER, bloomA.fb);
        gl.viewport(0, 0, bloomA.w, bloomA.h);
        bind(0, scene.color);
        gl.uniform1i(bright.u.u_src, 0);
        gl.uniform2f(bright.u.u_px, 1 / scene.w, 1 / scene.h);
        gl.uniform1f(bright.u.u_thr, g.bloomThr ?? 0.85);
        full();
        gl.useProgram(blur.p);
        gl.uniform1i(blur.u.u_src, 0);
        for (let pass = 0; pass < 2; pass++) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, bloomB.fb);
          bind(0, bloomA.color);
          gl.uniform2f(blur.u.u_dir, (1.6 + pass) / bloomA.w, 0);
          full();
          gl.bindFramebuffer(gl.FRAMEBUFFER, bloomA.fb);
          bind(0, bloomB.color);
          gl.uniform2f(blur.u.u_dir, 0, (1.6 + pass) / bloomA.h);
          full();
        }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, scene.w, scene.h);
      gl.useProgram(comp.p);
      const u = comp.u;
      bind(0, scene.color);
      gl.uniform1i(u.u_color, 0);
      bind(1, scene.depth);
      gl.uniform1i(u.u_depth, 1);
      bind(2, bloomA.color);
      gl.uniform1i(u.u_bloom, 2);
      const px = o.px ?? 1;
      gl.uniform2f(u.u_px, px / scene.w, px / scene.h);
      gl.uniform2f(u.u_nf, o.cam.near ?? 0.5, o.cam.far ?? 200);
      gl.uniform1f(u.u_outline, o.outline ?? 0);
      gl.uniform1f(u.u_ssao, o.ssao ? (g.ssao ?? 0) : 0);
      gl.uniform1f(u.u_aoPx, 0.55 * (o.focal ?? scene.h));
      gl.uniform1f(u.u_bloomK, useBloom ? g.bloom : 0);
      gl.uniform3fv(u.u_fogC, g.fogColor ?? [0, 0, 0]);
      const d = o.dist ?? 30;
      gl.uniform3f(u.u_fogD, d * 0.92, d * 1.7, g.fog ?? 0);
      gl.uniform1f(u.u_gTone, g.tone ?? 0);
      gl.uniform1f(u.u_gExpo, g.expo ?? 1);
      gl.uniform1f(u.u_gSat, g.sat ?? 1);
      gl.uniform1f(u.u_gCon, g.con ?? 0);
      gl.uniform3fv(u.u_gShadow, g.shadow ?? [1, 1, 1]);
      gl.uniform3fv(u.u_gHigh, g.high ?? [1, 1, 1]);
      gl.uniform1f(u.u_vig, g.vig ?? 0);
      gl.uniform3fv(u.u_vigC, g.vigColor ?? [0, 0, 0]);
      gl.uniform4fv(u.u_flash, o.flash ?? [0, 0, 0, 0]);
      full();
      gl.activeTexture(gl.TEXTURE0);
    },
  };
}
