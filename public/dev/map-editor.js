// Editor mapa: plan odozgo (crtanje tla, visina, oznaka) + 3D prikaz voxel terena, provera uzivo, izvoz modula.
// Parametri adrese: ?map=<id>  &shot=1 (samo 3D preko celog ekrana, za screenshot)  &cx=&cz=&view= (kamera).
import maps from '../content/maps/index.js';
import { createRenderer } from '../render/gl.js';
import { createNav, validateMap } from '../engine/world/nav.js';
import {
  decodeTerrain,
  encodeTerrain,
  mapToModule,
  GROUND,
  GROUND_CHARS,
  CODE,
  MAX_LEVEL,
} from '../engine/world/format.js';
import { createTerrain } from '../engine/render/terrain.js';
import { createCamera, frameCamera, pickGround } from '../engine/render/camera.js';
import { createVoxelRenderer } from '../engine/voxel/render.js';
import { gateCells } from '../engine/world/castle.js';
import contentIndex from '../content/index.js';
import { createRegistry } from '../engine/content/registry.js';

const content = createRegistry(contentIndex);

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SHOT = params.has('shot');
if (SHOT) document.body.classList.add('shot');

// boje plana po vrsti tla (samo za editor)
const PLAN = {
  '.': '#6aa84f',
  ',': '#d9c28a',
  '=': '#b9b2a4',
  s: '#7fb7d6',
  b: '#9a7046',
  '~': '#2f6fa8',
  T: '#2e6e3a',
  '#': '#6c717b',
  B: '#c4503a',
  R: '#8a8478',
  W: '#4ad0ff',
  S: '#f2c14e',
  _: '#11141a',
  c: '#b8a07a',
  f: '#e0b84a',
  Z: '#4a4450',
  X: '#8a5a9a',
  k: '#ff4a4a',
};
const LANE_KEYS = ['spawn', 'barracks', 'iceTower'];

let map,
  grid,
  nav,
  terrain,
  dirty3d = true;
let tool = { type: 'ground', v: '.' };
const clone = o => JSON.parse(JSON.stringify(o));

// ---- UI alata
function toolButton(parent, label, t, swatch) {
  const b = document.createElement('button');
  b.innerHTML = (swatch ? `<span class="sw" style="background:${swatch}"></span>` : '') + label;
  b.onclick = () => {
    tool = t;
    for (const x of document.querySelectorAll('.tools button')) x.classList.toggle('on', x === b);
  };
  parent.append(b);
  return b;
}
for (const c of GROUND_CHARS)
  toolButton($('ground-tools'), `${c} ${GROUND[c].name}`, { type: 'ground', v: c }, PLAN[c]);
for (let l = 0; l <= MAX_LEVEL; l++) toolButton($('height-tools'), `${l}`, { type: 'height', v: l });
toolButton($('height-tools'), '+1', { type: 'raise', v: 1 });
toolButton($('height-tools'), '−1', { type: 'raise', v: -1 });
toolButton($('place-tools'), 'bunar', { type: 'place', v: 'well' });
toolButton($('place-tools'), 'prodavnica', { type: 'place', v: 'shop' });
for (const k of LANE_KEYS) toolButton($('place-tools'), `staza: ${k}`, { type: 'lane', v: k });
toolButton($('place-tools'), 'arena: entry', { type: 'arena', v: 'entry' });
toolButton($('place-tools'), 'arena: bossSpawn', { type: 'arena', v: 'bossSpawn' });
toolButton($('place-tools'), 'props', { type: 'prop' });
document.querySelector('#ground-tools button:nth-child(1)').classList.add('on');

for (const m of maps) $('map-select').append(new Option(`${m.name} (${m.id})`, m.id));
$('map-select').onchange = () => load(maps.find(m => m.id === $('map-select').value));

function load(src) {
  map = clone(src);
  grid = decodeTerrain(map);
  $('lane-select').replaceChildren(...map.lanes.map(l => new Option(`${l.order}. ${l.id}`, l.id)));
  $('arena-select').replaceChildren(...map.arenas.map(a => new Option(a.id, a.id)));
  view.cx = Number(params.get('cx') ?? map.well.x);
  view.cz = Number(params.get('cz') ?? map.well.z + 2);
  view.w = Number(params.get('view') ?? 60);
  changed(true);
}

