// Crtanje voxel modela (WebGL2). Svaki deo modela je staticna mreza (pravi se jednom), a po frejmu se za svaku
// pojavu modela racuna samo matrica svakog dela iz animacije. Isti deo kod 300 cudovista = jedan instancirani poziv,
// pa horde ostaju jeftine. Kace se na postojeci renderer kao dodatni prolaz (deli dubinu, svetlo i izmaglicu).
import { meshPart, STRIDE } from './mesh.js';
import { evalPoseCached } from './anim.js';
import { SCENE_GLSL, DEPTH_FS } from '../../render/shaders.js';

const VS = `#version 300 es
layout(location=0) in vec3 a_pos;
layout(location=1) in vec3 a_nrm;
layout(location=2) in vec3 a_col;
layout(location=3) in vec4 i_m0;
layout(location=4) in vec4 i_m1;
layout(location=5) in vec4 i_m2;
layout(location=6) in vec4 i_m3;
layout(location=7) in vec4 i_tint;
layout(location=8) in float a_glow;
uniform mat4 u_vp;
out vec3 v_nrm;
out vec3 v_col;
out vec3 v_world;
out vec4 v_tint;
out float v_glow;
out vec3 v_cell;
void main() {
  v_glow = a_glow;
  mat4 m = mat4(i_m0, i_m1, i_m2, i_m3);
  vec4 w = m * vec4(a_pos, 1.0);
  v_world = w.xyz;
  v_nrm = mat3(m) * a_nrm;
  v_col = a_col;
  v_tint = i_tint;
  v_cell = a_pos - a_nrm * 0.5; // unutar voxela: ista vrednost za celo lice jednog voxela
  gl_Position = u_vp * w;
}`;
// Mat materijal sa malom razlikom izmedju voxela (kao rucno bojeni kockasti model, ne plastika), senka meseca,
// tackasta svetla i hladno svetlo sa ivice (rim) da se junaci i cudovista odvoje od tamnog tla.
const FS = `#version 300 es
precision highp float;
in vec3 v_nrm;
in vec3 v_col;
in vec3 v_world;
in vec4 v_tint;
in float v_glow;
in vec3 v_cell;
${SCENE_GLSL}
out vec4 o;
void main() {
  vec3 n = normalize(v_nrm);
  float var = 0.92 + 0.14 * h31(floor(v_cell) + 0.5);
  vec3 base = v_col * v_tint.rgb * var;
  vec3 c = shade(base, n, v_world, v_glow, 1.0, 0.6, 0.0); // jak rim: jedinice se odvajaju od tamnog tla
  c = mix(c, vec3(1.0), v_tint.a);
  o = vec4(c, 1.0);
}`;

