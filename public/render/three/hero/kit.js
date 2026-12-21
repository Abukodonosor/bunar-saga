// Alat za glatke 3D likove (realisticna fantazija): materijali sa PBR teksturama iz koda, suzene cevi (brkovi, perje,
// pramenovi), tela iz Lathe profila i HUMANOID kostur sa istim imenima zglobova kao voxel modeli (hips, legL, legR,
// torso, head, armL, armR, cape, ...). Zato postojece animacije sadrzaja (engine/voxel/anim.js) pokrecu i nove modele
// bez ijedne promene: poza dela = rotacija i pomeraj zgloba istog imena.
//
// Koordinate kao u igri: y gore, lice ka +z, koren na tlu izmedju stopala; mere u jedinicama sveta (1 = polje).
import { patternMaps } from './texgen.js';

// ---------------- materijali
// kind: koza (skin), tkanina (cloth), somot (velvet), koza-materijal (leather), krzno (fur), kosa (hair),
// metal, zlato (gold), drvo (wood), kamen (stone), sjaj (glow, magija). Svaki lik dobija svoje kopije (bljesak
// pogotka i boja statusa su po liku), teksture su deljene.
const KINDS = {
  skin: { tex: 'skin', strength: 0.6, rough: [0.45, 0.6], sheen: 0.35, sheenColor: '#ff9f86', rep: 3 },
  cloth: { tex: 'weave', strength: 1.1, rough: [0.78, 0.95], sheen: 0.5, rep: 3 },
  velvet: { tex: 'weave', strength: 0.6, rough: [0.72, 0.9], sheen: 0.9, sheenRoughness: 0.45, rep: 3 },
  leather: { tex: 'leather', strength: 4, rough: [0.38, 0.7], rep: 3 },
  fur: { tex: 'fur', strength: 6, rough: [0.85, 1], sheen: 0.8, sheenRoughness: 0.8, rep: 2 },
  hair: { tex: 'hair', strength: 2, rough: [0.62, 0.85], sheen: 0.25, rep: 2 },
  metal: { tex: 'metal', strength: 1.2, rough: [0.22, 0.5], metal: 1, rep: 2 },
  // pancir i ploca sa urezima (Perun, put 1 u docs/REALISTICNI-MODELI.md)
  mail: { tex: 'mail', strength: 5, rough: [0.3, 0.75], metal: 1, rep: 6 },
  plate: { tex: 'engrave', strength: 1.2, rough: [0.18, 0.4], metal: 1, rep: 1 },
  gold: { tex: 'metal', strength: 0.8, rough: [0.32, 0.5], metal: 1, rep: 2 },
  wood: { tex: 'wood', strength: 2.5, rough: [0.55, 0.8], rep: 1 },
  stone: { tex: 'leather', strength: 5, rough: [0.7, 0.95], rep: 2 },
  glow: { emissive: 3 },
  eye: { rough: [0.08, 0.1] },
};

// Rim (citljivost na tamnom tlu) + bljesak pogotka + boja statusa, kao stari voxel shader; uniforme su po liku.
// inst: bljesak i boja po POJAVI (atribut iTint instance), za horde iz instanciranih sablona (hero/instanced.js)
function patchHero(m, u, inst = false) {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    if (inst)
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 iTint;\nvarying vec4 vInstTint;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInstTint = iTint;');
    const tintDecl = inst ? 'varying vec4 vInstTint;\n#define uTint vInstTint' : 'uniform vec4 uTint;';
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uRim;\n${tintDecl}\nuniform float uRimK;`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= uTint.rgb;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
totalEmissiveRadiance += uRim * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0) * uRimK;`,
      )
      .replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(2.0), uTint.a);',
      );
  };
  m.customProgramCacheKey = () => (inst ? 'hero-inst' : 'hero');
}

export function createMaterials(THREE, shared, { instanced = false } = {}) {
  const u = { uRim: shared.uRim, uTint: { value: new THREE.Vector4(1, 1, 1, 0) }, uRimK: { value: 0.3 } };
  const made = [];
  function mat(kind, color, opts = {}) {
    const k = KINDS[kind] ?? KINDS.cloth;
    const p = {
      color: new THREE.Color(color),
      roughness: 1,
      metalness: k.metal ?? 0,
      ...(k.sheen ? { sheen: k.sheen, sheenRoughness: k.sheenRoughness ?? 0.6 } : {}),
    };
    const m = new THREE.MeshPhysicalMaterial(p);
    // sjaj tkanine u njenoj boji (ne ka beloj: tamna kosa i somot bi posiveli)
    if (k.sheen) m.sheenColor = new THREE.Color(k.sheenColor ?? color).multiplyScalar(1.6);
    if (k.tex) {
      const t = patternMaps(THREE, k.tex, { strength: k.strength, rough: k.rough });
      m.normalMap = t.normal;
      m.roughnessMap = t.rough;
      m.normalScale = new THREE.Vector2(1, 1).multiplyScalar(opts.bump ?? 1);
      m.userData.rep = opts.rep ?? k.rep;
    } else {
      m.roughness = (k.rough ?? [0.5])[0];
    }
    if (kind === 'glow') {
      m.emissive = new THREE.Color(color);
      m.emissiveIntensity = opts.glow ?? k.emissive;
    }
    if (opts.side) m.side = opts.side;
    patchHero(m, u, instanced);
    made.push(m);
    return m;
  }
  return { mat, uniforms: u, all: made };
}

