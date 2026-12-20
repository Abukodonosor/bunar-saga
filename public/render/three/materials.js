// PBR materijali Three backenda (realisticna fantazija, docs/THREE-REALISTIC.md): MeshStandardMaterial dopunjen preko
// onBeforeCompile, da svetlo, senke i IBL ostanu Three-ovi, a izgled po `mat` broju (ENGINE 7.11: 0 ravno, 1 zemlja,
// 2 kamen, 3 sneg, 4 blato, 5 trava, 6 kaldrma, 7 drvo, 8 voda, 9 led, 10 metal; 11 kamene ploce trga postoji samo
// u Three-u) dolazi iz proceduralnih tekstura u
// svetu: boja, hrapavost, metalnost i reljef (bump iz izvoda visine, bez tekstura). Isti dodaci za tri vrste:
//   SHAPE  instancirani oblici (boja, sjaj i materijal po instanci),
//   STATIC isto, uz pogadjanje materijala iz boje terena (autoMat starog renderera),
//   VOXEL  voxel modeli (boja po temenu, tint i beli bljesak po pojavi, rim svetlo za citljivost).
// Magla: izmaglica van mape (kao ranije) + atmosferska izmaglica po daljini + niska carobna magla pri tlu.
import * as THREE from '../../vendor/three/three.module.js';
import { NOISE_GLSL, AUTOMAT_GLSL } from './glsl.js';

// Deljene uniforme (isti objekti u svim materijalima: promena vazi odmah svuda).
export function createShared() {
  return {
    uTime: { value: 0 },
    uFogColor: { value: new THREE.Color(0.05, 0.06, 0.09) },
    uFogRange: { value: new THREE.Vector2(3, 14) },
    uMap: { value: new THREE.Vector4(0, 0, 1e4, 1e4) },
    uHaze: { value: 0.006 },
    uMist: { value: 0 },
    uMistColor: { value: new THREE.Color(0.5, 0.58, 0.7) },
    uRim: { value: new THREE.Color(0.6, 0.65, 0.8) },
    uBump: { value: 1 },
    uGlowK: { value: 2.2 },
    uAuto: { value: 0 }, // 1 = teren bez materijala dobija materijal po boji (raspolozenje sa autoMat)
  };
}

