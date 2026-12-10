// Provera mape: vraca niz poruka o greskama (prazan = mapa je ispravna). CISTO; koristi je i validator sadrzaja.
import { createNav } from './nav.js';
import { GROUND, MAX_LEVEL } from './format.js';

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const isPt = p => p && isNum(p.x) && isNum(p.z);
const isRect = r => Array.isArray(r) && r.length === 4 && r.every(Number.isInteger) && r[2] > 0 && r[3] > 0;
const inRect = (r, x, z) => x >= r[0] && z >= r[1] && x < r[0] + r[2] && z < r[1] + r[3];
const overlap = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

export function validateMap(map) {
  const err = [];
  if (!map || typeof map !== 'object') return ['mapa nije objekat'];
  const where = `mapa '${map.id}'`;
  if (typeof map.id !== 'string' || !ID.test(map.id)) err.push(`${where}: id mora biti kebab-case`);
  if (typeof map.name !== 'string' || !map.name) err.push(`${where}: nema ime`);
  const size = map.size;
  if (!Array.isArray(size) || size.length !== 2 || !size.every(v => Number.isInteger(v) && v >= 8 && v <= 256))
    return [...err, `${where}: size mora biti [w, h], celi brojevi 8..256`];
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
  const regions = Array.isArray(map.regions) ? map.regions : [];
  if (!regions.length) err.push(`${where}: nema oblasti (regions)`);
  regions.forEach((r, k) => {
    uniq(r.id, 'oblast');
    if (typeof r.theme !== 'string' || !r.theme) err.push(`${where}: oblast '${r.id}' nema temu`);
    if (!isRect(r.rect) || !overlapsInside(r.rect, all)) err.push(`${where}: oblast '${r.id}' ima los rect`);
    for (let j = 0; j < k; j++)
      if (isRect(r.rect) && isRect(regions[j].rect) && overlap(r.rect, regions[j].rect))
        err.push(`${where}: oblasti '${regions[j].id}' i '${r.id}' se preklapaju`);
  });

  // bunar i prodavnica
  if (!isPt(map.well) || !inRect(play, map.well.x, map.well.z)) err.push(`${where}: bunar mora biti u play delu`);
  if (!isPt(map.shop) || !isNum(map.shop.r) || map.shop.r <= 0) err.push(`${where}: prodavnica mora imati x, z, r`);
  if (err.length) return err;
  const field = nav.flowToWell();
  const reach = p => Number.isFinite(nav.distTo(field, p.x, p.z));
  if (!reach(map.shop) && !nearReach(nav, field, map.shop)) err.push(`${where}: do prodavnice se ne stize od bunara`);

  // staze
  const lanes = Array.isArray(map.lanes) ? map.lanes : [];
  if (lanes.length < 2) err.push(`${where}: treba bar 2 staze`);
  const orders = lanes.map(l => l.order).sort((a, b) => a - b);
  if (!orders.every((o, i) => o === i + 1)) err.push(`${where}: order staza mora biti 1..${lanes.length} bez rupa`);
  for (const l of lanes) {
    uniq(l.id, 'staza');
    for (const key of ['spawn', 'barracks', 'iceTower']) {
      const p = l[key];
      if (!isPt(p)) {
        err.push(`${where}: staza '${l.id}' nema ${key}`);
        continue;
      }
      if (!inRect(play, p.x, p.z)) err.push(`${where}: staza '${l.id}': ${key} je van play dela`);
      else if (!walkAt(p)) err.push(`${where}: staza '${l.id}': ${key} nije na prohodnom polju`);
      else if (!reach(p)) err.push(`${where}: staza '${l.id}': od ${key} se ne stize do bunara`);
    }
  }

  // arene: zatvorene sobe van play dela; iz ulaza se ne izlazi iz sobe, a od bunara se do njih ne stize
  const arenas = Array.isArray(map.arenas) ? map.arenas : [];
  arenas.forEach((a, k) => {
    uniq(a.id, 'arena');
    if (!isRect(a.rect) || !overlapsInside(a.rect, all)) return err.push(`${where}: arena '${a.id}' ima los rect`);
    if (overlap(a.rect, play)) err.push(`${where}: arena '${a.id}' je u play delu`);
    for (let j = 0; j < k; j++)
      if (isRect(arenas[j].rect) && overlap(a.rect, arenas[j].rect))
        err.push(`${where}: arene '${arenas[j].id}' i '${a.id}' se preklapaju`);
    for (const key of ['entry', 'bossSpawn']) {
      const p = a[key];
      if (!isPt(p) || !inRect(a.rect, p.x, p.z)) err.push(`${where}: arena '${a.id}': ${key} nije u areni`);
      else if (!walkAt(p)) err.push(`${where}: arena '${a.id}': ${key} nije na prohodnom polju`);
    }
    if (!isPt(a.entry) || !walkAt(a.entry)) return;
    if (reach(a.entry)) err.push(`${where}: arena '${a.id}' je dostupna peske od bunara (mora samo teleportom)`);
    const inner = nav.flowTo(a.entry.x, a.entry.z);
    if (isPt(a.bossSpawn) && !Number.isFinite(nav.distTo(inner, a.bossSpawn.x, a.bossSpawn.z)))
      err.push(`${where}: arena '${a.id}': od ulaza se ne stize do bosa`);
    for (let i = 0; i < w * h; i++)
      if (Number.isFinite(inner.dist[i]) && !inRect(a.rect, i % w, Math.floor(i / w))) {
        err.push(`${where}: arena '${a.id}' nije zatvorena (izlaz kod ${i % w}, ${Math.floor(i / w)})`);
        break;
      }
  });

  // svako prohodno polje play dela pripada nekoj oblasti (tema za crtanje i regionAt)
  let bare = 0;
  for (let z = play[1]; z < play[1] + play[3]; z++)
    for (let x = play[0]; x < play[0] + play[2]; x++)
      if (nav.walkable(x + 0.5, z + 0.5) && !nav.regionAt(x + 0.5, z + 0.5)) bare++;
  if (bare) err.push(`${where}: ${bare} prohodnih polja nije ni u jednoj oblasti`);

  for (const p of map.props ?? [])
    if (typeof p.model !== 'string' || !isPt(p) || p.x < 0 || p.z < 0 || p.x > w || p.z > h)
      err.push(`${where}: los props ${JSON.stringify(p)}`);
  return err;
}

const overlapsInside = (r, all) => r[0] >= 0 && r[1] >= 0 && r[0] + r[2] <= all[2] && r[1] + r[3] <= all[3];

// Prodavnica je zgrada (polje nije prohodno): dovoljno je da se do nekog polja u njenom krugu stize.
function nearReach(nav, field, s) {
  for (let z = Math.floor(s.z - s.r); z <= s.z + s.r; z++)
    for (let x = Math.floor(s.x - s.r); x <= s.x + s.r; x++)
      if (Number.isFinite(nav.distTo(field, x + 0.5, z + 0.5))) return true;
  return false;
}
