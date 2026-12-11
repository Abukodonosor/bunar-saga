// Magija po nivou junaka: rangovi (ranks), preobrazaj i podaci za nisan (aim). Cisto: isti ulaz = isti izlaz.
// Rang je { level, ...izmene }; svi rangovi do nivoa junaka se primenjuju redom (vidi docs/KAKO-DODATI.md).
export const AIM_SHAPES = ['circle', 'line', 'cone', 'point', 'self', 'wall'];
// polja ranga koja se samo prepisuju (ostala imaju posebno znacenje: mult, radius, effects, add, patch, aim);
// every/chance/below su za pasivu
const PLAIN = ['cd', 'range', 'name', 'desc', 'tags', 'target', 'every', 'chance', 'below'];
export const RANK_FIELDS = ['level', ...PLAIN, 'mult', 'radius', 'effects', 'add', 'patch', 'aim'];

// Podrazumevani oblik nisana kad magija nema `aim` (stari podaci, cudovista, predmeti).
export function defaultShape(ab) {
  if (ab.aim?.shape) return ab.aim.shape;
  if (ab.target === 'point') return 'circle';
  if (ab.target === 'aim') return 'line';
  if (ab.target === 'enemy') return 'point';
  return 'self';
}

// Koliko rangova je dostignuto na nivou L (0 = nijedan, magija je kakva je napisana).
export function rankOf(ab, level) {
  let n = 0;
  if (Array.isArray(ab.ranks)) for (const r of ab.ranks) if (r.level <= level) n++;
  return n;
}

// patch: { kljuc|indeks: { polja } } — kljuc je `key` efekta (trazi se i u ugnjezdenim efektima), broj je indeks.
function patchEffects(list, patch) {
  let out = list;
  for (const k in patch) {
    const idx = /^\d+$/.test(k) ? Number(k) : -1;
    out = idx >= 0 ? replaceAt(out, idx, patch[k]) : replaceKey(out, k, patch[k]).list;
  }
  return out;
}

function replaceAt(list, i, fields) {
  if (!list[i]) return list;
  const copy = list.slice();
  copy[i] = { ...list[i], ...fields };
  return copy;
}

function replaceKey(list, key, fields) {
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.key === key) return { list: replaceAt(list, i, fields), found: true };
    if (Array.isArray(e.effects)) {
      const r = replaceKey(e.effects, key, fields);
      if (r.found) {
        const copy = list.slice();
        copy[i] = { ...e, effects: r.list };
        return { list: copy, found: true };
      }
    }
  }
  return { list, found: false };
}

// Da li patch kljuc postoji u efektima (za validator).
export function hasEffectKey(list, key) {
  if (/^\d+$/.test(key)) return Number(key) < list.length;
  return replaceKey(list, key, {}).found;
}

function applyRank(out, r) {
  for (const f of PLAIN) if (r[f] !== undefined) out[f] = r[f];
  if (r.mult !== undefined) out.mult *= r.mult;
  if (r.radius !== undefined) out.radius *= r.radius;
  if (r.aim) out.aim = { ...(out.aim || {}), ...r.aim };
  if (r.effects) out.effects = r.effects;
  if (r.patch) out.effects = patchEffects(out.effects, r.patch);
  if (r.add) out.effects = [...out.effects, ...r.add];
}

const cache = new WeakMap();

// Magija kakva vazi za junaka na nivou L (rangovi + preobrazaj). up = transform.upgrades[id] ili null.
// Vraca novi objekat: { ...ab, cd, range, aim, effects, mult, radius, rank, ranks: max }. Kesira se po (rang, up).
// rank: zadat (talent stablo) ili izveden iz nivoa.
export function resolveAbility(ab, level = 1, up = null, rank = rankOf(ab, level)) {
  if (!rank && !up) return ab; // bez rangova i preobrazaja: magija kakva je napisana (mult/radius = 1)
  let byAb = cache.get(ab);
  if (!byAb) cache.set(ab, (byAb = new Map()));
  let byUp = byAb.get(rank);
  if (!byUp) byAb.set(rank, (byUp = new Map()));
  const k = up || 'none';
  let out = byUp.get(k);
  if (out) return out;
  out = { ...ab, mult: 1, radius: 1, rank, maxRank: ab.ranks ? ab.ranks.length : 0 };
  if (rank) for (let i = 0; i < rank; i++) applyRank(out, ab.ranks[i]);
  if (up) {
    out.mult *= up.mult || 1;
    out.radius *= up.radius || 1;
    out.cd = out.cd * (up.cd || 1);
    if (up.effects) out.effects = [...out.effects, ...up.effects];
  }
  if (out.aim && out.aim.range === undefined && out.range !== undefined) out.aim = { ...out.aim, range: out.range };
  byUp.set(k, out);
  return out;
}

// Magija junaka u slotu (ili bilo koja magija), resolve-ovana za njegov nivo i preobrazaj.
export function abilityFor(u, ab) {
  if (u.type !== 'hero') return resolveAbility(ab, 1, null);
  const up = u.transformed ? u.def.transform?.upgrades?.[ab.id] || null : null;
  if (!u.tal) return resolveAbility(ab, u.level || 1, up);
  const slot = u.def.abilities.indexOf(ab);
  // predmeti i poboljsanja bacaju svoje magije kroz junaka: one nisu u stablu
  return slot < 0 ? resolveAbility(ab, u.level || 1, up) : resolveAbility(ab, u.level || 1, up, u.tal.rank[slot]);
}

// Najgusca gomila: tacka (pozicija neprijatelja u dometu) sa najvise neprijatelja u krugu r.
// Gleda najvise MAX_CAND kandidata (najblize prvo), pa je jeftino i sa 400 neprijatelja.
const MAX_CAND = 24;
export function bestCluster(hash, x, z, range, r, cone = null) {
  const cand = [];
  hash.query(x, z, range, (e, d2) => {
    if (cone) {
      const len = Math.sqrt(d2) || 1;
      if (((e.x - x) * cone.x + (e.z - z) * cone.z) / len < cone.cos) return false;
    }
    cand.push({ e, d2 });
    return false;
  });
  if (!cand.length) return null;
  cand.sort((a, b) => a.d2 - b.d2 || a.e.id - b.e.id);
  let best = null,
    bn = -1;
  const rr = Math.max(0.5, r);
  for (let i = 0; i < cand.length && i < MAX_CAND; i++) {
    const c = cand[i].e;
    let n = 0;
    hash.query(c.x, c.z, rr, o => {
      n += o.boss ? 3 : 1;
    });
    if (n > bn) {
      bn = n;
      best = c;
    }
  }
  return best ? { x: best.x, z: best.z, n: bn, unit: best } : null;
}