export const PBR_GLSL = `
${NOISE_GLSL}
// sRGB boja iz igre -> linearna (Three racuna svetlo u linearnom prostoru)
vec3 toLin(vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }
// Materijal: menja boju (c, linearno), hrapavost, metalnost i visinu za reljef. wp i n su u svetu.
void pbrMat(float mat, vec3 wp, vec3 n, inout vec3 c, out float rough, out float metal, out float h) {
  rough = 0.82; metal = 0.0; h = 0.0;
  int m = int(mat + 0.5);
  if (m == 0) return;
  vec2 uv = abs(n.y) > 0.5 ? wp.xz : vec2(wp.x + wp.z, wp.y * 1.3);
  float big = fbm(uv * 0.35), v = fbm(uv * 2.3);
  if (m == 1) { // zemlja: zrnca, kamencici
    float peb = step(0.86, h21(floor(uv * 7.0)));
    c *= (0.72 + 0.42 * v + 0.12 * big) * (1.0 - 0.28 * peb);
    rough = 0.95; h = v * 0.5 + peb * 0.6;
  } else if (m == 2 || m == 9) { // kamen i led: blokovi sa pukotinama
    vec2 g = uv * vec2(1.25, 1.7);
    g.x += floor(g.y) * 0.47;
    vec2 f = fract(g);
    float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) + (v - 0.5) * 0.06;
    float crack = 1.0 - smoothstep(0.01, 0.045, e);
    if (m == 9) {
      c = mix(c * (1.0 + 0.12 * v), c * 0.55, crack * 0.6);
      rough = 0.08 + 0.2 * crack; h = -crack * 0.6 + v * 0.1;
    } else {
      c *= (0.78 + 0.3 * h21(floor(g))) * (0.82 + 0.3 * v) * (1.0 - 0.4 * crack);
      rough = 0.78 + 0.15 * v; h = (1.0 - crack) * 0.7 + v * 0.35;
    }
  } else if (m == 3) { // sneg: nanosi, plavicaste udubine, iskrice
    float drift = fbm(uv * 0.9);
    c *= (0.86 + 0.16 * drift) * mix(vec3(0.82, 0.88, 1.0), vec3(1.0), smoothstep(0.3, 0.8, drift));
    rough = 0.62 - 0.4 * step(0.992, h21(floor(wp.xz * 24.0))); h = drift * 0.8;
  } else if (m == 4) { // blato: mokre barice se presijavaju
    float pud = smoothstep(0.55, 0.7, big + v * 0.3);
    c *= (0.62 + 0.3 * v) * (1.0 - 0.3 * pud);
    rough = mix(0.9, 0.12, pud); h = v * 0.5 * (1.0 - pud);
  } else if (m == 5) { // trava: busenje i vlati
    float blades = vnoise(vec2(uv.x * 16.0, uv.y * 16.0 + uv.x * 3.0));
    c *= (0.66 + 0.3 * v + 0.22 * blades) * mix(vec3(0.92, 0.95, 0.85), vec3(1.0), big);
    rough = 0.9; h = blades * 0.5 + v * 0.3;
  } else if (m == 6) { // kaldrma: zaobljeno kamenje, malter
    vec2 g = uv * 3.4 + vec2(vnoise(uv * 1.3), vnoise(uv * 1.3 + 5.0)) * 0.6;
    g.x += floor(g.y) * 0.5;
    vec2 f = fract(g) - 0.5;
    float d = length(f * vec2(1.0, 1.15)) + (v - 0.5) * 0.15;
    float st = 1.0 - smoothstep(0.36, 0.5, d);
    c = mix(c * 0.55, c * (0.78 + 0.3 * h21(floor(g))) * (0.9 + 0.2 * v) * (1.05 - 0.3 * d), st);
    rough = mix(0.95, 0.7, st); h = st * (1.0 - d) * 1.2;
  } else if (m == 7) { // drvo: daske i godovi
    vec2 g = vec2(uv.x * 0.7, uv.y * 3.2);
    float seam = 1.0 - smoothstep(0.0, 0.06, min(fract(g.y), 1.0 - fract(g.y)));
    float grain = vnoise(vec2(g.x * 2.0 + h21(vec2(floor(g.y))) * 9.0, fract(g.y) * 14.0));
    c *= (0.76 + 0.28 * grain) * (1.0 - 0.45 * seam);
    rough = 0.72; h = grain * 0.3 - seam * 0.8;
  } else if (m == 8) { // voda: talasici koji se krecu, ogledalo neba
    float w = vnoise(uv * 1.6 + vec2(uTime * 0.25, uTime * 0.18)) + vnoise(uv * 3.1 - vec2(uTime * 0.3, 0.0)) * 0.5;
    c *= 0.75 + 0.3 * w;
    rough = 0.05; h = w * 0.35;
  } else if (m == 11) { // velike kamene ploce trga: nepravilni redovi, fuge, istrošene ivice, mahovina u fugama
    vec2 g = wp.xz * vec2(0.62, 0.8);
    g.x += floor(g.y) * 0.37 + h21(vec2(floor(g.y), 3.0)) * 0.6;
    vec2 f = fract(g);
    float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) + (v - 0.5) * 0.05;
    float joint = 1.0 - smoothstep(0.015, 0.05, e);
    float tone = 0.8 + 0.28 * h21(floor(g));
    vec3 moss = vec3(0.05, 0.09, 0.04);
    c = mix(c * tone * (0.85 + 0.25 * v) * (0.92 + 0.12 * big), moss, joint * 0.75);
    rough = mix(0.7 + 0.2 * v, 0.95, joint); h = (1.0 - joint) * (0.6 + 0.4 * smoothstep(0.0, 0.2, e)) + v * 0.25;
  } else { // 10 metal
    c *= 0.82 + 0.22 * fbm(uv * 9.0);
    rough = 0.32 + 0.2 * v; metal = 0.85; h = v * 0.15;
  }
}
`;

const FOG_GLSL = `
{
  // izmaglica van mape (dekor u daljini se stapa sa noci), atmosfera po daljini, niska magla pri tlu
  vec2 outM = max(abs(vWp.xz - uMap.xy) - uMap.zw, 0.0);
  float fogF = smoothstep(uFogRange.x, uFogRange.y, length(outM)) * 0.9;
  float haze = 1.0 - exp(-uHaze * length(vWp - cameraPosition));
  float mist = uMist * exp(-max(vWp.y, 0.0) * 1.3) * (0.45 + 0.55 * fbm(vWp.xz * 0.09 + vec2(uTime * 0.03, -uTime * 0.02)));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uMistColor, clamp(mist, 0.0, 0.85));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogColor, clamp(max(fogF, haze), 0.0, 1.0));
}
`;

