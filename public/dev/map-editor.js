// Editor mapa: plan odozgo (crtanje tla, visina, oznaka) + 3D prikaz voxel terena, provera uzivo, izvoz modula.
// Parametri adrese: ?map=<id>  &shot=1 (samo 3D preko celog ekrana, za screenshot)  &cx=&cz=&view= (kamera).
// TD mape (`mode: 'td'` ili `paths`): zone gradnje po igracu, pocetne tacke, graf puteva (racvanje/spajanje),
// probne kule koje proveravaju da put do bunara ostaje otvoren (docs/KAKO-DODATI.md, "TD mapa u editoru").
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
import { routeFor, allRoutes, createTdGrid, canBuild } from '../engine/world/td.js';
import { PLAYER_COLORS } from '../logic/chars.js';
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
// TD alati (rade nad izabranom stazom i putem)
toolButton($('td-tools'), 'start igrača', { type: 'td-start' }, '#ffffff');
toolButton($('td-tools'), 'zona +', { type: 'td-zone' }, '#8bd45c');
toolButton($('td-tools'), 'zona −', { type: 'td-unzone' }, '#ef5b7b');
toolButton($('td-tools'), 'tačka (pomeri)', { type: 'td-move' }, '#f2c14e');
toolButton($('td-tools'), 'tačka +', { type: 'td-add' }, '#f2c14e');
toolButton($('td-tools'), 'tačka −', { type: 'td-del' }, '#f2c14e');
toolButton($('td-tools'), 'spawn', { type: 'lane', v: 'spawn' }, '#b07aff');
toolButton($('td-tools'), 'probna kula', { type: 'td-test' }, '#3a8dff');
PLAYER_COLORS.forEach((c, k) => $('td-owner').append(new Option(`${k} (${c})`, String(k))));
document.querySelector('#ground-tools button:nth-child(1)').classList.add('on');

for (const m of maps) $('map-select').append(new Option(`${m.name} (${m.id})`, m.id));
$('map-select').onchange = () => load(maps.find(m => m.id === $('map-select').value));

function load(src) {
  map = clone(src);
  grid = decodeTerrain(map);
  testTowers = [];
  $('lane-select').replaceChildren(...map.lanes.map(l => new Option(`${l.order}. ${l.id}`, l.id)));
  $('arena-select').replaceChildren(...(map.arenas ?? []).map(a => new Option(a.id, a.id)));
  $('td-panel').hidden = !isTd();
  syncTd();
  view.cx = Number(params.get('cx') ?? map.well.x);
  view.cz = Number(params.get('cz') ?? map.well.z + 2);
  view.w = Number(params.get('view') ?? 60);
  changed(true);
}

// ---- TD: izabrana staza i put, forma puta, pregled ruta
let testTowers = []; // probne kule [cx, cz] (samo u editoru, ne izvoze se)
const isTd = () => map.mode === 'td' || Array.isArray(map.paths);
const curLane = () => map.lanes.find(l => l.id === $('lane-select').value) ?? map.lanes[0];
const lanePaths = () => (map.paths ?? []).filter(p => p.lane === curLane()?.id);
const curPath = () => lanePaths().find(p => p.id === $('td-path').value) ?? lanePaths()[0];
function syncTd() {
  if (!isTd()) return;
  const lane = curLane(),
    keep = $('td-path').value;
  $('td-owner').value = String(lane?.owner ?? 0);
  $('td-path').replaceChildren(...lanePaths().map(p => new Option(p.id, p.id)));
  if (lanePaths().some(p => p.id === keep)) $('td-path').value = keep;
  const p = curPath();
  $('td-next').value = (p?.next ?? []).join(', ');
  $('td-split').value = p?.split ?? 'even';
  $('td-weights').value = (p?.weights ?? []).join(', ');
}
function routeSummary() {
  const lane = curLane();
  if (!isTd() || !lane) return '';
  const routes = allRoutes(map, lane.id),
    count = new Map();
  for (let k = 0; k < 120; k++) {
    const key = routeFor(map, lane.id, k).ids.join('>');
    count.set(key, (count.get(key) ?? 0) + 1);
  }
  const parts = [...count].map(
    ([k, n]) =>
      `${
        k
          .split('>')
          .filter(id => /grana/.test(id))
          .join('+') || 'ruta'
      }: ${n}`,
  );
  return `${routes.length} ruta; od 120 čudovišta: ${parts.join(', ')}`;
}
$('lane-select').onchange = () => (syncTd(), ($('td-routes').textContent = routeSummary()), drawPlan());
$('td-path').onchange = () => (syncTd(), drawPlan());
$('td-owner').onchange = () => {
  // zamena vlasnika: svaki slot ostaje na tacno jednoj stazi, pocetne tacke idu sa slotom
  const lane = curLane(),
    slot = Number($('td-owner').value),
    old = lane.owner;
  const other = map.lanes.find(l => l !== lane && l.owner === slot);
  if (other) ((other.owner = old), (other.color = PLAYER_COLORS[old]));
  for (const s of map.starts ?? []) s.slot = s.slot === old ? slot : s.slot === slot ? old : s.slot;
  lane.owner = slot;
  lane.color = PLAYER_COLORS[slot];
  changed(false);
};
$('td-apply').onclick = () => {
  const p = curPath();
  if (!p) return;
  p.next = $('td-next')
    .value.split(',')
    .map(v => v.trim())
    .filter(Boolean);
  if (p.next.length > 1) p.split = $('td-split').value;
  else delete p.split;
  const wts = $('td-weights')
    .value.split(',')
    .map(Number)
    .filter(v => v > 0);
  if (p.split === 'weights') p.weights = wts;
  else delete p.weights;
  changed(false);
};
$('td-branch').onclick = () => {
  // nova grana: kopija izabranog puta, unutrasnje tacke pomerene 4 polja; ko god vodi u izabrani, vodi i u novi
  const p = curPath();
  if (!p) return;
  let n = 2;
  while (map.paths.some(q => q.id === `${p.id}-${n}`)) n++;
  const q = clone(p);
  q.id = `${p.id}-${n}`;
  q.points = p.points.map(([x, z], i) => (i === 0 || i === p.points.length - 1 ? [x, z] : [x + 4, z]));
  map.paths.push(q);
  for (const r of map.paths)
    if (r.next?.includes(p.id) && !r.next.includes(q.id)) {
      r.next.push(q.id);
      if (r.split === 'weights') r.weights.push(1);
      else r.split = 'even';
    }
  $('td-path').append(new Option(q.id, q.id));
  $('td-path').value = q.id;
  changed(false);
};
$('td-del-path').onclick = () => {
  const p = curPath();
  if (!p) return;
  map.paths = map.paths.filter(q => q !== p);
  for (const r of map.paths)
    if (r.next?.includes(p.id)) {
      const k = r.next.indexOf(p.id);
      r.next.splice(k, 1);
      r.weights?.splice(k, 1);
      if (r.next.length < 2) (delete r.split, delete r.weights);
    }
  changed(false);
};
$('td-clear').onclick = () => ((testTowers = []), drawPlan());

