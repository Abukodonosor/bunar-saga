// Provera mape: vraca niz poruka o greskama (prazan = mapa je ispravna). CISTO; koristi je i validator sadrzaja.
import { createNav } from './nav.js';
import { gateCells } from './castle.js';
import { GROUND, MAX_LEVEL } from './format.js';
import { tdErrors } from './td.js';

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_SIZE = 512;
const SHOP_KINDS = ['oruzje', 'oklop', 'knjige', 'napici', 'retko'];
const ROOM_KINDS = ['farma', 'prezivljavanje', 'retko', 'dvoboj'];
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const isPt = p => p && isNum(p.x) && isNum(p.z);
const isRect = r => Array.isArray(r) && r.length === 4 && r.every(Number.isInteger) && r[2] > 0 && r[3] > 0;
const inRect = (r, x, z) => x >= 0 + r[0] && z >= r[1] && x < r[0] + r[2] && z < r[1] + r[3];
const overlap = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
const list = v => (Array.isArray(v) ? v : []);

export function validateMap(map) {
  const err = [];
  if (!map || typeof map !== 'object') return ['mapa nije objekat'];
  const where = `mapa '${map.id}'`;
  if (typeof map.id !== 'string' || !ID.test(map.id)) err.push(`${where}: id mora biti kebab-case`);
  if (typeof map.name !== 'string' || !map.name) err.push(`${where}: nema ime`);
  const size = map.size;
  if (!Array.isArray(size) || size.length !== 2 || !size.every(v => Number.isInteger(v) && v >= 8 && v <= MAX_SIZE))
    return [...err, `${where}: size mora biti [w, h], celi brojevi 8..${MAX_SIZE}`];
  const [w, h] = size,
    all = [0, 0, w, h];
  const play = map.play ?? all;
  if (!isRect(play) || play[0] < 0 || play[1] < 0 || play[0] + play[2] > w || play[1] + play[3] > h)
    err.push(`${where}: play mora biti pravougaonik unutar mape`);

  // teren
  const t = map.terrain;
  for (const key of ['ground', 'height']) {
    const rows = t?.[key];
    if (!Array.isArray(rows) || rows.length !== h) {
      err.push(`${where}: terrain.${key} mora imati ${h} redova`);
      continue;
    }
    rows.forEach((row, z) => {
      if (typeof row !== 'string' || row.length !== w)
        return err.push(`${where}: terrain.${key}[${z}] nije duzine ${w}`);
      for (let x = 0; x < w; x++) {
        const c = row[x];
        if (key === 'ground' ? !GROUND[c] : !(c >= '0' && c <= String(MAX_LEVEL))) {
          err.push(`${where}: terrain.${key} ima los znak '${c}' na (${x}, ${z})`);
          break;
        }
      }
    });
  }
  if (err.length) return err; // dalje provere traze ispravan teren

  const nav = createNav(map);
  const walkAt = p => nav.walkable(p.x, p.z);

  // oblasti
  const ids = new Set();
  const uniq = (id, what) => {
    if (typeof id !== 'string' || !ID.test(id)) err.push(`${where}: ${what} ima los id '${id}'`);
    else if (ids.has(id)) err.push(`${where}: id '${id}' se ponavlja`);
    ids.add(id);
  };
  const regions = list(map.regions);
  if (!regions.length) err.push(`${where}: nema oblasti (regions)`);
  regions.forEach((r, k) => {
    uniq(r.id, 'oblast');
    if (typeof r.theme !== 'string' || !r.theme) err.push(`${where}: oblast '${r.id}' nema temu`);
    if (!isRect(r.rect) || !overlapsInside(r.rect, all)) err.push(`${where}: oblast '${r.id}' ima los rect`);
    for (let j = 0; j < k; j++)
      if (isRect(r.rect) && isRect(regions[j].rect) && overlap(r.rect, regions[j].rect))
        err.push(`${where}: oblasti '${regions[j].id}' i '${r.id}' se preklapaju`);
    for (const key of ['trees', 'edgeTrees'])
      if (r[key] !== undefined && !(Array.isArray(r[key]) && r[key].every(m => typeof m === 'string')))
        err.push(`${where}: oblast '${r.id}': ${key} mora biti niz id-eva modela`);
    for (const d of list(r.decor))
      if (!Array.isArray(d) || typeof d[0] !== 'string' || typeof d[1] !== 'string' || !(d[2] > 0 && d[2] <= 1))
        err.push(`${where}: oblast '${r.id}': los decor ${JSON.stringify(d)}`);
  });

  // bunar i prodavnica
  if (!isPt(map.well) || !inRect(play, map.well.x, map.well.z)) err.push(`${where}: bunar mora biti u play delu`);
  if (!isPt(map.shop) || !isNum(map.shop.r) || map.shop.r <= 0) err.push(`${where}: prodavnica mora imati x, z, r`);
  if (err.length) return err;
  const field = nav.flowToWell();
  const reach = p => Number.isFinite(nav.distTo(field, p.x, p.z));
  // zgrada (polje nije prohodno): dovoljno je da se do nekog polja u krugu r stize
  const reachNear = (p, r) => reach(p) || nearReach(nav, field, { x: p.x, z: p.z, r });
  if (!reachNear(map.shop, map.shop.r)) err.push(`${where}: do prodavnice se ne stize od bunara`);

  // kule-prodavnice (7.1)
  for (const s of list(map.shops)) {
    uniq(s.id, 'prodavnica');
    if (!SHOP_KINDS.includes(s.kind)) err.push(`${where}: prodavnica '${s.id}' ima losu vrstu '${s.kind}'`);
    if (!isPt(s) || !(s.r > 0)) err.push(`${where}: prodavnica '${s.id}' mora imati x, z, r`);
    else if (!inRect(play, s.x, s.z)) err.push(`${where}: prodavnica '${s.id}' je van play dela`);
    else if (!reachNear(s, s.r)) err.push(`${where}: do prodavnice '${s.id}' se ne stize od bunara`);
  }
  // teleport ploce i farme: na prohodnom polju i dostupne od bunara
  for (const p of list(map.teleports)) {
    uniq(p.id, 'teleport');
    if (!isPt(p) || !walkAt(p)) err.push(`${where}: teleport '${p.id}' nije na prohodnom polju`);
    else if (!reach(p)) err.push(`${where}: do teleporta '${p.id}' se ne stize od bunara`);
  }
  for (const f of list(map.farms)) {
    uniq(f.id, 'farma');
    if (!(f.r > 0) || ![1, 2, 3].includes(f.tier)) err.push(`${where}: farma '${f.id}' mora imati r > 0 i tier 1-3`);
    if (!isPt(f) || !reachNear(f, Math.min(f.r ?? 1, 3))) err.push(`${where}: do farme '${f.id}' se ne stize`);
  }
  for (const l of list(map.landmarks)) {
    uniq(l.id, 'orijentir');
    if (!isPt(l) || !inRect(all, l.x, l.z)) err.push(`${where}: orijentir '${l.id}' je van mape`);
  }

  // staze
  const lanes = list(map.lanes);
  if (lanes.length < 2) err.push(`${where}: treba bar 2 staze`);
  const orders = lanes.map(l => l.order).sort((a, b) => a - b);
  if (!orders.every((o, i) => o === i + 1)) err.push(`${where}: order staza mora biti 1..${lanes.length} bez rupa`);
  // TD mapa (mode: 'td') nema kasarne ni ledene kule: cudovista izlaze iz portala na spawn-u
  const td = map.mode === 'td';
  if (map.mode !== undefined && map.mode !== 'td' && map.mode !== 'siege')
    err.push(`${where}: mode mora biti 'siege' ili 'td'`);
  for (const l of lanes) {
    uniq(l.id, 'staza');
    for (const key of ['spawn', 'barracks', 'iceTower']) {
      const p = l[key];
      if (td && key !== 'spawn' && p === undefined) continue;
      if (!isPt(p)) {
        err.push(`${where}: staza '${l.id}' nema ${key}`);
        continue;
      }
      if (!inRect(play, p.x, p.z)) err.push(`${where}: staza '${l.id}': ${key} je van play dela`);
      else if (!walkAt(p)) err.push(`${where}: staza '${l.id}': ${key} nije na prohodnom polju`);
      else if (!reach(p)) err.push(`${where}: staza '${l.id}': od ${key} se ne stize do bunara`);
    }
  }

  // graf puteva (racvanje/spajanje), pocetne tacke junaka; vlasnici staza i zone gradnje se odbijaju
  if (td || map.paths || map.starts || map.heroStarts || lanes.some(l => l.owner !== undefined || l.build))
    err.push(...tdErrors(map, nav.walkable, where));

  // zamak (7.10): kapije su prohodne, svaka staza ima svoju kapiju, put od spawn-a do bunara ide kroz kapiju, a
  // kad su sve kapije zatvorene (dinamicki blok) do bunara se spolja ne stize: zidine su zatvorene
  const castle = map.castle;
  if (castle) {
    if (!isRect(castle.rect) || !overlapsInside(castle.rect, all)) err.push(`${where}: zamak ima los rect`);
    else if (!inRect(castle.rect, map.well.x, map.well.z)) err.push(`${where}: bunar nije u zamku`);
    const gates = list(castle.gates);
    if (!gates.length) err.push(`${where}: zamak nema kapije`);
    for (const g of gates) {
      uniq(g.id, 'kapija');
      if (!isPt(g) || !(g.w > 0) || !isNum(g.rot)) {
        err.push(`${where}: kapija '${g.id}' mora imati x, z, w, rot`);
        continue;
      }
      const cells = gateCells(g);
      if (!cells.length || cells.some(([cx, cz]) => !nav.walkable(cx + 0.5, cz + 0.5)))
        err.push(`${where}: kapija '${g.id}' nije cela na prohodnim poljima`);
      else if (!reach(g)) err.push(`${where}: od kapije '${g.id}' se ne stize do bunara`);
      for (const id of [g.lane, ...list(g.lanes)])
        if (id !== undefined && !lanes.some(l => l.id === id))
          err.push(`${where}: kapija '${g.id}' pominje nepostojecu stazu '${id}'`);
    }
    // vise staza sme da deli kapiju (spajaju se pred zamkom): staza nalazi kapiju po `gate`, kapija stazu po `lanes`
    for (const l of lanes) {
      const g = gates.find(q => q.id === l.gate) ?? gates.find(q => q.lane === l.id || list(q.lanes).includes(l.id));
      if (!g) {
        err.push(`${where}: staza '${l.id}' nema kapiju`);
        continue;
      }
      if (isPt(l.spawn) && isPt(g)) {
        const toGate = nav.flowTo(g.x, g.z);
        if (!Number.isFinite(nav.distTo(toGate, l.spawn.x, l.spawn.z)))
          err.push(`${where}: od staze '${l.id}' se ne stize do kapije '${g.id}'`);
      }
    }
    if (gates.length && !err.length) {
      const shut = new Uint8Array(w * h);
      for (const g of gates) for (const [cx, cz] of gateCells(g)) shut[cz * w + cx] = 1;
      const inside = reachFrom(nav, map.well, shut);
      for (const l of lanes)
        if (isPt(l.spawn) && inside[Math.floor(l.spawn.z) * w + Math.floor(l.spawn.x)])
          err.push(`${where}: staza '${l.id}' stize do bunara mimo kapija (zidine nisu zatvorene)`);
    }
  }
  for (const tw of list(map.towers)) {
    uniq(tw.id, 'kula');
    if (!isPt(tw) || !inRect(play, tw.x, tw.z)) err.push(`${where}: kula '${tw.id}' je van play dela`);
    if (tw.wall !== undefined && !list(castle?.gates).some(g => g.id === tw.wall))
      err.push(`${where}: kula '${tw.id}' pominje nepostojecu kapiju '${tw.wall}'`);
  }

  // arene i sobe dogadjaja: zatvorene sobe van play dela; iz ulaza se ne izlazi, od bunara se do njih ne stize
  const closedRoom = (a, what, others) => {
    if (!isRect(a.rect) || !overlapsInside(a.rect, all)) return err.push(`${where}: ${what} '${a.id}' ima los rect`);
    if (overlap(a.rect, play)) err.push(`${where}: ${what} '${a.id}' je u play delu`);
    for (const o of others)
      if (o !== a && isRect(o.rect) && overlap(a.rect, o.rect))
        err.push(`${where}: '${o.id}' i '${a.id}' se preklapaju`);
    if (!isPt(a.entry) || !inRect(a.rect, a.entry.x, a.entry.z) || !walkAt(a.entry))
      return err.push(`${where}: ${what} '${a.id}': entry nije prohodno polje u sobi`);
    if (reach(a.entry)) err.push(`${where}: ${what} '${a.id}' je dostupna peske od bunara (mora samo teleportom)`);
    const inner = nav.flowTo(a.entry.x, a.entry.z);
    if (isPt(a.bossSpawn) && !Number.isFinite(nav.distTo(inner, a.bossSpawn.x, a.bossSpawn.z)))
      err.push(`${where}: ${what} '${a.id}': od ulaza se ne stize do bosa`);
    for (let i = 0; i < w * h; i++)
      if (Number.isFinite(inner.dist[i]) && !inRect(a.rect, i % w, Math.floor(i / w))) {
        err.push(`${where}: ${what} '${a.id}' nije zatvorena (izlaz kod ${i % w}, ${Math.floor(i / w)})`);
        break;
      }
  };
  const arenas = list(map.arenas),
    rooms = list(map.rooms),
    enclosed = [...arenas, ...rooms];
  for (const a of arenas) {
    uniq(a.id, 'arena');
    for (const key of ['entry', 'bossSpawn'])
      if (!isPt(a[key]) || !isRect(a.rect) || !inRect(a.rect, a[key].x, a[key].z) || !walkAt(a[key]))
        err.push(`${where}: arena '${a.id}': ${key} nije prohodno polje u areni`);
    for (const p of list(a.pillars))
      if (!isPt(p) || !isRect(a.rect) || !inRect(a.rect, p.x, p.z)) err.push(`${where}: arena '${a.id}': los stub`);
    if (isPt(a.entry) && walkAt(a.entry)) closedRoom(a, 'arena', enclosed);
    else if (isRect(a.rect) && overlap(a.rect, play)) err.push(`${where}: arena '${a.id}' je u play delu`);
  }
  for (const r of rooms) {
    uniq(r.id, 'soba');
    if (!ROOM_KINDS.includes(r.kind)) err.push(`${where}: soba '${r.id}' ima losu vrstu '${r.kind}'`);
    closedRoom(r, 'soba', enclosed);
  }

  // svako prohodno polje play dela pripada nekoj oblasti (tema za crtanje i regionAt)
  let bare = 0;
  for (let z = play[1]; z < play[1] + play[3]; z++)
    for (let x = play[0]; x < play[0] + play[2]; x++)
      if (nav.walkable(x + 0.5, z + 0.5) && !nav.regionAt(x + 0.5, z + 0.5)) bare++;
  if (bare) err.push(`${where}: ${bare} prohodnih polja nije ni u jednoj oblasti`);

  for (const p of map.props ?? []) {
    if (typeof p.model !== 'string' || !isPt(p) || p.x < 0 || p.z < 0 || p.x > w || p.z > h)
      err.push(`${where}: los props ${JSON.stringify(p)}`);
    if (p.light && !(/^#[0-9a-f]{6}$/i.test(p.light.color) && p.light.r > 0 && (p.light.flicker ?? 0) >= 0))
      err.push(`${where}: props ${p.model} ima lose svetlo ${JSON.stringify(p.light)}`);
  }
  return err;
}

const overlapsInside = (r, all) => r[0] >= 0 && r[1] >= 0 && r[0] + r[2] <= all[2] && r[1] + r[3] <= all[3];

// Polja do kojih se stize od tacke (4 pravca, stepenik <= 1) bez prolaska kroz `shut` polja.
function reachFrom(nav, p, shut) {
  const { w, h, level } = nav,
    seen = new Uint8Array(w * h),
    queue = [];
  // pocetak kao kod flowToWell: prohodna polja najblize oko tacke
  for (let r = 2.5; !queue.length && r < 8; r += 1)
    for (let cz = Math.floor(p.z - r); cz <= p.z + r; cz++)
      for (let cx = Math.floor(p.x - r); cx <= p.x + r; cx++)
        if (Math.hypot(cx + 0.5 - p.x, cz + 0.5 - p.z) <= r && nav.walkable(cx + 0.5, cz + 0.5) && !shut[cz * w + cx])
          ((seen[cz * w + cx] = 1), queue.push(cz * w + cx));
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q],
      x = i % w,
      z = (i - x) / w;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const ax = x + dx,
        az = z + dz,
        j = az * w + ax;
      if (ax < 0 || az < 0 || ax >= w || az >= h || seen[j] || shut[j] || !nav.walkable(ax + 0.5, az + 0.5)) continue;
      if (Math.abs(level[j] - level[i]) > 1) continue;
      seen[j] = 1;
      queue.push(j);
    }
  }
  return seen;
}

function nearReach(nav, field, s) {
  for (let z = Math.floor(s.z - s.r); z <= s.z + s.r; z++)
    for (let x = Math.floor(s.x - s.r); x <= s.x + s.r; x++)
      if (Number.isFinite(nav.distTo(field, x + 0.5, z + 0.5))) return true;
  return false;
}