// kind: 'shape' | 'static' | 'voxel'. extra (opciono, za ukrase): { key, vertexPars, fragmentPars, vertex (posle begin_vertex: menja
// `transformed`), fragment (posle boje: menja `diffuseColor`, `pbrRough`) }.
export function patchMaterial(material, shared, kind, extra = null) {
  const voxel = kind === 'voxel';
  material.defines = {
    ...(material.defines ?? {}),
    PBR_KIND_VOXEL: voxel ? 1 : 0,
    PBR_AUTO: kind === 'static' ? 1 : 0,
  };
  material.customProgramCacheKey = () => `pbr-${kind}-${extra?.key ?? ''}`;
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
#if PBR_KIND_VOXEL
attribute vec3 vcol;
attribute float vglow;
attribute vec4 iTint;
varying vec4 vTint;
varying vec3 vCell;
#else
attribute vec4 iCol;
attribute vec2 iGM;
#endif
varying vec4 vCol;
varying vec2 vGM;
varying vec3 vWp;
varying vec3 vWn;
uniform float uTime;
${extra?.vertexPars ?? ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
${extra?.vertex ?? ''}
#if PBR_KIND_VOXEL
vCol = vec4(vcol, 1.0);
vGM = vec2(vglow, 0.0);
vTint = iTint;
vCell = position - normal * 0.5; // unutar voxela: ista vrednost za celo lice
#else
vCol = iCol;
vGM = iGM;
#endif
mat4 pbrW = modelMatrix;
#ifdef USE_INSTANCING
pbrW = modelMatrix * instanceMatrix;
#endif
vWp = (pbrW * vec4(transformed, 1.0)).xyz;
mat3 pbrM = mat3(pbrW);
vWn = normalize(pbrM * (objectNormal / vec3(dot(pbrM[0], pbrM[0]), dot(pbrM[1], pbrM[1]), dot(pbrM[2], pbrM[2]))));`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
uniform vec3 uFogColor;
uniform vec2 uFogRange;
uniform vec4 uMap;
uniform float uHaze;
uniform float uMist;
uniform vec3 uMistColor;
uniform vec3 uRim;
uniform float uBump;
uniform float uGlowK;
uniform float uAuto;
varying vec4 vCol;
varying vec2 vGM;
varying vec3 vWp;
varying vec3 vWn;
#if PBR_KIND_VOXEL
varying vec4 vTint;
varying vec3 vCell;
#endif
${PBR_GLSL}
${extra?.fragmentPars ?? ''}
#if PBR_AUTO
${AUTOMAT_GLSL}
#endif`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec3 pbrC = vCol.rgb;
float pbrMatId = vGM.y, pbrRough, pbrMetal, pbrH;
#if PBR_AUTO
if (uAuto > 0.5 && pbrMatId < 0.5 && vGM.x < 0.01) pbrMatId = autoMat(pbrC);
#endif
#if PBR_KIND_VOXEL
pbrC *= vTint.rgb * (0.92 + 0.14 * h31(floor(vCell) + 0.5));
#endif
pbrC = toLin(pbrC);
pbrMat(pbrMatId, vWp, normalize(vWn), pbrC, pbrRough, pbrMetal, pbrH);
diffuseColor.rgb *= pbrC;
diffuseColor.a *= vCol.a;
${extra?.fragment ?? ''}
// laznji AO pri tlu: bocne strane blizu tla su tamnije (kontakt sa tlom)
float pbrAO = mix(1.0, clamp(0.45 + vWp.y * 1.1, 0.45, 1.0), 1.0 - abs(normalize(vWn).y));`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = pbrRough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = pbrMetal;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
{
  // reljef iz visine materijala (kao bump map, ali visina je racunata, ne citana iz teksture)
  vec3 sX = dFdx(-vViewPosition), sY = dFdy(-vViewPosition);
  vec3 R1 = cross(sY, normal), R2 = cross(normal, sX);
  float det = dot(sX, R1) * faceDirection;
  vec2 dH = vec2(dFdx(pbrH), dFdy(pbrH)) * uBump * 0.06;
  normal = normalize(abs(det) * normal - sign(det) * (dH.x * R1 + dH.y * R2));
}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
// sjaj: boja svetli sama (HDR, hrani bloom) i manje zavisi od svetla scene
totalEmissiveRadiance += diffuseColor.rgb * vGM.x * uGlowK;
diffuseColor.rgb *= 1.0 - 0.85 * vGM.x;
#if PBR_KIND_VOXEL
{
  // rim: hladno svetlo sa ivice, silueta junaka i cudovista se vidi i na tamnom tlu
  float rimF = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.5);
  totalEmissiveRadiance += uRim * rimF * 0.35;
}
#endif`,
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
reflectedLight.indirectDiffuse *= pbrAO;
reflectedLight.indirectSpecular *= pbrAO;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
#if PBR_KIND_VOXEL
gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(2.0), vTint.a); // beli bljesak pogodjenog
#endif
${FOG_GLSL}`,
      );
  };
  return material;
}

// Aditivni sjaj (iskre, munje, plamen): bez svetla, boja instance * providnost, sabira se sa slikom.
export function patchGlow(material, shared) {
  material.customProgramCacheKey = () => 'pbr-glow';
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 iCol;\nvarying vec4 vCol;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCol = iCol;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlowK;\nvarying vec4 vCol;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb *= pow(max(vCol.rgb, 0.0), vec3(2.2)) * uGlowK;\ndiffuseColor.a *= vCol.a;',
      );
  };
  return material;
}
