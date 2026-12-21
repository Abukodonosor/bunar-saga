// Test brzine horde: N cudovista (LOD 'horde', izmesane vrste) hoda u mrezi sa animacijama, uz konture.
// Parametri: ?n=300 &lod=0 (puni modeli, za poredjenje) &ui=0 &t=1.2 (zaustavljeno vreme, za screenshot)
// &frames=120 (koliko frejmova se meri posle zagrevanja) &lineup=1 (svi modeli u redu: napred puni, iza LOD;
// &anim=idle bira animaciju) - za grupnu sliku.
// Rezultat ide u window.__horde: prosek frejma (razmak izmedju requestAnimationFrame) i CPU vreme frejma,
// broj poziva crtanja, instanci, trouglova i temena (iz vox.stats() i mreza LOD-a).
import { createRenderer } from '../render/three/renderer.js';
import { hex } from '../render/common.js';
import { perspective, lookAt, multiply } from '../render/mat4.js';
import { createVoxelRenderer } from '../render/three/voxel.js';
import { followModelStyle } from '../render/model-style.js';
import { meshPart } from '../engine/voxel/mesh.js';
import { modelHeight } from '../engine/voxel/builder.js';
import monsters from '../content/models/monsters/index.js';

const q = new URLSearchParams(location.search);
const N = Math.max(1, Math.min(5000, +(q.get('n') ?? 300))),
  LOD = q.get('lod') === '0' ? undefined : 'horde',
  FIXED = q.has('t') ? +q.get('t') : null,
  LINEUP = q.get('lineup') === '1',
  ANIM = q.get('anim') ?? (LINEUP ? 'idle' : 'walk'),
  WARMUP = 30,
  MEASURE = Math.max(10, +(q.get('frames') ?? 120));
if (q.get('ui') === '0') document.body.classList.add('noui');

// Horda: osam vrsta iz predanja, a svako dvadeset peto je div (super-cudoviste).
const horde = monsters.filter(md => md.lods.horde && !md.meta.super);
const div = monsters.find(md => md.meta.super);
const kinds = LINEUP
  ? monsters
  : Array.from({ length: N }, (_, i) => (div && i % 25 === 24 ? div : horde[i % horde.length]));

const r = createRenderer(document.getElementById('view'));
r.setPost({ outline: 1 });
// izmaglica dalje nego u galeriji: cela horda (i ceo red modela) mora da se vidi
const LOOK = { fogNear: 60, fogFar: 240 };
const vox = createVoxelRenderer(r);
followModelStyle(vox);
if (q.has('style')) vox.setModelStyle(q.get('style')); // ?style=pixel|realistic|wc3
for (const md of new Set(kinds)) vox.warm(md);

// Trouglovi i temena po pojavi modela (zbir delova koji se crtaju).
const cost = new Map();
for (const md of new Set(kinds)) {
  const use = (LOD && md.lods[LOD]) || md;
  let faces = 0;
  for (const p of use.parts) faces += meshPart(p, use.palette).faces;
  cost.set(md, faces);
}
const facesOf = (md, lod) => ((lod && md.lods[lod]) || md).parts.reduce((s, p) => s + meshPart(p, md.palette).faces, 0);

const cols = Math.ceil(Math.sqrt(N * 1.4)),
  rows = Math.ceil(N / cols),
  GAP = 1.25,
  W = cols * GAP,
  D = rows * GAP + 6;
let units = kinds.map((md, i) => ({
  md,
  lod: LOD,
  x: ((i % cols) - (cols - 1) / 2) * GAP + ((Math.floor(i / cols) % 2) * GAP) / 2,
  z0: (Math.floor(i / cols) - (rows - 1) / 2) * GAP,
  phase: (i * 0.37) % 1,
  speed: 0.55 + ((i * 7) % 5) * 0.06,
  tris: cost.get(md) * 2,
}));
// red za grupnu sliku: sirina po velicini modela, LOD odmah iza punog modela
let lineW = 0;
if (LINEUP) {
  units = [];
  for (const md of kinds) {
    const w = Math.max(1.25, modelHeight(md) * md.voxel * 0.72);
    for (const lod of [undefined, md.lods.horde ? 'horde' : null])
      if (lod !== null)
        units.push({ md, lod, x: lineW + w / 2, z0: lod ? -1.9 : 0.6, phase: 0, speed: 0, tris: facesOf(md, lod) * 2 });
    lineW += w;
  }
  for (const u of units) u.x -= lineW / 2;
}

const frames = [],
  cpu = [],
  adds = [];
let last = 0,
  count = 0;
const info = document.getElementById('info');

function frame(ms) {
  const t0 = performance.now(),
    t = FIXED ?? ms / 1000,
    aspect = r.resize();
  r.setLook(LOOK);
  r.begin();
  r.shape('box', 0, -0.2, 0, Math.max(W, lineW) + 4, 0.2, D + 4, 0, hex('#6fae55'));
  let tris = 0;
  const tAdd = performance.now();
  for (const u of units) {
    // hodaju napred i vracaju se na pocetak trake (traka je duga D)
    const z = LINEUP ? u.z0 : ((((u.z0 + t * u.speed + D / 2) % D) + D) % D) - D / 2;
    vox.add(u.md, u.x, 0, z, 0, ANIM, t + u.phase, { lod: u.lod });
    r.blob(u.x, z, 0.32, 0.3);
    tris += u.tris;
  }
  const addMs = performance.now() - tAdd,
    stats = vox.stats();
  const dist = LINEUP ? lineW * 0.62 + 2 : Math.max(W, D) * 0.95 + 4,
    target = LINEUP ? [0, 0.9, -0.6] : [0, 0, 0],
    eye = LINEUP ? [0, dist * 0.32, dist * 0.95] : [0, dist * 0.62, dist * 0.78];
  const view = lookAt(eye, target);
  r.draw({
    vp: multiply(perspective(0.7, aspect, 0.3, 300), view),
    eye,
    right: view.right,
    up: view.up,
    near: 0.3,
    far: 300,
  });
  const t1 = performance.now();
  count++;
  if (count > WARMUP && frames.length < MEASURE) {
    frames.push(ms - last);
    cpu.push(t1 - t0);
    adds.push(addMs);
  }
  last = ms;
  const avg = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
  const avgFrameMs = avg(frames);
  window.__horde = {
    ready: count > 2,
    done: frames.length >= MEASURE,
    n: N,
    lod: LOD ?? 'full',
    kinds: [...new Set(kinds.map(md => md.id))],
    framesMeasured: frames.length,
    avgFrameMs: +avgFrameMs.toFixed(2),
    fps: avgFrameMs ? +(1000 / avgFrameMs).toFixed(1) : 0,
    avgCpuMs: +avg(cpu).toFixed(2),
    avgAddMs: +avg(adds).toFixed(2), // samo JS: poze, matrice i punjenje instanci
    stats,
    triangles: tris, // procena iz voxel mreza (isto kao ranije, za poredjenje)
    gpuTriangles: r.info?.()?.triangles ?? null, // stvarno nacrtano u ovom frejmu (vazi za svaki stil)
    style: vox.modelStyle,
    vertices: tris * 2, // 4 temena po licu, 2 trougla po licu
  };
  info.textContent = [
    `n: ${N} (${LOD ?? 'puni modeli'})`,
    `frejm: ${window.__horde.avgFrameMs} ms (${window.__horde.fps} fps)`,
    `CPU: ${window.__horde.avgCpuMs} ms`,
    `pozivi crtanja: ${stats.drawCalls}, instanci: ${stats.instances}`,
    `trouglova: ${tris}`,
  ].join('\n');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