// Posle svake izmene: nazad u redove, nova navigacija, provera; 3D se pravi ponovo kad se pusti mis.
function changed(rebuild3d) {
  map.terrain = encodeTerrain(grid.w, grid.h, grid.kind, grid.level);
  nav = createNav(map);
  const errs = validateMap(map);
  $('errors').className = errs.length ? '' : 'ok';
  $('errors').replaceChildren(
    ...(errs.length ? errs : ['Mapa je ispravna.']).map(e =>
      Object.assign(document.createElement('li'), { textContent: e }),
    ),
  );
  if (rebuild3d) dirty3d = true;
  drawPlan();
}

// ---- plan odozgo
const plan = $('plan'),
  pc = plan.getContext('2d');
let cell = 6,
  ox = 0,
  oz = 0;
function layoutPlan() {
  const r = plan.getBoundingClientRect();
  plan.width = Math.max(1, Math.round(r.width));
  plan.height = Math.max(1, Math.round(r.height));
  cell = Math.max(1, Math.floor(Math.min(plan.width / grid.w, plan.height / grid.h)));
  ox = Math.floor((plan.width - cell * grid.w) / 2);
  oz = Math.floor((plan.height - cell * grid.h) / 2);
}
function drawPlan() {
  if (SHOT || !grid) return;
  layoutPlan();
  pc.fillStyle = '#0d1016';
  pc.fillRect(0, 0, plan.width, plan.height);
  for (let z = 0; z < grid.h; z++)
    for (let x = 0; x < grid.w; x++) {
      const i = z * grid.w + x;
      pc.fillStyle = PLAN[GROUND_CHARS[grid.kind[i]]];
      pc.fillRect(ox + x * cell, oz + z * cell, cell, cell);
      // visina: svetlije gore
      const l = grid.level[i];
      if (l !== 1) {
        pc.fillStyle = l > 1 ? `rgba(255,255,255,${(l - 1) * 0.11})` : 'rgba(0,0,0,0.25)';
        pc.fillRect(ox + x * cell, oz + z * cell, cell, cell);
      }
    }
  const P = (x, z) => [ox + x * cell, oz + z * cell];
  pc.lineWidth = 1;
  for (const r of map.regions) {
    pc.strokeStyle = '#ffffff55';
    pc.strokeRect(...P(r.rect[0], r.rect[1]), r.rect[2] * cell, r.rect[3] * cell);
    pc.fillStyle = '#fff';
    pc.font = '11px system-ui';
    pc.fillText(r.id, ...P(r.rect[0] + 1, r.rect[1] + 3));
  }
  for (const a of [...map.arenas, ...(map.rooms ?? [])]) {
    pc.strokeStyle = '#ff6ad5';
    pc.strokeRect(...P(a.rect[0], a.rect[1]), a.rect[2] * cell, a.rect[3] * cell);
    dot(a.entry, '#ff6ad5', 'u');
    if (a.bossSpawn) dot(a.bossSpawn, '#ff2d55', 'B');
    for (const q of a.pillars ?? []) dot(q, '#ccc', 'S');
  }
  // putevi cudovista: od svakog spawn-a prati dirToWell
  if ($('show-flow').checked) {
    const f = nav.flowToWell();
    for (const l of map.lanes) {
      let p = { ...l.spawn };
      pc.strokeStyle = '#ffe06688';
      pc.lineWidth = 2;
      pc.beginPath();
      pc.moveTo(...P(p.x, p.z));
      for (let s = 0; s < 4000 && Math.hypot(p.x - map.well.x, p.z - map.well.z) > 3; s++) {
        const d = nav.dirToWell(f, p.x, p.z);
        if (!d.x && !d.z) break;
        p = nav.move(p.x, p.z, d.x * 0.25, d.z * 0.25, 0.35);
        pc.lineTo(...P(p.x, p.z));
      }
      pc.stroke();
    }
  }
  for (const l of map.lanes) {
    dot(l.barracks, '#8b1e1e', 'K');
    dot(l.iceTower, '#9fe3ff', 'L');
    dot(l.spawn, '#ff9f1c', String(l.order));
  }
  dot(map.well, '#4ad0ff', 'W');
  pc.strokeStyle = '#f2c14e';
  pc.beginPath();
  pc.arc(...P(map.shop.x, map.shop.z), map.shop.r * cell, 0, Math.PI * 2);
  pc.stroke();
  for (const p of map.props ?? []) dot(p, '#fff', '·', 2);
  // zamak, prodavnice, teleporti, farme, orijentiri, kule
  if (map.castle) {
    pc.strokeStyle = '#ffffffaa';
    pc.strokeRect(...P(map.castle.rect[0], map.castle.rect[1]), map.castle.rect[2] * cell, map.castle.rect[3] * cell);
    for (const g of map.castle.gates) {
      pc.fillStyle = '#ff4a4a';
      for (const [x, z] of gateCells(g)) pc.fillRect(...P(x, z), cell, cell);
    }
  }
  for (const s of map.shops ?? []) dot(s, '#f2c14e', '$');
  for (const t of map.teleports ?? []) dot(t, '#7fd3ff', 'T');
  for (const f of map.farms ?? []) {
    pc.strokeStyle = '#9be35a';
    pc.beginPath();
    pc.arc(...P(f.x, f.z), f.r * cell, 0, Math.PI * 2);
    pc.stroke();
    dot(f, '#9be35a', String(f.tier));
  }
  for (const l of map.landmarks ?? []) dot(l, '#ffffff', '*');
  for (const t of map.towers ?? []) dot(t, '#3d6fd1', 'o', Math.max(3, cell * 0.6));
  function dot(p, c, label, rad = Math.max(4, cell * 0.8)) {
    const [x, y] = P(p.x, p.z);
    pc.fillStyle = c;
    pc.beginPath();
    pc.arc(x, y, rad, 0, Math.PI * 2);
    pc.fill();
    pc.fillStyle = '#000';
    pc.font = `bold ${Math.max(8, cell)}px system-ui`;
    pc.textAlign = 'center';
    pc.textBaseline = 'middle';
    pc.fillText(label, x, y + 0.5);
    pc.textAlign = 'start';
    pc.textBaseline = 'alphabetic';
  }
}

