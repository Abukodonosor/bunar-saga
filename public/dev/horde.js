// Test brzine horde: N cudovista (LOD 'horde', izmesane vrste) hoda u mrezi sa animacijama, uz konture.
// Parametri: ?n=300 &lod=0 (puni modeli, za poredjenje) &ui=0 &t=1.2 (zaustavljeno vreme, za screenshot)
// &frames=120 (koliko frejmova se meri posle zagrevanja).
// Rezultat ide u window.__horde: prosek frejma (razmak izmedju requestAnimationFrame) i CPU vreme frejma,
// broj poziva crtanja, instanci, trouglova i temena (iz vox.stats() i mreza LOD-a).
import { createRenderer, hex } from '../render/gl.js';
import { perspective, lookAt, multiply } from '../render/mat4.js';
import { createVoxelRenderer } from '../engine/voxel/render.js';
import { meshPart } from '../engine/voxel/mesh.js';
import monsters from '../content/models/monsters/index.js';

const q = new URLSearchParams(location.search);
const N = Math.max(1, Math.min(5000, +(q.get('n') ?? 300))),
  LOD = q.get('lod') === '0' ? undefined : 'horde',
  FIXED = q.has('t') ? +q.get('t') : null,
  WARMUP = 30,
  MEASURE = Math.max(10, +(q.get('frames') ?? 120));
if (q.get('ui') === '0') document.body.classList.add('noui');

// Horda: osam vrsta iz predanja, a svako dvadeset peto je div (super-cudoviste).
const horde = monsters.filter(md => md.lods.horde && !md.meta.super);
const div = monsters.find(md => md.meta.super);
const kinds = Array.from({ length: N }, (_, i) => (div && i % 25 === 24 ? div : horde[i % horde.length]));

const r = createRenderer(document.getElementById('view'));
r.setPost({ outline: 1 });
const vox = createVoxelRenderer(r);
for (const md of new Set(kinds)) vox.warm(md);

// Trouglovi i temena po pojavi modela (zbir delova koji se crtaju).
const cost = new Map();
for (const md of new Set(kinds)) {
  const use = (LOD && md.lods[LOD]) || md;
  let faces = 0;
  for (const p of use.parts) faces += meshPart(p, use.palette).faces;
  cost.set(md, faces);
}

const cols = Math.ceil(Math.sqrt(N * 1.4)),
  rows = Math.ceil(N / cols),
  GAP = 1.25,
  W = cols * GAP,
  D = rows * GAP + 6;
const units = kinds.map((md, i) => ({
  md,
  x: ((i % cols) - (cols - 1) / 2) * GAP + ((Math.floor(i / cols) % 2) * GAP) / 2,
  z0: (Math.floor(i / cols) - (rows - 1) / 2) * GAP,
  phase: (i * 0.37) % 1,
  speed: 0.55 + ((i * 7) % 5) * 0.06,
}));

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
  r.begin();
  r.shape('box', 0, -0.2, 0, W + 4, 0.2, D + 4, 0, hex('#6fae55'));
  let tris = 0;
  const tAdd = performance.now();
  for (const u of units) {
    // hodaju napred i vracaju se na pocetak trake (traka je duga D)
    const z = ((((u.z0 + t * u.speed + D / 2) % D) + D) % D) - D / 2;
    vox.add(u.md, u.x, 0, z, 0, 'walk', t + u.phase, { lod: LOD });
    r.blob(u.x, z, 0.32, 0.3);
    tris += cost.get(u.md) * 2;
  }
  const addMs = performance.now() - tAdd,
    stats = vox.stats();
  const dist = Math.max(W, D) * 0.95 + 4,
    target = [0, 0, 0],
    eye = [0, dist * 0.62, dist * 0.78];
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
    triangles: tris,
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
