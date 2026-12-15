// Mini-mapa velikog ekrana (vlasnik: kamera): dole desno, citljiva sa kauca. Teren se iscrta JEDNOM iz podataka
// mape (staze, voda, suma, teme oblasti), a preko njega ~10 puta u sekundi: junaci, bunar, horda (toplota), bosovi,
// kasarne i ledene kule, nase kule, kapije zamka, prodavnice i pravougaonik kamere.
// Cisti delovi (boje terena, raspored, toplota, okvir kamere) se testiraju u node-u; DOM je samo u createMinimap.
import { pickGround, groundRect } from '../engine/render/camera.js';
import { mapMarkers } from '../engine/sim/view.js';
import { sideShort } from '../logic/sides.js';
import { getLang } from './lang.js';

// trava po temi (iste nijanse kao render/themes.js, ali kao tekst: tamo su vec pretvorene u brojeve)
const THEME_GRASS = {
  dolina: '#6fae55',
  mocvara: '#5f8a52',
  suma: '#4f9444',
  planina: '#94ad8a',
  polje: '#a3c25c',
  hub: '#7cc05e',
};
const DEFAULT_GRASS = '#6fae55';

// Boje vrsta tla (docs/MAPA.md, odeljak 4). null = boja oblasti; nepoznat znak (nova mapa) = siva prepreka.
export const GROUND = {
  '.': null,
  ',': '#f0d79a', // staza: najsvetlija, da se staze odmah vide
  '=': '#b9b2a2',
  s: '#8cc4cf',
  b: '#a87a48',
  '~': '#3a86c8',
  T: 'tree',
  '#': '#7e7a70',
  B: '#c0553f',
  R: '#9a9488',
  W: '#5ac8ff',
  S: '#ffd23f',
  _: '',
};
const UNKNOWN = '#6c6a64';

const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const shade = (c, k) => c.map(v => Math.max(0, Math.min(255, Math.round(v * k))));

// Oblast (tema) polja: prva oblast/arena/soba koja ga sadrzi.
function themeLookup(map) {
  const rs = [...(map.regions || []), ...(map.arenas || []), ...(map.rooms || [])].filter(r => r.rect);
  return (x, z) => {
    for (const r of rs) {
      const [rx, rz, rw, rh] = r.rect;
      if (x >= rx && x < rx + rw && z >= rz && z < rz + rh) return r.theme;
    }
    return null;
  };
}

