// Three.js renderer igre (createRenderer), realisticna fantazija (docs/THREE-REALISTIC.md). Jedini engine; ugovor po
// frejmu: begin() -> setLook()/setMood() ->
// shape()/glow()/decal()/blob()/ring()/sprite() -> draw(cam).
//
// Preslikavanje:
// - oblici: InstancedMesh po obliku i prolazu (puni, providni, aditivni), PBR materijal po `mat` (materials.js);
// - staticni slojevi: InstancedMesh koji se salje jednom (teren), sa odsecanjem van kamere;
// - tlo i sprite-ovi: isti GLSL kao stari renderer (RawShaderMaterial), boja prevedena u linearni prostor;
// - svetlo: mesec/sunce sa mekom senkom oko kamere, nebo (hemisfera + IBL), stalan bazen tackastih svetala;
// - slika: HDR -> bloom -> grading -> tone mapping (OutputPass); vinjeta, bljesak i natpisi preko svega.
// Ukrasi koji postoje samo ovde (trava, magla, svici) idu kroz r.dress(kind, opts).
import * as THREE from '../../vendor/three/three.module.js';
import { EffectComposer } from '../../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../../vendor/three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from '../../vendor/three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from '../../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../../vendor/three/addons/postprocessing/OutputPass.js';
import { MESHES } from '../meshes.js';
import { DEFAULT_LOOK, MOODS, GFX_LEVELS, readGfx, readGfxOptions, saveGfxOptions } from '../common.js';
import { GROUND_GLSL } from './glsl.js';
import { shapeMatrix, cameraMatrices, shadowBox } from './math.js';
import { createShared, patchMaterial, patchGlow } from './materials.js';
import { sceneParams, levelOf, applyOptions } from './look.js';
import { DRESSERS } from './dress.js';

export { MAX_LIGHTS, MAT, hex, DEFAULT_LOOK, MOODS, GFX_LEVELS, readGfx } from '../common.js';

const GFX_KEY = 'tda.gfx';
const lin = c => [c[0] ** 2.2, c[1] ** 2.2, c[2] ** 2.2];
const setLin = (col, c) => col.setRGB(c[0] ** 2.2, c[1] ** 2.2, c[2] ** 2.2);

// GLSL iz glsl.js za RawShaderMaterial: Three sam dodaje #version, a atribute vezuje po imenu.
const raw = s => s.replace('#version 300 es\n', '').replace(/layout\(location=\d+\)\s*/g, '');
// izlaz u linearni prostor (scena se crta u HDR teksturu, OutputPass vraca u sRGB)
const linOut = s => raw(s).replace(/\}\s*$/, '  o.rgb = pow(max(o.rgb, 0.0), vec3(2.2));\n}');