function program(gl, vs, fs) {
  const sh = (t, src) => {
    const s = gl.createShader(t);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const name = gl.getActiveUniform(p, i).name;
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
}

// ---- male matrice (column-major), bez alokacije po pozivu
export const mul = (out, a, b) => {
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return out;
};
const DEG = Math.PI / 180;
// Lokalna matrica dela: T(at + pomeraj) * Ry * Rx * Rz * S(razmera) * T(-pivot)
export function local(out, at, pivot, pose) {
  const ry = (pose?.ry ?? 0) * DEG,
    rx = (pose?.rx ?? 0) * DEG,
    rz = (pose?.rz ?? 0) * DEG;
  const cy = Math.cos(ry),
    sy = Math.sin(ry),
    cx = Math.cos(rx),
    sx = Math.sin(rx),
    cz = Math.cos(rz),
    sz = Math.sin(rz);
  // R = Ry * Rx * Rz
  const r00 = cy * cz + sy * sx * sz,
    r01 = -cy * sz + sy * sx * cz,
    r02 = sy * cx,
    r10 = cx * sz,
    r11 = cx * cz,
    r12 = -sx,
    r20 = -sy * cz + cy * sx * sz,
    r21 = sy * sz + cy * sx * cz,
    r22 = cy * cx;
  const sxv = pose?.sx ?? 1,
    syv = pose?.sy ?? 1,
    szv = pose?.sz ?? 1;
  const tx = at[0] + (pose?.x ?? 0),
    ty = at[1] + (pose?.y ?? 0),
    tz = at[2] + (pose?.z ?? 0);
  const [px, py, pz] = pivot;
  out[0] = r00 * sxv;
  out[1] = r10 * sxv;
  out[2] = r20 * sxv;
  out[3] = 0;
  out[4] = r01 * syv;
  out[5] = r11 * syv;
  out[6] = r21 * syv;
  out[7] = 0;
  out[8] = r02 * szv;
  out[9] = r12 * szv;
  out[10] = r22 * szv;
  out[11] = 0;
  out[12] = tx - (r00 * sxv * px + r01 * syv * py + r02 * szv * pz);
  out[13] = ty - (r10 * sxv * px + r11 * syv * py + r12 * szv * pz);
  out[14] = tz - (r20 * sxv * px + r21 * syv * py + r22 * szv * pz);
  out[15] = 1;
  return out;
}
// Koren pojave: T(x,y,z) * Ry(rot) * S(voxel * scale)
export function root(out, x, y, z, rot, s) {
  const c = Math.cos(rot) * s,
    sn = Math.sin(rot) * s;
  out.fill(0);
  out[0] = c;
  out[2] = -sn;
  out[5] = s;
  out[8] = sn;
  out[10] = c;
  out[12] = x;
  out[13] = y;
  out[14] = z;
  out[15] = 1;
  return out;
}

export function createVoxelRenderer(r) {
  const gl = r.gl,
    prog = program(gl, VS, FS),
    depthProg = program(gl, VS, DEPTH_FS),
    meshes = new WeakMap(), // deo modela -> { vao, count, type, buf, data, n } (bez tekstualnog kljuca po frejmu)
    lists = []; // meshevi sa instancama u ovom frejmu
  const scratch = { root: new Float32Array(16), loc: new Float32Array(16) };
  const partWorld = new Map(); // ime dela -> Float32Array(16), ponovo koriscen
  let meshCount = 0;
  // Budzet pravljenja mreza po frejmu (ms): pri ucitavanju lobi trazi desetine modela odjednom, pa bi prvi frejm
  // stajao sekundu. Model cije mreze ne stanu u budzet se taj frejm preskace (pending) i stize u sledecem.
  // Podrazumevano bez ogranicenja (alati, testovi); igra ga postavlja.
  let budgetMs = Infinity,
    budgetFrame = -1,
    spentMs = 0,
    pending = 0,
    pendingFrame = -1;
  const ready = md => md.parts.every(p => meshes.has(p));
  function canMesh(md) {
    if (budgetMs === Infinity || ready(md)) return true;
    if (budgetFrame !== r.frame) ((budgetFrame = r.frame), (spentMs = 0));
    if (spentMs >= budgetMs) {
      if (pendingFrame !== r.frame) ((pendingFrame = r.frame), (pending = 0));
      pending++;
      return false;
    }
    const t0 = performance.now();
    for (const p of md.parts) meshFor(md, p);
    spentMs += performance.now() - t0;
    return true;
  }

  function meshFor(md, part) {
    let m = meshes.get(part);
    if (m) return m;
    const { verts, index } = meshPart(part, md.palette, { glow: md.glow ?? [] });
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    for (const [loc, off] of [
      [0, 0],
      [1, 12],
      [2, 24],
    ]) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, STRIDE * 4, off);
    }
    gl.enableVertexAttribArray(8);
    gl.vertexAttribPointer(8, 1, gl.FLOAT, false, STRIDE * 4, 36);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let i = 0; i < 5; i++) {
      gl.enableVertexAttribArray(3 + i);
      gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 80, i * 16);
      gl.vertexAttribDivisor(3 + i, 1);
    }
    gl.bindVertexArray(null);
    m = {
      vao,
      buf,
      count: index.length,
      type: index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
      data: new Float32Array(20 * 16),
      n: 0,
      empty: index.length === 0,
    };
    meshes.set(part, m);
    meshCount++;
    return m;
  }

  function push(m, mat, tint) {
    if (m.empty) return;
    if ((m.n + 1) * 20 > m.data.length) {
      const bigger = new Float32Array(m.data.length * 2);
      bigger.set(m.data);
      m.data = bigger;
    }
    if (m.n === 0) lists.push(m);
    m.data.set(mat, m.n * 20);
    m.data[m.n * 20 + 16] = tint[0];
    m.data[m.n * 20 + 17] = tint[1];
    m.data[m.n * 20 + 18] = tint[2];
    m.data[m.n * 20 + 19] = tint[3];
    m.n++;
  }

  const NO_TINT = [1, 1, 1, 0];
  const api = {
    // Jedna pojava modela. opts: { lod ('horde'), scale, tint [r,g,b,flash] }.
    add(md, x, y, z, rot, anim, animT, opts = {}) {
      const use = (opts.lod && md.lods[opts.lod]) || md;
      if (!canMesh(use)) return;
      const pose = evalPoseCached(use, anim, animT),
        s = use.voxel * (opts.scale ?? 1),
        rootM = root(scratch.root, x, y, z, rot, s),
        tint = opts.tint ?? NO_TINT;
      for (const part of use.parts) {
        let w = partWorld.get(part.name);
        if (!w) partWorld.set(part.name, (w = new Float32Array(16)));
        const parent = part.parent ? partWorld.get(part.parent) : rootM;
        mul(w, parent, local(scratch.loc, part.at, part.pivot, pose[part.name]));
        push(meshFor(use, part), w, tint);
      }
    },
    // Unapred napravi mreze (da prvi frejm sa novim modelom ne zastane).
    warm(md) {
      for (const v of [md, ...Object.values(md.lods)]) for (const p of v.parts) meshFor(v, p);
    },
    setMeshBudget(ms) {
      budgetMs = ms > 0 ? ms : Infinity;
    },
    // Koliko modela je poslednji frejm preskoceno jer im mreze jos nisu gotove (0 = sve se vidi).
    get pending() {
      return pendingFrame === r.frame ? pending : 0;
    },
    stats() {
      let instances = 0;
      for (const m of lists) instances += m.n;
      return { meshes: meshCount, drawCalls: lists.length, instances };
    },
  };

  // Instance se salju GPU-u jednom po frejmu: prvo ih koristi senka (ako je ima), pa glavna scena.
  let sent = -1;
  const send = () => {
    if (sent === r.frame) return;
    sent = r.frame;
    for (const m of lists) {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf);
      gl.bufferData(gl.ARRAY_BUFFER, m.data.subarray(0, m.n * 20), gl.DYNAMIC_DRAW);
    }
  };
  const drawAll = () => {
    for (const m of lists) {
      gl.bindVertexArray(m.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, m.count, m.type, 0, m.n);
    }
  };
  // senka iz meseca: isti modeli, samo dubina
  r.addShadowPass?.(lightVP => {
    if (!lists.length) return;
    send();
    gl.useProgram(depthProg.p);
    gl.uniformMatrix4fv(depthProg.u.u_vp, false, lightVP);
    gl.enable(gl.CULL_FACE);
    drawAll();
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(null);
  });
  r.addPass(cam => {
    if (!lists.length) return;
    send();
    gl.useProgram(prog.p);
    gl.uniformMatrix4fv(prog.u.u_vp, false, cam.vp);
    r.sceneUniforms(prog.u, cam);
    gl.enable(gl.CULL_FACE);
    drawAll();
    for (const m of lists) m.n = 0;
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(null);
    lists.length = 0;
  });
  return api;
}