// UV ponavljanje teksture po materijalu (geometrije imaju UV 0-1 po delu).
function repUv(geo, rep) {
  if (!rep || rep === 1) return geo;
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rep, uv.getY(i) * rep);
  return geo;
}

// ---------------- geometrija
// Suzena cev duz krive (brkovi, perje, pramenovi, roge): poluprecnik od r0 do r1, eliptican presek (sx, sy).
export function taperedTube(THREE, points, r0, r1, { seg = 24, radial = 10, flat = 1, closed = true } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(seg, false);
  const pos = [],
    nrm = [],
    uv = [],
    idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg,
      p = curve.getPointAt(t),
      r = r0 + (r1 - r0) * t,
      N = frames.normals[i],
      B = frames.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a) * flat,
        nx = N.x * c + B.x * s,
        ny = N.y * c + B.y * s,
        nz = N.z * c + B.z * s;
      pos.push(p.x + nx * r, p.y + ny * r, p.z + nz * r);
      const l = Math.hypot(nx, ny, nz) || 1;
      nrm.push(nx / l, ny / l, nz / l);
      uv.push(j / radial, t);
    }
  }
  // namotaj trouglova mora da gleda napolje (kao normale), inace se vide unutrasnja lica: Frenel ih ubeli
  const P = k => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]];
  const a0 = P(0),
    b0 = P(radial + 1),
    c0 = P(1),
    u = [b0[0] - a0[0], b0[1] - a0[1], b0[2] - a0[2]],
    w = [c0[0] - a0[0], c0[1] - a0[1], c0[2] - a0[2]],
    cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
    flip = cr[0] * nrm[0] + cr[1] * nrm[1] + cr[2] * nrm[2] < 0;
  for (let i = 0; i < seg; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j,
        b = a + radial + 1;
      if (flip) idx.push(a, a + 1, b, b, a + 1, b + 1);
      else idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (closed) {
    // zatvoren vrh: mala kugla na kraju (bez rupe)
    const end = new THREE.SphereGeometry(Math.max(r1, 0.002), 8, 6);
    const p = curve.getPointAt(1);
    end.translate(p.x, p.y, p.z);
    return merge(THREE, [g, end]);
  }
  return g;
}

// Telo iz profila [[r, y], ...] (od dna ka vrhu), sa razmerom preseka (sx, sz): trup, rukavi, cizme, kalpak.
export function lathe(THREE, profile, { sx = 1, sz = 1, seg = 32 } = {}) {
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0005), y)),
    seg,
  );
  g.scale(sx, 1, sz);
  g.computeVertexNormals();
  return g;
}

// Spajanje geometrija istog materijala u jednu (manje poziva crtanja).
export function merge(THREE, geos) {
  const parts = geos.map(g => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3),
    nrm = new Float32Array(n * 3),
    uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of parts) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    nrm.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += c;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

// ---------------- kostur
// Zglob: Object3D sa imenom dela; `rest` je polozaj u odnosu na roditelja (za animaciju: rest + pomeraj poze).
export function joint(THREE, name, parent, rest) {
  const j = new THREE.Object3D();
  j.name = name;
  j.userData.rest = rest;
  j.position.set(...rest);
  j.rotation.order = 'YXZ'; // R = Ry * Rx * Rz, isti redosled kao voxel animacije
  parent.add(j);
  return j;
}

// Dodaje mrezu u zglob. geo se pomera za `at`; materijal dobija ponavljanje teksture po vrsti.
export function add(THREE, j, geo, m, at = [0, 0, 0], rot = null) {
  repUv(geo, m.userData.rep);
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(...at);
  if (rot) mesh.rotation.set(...rot);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  j.add(mesh);
  return mesh;
}

// Humanoid sa realnim proporcijama (~7,5 glava). s: { height, shoulders, hips, girth, legLen, armLen, neck } u metrima
// (1 = polje). Vraca zglobove; delovi (odeca, glava, oruzje) se kace spolja.
export function humanoid(THREE, s = {}) {
  const H = s.height ?? 1.8,
    hipY = H * (s.legRatio ?? 0.52),
    sh = s.shoulders ?? 0.23,
    root = new THREE.Group();
  const J = { root };
  J.hips = joint(THREE, 'hips', root, [0, hipY, 0]);
  J.legL = joint(THREE, 'legL', J.hips, [-(s.hips ?? 0.1), 0, 0]);
  J.legR = joint(THREE, 'legR', J.hips, [s.hips ?? 0.1, 0, 0]);
  J.torso = joint(THREE, 'torso', J.hips, [0, 0.06, 0]);
  const torsoH = H * 0.3;
  J.head = joint(THREE, 'head', J.torso, [0, torsoH + (s.neck ?? 0.06), 0.01]);
  J.armL = joint(THREE, 'armL', J.torso, [-sh, torsoH - 0.05, 0]);
  J.armR = joint(THREE, 'armR', J.torso, [sh, torsoH - 0.05, 0]);
  J.cape = joint(THREE, 'cape', J.torso, [0, torsoH - 0.02, -(s.back ?? 0.13)]);
  J.dims = { H, hipY, torsoH, legLen: hipY, armLen: H * 0.34, sh };
  return J;
}