// ---- crtanje misem po planu
const toCell = e => {
  const r = plan.getBoundingClientRect();
  return { x: (e.clientX - r.left - ox) / cell, z: (e.clientY - r.top - oz) / cell };
};
let painting = false;
function apply(p, first) {
  const half = 0.5,
    rs = Number($('brush').value),
    inMap = (x, z) => x >= 0 && z >= 0 && x < grid.w && z < grid.h;
  if (tool.type === 'ground' || tool.type === 'height' || tool.type === 'raise') {
    const cx = Math.floor(p.x),
      cz = Math.floor(p.z);
    for (let dz = -rs + 1; dz < rs; dz++)
      for (let dx = -rs + 1; dx < rs; dx++) {
        if (Math.hypot(dx, dz) > rs - half) continue;
        const x = cx + dx,
          z = cz + dz;
        if (!inMap(x, z)) continue;
        const i = z * grid.w + x;
        if (tool.type === 'ground') grid.kind[i] = CODE[tool.v];
        else if (tool.type === 'height') grid.level[i] = tool.v;
        else if (first) grid.level[i] = Math.max(0, Math.min(MAX_LEVEL, grid.level[i] + tool.v));
      }
    return changed(false);
  }
  if (!first) return;
  const pt = { x: Math.round(p.x * 2) / 2, z: Math.round(p.z * 2) / 2 };
  if (tool.type === 'place') Object.assign(map[tool.v], pt);
  else if (tool.type === 'lane') Object.assign(map.lanes.find(l => l.id === $('lane-select').value)[tool.v], pt);
  else if (tool.type === 'arena') Object.assign(map.arenas.find(a => a.id === $('arena-select').value)[tool.v], pt);
  else if (tool.type === 'prop') (map.props ??= []).push({ model: $('prop-model').value || 'fenjer', ...pt, rot: 0 });
  changed(true);
}
plan.addEventListener('contextmenu', e => e.preventDefault());
plan.addEventListener('mousedown', e => {
  const p = toCell(e);
  if (e.button === 2) {
    // desni klik: obrisi najblizi props
    const props = map.props ?? [];
    let best = -1,
      bd = 2;
    props.forEach((q, k) => {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < bd) ((bd = d), (best = k));
    });
    if (best >= 0) (props.splice(best, 1), changed(true));
    return;
  }
  if (e.shiftKey) {
    view.cx = p.x;
    view.cz = p.z;
    return;
  }
  painting = true;
  apply(p, true);
});
plan.addEventListener('mousemove', e => {
  const p = toCell(e),
    x = Math.floor(p.x),
    z = Math.floor(p.z);
  if (x >= 0 && z >= 0 && x < grid.w && z < grid.h) {
    const i = z * grid.w + x;
    $('status').textContent =
      `(${x}, ${z}) ${GROUND[GROUND_CHARS[grid.kind[i]]].name}, nivo ${grid.level[i]}, ${nav.regionAt(x + 0.5, z + 0.5) ?? '-'}`;
  }
  if (painting) apply(p, false);
});
addEventListener('mouseup', () => {
  if (painting) ((painting = false), (dirty3d = true));
});
$('do-export').onclick = () => {
  $('export').value = mapToModule(map, `${map.name} (docs/MAPA.md). Izvezeno iz editora mapa.`);
};
$('do-copy').onclick = () => navigator.clipboard?.writeText($('export').value);
$('show-flow').onchange = drawPlan;
addEventListener('resize', drawPlan);