// Zone igraca (CISTO): staze koje imaju vlasnika i boju (TD mapa: `lanes[].owner/color/build`). Opste, ne zavisi
// od id-a mape: mapa bez vlasnika vraca [].
export function laneZones(map) {
  return (map.lanes || [])
    .filter(l => Number.isInteger(l.owner) && /^#[0-9a-f]{6}$/i.test(l.color || '') && Array.isArray(l.build))
    .map(l => ({
      id: l.id,
      owner: l.owner,
      color: l.color,
      rects: l.build.filter(r => Array.isArray(r) && r.length === 4),
    }));
}
const ZONE_MIX = 0.5; // koliko boja igraca pokriva pod njegove zone

// RGBA piksel po polju (CISTO): { w, h, data }. Visina blago posvetljava (brda i zidine se vide). Pod zone igraca
// (laneZones) je obojen bojom vlasnika, pa se na prvi pogled vidi cija je koja soba.
export function terrainPixels(map) {
  const [w, h] = map.size;
  const rows = map.terrain?.ground || [],
    hts = map.terrain?.height || [];
  const theme = themeLookup(map);
  const data = new Uint8ClampedArray(w * h * 4);
  const zoneOf = new Int16Array(w * h).fill(-1),
    zones = laneZones(map),
    zoneRgb = zones.map(zn => rgb(zn.color));
  zones.forEach((zn, k) => {
    for (const [rx, rz, rw, rh] of zn.rects)
      for (let z = Math.max(0, rz); z < Math.min(h, rz + rh); z++)
        for (let x = Math.max(0, rx); x < Math.min(w, rx + rw); x++) zoneOf[z * w + x] = k;
  });
  for (let z = 0; z < h; z++) {
    const row = rows[z] || '',
      hr = hts[z] || '';
    for (let x = 0; x < w; x++) {
      const ch = row[x] ?? '_';
      const g = ch in GROUND ? GROUND[ch] : UNKNOWN;
      const i = (z * w + x) * 4;
      if (g === '') continue; // praznina ostaje providna
      const grass = rgb(THEME_GRASS[theme(x + 0.5, z + 0.5)] || DEFAULT_GRASS);
      let c = g === null ? grass : g === 'tree' ? shade(grass, 0.62) : rgb(g);
      const zk = zoneOf[z * w + x];
      if (zk >= 0) c = c.map((v, q) => Math.round(v * (1 - ZONE_MIX) + zoneRgb[zk][q] * ZONE_MIX));
      const lv = +hr[x] || 0;
      c = shade(c, 0.9 + lv * 0.06);
      data[i] = c[0];
      data[i + 1] = c[1];
      data[i + 2] = c[2];
      data[i + 3] = 255;
    }
  }
  return { w, h, data };
}

// Velicina mini-mape u CSS pikselima: ~22% visine ekrana, odnos prati mapu; visoka mapa sme malo vise visine,
// siroka ne sme preko 30% sirine.
export function minimapLayout(map, winW, winH) {
  const [mw, mh] = map.size;
  const aspect = mw / mh;
  let h = winH * 0.22 * (aspect < 1 ? Math.min(1.6, 1 / Math.sqrt(aspect)) : 1);
  h = Math.min(h, winH * 0.42);
  let w = h * aspect;
  if (w > winW * 0.3) ((w = winW * 0.3), (h = w / aspect));
  return { w: Math.round(w), h: Math.round(h), margin: Math.round(Math.max(10, winH * 0.015)) };
}

// Horda kao toplota: broj zivih neprijatelja po celiji `cell` polja (CISTO). Vraca [{ x, z, n }] (x, z = ugao celije).
export function enemyHeat(enemies, cell = 2) {
  const m = new Map();
  for (const e of enemies) {
    if (e.dead || e.boss || e.side === 0) continue;
    const cx = Math.floor(e.x / cell),
      cz = Math.floor(e.z / cell),
      k = cx * 65536 + cz;
    const o = m.get(k);
    if (o) o.n++;
    else m.set(k, { x: cx * cell, z: cz * cell, n: 1 });
  }
  return [...m.values()];
}

// Deo tla koji kamera vidi, kao cetvorougao (trapez) u svetu; ako ugao gleda iznad horizonta, uzima se okvir.
export function viewPolygon(cam) {
  if (!cam?.inv) return null;
  const pts = [
    [-1, 1],
    [1, 1],
    [1, -1],
    [-1, -1],
  ].map(([x, y]) => pickGround(cam, x, y));
  if (pts.every(Boolean)) return pts.map(p => [p.x, p.z]);
  const [x0, z0, x1, z1] = groundRect(cam, 0, 0);
  return [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ];
}

// Putevi TD staza (racvanje i spajanje) u boji vlasnika, portali i pocetne tacke igraca (X u boji slota).
// Crta se samo ako mapa ima `paths` / `starts` (opste, bez id-a mape).
function drawLaneOwners(g, map, X, Z, u) {
  const color = new Map(laneZones(map).map(zn => [zn.id, zn.color]));
  if (!color.size) return;
  g.lineWidth = Math.max(1.5, u * 0.35);
  g.lineJoin = 'round';
  for (const p of map.paths || []) {
    const pts = (p.points || []).filter(q => Array.isArray(q));
    if (pts.length < 2) continue;
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.strokeStyle = (color.get(p.lane) || '#ffffff') + 'd0';
    g.stroke();
  }
  for (const l of map.lanes || []) {
    if (!color.has(l.id) || !l.spawn) continue;
    // portal: tamni romb sa okvirom u boji vlasnika
    const r = u * 0.9,
      x = X(l.spawn.x),
      y = Z(l.spawn.z);
    g.beginPath();
    g.moveTo(x, y - r);
    g.lineTo(x + r, y);
    g.lineTo(x, y + r);
    g.lineTo(x - r, y);
    g.closePath();
    g.fillStyle = '#2a1238';
    g.fill();
    g.strokeStyle = color.get(l.id);
    g.lineWidth = 2;
    g.stroke();
  }
  for (const s of map.starts || []) {
    const lane = (map.lanes || []).find(l => l.owner === s.slot);
    const c = lane && color.get(lane.id);
    if (!c) continue;
    const r = u * 0.9,
      x = X(s.x),
      y = Z(s.z);
    for (const [lw, st] of [
      [Math.max(4, u * 0.9), '#0b0e1c'],
      [Math.max(2, u * 0.5), c],
    ]) {
      g.beginPath();
      g.moveTo(x - r, y - r);
      g.lineTo(x + r, y + r);
      g.moveTo(x + r, y - r);
      g.lineTo(x - r, y + r);
      g.lineWidth = lw;
      g.strokeStyle = st;
      g.lineCap = 'round';
      g.stroke();
    }
  }
  g.lineCap = 'butt';
}

// Tacke iz podatka koji moze biti {x, z} ili [x, z].
const pt = p => (Array.isArray(p) ? { x: p[0], z: p[1] } : p);

// petokraka oko (x, y); r = poluprecnik
function star(g, x, y, r) {
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2,
      k = i % 2 ? r * 0.45 : r;
    g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
}

// TD: kontrolne tacke mape (krajevi delova puta, bez ulaza u kameni krug uz Bunar), jednom po mapi
const cpCache = new WeakMap();
export function checkpointsOf(map) {
  let list = cpCache.get(map);
  if (!list) {
    const w = map.well,
      seen = new Map();
    for (const p of map.paths ?? []) {
      const e = p.points?.at(-1);
      if (e && !(w && Math.hypot(e[0] - w.x, e[1] - w.z) < 9)) seen.set(`${e[0]},${e[1]}`, e);
    }
    cpCache.set(map, (list = [...seen.values()]));
  }
  return list;
}

export function createMinimap({ map, content = null, parent = document.body } = {}) {
  void content; // za kasnije (ikone po vrsti prodavnice); potpis je dogovoren sa main.js
  const cv = document.createElement('canvas');
  cv.className = 'big-minimap';
  Object.assign(cv.style, {
    position: 'fixed',
    right: '0px',
    bottom: '0px',
    zIndex: '5',
    pointerEvents: 'none',
    borderRadius: '10px',
    background: '#0b0e1ccc',
    boxShadow: '0 0 0 3px #0b0e1c, 0 6px 18px #0008',
    imageRendering: 'pixelated',
  });
  cv.hidden = true;
  parent.appendChild(cv);
  const g = cv.getContext('2d');
  // teren jednom, u sopstveni (van ekrana) canvas: 1 piksel = 1 polje
  const tp = terrainPixels(map);
  const terr = document.createElement('canvas');
  [terr.width, terr.height] = [tp.w, tp.h];
  terr.getContext('2d').putImageData(new ImageData(tp.data, tp.w, tp.h), 0, 0);
  const [MW, MH] = map.size;
  let lay = null,
    winKey = '',
    lastMs = -1e9,
    hideTimer = null,
    dpr = 1;

  function layout() {
    const key = `${innerWidth}x${innerHeight}x${devicePixelRatio}`;
    if (key === winKey) return;
    winKey = key;
    lay = minimapLayout(map, innerWidth, innerHeight);
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(lay.w * dpr);
    cv.height = Math.round(lay.h * dpr);
    Object.assign(cv.style, {
      width: `${lay.w}px`,
      height: `${lay.h}px`,
      right: `${lay.margin}px`,
      bottom: `${lay.margin}px`,
    });
  }

  function draw(s, cam) {
    clearTimeout(hideTimer);
    // main.js crta samo u partiji: kad prestane da zove draw (lobby), mapa se sama sakrije
    hideTimer = setTimeout(() => (cv.hidden = true), 600);
    cv.hidden = false;
    const now = performance.now();
    if (now - lastMs < 95) return;
    lastMs = now;
    layout();
    const W = lay.w,
      H = lay.h,
      sx = W / MW,
      sz = H / MH;
    const X = x => x * sx,
      Z = z => z * sz;
    const u = Math.max(3, H / 45); // osnovna velicina ikone
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.imageSmoothingEnabled = false;
    g.drawImage(terr, 0, 0, W, H);
    // ---- staticki obrisi (zamak, sobe, arene, trg, hodnici) kad ih mapa ima
    const strokeRect = (r, color, lw, fill) => {
      if (!r) return;
      const [x, z, w, h] = r;
      if (fill) ((g.fillStyle = fill), g.fillRect(X(x), Z(z), X(w), Z(h)));
      g.strokeStyle = color;
      g.lineWidth = lw;
      g.strokeRect(X(x), Z(z), X(w), Z(h));
    };
    for (const a of map.arenas || []) {
      strokeRect(a.rect, '#c08cf0', 1.5, '#c08cf014');
      for (const p0 of a.pillars || []) {
        const p = pt(p0);
        g.fillStyle = '#4a4458';
        g.fillRect(X(p.x) - u * 0.6, Z(p.z) - u * 0.6, u * 1.2, u * 1.2);
      }
    }
    for (const r of map.rooms || []) strokeRect(r.rect, '#ffffff66', 1);
    const plaza = map.plaza;
    if (plaza?.rect) strokeRect(plaza.rect, '#fff6d888', 1.5);
    else if (plaza && 'r' in plaza) {
      g.beginPath();
      g.arc(X(plaza.x), Z(plaza.z), X(plaza.r), 0, Math.PI * 2);
      g.strokeStyle = '#fff6d888';
      g.lineWidth = 1.5;
      g.stroke();
    }
    for (const l of map.lanes || []) {
      const c = l.corridor;
      if (Array.isArray(c) && c.length === 4 && c.every(Number.isFinite)) strokeRect(c, '#00000040', 1);
      else if (c?.rect) strokeRect(c.rect, '#00000040', 1);
    }
    if (map.castle?.rect) strokeRect(map.castle.rect, '#f2ead6', Math.max(2, u * 0.6));
    drawLaneOwners(g, map, X, Z, u);
    // TD kontrolne tacke (krajevi delova puta): mali kameni kvadrati; svetle dok talas prolazi
    if (map.mode === 'td')
      for (const q of checkpointsOf(map)) {
        const lit = s?.td?.cpT && (s.t ?? 0) - (s.td.cpT.get(`${q[0]},${q[1]}`) ?? -1e9) < 1.2;
        g.fillStyle = lit ? '#9fe3ff' : '#d8d0c0';
        g.fillRect(X(q[0]) - u * 0.9, Z(q[1]) - u * 0.9, u * 1.8, u * 1.8);
      }

    if (!s) return;
    const mk = mapMarkers(s);
    // ---- horda: toplota (crveno, jace gde je gusce)
    for (const c of enemyHeat(s.enemies, 2)) {
      g.fillStyle = `rgba(255, 60, 48, ${Math.min(0.95, 0.4 + c.n * 0.12)})`;
      g.fillRect(X(c.x), Z(c.z), Math.max(3, X(2)), Math.max(3, Z(2)));
    }
    const box = (x, z, size, fill, ink = '#0b0e1c') => {
      g.fillStyle = ink;
      g.fillRect(X(x) - size / 2 - 1.5, Z(z) - size / 2 - 1.5, size + 3, size + 3);
      g.fillStyle = fill;
      g.fillRect(X(x) - size / 2, Z(z) - size / 2, size, size);
    };
    const path = (x, z, fill, f, lw = 2) => {
      g.beginPath();
      f(X(x), Z(z));
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      g.lineWidth = lw;
      g.strokeStyle = '#0b0e1c';
      g.stroke();
    };
    const cross = (x, z, size) => {
      g.beginPath();
      g.moveTo(X(x) - size, Z(z) - size);
      g.lineTo(X(x) + size, Z(z) + size);
      g.moveTo(X(x) + size, Z(z) - size);
      g.lineTo(X(x) - size, Z(z) + size);
      g.strokeStyle = '#d8d2c2';
      g.lineWidth = 2;
      g.stroke();
    };
    // ---- neprijateljske zgrade: kasarna = kvadrat, ledena kula = trougao; srusene sive sa X, zatvorene jedva
    g.globalAlpha = 1;
    for (const b of mk.barracks) {
      if (b.state === 'closed') ((g.globalAlpha = 0.3), box(b.x, b.z, u * 1.4, '#5a2a30'), (g.globalAlpha = 1));
      else if (b.state === 'dead') (box(b.x, b.z, u * 1.6, '#55545a'), cross(b.x, b.z, u * 0.8));
      else box(b.x, b.z, u * 2, '#b0203a');
    }
    for (const t of mk.ice) {
      if (t.state !== 'alive' && t.state !== 'dead') continue;
      const tri = (x, y) => (g.moveTo(x, y - u * 1.1), g.lineTo(x + u, y + u * 0.8), g.lineTo(x - u, y + u * 0.8));
      if (t.state === 'dead') ((g.globalAlpha = 0.6), path(t.x, t.z, '#55545a', tri), (g.globalAlpha = 1));
      else path(t.x, t.z, '#8ff0ff', tri);
    }
    // ---- nase kule (plavi stit + nivo), kapije (zelena ziva / crvena srusena), prodavnice (zlatni novcic)
    for (const t of mk.towers) {
      const alive = t.state === 'alive';
      box(t.x, t.z, u * 1.5, alive ? '#3a8dff' : '#5d6270');
      if (alive)
        for (let k = 0; k < t.level; k++) {
          g.fillStyle = '#ffffff';
          g.fillRect(X(t.x) - u * 0.75 + k * u * 0.6, Z(t.z) - u * 1.5, u * 0.4, u * 0.4);
        }
    }
    // kule igraca (TD rezim): kvadrat u boji vlasnika, veci sa nivoom
    for (const t of mk.td ?? []) box(t.x, t.z, u * (0.8 + 0.2 * t.level), t.color || '#d8c070');
    // ulazi cudovista: otvoren = ljubicast romb sa slovom strane; sledeci = veci narandzast romb sa pulsirajucim
    // prstenom i oznakom strane uz ivicu mini-mape (svi sledeci su oznaceni, ne samo jedan)
    const lang = getLang(),
      pulse = (Math.sin(performance.now() / 180) + 1) / 2;
    const label = (x, y, text, fill) => {
      g.font = `bold ${Math.round(u * 2.2)}px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 3;
      g.strokeStyle = '#0b0e1c';
      g.strokeText(text, x, y);
      g.fillStyle = fill;
      g.fillText(text, x, y);
    };
    for (const p of [...(mk.tdIn ?? []), ...(mk.laneIn ?? [])]) {
      const x = X(p.x),
        y = Z(p.z),
        k = p.next ? 1.8 : 1;
      if (p.next) {
        g.beginPath();
        g.arc(x, y, u * (2.2 + pulse * 1.4), 0, Math.PI * 2);
        g.strokeStyle = `rgba(255, 150, 40, ${0.9 - pulse * 0.6})`;
        g.lineWidth = 2.5;
        g.stroke();
      }
      g.beginPath();
      g.moveTo(x, y - u * 1.2 * k);
      g.lineTo(x + u * 1.2 * k, y);
      g.lineTo(x, y + u * 1.2 * k);
      g.lineTo(x - u * 1.2 * k, y);
      g.closePath();
      g.fillStyle = p.next ? '#ff9628' : '#b07aff';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = '#0b0e1c';
      g.stroke();
      if (p.side === undefined) continue;
      // slovo strane: uz ivicu mini-mape, prema sredini od romba
      const lx = Math.min(W - u * 1.6, Math.max(u * 1.6, x + (x < W / 2 ? u * 2.6 : -u * 2.6) * k)),
        ly = Math.min(H - u * 1.4, Math.max(u * 1.4, y + (y < H / 2 ? u * 2.6 : -u * 2.6) * k));
      label(lx, ly, sideShort(p.side, lang), p.next ? '#ffb35a' : '#d6c2ff');
    }
    for (const gt of mk.gates) {
      const alive = gt.state === 'alive';
      const len = Math.max(u * 1.6, X(gt.w)),
        a = gt.rot || 0;
      g.save();
      g.translate(X(gt.x), Z(gt.z));
      g.rotate(a);
      g.fillStyle = '#0b0e1c';
      g.fillRect(-len / 2 - 1.5, -u * 0.5 - 1.5, len + 3, u + 3);
      g.fillStyle = alive ? (gt.hp < 0.5 ? '#d8e04e' : '#4ee06a') : '#ff3b30';
      g.fillRect(-len / 2, -u * 0.5, len, u);
      g.restore();
    }
    // prodavnica = kucica (krov), da se ne mesa sa okruglim junacima
    const house = (x, y) => {
      const r = u * 0.8;
      g.moveTo(x, y - r * 1.2);
      g.lineTo(x + r, y - r * 0.2);
      g.lineTo(x + r, y + r);
      g.lineTo(x - r, y + r);
      g.lineTo(x - r, y - r * 0.2);
    };
    for (const o of mk.shops) path(o.x, o.z, '#e8a838', house, 1.5);
    // ---- bunar sa prstenom zivota
    if (mk.well) {
      const { x, z, hp } = mk.well;
      path(x, z, '#5ac8ff', (px, py) => g.arc(px, py, u * 1.2, 0, Math.PI * 2));
      g.beginPath();
      g.arc(X(x), Z(z), u * 1.9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, hp)));
      g.strokeStyle = hp < 0.3 ? '#ff3b30' : '#5ac8ff';
      g.lineWidth = Math.max(2, u * 0.45);
      g.stroke();
    }
    // ---- bosovi: veliki ljubicasti romb sa krunom
    for (const b of mk.bosses) {
      const r = u * 1.6;
      path(
        b.x,
        b.z,
        '#c040ff',
        (x, y) => (g.moveTo(x, y - r), g.lineTo(x + r, y), g.lineTo(x, y + r), g.lineTo(x - r, y)),
      );
      g.fillStyle = '#ffd23f';
      g.fillRect(X(b.x) - r * 0.4, Z(b.z) - r * 0.25, r * 0.8, r * 0.5);
    }
    // ---- junaci: najveci, u boji igraca, debela kontura
    for (const h of mk.heroes) {
      if (h.dead) continue;
      path(h.x, h.z, h.color || '#ffffff', (x, y) => g.arc(x, y, u * 1.4, 0, Math.PI * 2), 2.5);
      g.beginPath();
      g.arc(X(h.x), Z(h.z), u * 1.4 + 2.5, 0, Math.PI * 2);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.5;
      g.stroke();
      // zlatna zvezdica: junak ima nepotrosen poen
      if (h.mark) path(h.x, h.z, '#ffd23f', (x, y) => star(g, x, y - u * 2.6, u * 1.5), 1.5);
    }
    // ---- sta kamera vidi
    const poly = viewPolygon(cam);
    if (poly) {
      g.beginPath();
      poly.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
      g.closePath();
      g.strokeStyle = '#ffffffd0';
      g.lineWidth = 2;
      g.stroke();
    }
    g.strokeStyle = '#0b0e1c';
    g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, W - 3, H - 3);
  }

  return {
    canvas: cv,
    draw,
    hide: () => (cv.hidden = true),
    // sledeci draw crta odmah (posle promene velicine prozora ili za screenshot)
    invalidate: () => ((lastMs = -1e9), (winKey = '')),
  };
}
