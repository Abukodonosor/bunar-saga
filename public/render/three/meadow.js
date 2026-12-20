// Livada oko Bunara (lobi velikog ekrana) u realisticnoj fantaziji: kameni trg od ploca, gusta trava koja se njise na
// vetru, cvece (pojedino svetli kao carobne pecurke), svici nad travom, iskre koje se dizu iz Bunara, niska magla i
// prava svetla fenjera, baklji i Bunara. Crta se kroz r.dress('meadow', { map, nav });
// gustine trave, svitaca i magle prate nivo grafike i kvacice igraca. Mapa se cita (teren `ground`, props sa `light`), nista se ne menja.
//
// Polozaji su deterministicki (seme iz koordinata), pa svaka slika izgleda isto. Gustina po nivou grafike (level.dress):
// high pun, medium ~trecina, low bez trave, svitaca i magle (ostaju trg i svetla).

const PLAZA_R = 10, // isto kao lobby-scene.js
  AREA_R = 34, // koliko daleko od Bunara se traze svetla
  GRASS_X = 31, // trava samo u elipsi koju lobi kamera vidi (~±28 x ±16 polja), da GPU ne crta nevidljivo
  GRASS_Z = 21,
  CLUMPS_PER_CELL = 6; // high: ~6 busenova po polju (merenje: 9 je bilo 0,8 M trouglova i 54 fps)

// deterministicki slucajni broj iz celog broja
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

