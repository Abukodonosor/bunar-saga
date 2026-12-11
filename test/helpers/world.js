// Pomoc za testove simulacije: pravi sadrzaj + testna mapa/nav; "tih" svet bez talasa, zgrada, zelja i dogadjaja
// da test proveri tacno jednu mehaniku.
import index from '../../public/content/index.js';
import { createRegistry } from '../../public/engine/content/registry.js';
import { createSiege, siegeTick, STEP, takeEvents } from '../../public/engine/sim/siege.js';
import { spawnEnemy } from '../../public/engine/sim/spawn.js';
import { createFakeMap } from './fake-map.js';
import { createFakeMapV3 } from './fake-map-v3.js';

export const content = createRegistry(index);

// Sadrzaj sa dodatim test junacima/predmetima (npr. junak cija magija je bas jedan efekat).
export function contentWith(extra = {}) {
  const idx = { ...index };
  for (const k in extra) idx[k] = [...(index[k] || []), ...extra[k]];
  return createRegistry(idx);
}

// v3: true = mapa sa zamkom, kapijama, kulama-prodavnicama, farmama i sobama (fake-map-v3.js)
export function makeSiege({
  heroes = ['marko'],
  seed = 1,
  quiet = false,
  registry = content,
  v3 = false,
  ...rest
} = {}) {
  const { map, nav } = v3 ? createFakeMapV3() : createFakeMap();
  const s = createSiege({
    content: registry,
    nav,
    map,
    mode: 'opsada',
    talents: false, // testovi pojedinih magija: sve otkljucano, rangovi po nivoima (stablo proverava talents.test.js)
    players: heroes.map((heroId, i) => ({ id: 'p' + (i + 1), heroId, color: '#ff0000' })),
    seed,
    ...rest,
  });
  if (quiet) {
    s.dir.waveT = 1e9;
    for (const st of s.structures) st.dead = true;
    s.structures.length = 0;
    s.dir.lanes.forEach(L => (L.barracks = { dead: false, hp: 1 })); // faza se ne zavrsava sama
    s.dir.wishT = 1e9;
    s.well.dmg = 0; // bunar ne puca, da ne kvari merenja
    s.dir.done = (s.mode.events || []).map(e => e.id);
    for (const c of s.camps) c.t = 1e9; // farme ne izlaze same
    takeEvents(s);
  }
  return s;
}

export const spawn = (s, kind, x, z, opts) => spawnEnemy(s, kind, x, z, opts);

export function run(s, seconds) {
  const out = [];
  const steps = Math.round(seconds * 30);
  for (let i = 0; i < steps; i++) {
    siegeTick(s, STEP);
    out.push(...takeEvents(s));
  }
  return out;
}

// Junak igraca p1 (ili pid) postavljen na tacku, bez kretanja.
export function place(u, x, z) {
  u.x = x;
  u.z = z;
  return u;
}

// Neprijatelj koji stoji (za proveru stete i statusa bez kretanja).
export function dummy(s, x, z, hp = 1e6, kind = 'bauk') {
  const e = spawn(s, kind, x, z);
  e.hp = e.maxHp = hp;
  e.speed = 0;
  e.dmg = 0;
  e.armor = 0;
  return e;
}