// Instancirani niz za oblike na tlu i sprite-ove, raste po potrebi.
function groundBatch(stride, attrs, corners, material, order) {
  const base = new THREE.BufferAttribute(new Float32Array(corners), 2),
    // Three broj temena uzima iz `position`: bez njega se nista ne crta (shader ga ne koristi)
    count = new THREE.BufferAttribute(new Float32Array((corners.length / 2) * 3), 3);
  const mesh = new THREE.Mesh(new THREE.InstancedBufferGeometry(), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  mesh.visible = false;
  let cap = 0,
    data = null,
    ib = null;
  function build(c) {
    const nd = new Float32Array(c * stride);
    if (data) nd.set(data);
    data = nd;
    cap = c;
    mesh.geometry.dispose();
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('a_corner', base);
    geo.setAttribute('position', count);
    ib = new THREE.InstancedInterleavedBuffer(data, stride).setUsage(THREE.DynamicDrawUsage);
    let off = 0;
    for (const [name, size] of attrs) {
      geo.setAttribute(name, new THREE.InterleavedBufferAttribute(ib, size, off));
      off += size;
    }
    mesh.geometry = geo;
  }
  build(64);
  const b = {
    mesh,
    n: 0,
    stride,
    get data() {
      return data;
    },
    slot() {
      if (b.n >= cap) build(cap * 2);
      return b.n++ * stride;
    },
    push(...v) {
      const i = b.slot();
      data.set(v, i);
    },
    flush() {
      mesh.geometry.instanceCount = b.n;
      mesh.visible = b.n > 0;
      if (!b.n) return;
      ib.clearUpdateRanges();
      ib.addUpdateRange(0, b.n * stride);
      ib.needsUpdate = true;
    },
  };
  return b;
}

const QUAD = (x0, x1, y0, y1) => [x0, y0, x1, y0, x1, y1, x0, y0, x1, y1, x0, y1];

// Obrada boja posle bloom-a, pre tone mapping-a: zasicenje, hladne senke i topla svetla, kontrast oko srednje sive.
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSat: { value: 1 },
    uCon: { value: 0 },
    uShadow: { value: new THREE.Color(1, 1, 1) },
    uHigh: { value: new THREE.Color(1, 1, 1) },
  },
  vertexShader: `varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse;
uniform float uSat;
uniform float uCon;
uniform vec3 uShadow;
uniform vec3 uHigh;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(tDiffuse, vUv);
  float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
  vec3 col = mix(vec3(l), c.rgb, uSat);
  col *= mix(uShadow, uHigh, smoothstep(0.0, 0.5, l));
  col = 0.18 * pow(max(col, 1e-5) / 0.18, vec3(1.0 + uCon * 0.45));
  gl_FragColor = vec4(col, c.a);
}`,
};

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false, // MSAA je u teksturi obrade slike (po nivou), a nizak nivo je bez nje
    powerPreference: 'high-performance',
    stencil: false,
  });
  if (!renderer.capabilities.isWebGL2) throw new Error('WebGL2 nije dostupan u ovom browseru.');
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // u r187 je PCF mek (PCFSoft je zastareo)
  renderer.info.autoReset = false; // brojimo ceo frejm (scena + obrada slike + natpisi), ne samo poslednji prolaz
  const gl = renderer.getContext();

  const scene = new THREE.Scene(),
    overlay = new THREE.Scene(),
    camera = new THREE.Camera(),
    shared = createShared(),
    camM = { world: new Float32Array(16), view: new Float32Array(16), proj: null },
    vpMat = new THREE.Matrix4();
  camera.matrixAutoUpdate = false;
  camera.matrixWorldAutoUpdate = false;

  let frame = 0,
    gfxPref = readGfx(),
    gfx = gfxPref === 'auto' ? 'high' : gfxPref,
    mood = MOODS.day,
    look = DEFAULT_LOOK,
    lookSrc = null,
    lastCam = null,
    expo = 1,
    opts = readGfxOptions(), // kvacice igraca (senke, bloom...), common.js
    built = null; // nivo + opcije za koje su napravljeni svetla i obrada slike
  const time0 = performance.now(),
    map = [0, 0, 1e4, 1e4],
    flash = [0, 0, 0, 0];

  // ---------------- svetla
  const sun = new THREE.DirectionalLight(0xffffff, Math.PI),
    hemi = new THREE.HemisphereLight(0xffffff, 0x000000, Math.PI);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target, hemi);
  let points = [];
  const lightPos = new Float32Array(64 * 4),
    lightCol = new Float32Array(64 * 3);
  let nLights = 0;

  // ---------------- oblici: po obliku tri prolaza sa istim mrezama, instance rastu po potrebi
  const solidMat = patchMaterial(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), shared, 'shape'),
    staticMat = patchMaterial(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), shared, 'static'),
    glassMat = patchMaterial(
      new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, side: THREE.FrontSide }),
      shared,
      'shape',
    ),
    addMat = patchGlow(
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
      shared,
    );
  const geoms = {};
  for (const [name, mesh] of Object.entries(MESHES)) {
    const n = mesh.length / 6,
      pos = new Float32Array(n * 3),
      nrm = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos.set(mesh.subarray ? mesh.subarray(i * 6, i * 6 + 3) : mesh.slice(i * 6, i * 6 + 3), i * 3);
      nrm.set(mesh.subarray ? mesh.subarray(i * 6 + 3, i * 6 + 6) : mesh.slice(i * 6 + 3, i * 6 + 6), i * 3);
    }
    geoms[name] = { pos: new THREE.BufferAttribute(pos, 3), nrm: new THREE.BufferAttribute(nrm, 3) };
  }
  const geometryFor = name => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', geoms[name].pos);
    g.setAttribute('normal', geoms[name].nrm);
    return g;
  };
  const instanced = (name, material, cap) => {
    const g = geometryFor(name);
    const col = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4),
      gm = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);
    g.setAttribute('iCol', col);
    g.setAttribute('iGM', gm);
    const m = new THREE.InstancedMesh(g, material, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return { mesh: m, col, gm };
  };
  // Dinamicki sloj (puni, providni ili aditivni prolaz jednog oblika).
  function shapeLayer(name, material, { cast = false, receive = false, order = 0 } = {}) {
    const L = { n: 0, cap: 0, mesh: null, col: null, gm: null };
    function build(cap) {
      const old = L.mesh ? L : null,
        x = instanced(name, material, cap);
      x.mesh.castShadow = cast;
      x.mesh.receiveShadow = receive;
      x.mesh.frustumCulled = false; // instance se menjaju svaki frejm
      x.mesh.renderOrder = order;
      if (old) {
        x.mesh.instanceMatrix.array.set(old.mesh.instanceMatrix.array);
        x.col.array.set(old.col.array);
        x.gm.array.set(old.gm.array);
        scene.remove(old.mesh);
        old.mesh.geometry.dispose();
        old.mesh.dispose();
      }
      Object.assign(L, x, { cap });
      scene.add(L.mesh);
    }
    build(32);
    L.slot = () => {
      if (L.n >= L.cap) build(L.cap * 2);
      return L.n++;
    };
    L.flush = () => {
      L.mesh.count = L.n;
      L.mesh.visible = L.n > 0;
      if (!L.n) return;
      for (const [a, k] of [
        [L.mesh.instanceMatrix, 16],
        [L.col, 4],
        [L.gm, 2],
      ]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, L.n * k);
        a.needsUpdate = true;
      }
    };
    return L;
  }
  const shapes = {};
  for (const name of Object.keys(MESHES))
    shapes[name] = {
      solid: shapeLayer(name, solidMat, { cast: true, receive: true }),
      glass: shapeLayer(name, glassMat, { receive: true, order: 5 }),
      add: shapeLayer(name, addMat, { order: 6 }),
    };
  const allLayers = Object.values(shapes).flatMap(s => [s.solid, s.glass, s.add]);
  const put = (L, x, y, z, sx, sy, sz, rot, c, a, rx, rz, glow, mat) => {
    const i = L.slot();
    shapeMatrix(L.mesh.instanceMatrix.array, i * 16, x, y, z, rot, sx, sy, sz, rx, rz);
    const col = L.col.array,
      gm = L.gm.array;
    col[i * 4] = c[0];
    col[i * 4 + 1] = c[1];
    col[i * 4 + 2] = c[2];
    col[i * 4 + 3] = a;
    gm[i * 2] = glow;
    gm[i * 2 + 1] = mat;
  };

  // ---------------- tlo i sprite-ovi (GLSL iz glsl.js)
  const G = GROUND_GLSL,
    vpU = { value: vpMat };
  const rawMat = (vs, fs, uniforms, opts) =>
    new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: raw(vs),
      fragmentShader: fs,
      uniforms: { u_vp: vpU, ...uniforms },
      transparent: true,
      depthWrite: false,
      // oznake na tlu leze u ravni xz: odozgo je namotaj suprotan, a stari renderer nije odsecao zadnja lica
      side: THREE.DoubleSide,
      ...opts,
    });
  const blobAttrs = [
    ['i_blob', 4],
    ['i_color', 4],
  ];
  const decalAttrs = [
    ['i_pos', 4],
    ['i_shape', 4],
    ['i_color', 4],
  ];
  const spriteAttrs = [
    ['i_pos', 3],
    ['i_size', 2],
    ['i_uv', 4],
    ['i_tint', 4],
  ];
  const sq = QUAD(-1, 1, -1, 1),
    spq = QUAD(-0.5, 0.5, 0, 1);
  const blobs = groundBatch(8, blobAttrs, sq, rawMat(G.BLOB_VS, linOut(G.BLOB_FS), { u_ring: { value: 0 } }), 1),
    rings = groundBatch(8, blobAttrs, sq, rawMat(G.BLOB_VS, linOut(G.BLOB_FS), { u_ring: { value: 1 } }), 2),
    decals = groundBatch(12, decalAttrs, sq, rawMat(G.DECAL_VS, linOut(G.DECAL_FS), {}), 3),
    decalsAdd = groundBatch(
      12,
      decalAttrs,
      sq,
      rawMat(G.DECAL_VS, linOut(G.DECAL_FS), {}, { blending: THREE.AdditiveBlending }),
      4,
    );
  const atlasU = { value: null },
    rightU = { value: new THREE.Vector3() },
    upU = { value: new THREE.Vector3() };
  const sprites = groundBatch(
    13,
    spriteAttrs,
    spq,
    rawMat(
      G.SPRITE_VS,
      linOut(G.SPRITE_FS),
      { u_tex: atlasU, u_right: rightU, u_up: upU, u_cut: { value: 0.5 } },
      { transparent: false, depthWrite: true },
    ),
    0,
  );
  const overSprites = groundBatch(
    13,
    spriteAttrs,
    spq,
    rawMat(
      G.SPRITE_VS,
      raw(G.SPRITE_FS),
      { u_tex: atlasU, u_right: rightU, u_up: upU, u_cut: { value: 0.02 } },
      { depthTest: false },
    ),
    10,
  );
  for (const b of [blobs, rings, decals, decalsAdd, sprites]) scene.add(b.mesh);
  // preko svega (posle obrade slike, vec u sRGB): vinjeta, bljesak, natpisi
  const fullTri = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    return g;
  };
  const vig = new THREE.Mesh(
      fullTri(),
      rawMat(
        G.VIG_VS,
        raw(G.VIG_FS),
        { u_vig: { value: 0 }, u_vigColor: { value: new THREE.Vector3() } },
        { depthTest: false },
      ),
    ),
    flashMesh = new THREE.Mesh(
      fullTri(),
      rawMat(
        G.VIG_VS,
        raw(G.FLASH_FS),
        { u_c: { value: new THREE.Vector4() } },
        { depthTest: false, blending: THREE.AdditiveBlending },
      ),
    );
  for (const m of [vig, flashMesh]) ((m.frustumCulled = false), (m.renderOrder = 20));
  overSprites.mesh.renderOrder = 30;
  overlay.add(vig, flashMesh, overSprites.mesh);
  let atlasSize = [1, 1];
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

  // ---------------- staticni slojevi (teren)
  const statics = new Set();

  // ---------------- nivo grafike: senka, svetla, obrada slike (pravi se ponovo samo kad se nivo promeni)
  let composer = null,
    bloomPass = null,
    gradePass = null,
    prSet = 0,
    cssW = canvas.clientWidth,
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
  // trenutni nivo sa opcijama igraca; `key` kaze da li treba praviti svetla i obradu slike ponovo
  const level = () => applyOptions(levelOf(gfx), opts);
  let optsKey = JSON.stringify(opts);
  const levelKey = () => gfx + optsKey;
  function buildLevel() {
    const lv = level();
    built = levelKey();
    sun.castShadow = lv.shadow > 0;
    if (lv.shadow && sun.shadow.mapSize.x !== lv.shadow) {
      sun.shadow.mapSize.set(lv.shadow, lv.shadow);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    sun.shadow.radius = lv.shadow >= 2048 ? 3 : 2;
    for (const p of points) scene.remove(p);
    points = Array.from({ length: lv.lights }, () => {
      const p = new THREE.PointLight(0xffffff, 0, 1, 2); // fizicki pad (1/d^2) do poluprecnika
      scene.add(p);
      return p;
    });
    composer?.dispose();
    composer = bloomPass = gradePass = null;
    // obrada slike i kad je samo MSAA ukljucen (bez nje platno nema antialiasing)
    if (lv.bloom || lv.grade || lv.msaa) {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: lv.msaa });
      composer = new EffectComposer(renderer, rt);
      composer.addPass(new RenderPass(scene, camera));
      if (lv.bloom) composer.addPass((bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.55, 1)));
      if (lv.grade) composer.addPass((gradePass = new ShaderPass(GradeShader)));
      composer.addPass(new OutputPass());
    }
    prSet = 0; // velicina se postavlja ponovo
  }

  // ---------------- nebo i IBL: proceduralno nebo u PMREM, samo kad se raspolozenje promeni
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envFor = null,
    envRT = null;
  function buildEnv(p) {
    const s = new THREE.Scene(),
      dir = new THREE.Vector3(-p.dir[0], -p.dir[1], -p.dir[2]).normalize();
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZen: { value: new THREE.Color().fromArray(lin(p.hemi.sky)) },
        uHor: { value: new THREE.Color().fromArray(lin(p.fog)).lerp(new THREE.Color(0.08, 0.06, 0.12), 0.4) },
        uGnd: { value: new THREE.Color().fromArray(lin(p.hemi.ground)) },
        uMoon: { value: dir },
        uMoonC: { value: new THREE.Color().fromArray(lin(p.sun.color)) },
      },
      vertexShader: `varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uZen; uniform vec3 uHor; uniform vec3 uGnd; uniform vec3 uMoon; uniform vec3 uMoonC; varying vec3 vD;
void main() {
  vec3 d = normalize(vD);
  vec3 c = d.y > 0.0 ? mix(uHor, uZen, pow(d.y, 0.6)) : mix(uHor, uGnd, pow(-d.y, 0.4));
  float m = max(dot(d, uMoon), 0.0);
  c += uMoonC * (pow(m, 600.0) * 30.0 + pow(m, 12.0) * 0.4);
  gl_FragColor = vec4(c, 1.0);
}`,
    });
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), mat));
    envRT?.dispose();
    envRT = pmrem.fromScene(s, 0.02);
    scene.environment = envRT.texture;
    mat.dispose();
  }

  // ---------------- izgled po frejmu
  let paramsFor = [null, null],
    P = null;
  const bgColor = new THREE.Color();
  function applyLook() {
    if (paramsFor[0] === look && paramsFor[1] === mood && P) return;
    paramsFor = [look, mood];
    P = sceneParams(look, mood);
    setLin(sun.color, P.sun.color);
    sun.intensity = P.sun.intensity;
    setLin(hemi.color, P.hemi.sky);
    setLin(hemi.groundColor, P.hemi.ground);
    hemi.intensity = P.hemi.intensity;
    scene.environmentIntensity = P.env;
    setLin(bgColor, P.sky);
    scene.background = bgColor;
    setLin(shared.uFogColor.value, P.fog);
    shared.uFogRange.value.set(P.fogRange[0], P.fogRange[1]);
    shared.uHaze.value = P.haze;
    setLin(shared.uMistColor.value, P.mistColor);
    setLin(shared.uRim.value, P.rim);
    shared.uAuto.value = mood.autoMat ? 1 : 0;
    if (bloomPass) {
      bloomPass.strength = P.bloom.strength;
      bloomPass.threshold = P.bloom.threshold;
      bloomPass.radius = P.bloom.radius;
    }
    if (gradePass) {
      const u = gradePass.uniforms;
      u.uSat.value = P.grade.sat;
      u.uCon.value = P.grade.con;
      u.uShadow.value.fromArray(P.grade.shadow);
      u.uHigh.value.fromArray(P.grade.high);
    }
    const vu = vig.material.uniforms;
    vu.u_vig.value = P.vignette;
    vu.u_vigColor.value.fromArray(P.vignetteColor);
    if (envFor !== mood) ((envFor = mood), buildEnv(P));
  }

  // ---------------- dodaci samo za Three (trava, magla, svici...): r.dress(kind, opts) svaki frejm dok treba
  const dressings = new Map();
  // ctx.lights: svetla ukrasa za ovaj frejm ({ x, y, z, r, c: [r,g,b] * jacina }), idu u bazen pre svetala efekata
  const dressCtx = { THREE, scene, shared, renderer, level, lin, patchMaterial, lights: [] };

  // ---------------- veza za Three voxel renderer (render/three/voxel.js)
  const before = [],
    after = [];

  let warned = false;
  const noRawGl = () => {
    if (!warned) console.warn('[three] addPass/addShadowPass nisu podrzani u Three backendu');
    warned = true;
    return () => {};
  };

  return {
    gl,
    three: {
      THREE,
      scene,
      shared,
      renderer,
      patchMaterial,
      level,
      onBeforeRender: fn => before.push(fn),
      onAfterRender: fn => after.push(fn),
    },
    resize() {
      if (!observed) ((cssW = canvas.clientWidth), (cssH = canvas.clientHeight));
      if (built !== levelKey()) buildLevel();
      const pr = Math.min(globalThis.devicePixelRatio || 1, 2, levelOf(gfx).dpr),
        w = Math.max(1, Math.round(cssW)),
        h = Math.max(1, Math.round(cssH));
      if (pr !== prSet || canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr)) {
        prSet = pr;
        renderer.setPixelRatio(pr);
        renderer.setSize(w, h, false);
        composer?.setPixelRatio(pr);
        composer?.setSize(w, h);
      }
      return w / h;
    },
    setAtlas(img) {
      const t = new THREE.CanvasTexture(img);
      t.flipY = false; // kao stari renderer: v = 0 je gornji red atlasa
      t.magFilter = t.minFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      atlasU.value?.dispose();
      atlasU.value = t;
      atlasSize = [img.width, img.height];
    },
    begin() {
      frame++;
      for (const L of allLayers) L.n = 0;
      for (const b of [blobs, rings, decals, decalsAdd, sprites, overSprites]) b.n = 0;
    },
    setLook(l = {}, size = null) {
      if (l !== lookSrc) ((look = { ...DEFAULT_LOOK, ...l }), (lookSrc = l));
      if (size) ((map[0] = map[2] = size.w / 2), (map[1] = map[3] = size.h / 2));
    },
    shape(name, x, y, z, sx, sy, sz, rot, c, a = 1, rx = 0, rz = 0, glow = 0, mat = 0) {
      put(shapes[name][a < 0.999 ? 'glass' : 'solid'], x, y, z, sx, sy, sz, rot, c, a, rx, rz, glow, mat);
    },
    glow(name, x, y, z, sx, sy, sz, rot, c, a = 1, rx = 0, rz = 0) {
      put(shapes[name].add, x, y, z, sx, sy, sz, rot, c, a, rx, rz, 1, 0);
    },
    decal(x, y, z, hw, hl, rot, kind, p, c, a = 1, add = false) {
      const b = add ? decalsAdd : decals,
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
    setLights(pos, col, n) {
      nLights = Math.max(0, Math.min(64, n));
      for (let i = 0; i < nLights * 4; i++) lightPos[i] = pos[i];
      for (let i = 0; i < nLights * 3; i++) lightCol[i] = col[i];
    },
    setScreen(f = null, e = 1) {
      if (f) for (let i = 0; i < 4; i++) flash[i] = f[i];
      else flash[3] = 0;
      expo = e;
    },
    sceneUniforms: () => lastCam,
    lightUniforms: () => lastCam,
    addShadowPass: noRawGl,
    addPass: noRawGl,
    get frame() {
      return frame;
    },
    get gfx() {
      return gfx;
    },
    setGfx(q) {
      gfx = GFX_LEVELS.includes(q) ? q : 'high';
    },
    get gfxPref() {
      return gfxPref;
    },
    setGfxPref(p) {
      gfxPref = GFX_LEVELS.includes(p) ? p : 'auto';
      if (gfxPref !== 'auto') gfx = gfxPref;
      try {
        globalThis.localStorage?.setItem(GFX_KEY, gfxPref);
      } catch {
        /* bez pamcenja */
      }
    },
    // graficke opcije igraca: { shadows, bloom, grade, aa, grass, motes, mist, snow } (common.js); pamte se
    get options() {
      return { ...opts };
    },
    setOptions(patch = {}) {
      opts = saveGfxOptions({ ...opts, ...patch });
      optsKey = JSON.stringify(opts);
    },
    setMood(m) {
      mood = typeof m === 'string' ? (MOODS[m] ?? MOODS.day) : (m ?? MOODS.day);
    },
    get mood() {
      return mood;
    },
    get cam() {
      return lastCam;
    },
    staticLayer(name) {
      const st = { n: 0, visible: true, mesh: null, count: MESHES[name].length / 6 };
      st.set = (data, n, mats = null) => {
        const stride = typeof mats === 'number' ? mats : 14;
        n ??= data.length / stride;
        if (st.mesh) (scene.remove(st.mesh), st.mesh.geometry.dispose(), st.mesh.dispose());
        st.mesh = null;
        st.n = n;
        if (!n) return;
        const x = instanced(name, staticMat, n),
          m = x.mesh.instanceMatrix.array;
        for (let i = 0; i < n; i++) {
          const o = i * stride;
          shapeMatrix(
            m,
            i * 16,
            data[o],
            data[o + 1],
            data[o + 2],
            data[o + 3],
            data[o + 4],
            data[o + 5],
            data[o + 6],
            data[o + 11],
            data[o + 12],
          );
          x.col.array.set(data.subarray(o + 7, o + 11), i * 4);
          x.gm.array[i * 2] = data[o + 13];
          x.gm.array[i * 2 + 1] = stride === 15 ? data[o + 14] : mats && typeof mats !== 'number' ? (mats[i] ?? 0) : 0;
        }
        x.mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
        x.mesh.castShadow = x.mesh.receiveShadow = true;
        x.mesh.computeBoundingSphere(); // odsecanje van kamere radi po celom sloju
        x.mesh.visible = st.visible;
        st.mesh = x.mesh;
        scene.add(st.mesh);
      };
      st.dispose = () => {
        statics.delete(st);
        if (st.mesh) (scene.remove(st.mesh), st.mesh.geometry.dispose(), st.mesh.dispose());
        st.mesh = null;
      };
      statics.add(st);
      return st;
    },
    blob(x, z, r, alpha = 0.35, y = 0.02, c = [0.05, 0.08, 0.1]) {
      blobs.push(x, y, z, r, c[0], c[1], c[2], alpha);
    },
    ring(x, z, r, c, alpha = 0.8, y = 0.03) {
      rings.push(x, y, z, r, c[0], c[1], c[2], alpha);
    },
    sprite(x, y, z, w, h, rect, tint = [1, 1, 1, 1]) {
      spritePut(sprites, x, y, z, w, h, rect, tint);
    },
    overlaySprite(x, y, z, w, h, rect, tint = [1, 1, 1, 1]) {
      spritePut(overSprites, x, y, z, w, h, rect, tint);
    },
    get look() {
      return look;
    },
    get mapRect() {
      return map;
    },
    // Kontura starog renderera nije deo realisticnog izgleda (citljivost daju rim svetlo i krugovi); null = bez obrade.
    setPost() {},
    // Ukras samo za Three: zove se svaki frejm dok treba (npr. 'meadow' u lobiju); nevidljiv cim prestane poziv.
    dress(kind, opts = {}) {
      let d = dressings.get(kind);
      if (!d) {
        const make = DRESSERS[kind];
        if (!make) return;
        d = make(dressCtx, opts);
        dressings.set(kind, d);
      }
      d.touched = frame;
      d.opts = opts;
    },
    // Brojevi za merenje (alat perf-check): poslednji frejm.
    info() {
      const i = renderer.info.render;
      return { calls: i.calls, triangles: i.triangles, programs: renderer.info.programs?.length ?? 0 };
    },
    draw(cam) {
      renderer.info.reset();
      if (built !== levelKey()) buildLevel();
      applyLook();
      const t = (performance.now() - time0) / 1000;
      shared.uTime.value = t;
      shared.uMap.value.fromArray(map);
      renderer.toneMappingExposure = P.exposure * expo;
      // kamera
      cameraMatrices(cam, camM);
      camera.matrix.fromArray(camM.world);
      camera.matrixWorld.fromArray(camM.world);
      camera.matrixWorldInverse.fromArray(camM.view);
      camera.projectionMatrix.fromArray(camM.proj);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      vpMat.fromArray(cam.vp);
      rightU.value.fromArray(cam.right ?? [1, 0, 0]);
      upU.value.fromArray(cam.up ?? [0, 1, 0]);
      // mesec: senka u kvadratu oko onoga sto kamera vidi
      const lv = level();
      if (lv.shadow) {
        const b = shadowBox(cam, lv.shadow),
          sc = sun.shadow.camera;
        if (sc.right !== b.R) {
          sc.left = sc.bottom = -b.R;
          sc.right = sc.top = b.R;
          sc.near = 1;
          sc.far = 160;
          sc.updateProjectionMatrix();
        }
        sun.target.position.set(b.cx, 0, b.cz);
        sun.position.set(b.cx - P.dir[0] * 60, -P.dir[1] * 60, b.cz - P.dir[2] * 60);
      } else {
        sun.target.position.set(cam.cx ?? 0, 0, cam.cz ?? 0);
        sun.position.set((cam.cx ?? 0) - P.dir[0] * 60, -P.dir[1] * 60, (cam.cz ?? 0) - P.dir[2] * 60);
      }
      sun.target.updateMatrixWorld();
      // tackasta svetla: stalan bazen, visak ugasen (broj svetala se ne menja, pa se shaderi ne prevode ponovo)
      // ukrasi prvi (svetla sveta: Bunar, fenjeri), pa svetla efekata
      dressCtx.lights.length = 0;
      shared.uMist.value = 0; // magla pri tlu samo dok je ukras trazi
      for (const d of dressings.values()) {
        const on = d.touched === frame;
        d.group.visible = on;
        if (on) d.update(t, cam, lv, d.opts);
      }
      const dl = dressCtx.lights;
      for (let i = 0; i < points.length; i++) {
        const p = points[i],
          k = i - dl.length;
        if (i >= dl.length + nLights) {
          p.intensity = 0;
          continue;
        }
        const L = k < 0 ? dl[i] : null,
          r = L ? L.c[0] : lightCol[k * 3],
          g = L ? L.c[1] : lightCol[k * 3 + 1],
          bl = L ? L.c[2] : lightCol[k * 3 + 2],
          m = Math.max(r, g, bl, 1e-3);
        if (L) p.position.set(L.x, L.y, L.z);
        else p.position.set(lightPos[k * 4], lightPos[k * 4 + 1], lightPos[k * 4 + 2]);
        p.distance = Math.max(0.5, L ? L.r : lightPos[k * 4 + 3]);
        p.color.setRGB((r / m) ** 2.2, (g / m) ** 2.2, (bl / m) ** 2.2);
        // na ~0,3 poluprecnika svetli kao m (stari renderer: m (1 - d/r)^2), dalje fizicki pada do ruba
        const d0 = 0.3 * p.distance;
        p.intensity = Math.PI * m * d0 * d0;
      }
      for (const L of allLayers) L.flush();
      for (const st of statics) if (st.mesh) st.mesh.visible = st.visible;
      for (const b of [blobs, rings, decals, decalsAdd, sprites, overSprites]) b.flush();
      sprites.mesh.visible = sprites.n > 0 && !!atlasU.value;
      overSprites.mesh.visible = overSprites.n > 0 && !!atlasU.value;
      for (const fn of before) fn(cam);
      // slika
      if (composer) composer.render();
      else {
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
      }
      // preko svega: vinjeta, bljesak, natpisi (bez dubine)
      const fu = flashMesh.material.uniforms.u_c.value;
      fu.fromArray(flash);
      flashMesh.visible = flash[3] > 0.003;
      vig.visible = vig.material.uniforms.u_vig.value > 0;
      if (vig.visible || flashMesh.visible || overSprites.mesh.visible) {
        renderer.autoClear = false;
        renderer.setRenderTarget(null);
        renderer.render(overlay, camera);
        renderer.autoClear = true;
      }
      for (const fn of after) fn(cam);
      lastCam = cam;
    },
  };
}