// Busen trave: nekoliko suzenih vlati sa savijenim vrhom; y od 0 do 1 (visina se skalira po instanci).
function clumpGeometry(THREE) {
  const pos = [],
    nrm = [],
    idx = [],
    R = rng(7);
  const SEG = 2;
  for (let b = 0; b < 6; b++) {
    const a = R() * Math.PI * 2,
      ox = (R() - 0.5) * 0.35,
      oz = (R() - 0.5) * 0.35,
      h = 0.65 + R() * 0.45,
      w = 0.04 + R() * 0.03,
      bend = 0.15 + R() * 0.25,
      ca = Math.cos(a),
      sa = Math.sin(a),
      base = pos.length / 3;
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG,
        ww = w * (1 - t * 0.85),
        fwd = bend * t * t;
      for (const side of [-1, 1]) {
        // vlat lezi u ravni (sirina po a, savijanje napred normalno na nju)
        pos.push(ox + ca * ww * side - sa * fwd, h * t, oz + sa * ww * side + ca * fwd);
        // normala uglavnom nagore: meko osvetljena trava bez tamnih bokova
        nrm.push(-sa * 0.5, 0.85, ca * 0.5);
      }
    }
    for (let i = 0; i < SEG; i++) {
      const q = base + i * 2;
      idx.push(q, q + 1, q + 3, q, q + 3, q + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

const hexRgb = s => {
  const v = parseInt(s.slice(1), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
};

// Tacke koje svetle (svici, iskre): meki krug, HDR boja (hrani bloom), kretanje u shaderu.
const MOTE_VS = `
attribute vec4 seed; // x, z polazno, faza, vrsta (0 svitac, 1 iskra Bunara)
uniform float uTime;
uniform float uScale;
uniform vec3 uWell;
varying float vA;
varying float vKind;
void main() {
  float ph = seed.z, k = seed.w;
  vec3 p;
  if (k < 0.5) {
    // svitac: lenja petlja nad travom, pali se i gasi
    float tt = uTime * (0.25 + fract(ph * 7.3) * 0.25) + ph * 6.28;
    p = vec3(seed.x + sin(tt) * 1.3 + sin(tt * 2.3) * 0.4, position.y + 0.5 + sin(tt * 1.7) * 0.35, seed.y + cos(tt * 0.8) * 1.3);
    vA = pow(max(0.0, sin(uTime * (0.7 + fract(ph * 3.1)) + ph * 9.0)), 3.0);
  } else {
    // iskra: dize se iz Bunara u spirali i bledi pri vrhu
    float life = fract(uTime * (0.12 + fract(ph * 5.1) * 0.1) + ph);
    float a = ph * 6.28 + life * 5.0, rr = 0.4 + life * 1.6 * fract(ph * 2.7);
    p = uWell + vec3(cos(a) * rr, 0.4 + life * 6.0, sin(a) * rr);
    vA = smoothstep(0.0, 0.1, life) * (1.0 - life);
  }
  vKind = k;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uScale * (k < 0.5 ? 0.5 : 0.32) / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const MOTE_FS = `
varying float vA;
varying float vKind;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = (1.0 - smoothstep(0.0, 1.0, d)) * vA;
  vec3 c = vKind < 0.5 ? vec3(1.6, 2.4, 0.7) : vec3(0.8, 2.6, 3.6);
  gl_FragColor = vec4(c * a * 2.0, a);
}`;

// Pramenovi magle: velike ravni sa sumom koji se lagano pomera; bledi ka ivicama.
const MIST_VS = `
varying vec2 vUv;
varying vec3 vWp;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWp = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const MIST_FS = `
uniform float uTime;
uniform vec3 uColor;
uniform float uAlpha;
uniform vec3 uWell;
varying vec2 vUv;
varying vec3 vWp;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + 1.0), f.x), f.y); }
void main() {
  vec2 q = vWp.xz * 0.07;
  float n = vn(q + vec2(uTime * 0.02, uTime * 0.013)) * 0.6 + vn(q * 2.3 - vec2(uTime * 0.03, 0.0)) * 0.4;
  float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
  float clearPlaza = smoothstep(${(PLAZA_R - 2).toFixed(1)}, ${(PLAZA_R + 3).toFixed(1)}, length(vWp.xz - uWell.xz));
  float a = smoothstep(0.35, 0.8, n) * edge * uAlpha * mix(0.35, 1.0, clearPlaza);
  gl_FragColor = vec4(uColor, a);
}`;

// Stub svetla iznad Bunara: providan cilindar koji se sabira, gust pri dnu, bledi navise.
const BEAM_FS = `
uniform float uTime;
varying vec2 vUv;
void main() {
  float a = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 2.2) * (0.6 + 0.4 * sin(vUv.x * 37.7 + uTime * 1.3) * sin(vUv.y * 9.0 - uTime * 2.0));
  gl_FragColor = vec4(vec3(0.3, 1.1, 1.7) * a * 0.22, a);
}`;
const BEAM_VS = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

export function createMeadow(ctx, { map, nav }) {
  const { THREE, scene, shared, patchMaterial } = ctx;
  const group = new THREE.Group();
  scene.add(group);
  const W = map.well,
    groundY = (x, z) => nav?.height?.(x, z) ?? 0,
    gy = groundY(W.x, W.z),
    rows = map.terrain?.ground ?? [];
  const cellAt = (x, z) => rows[Math.floor(z)]?.[Math.floor(x)] ?? '';

  // ---------------- kameni trg (ploce) i tamniji obod, malo iznad oblika lobija
  const flat = (geo, color, mat) => {
    const n = geo.attributes.position.count,
      col = new Float32Array(n * 4),
      gm = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) (col.set([...color, 1], i * 4), (gm[i * 2 + 1] = mat));
    geo.setAttribute('iCol', new THREE.BufferAttribute(col, 4));
    geo.setAttribute('iGM', new THREE.BufferAttribute(gm, 2));
    return geo;
  };
  const stoneMat = patchMaterial(new THREE.MeshStandardMaterial(), shared, 'shape');
  const plaza = new THREE.Mesh(flat(new THREE.CircleGeometry(PLAZA_R, 96), [0.56, 0.53, 0.49], 11), stoneMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(W.x, gy + 0.085, W.z);
  const rim = new THREE.Mesh(
    flat(new THREE.RingGeometry(PLAZA_R, PLAZA_R + 0.75, 96), [0.34, 0.33, 0.33], 2),
    stoneMat,
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.set(W.x, gy + 0.045, W.z);
  plaza.receiveShadow = rim.receiveShadow = true;
  group.add(plaza, rim);

  // ---------------- trava na poljima '.' oko Bunara
  const cells = [];
  for (let z = Math.floor(W.z - AREA_R); z <= W.z + AREA_R; z++)
    for (let x = Math.floor(W.x - AREA_R); x <= W.x + AREA_R; x++) {
      if (cellAt(x, z) !== '.' || Math.hypot((x + 0.5 - W.x) / GRASS_X, (z + 0.5 - W.z) / GRASS_Z) > 1) continue;
      cells.push([x, z]);
    }
  const maxClumps = cells.length * CLUMPS_PER_CELL;
  const grassMat = patchMaterial(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), shared, 'shape', {
    key: 'grass',
    vertex: `{
  // vetar: talasi preko livade + sitno treperenje; vrh se pomera najvise (h^2), koren stoji
  vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
  float h = position.y;
  float gust = sin(uTime * 1.1 + ip.x * 0.23 + ip.z * 0.11) * 0.6 + sin(uTime * 2.7 + ip.x * 0.9 - ip.z * 0.7) * 0.25;
  transformed.x += (gust + 0.35) * h * h * 0.22;
  transformed.z += gust * h * h * 0.1;
}`,
    fragment: `
// koren taman (senka u busenu), vrh svetao i topliji
float gh = clamp(vWp.y - ${gy.toFixed(3)}, 0.0, 1.0) / 0.55;
diffuseColor.rgb *= mix(vec3(0.35, 0.38, 0.36), vec3(1.4, 1.35, 1.0), clamp(gh, 0.0, 1.0));
pbrRough = 0.75;`,
  });
  const clumpGeo = clumpGeometry(THREE),
    grassCol = new THREE.InstancedBufferAttribute(new Float32Array(maxClumps * 4), 4),
    grassGM = new THREE.InstancedBufferAttribute(new Float32Array(maxClumps * 2), 2);
  clumpGeo.setAttribute('iCol', grassCol);
  clumpGeo.setAttribute('iGM', grassGM);
  const grass = new THREE.InstancedMesh(clumpGeo, grassMat, Math.max(1, maxClumps));
  grass.receiveShadow = true;
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    v = new THREE.Vector3(),
    s3 = new THREE.Vector3();
  // redosled instanci je izmesan po poljima, pa manji nivo (prvih N) ostaje ravnomerno gust po celoj livadi
  let gi = 0;
  const order = [];
  for (let k = 0; k < CLUMPS_PER_CELL; k++) for (const c of cells) order.push([c, k]);
  for (const [[x, z], k] of order) {
    const R = rng(x * 92821 + z * 68917 + k * 131);
    const px = x + R(),
      pz = z + R(),
      edge = Math.min(1, Math.max(0, (Math.hypot(px - W.x, pz - W.z) - PLAZA_R) / 3)); // kraca uz trg
    const h = (0.35 + R() * 0.35) * (0.55 + 0.45 * edge);
    q.setFromAxisAngle(up, R() * Math.PI * 2);
    m4.compose(v.set(px, groundY(px, pz), pz), q, s3.set(0.9 + R() * 0.5, h, 0.9 + R() * 0.5));
    grass.setMatrixAt(gi, m4);
    // boja iz igre (sRGB): tamna plavicasto-zelena livada u sumrak, pojedini busenovi zuckastiji
    const dry = R() < 0.12 ? 1 : 0;
    grassCol.array.set(
      dry ? [0.42, 0.44, 0.24, 1] : [0.26 + R() * 0.08, 0.44 + R() * 0.1, 0.2 + R() * 0.06, 1],
      gi * 4,
    );
    gi++;
  }
  grass.count = 0;
  group.add(grass);

  // ---------------- cvece: male glavice; svako sesto svetli (plavo-ljubicasto, carobno)
  const flowers = [];
  for (const [x, z] of cells) {
    const R = rng(x * 3571 + z * 2833 + 17);
    if (R() > 0.45) continue;
    flowers.push({ x: x + R(), z: z + R(), glow: R() < 0.18, hue: R() });
  }
  const flowerGeo = new THREE.IcosahedronGeometry(1, 0),
    fCol = new THREE.InstancedBufferAttribute(new Float32Array(flowers.length * 4), 4),
    fGM = new THREE.InstancedBufferAttribute(new Float32Array(flowers.length * 2), 2);
  flowerGeo.setAttribute('iCol', fCol);
  flowerGeo.setAttribute('iGM', fGM);
  const flowerMesh = new THREE.InstancedMesh(
    flowerGeo,
    patchMaterial(new THREE.MeshStandardMaterial(), shared, 'shape'),
    Math.max(1, flowers.length),
  );
  flowers.forEach((f, i) => {
    const s = f.glow ? 0.07 : 0.055;
    m4.compose(v.set(f.x, groundY(f.x, f.z) + 0.28 + f.hue * 0.15, f.z), q.identity(), s3.set(s, s * 0.7, s));
    flowerMesh.setMatrixAt(i, m4);
    const c = f.glow
      ? f.hue < 0.5
        ? [0.45, 0.75, 1]
        : [0.75, 0.55, 1]
      : f.hue < 0.4
        ? [0.92, 0.9, 0.8]
        : f.hue < 0.7
          ? [0.95, 0.8, 0.35]
          : [0.8, 0.45, 0.6];
    fCol.array.set([...c, 1], i * 4);
    fGM.array[i * 2] = f.glow ? 0.9 : 0;
  });
  group.add(flowerMesh);

  // ---------------- svici nad travom i iskre iz Bunara
  const NF = 220,
    NS = 90,
    seeds = new Float32Array((NF + NS) * 4),
    mpos = new Float32Array((NF + NS) * 3);
  const R0 = rng(4242);
  for (let i = 0; i < NF + NS; i++) {
    const c = cells[Math.floor(R0() * cells.length)] ?? [W.x, W.z];
    const x = c[0] + R0(),
      z = c[1] + R0();
    seeds.set([x, z, R0(), i < NF ? 0 : 1], i * 4);
    mpos.set([x, groundY(x, z), z], i * 3);
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(mpos, 3));
  moteGeo.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  const moteMat = new THREE.ShaderMaterial({
    vertexShader: MOTE_VS,
    fragmentShader: MOTE_FS,
    uniforms: { uTime: shared.uTime, uScale: { value: 900 }, uWell: { value: new THREE.Vector3(W.x, gy, W.z) } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  group.add(motes);

  // ---------------- pramenovi niske magle
  const mistMat = new THREE.ShaderMaterial({
    vertexShader: MIST_VS,
    fragmentShader: MIST_FS,
    uniforms: {
      uTime: shared.uTime,
      uColor: { value: new THREE.Color(0.05, 0.07, 0.11) },
      uAlpha: { value: 0.22 },
      uWell: { value: new THREE.Vector3(W.x, gy, W.z) },
    },
    transparent: true,
    depthWrite: false,
  });
  const mist = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(AREA_R * 2.4, AREA_R * 1.8), mistMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(W.x, gy + 0.2 + i * 0.22, W.z);
    m.renderOrder = 7;
    mist.add(m);
  }
  group.add(mist);

  // ---------------- stub svetla iznad Bunara
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 1.6, 7, 32, 1, true),
    new THREE.ShaderMaterial({
      vertexShader: BEAM_VS,
      fragmentShader: BEAM_FS,
      uniforms: { uTime: shared.uTime },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  beam.position.set(W.x, gy + 0.6 + 3.5, W.z);
  beam.renderOrder = 8;
  group.add(beam);

  // ---------------- svetla sveta: Bunar, fenjeri, baklje, kule (props sa `light`), najbliza Bunaru prva
  const lights = (map.props ?? [])
    .filter(p => p.light && Math.hypot(p.x - W.x, p.z - W.z) < AREA_R)
    .map(p => {
      const d = Math.hypot(p.x - W.x, p.z - W.z),
        well = p.model === 'well';
      return {
        x: p.x,
        z: p.z,
        y: groundY(p.x, p.z) + (well ? 3 : 1.7),
        r: p.light.r * (well ? 1.3 : 1.15), // lokalne bare svetla: mesec i senke ostaju oblik scene
        c: hexRgb(p.light.color),
        k: well ? 0.6 : 1.1,
        flicker: p.light.flicker ?? 0,
        d,
        ph: (p.x * 1.7 + p.z * 2.3) % 6.28,
      };
    })
    .sort((a, b) => a.d - b.d);

  return {
    group,
    update(t, cam, level) {
      // gustine po nivou i opcijama igraca (look.js applyOptions): trava, svici i iskre, magla pri tlu
      const dens = level.dress ?? 1,
        gd = level.grass ?? dens,
        md = level.motes ?? dens,
        fd = level.mist ?? dens;
      grass.count = Math.round(gi * gd);
      grass.visible = gd > 0;
      motes.visible = md > 0;
      mist.visible = fd > 0;
      motes.geometry.setDrawRange(0, md >= 1 ? NF + NS : Math.round((NF + NS) * 0.4));
      moteMat.uniforms.uScale.value = ctx.renderer.domElement.height * 0.9;
      shared.uMist.value = fd > 0 ? 0.12 : 0;
      for (const L of lights) {
        const f = 1 + L.flicker * (Math.sin(t * 9 + L.ph) * 0.6 + Math.sin(t * 23 + L.ph * 3) * 0.4);
        const k = L.k * f;
        ctx.lights.push({ x: L.x, y: L.y, z: L.z, r: L.r, c: [L.c[0] * k, L.c[1] * k, L.c[2] * k] });
      }
    },
  };
}