// Posle svake izmene: nazad u redove, nova navigacija, provera; 3D se pravi ponovo kad se pusti mis.
function changed(rebuild3d) {
  map.terrain = encodeTerrain(grid.w, grid.h, grid.kind, grid.level);
  nav = createNav(map);
  if (isTd()) (syncTd(), ($('td-routes').textContent = routeSummary()));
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
  if (isTd()) drawTd(P);
  for (const a of [...(map.arenas ?? []), ...(map.rooms ?? [])]) {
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
    if (l.barracks && !isTd()) dot(l.barracks, '#8b1e1e', 'K');
    if (l.iceTower) dot(l.iceTower, '#9fe3ff', 'L');
    dot(l.spawn, l.color ?? '#ff9f1c', String(l.order));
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
  if (drag2) {
    pc.strokeStyle = '#ffffff';
    pc.setLineDash([4, 3]);
    const [x0, z0, x1, z1] = dragRect();
    pc.strokeRect(...P(x0, z0), (x1 - x0) * cell, (z1 - z0) * cell);
    pc.setLineDash([]);
  }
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

// TD sloj plana: zone u boji vlasnika (izabrana staza jace), putevi sa tackama (racvanje = vise izlaza),
// pocetne tacke kao X, probne kule.
function drawTd(P) {
  const sel = curLane();
  for (const l of map.lanes) {
    pc.fillStyle = (l.color ?? '#ffffff') + (l === sel ? '66' : '33');
    for (const r of l.build ?? []) pc.fillRect(...P(r[0], r[1]), r[2] * cell, r[3] * cell);
    if (l === sel) {
      pc.strokeStyle = l.color ?? '#fff';
      pc.lineWidth = 1;
      for (const r of l.build ?? []) pc.strokeRect(...P(r[0], r[1]), r[2] * cell, r[3] * cell);
    }
  }
  const cur = curPath();
  for (const p of map.paths ?? []) {
    const lane = map.lanes.find(l => l.id === p.lane);
    pc.strokeStyle = p === cur ? '#ffffff' : (lane?.color ?? '#fff');
    pc.lineWidth = p === cur ? 3 : 2;
    pc.beginPath();
    p.points.forEach(([x, z], i) => (i ? pc.lineTo(...P(x, z)) : pc.moveTo(...P(x, z))));
    pc.stroke();
    if (lane === sel)
      for (const [x, z] of p.points) {
        pc.fillStyle = p === cur ? '#ffffff' : '#f2c14e';
        pc.fillRect(P(x, z)[0] - 3, P(x, z)[1] - 3, 6, 6);
      }
  }
  for (const s of map.starts ?? []) {
    const lane = map.lanes.find(l => l.owner === s.slot),
      [x, y] = P(s.x, s.z),
      r = Math.max(4, cell);
    pc.strokeStyle = lane?.color ?? '#fff';
    pc.lineWidth = 3;
    pc.beginPath();
    pc.moveTo(x - r, y - r);
    pc.lineTo(x + r, y + r);
    pc.moveTo(x + r, y - r);
    pc.lineTo(x - r, y + r);
    pc.stroke();
  }
  pc.fillStyle = '#3a8dff';
  for (const [x, z] of testTowers) pc.fillRect(...P(x, z), cell, cell);
}
let drag2 = null, // { x0, z0, x1, z1 } dok se vuce pravougaonik zone
  movePt = null; // [path, indeks tacke] dok se vuce tacka
const dragRect = () => [
  Math.floor(Math.min(drag2.x0, drag2.x1)),
  Math.floor(Math.min(drag2.z0, drag2.z1)),
  Math.floor(Math.max(drag2.x0, drag2.x1)) + 1,
  Math.floor(Math.max(drag2.z0, drag2.z1)) + 1,
];
// najbliza tacka puta izabrane staze: [path, i, udaljenost]
function nearestPoint(p) {
  let best = null;
  for (const q of lanePaths())
    q.points.forEach(([x, z], i) => {
      const d = Math.hypot(x - p.x, z - p.z);
      if (!best || d < best[2]) best = [q, i, d];
    });
  return best;
}
const snap = v => Math.round(v * 2) / 2;
function applyTd(p, first) {
  const lane = curLane();
  if (tool.type === 'td-zone') {
    if (first) drag2 = { x0: p.x, z0: p.z, x1: p.x, z1: p.z };
    else if (drag2) ((drag2.x1 = p.x), (drag2.z1 = p.z));
    return drawPlan();
  }
  if (tool.type === 'td-move') {
    if (first) {
      const n = nearestPoint(p);
      movePt = n && n[2] < 4 ? { x: n[0].points[n[1]][0], z: n[0].points[n[1]][1], lane: n[0].lane } : null;
    }
    if (!movePt) return;
    // tacka se pomera zajedno sa istom tackom susednih puteva (racvanje, spajanje), da graf ostane spojen
    const nx = snap(p.x),
      nz = snap(p.z);
    for (const r of map.paths)
      if (r.lane === movePt.lane)
        for (const pt of r.points) if (pt[0] === movePt.x && pt[1] === movePt.z) ((pt[0] = nx), (pt[1] = nz));
    movePt.x = nx;
    movePt.z = nz;
    return changed(false);
  }
  if (!first) return;
  if (tool.type === 'td-unzone') {
    const k = (lane.build ?? []).findIndex(r => p.x >= r[0] && p.z >= r[1] && p.x < r[0] + r[2] && p.z < r[1] + r[3]);
    if (k >= 0) lane.build.splice(k, 1);
  } else if (tool.type === 'td-start') {
    map.starts ??= [];
    const s = map.starts.find(q => q.slot === lane.owner);
    if (s) ((s.x = snap(p.x)), (s.z = snap(p.z)));
    else map.starts.push({ slot: lane.owner, x: snap(p.x), z: snap(p.z) });
  } else if (tool.type === 'td-add') {
    const q = curPath();
    if (!q) return;
    // umetni u najblizi odsecak izabranog puta
    let best = 0,
      bd = Infinity;
    for (let i = 0; i + 1 < q.points.length; i++) {
      const [ax, az] = q.points[i],
        [bx, bz] = q.points[i + 1];
      const d = Math.hypot((ax + bx) / 2 - p.x, (az + bz) / 2 - p.z);
      if (d < bd) ((bd = d), (best = i));
    }
    q.points.splice(best + 1, 0, [snap(p.x), snap(p.z)]);
  } else if (tool.type === 'td-del') {
    const n = nearestPoint(p);
    if (n && n[2] < 4 && n[1] > 0 && n[1] < n[0].points.length - 1) n[0].points.splice(n[1], 1);
  } else if (tool.type === 'td-test') {
    const cx = Math.floor(p.x),
      cz = Math.floor(p.z),
      k = testTowers.findIndex(([x, z]) => x === cx && z === cz);
    if (k >= 0) testTowers.splice(k, 1);
    else {
      const g = createTdGrid(map);
      for (const [x, z] of testTowers) g.blocked[z * g.w + x] = 1;
      const r = canBuild(g, cx, cz);
      if (r.ok) testTowers.push([cx, cz]);
      $('status').textContent = r.ok ? `probna kula (${cx}, ${cz})` : `ne može: ${r.reason}`;
    }
    return drawPlan();
  }
  changed(false);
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
  if (tool.type.startsWith('td-')) return applyTd(p, first);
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
  if (drag2) {
    const [x0, z0, x1, z1] = dragRect();
    drag2 = null;
    (curLane().build ??= []).push([x0, z0, x1 - x0, z1 - z0]);
    changed(false);
  }
  movePt = null;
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
    if (!l.iceTower) continue; // TD staza: portal je props mape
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
