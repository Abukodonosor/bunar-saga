// Mali WebGL2 renderer bez biblioteka. Tri programa, sve instancirano (jedan draw poziv po obliku):
// 1) osvetljeni low-poly oblici (jedno usmereno svetlo + ambijent nebo/tlo, flat shading),
// 2) blob senke (krug sa mekom ivicom racunat u shaderu, bez teksture),
// 3) billboard sprite-ovi iz pixel atlasa (likovi, trake zivota), okrenuti ka kameri.
// Upotreba po frejmu: begin() -> shape()/blob()/sprite() -> draw(camera).
import { MESHES } from './meshes.js';

const LIT_VS = `#version 300 es
layout(location=0) in vec3 a_pos;
layout(location=1) in vec3 a_nrm;
layout(location=2) in vec4 i_posRot;
layout(location=3) in vec3 i_scale;
layout(location=4) in vec4 i_color;
uniform mat4 u_vp;
out vec3 v_nrm;
out vec4 v_col;
void main() {
  float c = cos(i_posRot.w), s = sin(i_posRot.w);
  vec3 p = a_pos * i_scale;
  p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
  vec3 n = a_nrm / i_scale;
  v_nrm = vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z);
  v_col = i_color;
  gl_Position = u_vp * vec4(p + i_posRot.xyz, 1.0);
}`;
const LIT_FS = `#version 300 es
precision mediump float;
in vec3 v_nrm;
in vec4 v_col;
uniform vec3 u_light;
out vec4 o;
void main() {
  vec3 n = normalize(v_nrm);
  float sun = max(dot(n, -u_light), 0.0);
  vec3 amb = mix(vec3(0.42, 0.38, 0.45), vec3(0.62, 0.68, 0.78), n.y * 0.5 + 0.5);
  o = vec4(v_col.rgb * (amb + vec3(1.0, 0.95, 0.85) * sun * 0.75), v_col.a);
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
  float ring = smoothstep(0.78, 0.9, d) * (1.0 - smoothstep(0.94, 1.0, d)) + 0.25 * (1.0 - smoothstep(0.9, 1.0, d));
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
out vec4 o;
void main() {
  vec4 c = texture(u_tex, v_uv) * v_tint;
  if (c.a < 0.5) discard;
  o = c;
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
      if ((n + 1) * stride > data.length) {
        const bigger = new Float32Array(data.length * 2);
        bigger.set(data);
        data = bigger;
      }
      data.set(v, n * stride);
      n++;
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

export const hex = s => {
  const v = parseInt(s.slice(1), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
};

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true });
  if (!gl) throw new Error('WebGL2 nije dostupan u ovom browseru.');
  const lit = program(gl, LIT_VS, LIT_FS),
    blobP = program(gl, BLOB_VS, BLOB_FS),
    spriteP = program(gl, SPRITE_VS, SPRITE_FS);

  const staticBuffer = data => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return b;
  };

  // Oblici: jedan VAO po obliku, isti raspored instanci (pozicija+rotacija, velicina, boja).
  const shapes = {};
  for (const [name, mesh] of Object.entries(MESHES)) {
    const vb = staticBuffer(mesh);
    const { vao, buf } = instanceVao(gl, () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    }, [
      [2, 4],
      [3, 3],
      [4, 4],
    ]);
    shapes[name] = { vao, buf, count: mesh.length / 6, batch: batch(11) };
  }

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
  const sprites = {
    ...instanceVao(gl, cornerAttr(quadCorners([-0.5, 0.5], [0, 1])), [
      [1, 3],
      [2, 2],
      [3, 4],
      [4, 4],
    ]),
    batch: batch(13),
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
      for (const s of Object.values(shapes)) s.batch.reset();
      blobs.batch.reset();
      rings.batch.reset();
      sprites.batch.reset();
    },
    // Oblik: ime iz MESHES, pozicija osnove, velicina, rotacija oko Y, boja [r,g,b] (0-1).
    shape(name, x, y, z, sx, sy, sz, rot, c, a = 1) {
      shapes[name].batch.push(x, y, z, rot, sx, sy, sz, c[0], c[1], c[2], a);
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
      const [W, H] = atlasSize;
      sprites.batch.push(
        x,
        y,
        z,
        w,
        h,
        rect[0] / W,
        rect[1] / H,
        (rect[0] + rect[2]) / W,
        (rect[1] + rect[3]) / H,
        ...tint,
      );
    },
    draw(cam, clear = [0.53, 0.72, 0.86]) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(clear[0], clear[1], clear[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);

      gl.useProgram(lit.p);
      gl.uniformMatrix4fv(lit.u.u_vp, false, cam.vp);
      gl.uniform3f(lit.u.u_light, -0.45, -0.8, -0.35);
      for (const s of Object.values(shapes)) {
        if (!s.batch.n) continue;
        upload(s.batch, s.buf);
        gl.bindVertexArray(s.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, s.count, s.batch.n);
      }

      if (sprites.batch.n && atlas) {
        gl.useProgram(spriteP.p);
        gl.uniformMatrix4fv(spriteP.u.u_vp, false, cam.vp);
        gl.uniform3fv(spriteP.u.u_right, cam.right);
        gl.uniform3fv(spriteP.u.u_up, cam.up);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, atlas);
        gl.uniform1i(spriteP.u.u_tex, 0);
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
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
    },
  };
}
