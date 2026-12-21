// Galerija voxel modela: pregled svih junaka, cudovista i bosova, okretanje misem, animacije, LOD.
// Parametri adrese (za screenshot alat): ?id=..&anim=walk&t=0.3 (zaustavljeno vreme)&yaw=30&pitch=20&zoom=1
// &lod=horde&ui=0&group=heroes&grid=1 (svi iz grupe jedan do drugog)&fy=0.9 (kamera gleda u lice).
import { hex } from '../render/common.js';
import { createRenderer } from '../render/three/renderer.js';
import { createVoxelRenderer } from '../render/three/voxel.js';
import { followModelStyle } from '../render/model-style.js';
import { perspective, lookAt, multiply } from '../render/mat4.js';
import { modelHeight } from '../engine/voxel/builder.js';
import heroes from '../content/models/heroes/index.js';
import monsters from '../content/models/monsters/index.js';
import bosses from '../content/models/bosses/index.js';
import props from '../content/models/props/index.js';

const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);
const GROUPS = {
  heroes: ['Junaci', heroes],
  monsters: ['Cudovista', monsters],
  bosses: ['Bosovi', bosses],
  props: ['Predmeti', props],
};
const all = Object.values(GROUPS).flatMap(([, list]) => list);
if (q.get('ui') === '0') document.body.classList.add('noui');

const r = createRenderer($('view'));
r.setPost({ outline: 1 });
// galerija je pregled modela, ne scena: bez izmaglice, da ni krajnji modeli u nizu ne izblede
r.setLook({ fogNear: 1e4, fogFar: 2e4 });
const vox = createVoxelRenderer(r);
// stil modela: zapamcen izbor uredjaja, ili ?style=pixel|realistic|wc3 (poredjenje i slike: tools/model-shots.cjs)
followModelStyle(vox);
if (q.has('style')) vox.setModelStyle(q.get('style'));

const state = {
  id: q.get('id') ?? all[0]?.id,
  anim: q.get('anim') ?? 'idle',
  fixedT: q.has('t') ? +q.get('t') : null,
  yaw: q.has('yaw') ? +q.get('yaw') : 25,
  pitch: q.has('pitch') ? +q.get('pitch') : 18,
  zoom: q.has('zoom') ? +q.get('zoom') : 1,
  fy: q.has('fy') ? +q.get('fy') : 0.45, // visina tacke u koju kamera gleda (deo visine modela): 0.9 = lice
  lod: q.get('lod') ?? '',
  grid: q.get('grid') === '1',
  group: q.get('group') ?? 'heroes',
  ids: q.get('ids')?.split(',') ?? null, // grupna slika samo odabranih modela
  t0: performance.now(),
};
const current = () => all.find(m => m.id === state.id);

// ---- UI
function renderSide() {
  $('side').innerHTML = '';
  for (const [key, [label, list]] of Object.entries(GROUPS)) {
    if (!list.length) continue;
    const h = document.createElement('h3');
    h.textContent = `${label} (${list.length})`;
    h.onclick = () => ((state.grid = true), (state.group = key), renderSide());
    $('side').append(h);
    for (const md of list) {
      const b = document.createElement('button');
      b.textContent = md.meta?.name ?? md.id;
      b.className = !state.grid && md.id === state.id ? 'sel' : '';
      b.onclick = () => ((state.id = md.id), (state.grid = false), renderSide());
      $('side').append(b);
    }
  }
}
function renderBar() {
  $('bar').innerHTML = '';
  const anims = ['idle', 'walk', 'attack', 'cast'];
  for (const a of anims) {
    const b = document.createElement('button');
    b.textContent = a;
    b.className = state.anim === a ? 'sel' : '';
    b.onclick = () => ((state.anim = a), (state.t0 = performance.now()), renderBar());
    $('bar').append(b);
  }
  const lod = document.createElement('button');
  lod.textContent = state.lod ? 'LOD: horde' : 'LOD: pun';
  lod.onclick = () => ((state.lod = state.lod ? '' : 'horde'), renderBar());
  $('bar').append(lod);
}
renderSide();
renderBar();

// ---- okretanje misem / prstom, zum tockicem
let drag = null;
$('view').addEventListener(
  'pointerdown',
  e => (drag = { x: e.clientX, y: e.clientY, yaw: state.yaw, pitch: state.pitch }),
);
addEventListener('pointerup', () => (drag = null));
addEventListener('pointermove', e => {
  if (!drag) return;
  state.yaw = drag.yaw - (e.clientX - drag.x) * 0.5;
  state.pitch = Math.max(-5, Math.min(70, drag.pitch + (e.clientY - drag.y) * 0.3));
});
addEventListener('wheel', e => (state.zoom = Math.max(0.3, Math.min(4, state.zoom * (e.deltaY > 0 ? 1.1 : 0.9)))));

const ground = (r0, cx, cz, w, d) => {
  for (let z = Math.floor(cz - d); z < cz + d; z++)
    for (let x = Math.floor(cx - w); x < cx + w; x++)
      r0.shape('box', x + 0.5, -0.2, z + 0.5, 0.98, 0.2, 0.98, 0, (x + z) & 1 ? hex('#79b860') : hex('#6fae55'));
};

function frame(ms) {
  const aspect = r.resize(),
    t = state.fixedT ?? (ms - state.t0) / 1000,
    list = state.grid
      ? state.ids
        ? all.filter(m => state.ids.includes(m.id))
        : GROUPS[state.group][1]
      : [current()].filter(Boolean);
  r.begin();
  let height = 2,
    span = 2;
  list.forEach((md, i) => {
    const h = modelHeight(md) * md.voxel;
    height = Math.max(height, h);
    const x = state.grid ? (i - (list.length - 1) / 2) * Math.max(1.4, h * 0.62) : 0;
    span = Math.max(span, Math.abs(x) + h);
    vox.add(md, x, 0, 0, 0, state.anim, t, { lod: state.lod || undefined });
    r.blob(x, 0, h * 0.35, 0.35, 0.005);
  });
  ground(r, 0, 0, span + 2, 4);
  // kamera orbitira oko sredine modela
  // kadar sa rezervom iznad glave: podignuta ruka u magiji ne izlazi iz slike
  const dist = (Math.max(height * 1.9, (span * 1.1) / (Math.tan(0.3) * aspect)) + 1.5) / state.zoom,
    yaw = (state.yaw * Math.PI) / 180,
    pitch = (state.pitch * Math.PI) / 180,
    target = [0, height * state.fy, 0],
    eye = [
      target[0] + Math.sin(yaw) * Math.cos(pitch) * dist,
      target[1] + Math.sin(pitch) * dist,
      target[2] + Math.cos(yaw) * Math.cos(pitch) * dist,
    ];
  const view = lookAt(eye, target);
  r.draw({
    vp: multiply(perspective(0.6, aspect, 0.2, 200), view),
    eye,
    right: view.right,
    up: view.up,
    near: 0.2,
    far: 200,
  });
  const md = current();
  $('title').textContent = state.grid ? GROUPS[state.group][0] : (md?.meta?.name ?? md?.id ?? 'nema modela');
  if (md && !state.grid) {
    const use = (state.lod && md.lods[state.lod]) || md;
    $('info').textContent = [
      `id: ${use.id}`,
      `visina: ${modelHeight(use)} voxela`,
      `delova: ${use.parts.length}`,
      `animacije: ${Object.keys(use.anims).join(', ')}`,
      `LOD: ${Object.keys(md.lods).join(', ') || 'nema'}`,
    ].join('\n');
  }
  window.__gallery = { ready: true, stats: vox.stats(), ids: all.map(m => m.id) };
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