// ---- 3D prikaz
const canvas = $('view'),
  r = createRenderer(canvas),
  cam = createCamera(),
  vox = createVoxelRenderer(r);
r.setPost({ outline: 1 });
// props mape su voxel modeli iz registra sadrzaja (isto kao u igri)
const drawProp = (rr, p, y, t) => {
  const md = content.model(p.model);
  if (md) vox.add(md, p.x, y, p.z, p.rot ?? 0, 'idle', t);
};
const view = { cx: 48, cz: 50, w: 60 };
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  view.w = Math.min(420, Math.max(12, view.w * (e.deltaY > 0 ? 1.12 : 1 / 1.12)));
});
let drag = null;
canvas.addEventListener('mousedown', e => (drag = { x: e.clientX, y: e.clientY }));
addEventListener('mousemove', e => {
  if (!drag) return;
  const k = view.w / canvas.clientWidth;
  view.cx -= (e.clientX - drag.x) * k;
  view.cz -= (e.clientY - drag.y) * k * 1.3;
  drag = { x: e.clientX, y: e.clientY };
});
addEventListener('mouseup', () => (drag = null));
canvas.addEventListener('dblclick', e => {
  const rc = canvas.getBoundingClientRect();
  const p = pickGround(
    cam,
    ((e.clientX - rc.left) / rc.width) * 2 - 1,
    1 - ((e.clientY - rc.top) / rc.height) * 2,
    nav.height,
  );
  if (p) ((view.cx = p.x), (view.cz = p.z));
});

const frameTimes = [];
function frame(now) {
  const t = now / 1000;
  if (dirty3d) {
    terrain?.dispose();
    terrain = createTerrain(r, map, { drawProp });
    dirty3d = false;
  }
  const aspect = r.resize();
  frameCamera(cam, view.cx, view.cz, view.w, aspect);
  const t0 = performance.now();
  r.begin();
  terrain.draw(cam, t, 1);
  // oznake staza u 3D: kasarna (tamno crvena kula), ledena kula (svetlo plava), mesto izlaska (prsten)
  for (const l of map.lanes) {
    const hb = nav.height(l.barracks.x, l.barracks.z),
      hi = nav.height(l.iceTower.x, l.iceTower.z);
    const kb = content.model('barracks'),
      ki = content.model('icetower');
    if (kb) vox.add(kb, l.barracks.x, hb, l.barracks.z, 0, 'idle', t);
    else r.shape('box', l.barracks.x, hb, l.barracks.z, 2.2, 1.6, 2.2, 0, [0.45, 0.12, 0.14]);
    if (ki) vox.add(ki, l.iceTower.x, hi, l.iceTower.z, 0, 'idle', t);
    else r.shape('box', l.iceTower.x, hi, l.iceTower.z, 0.9, 2.4, 0.9, 0, [0.7, 0.9, 1], 1, 0, 0, 0.3);
    r.ring(l.spawn.x, l.spawn.z, 1.2, [1, 0.62, 0.1], 0.8, nav.height(l.spawn.x, l.spawn.z) + 0.03);
  }
  r.draw(cam);
  frameTimes.push(performance.now() - t0);
  if (frameTimes.length > 60) frameTimes.shift();
  window.__editor = {
    ready: true,
    chunks: terrain.visibleChunks(),
    terrain: terrain.stats(),
    vox: vox.stats(),
    view,
    cpuMs: frameTimes.reduce((s, v) => s + v, 0) / frameTimes.length,
  };
  requestAnimationFrame(frame);
}

load(maps.find(m => m.id === params.get('map')) ?? maps[0]);
$('map-select').value = map.id;
requestAnimationFrame(frame);
