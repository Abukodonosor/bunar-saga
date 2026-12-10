// Poze iz animacija modela. CISTO. Kljuc: [t (0-1 u trajanju), { rx, ry, rz (stepeni), x, y, z (voxeli),
// sx, sy, sz (razmera dela oko pivota, podrazumevano 1: munja koja izbija, jezik koji se izduzuje, sakriven deo = 0) }].
// Izmedju kljuceva je kosinusna interpolacija (meko ubrzanje i usporenje), a petlja se zatvara od poslednjeg
// kljuca ka prvom, pa nema trzaja na kraju ciklusa.
const CH = ['rx', 'ry', 'rz', 'x', 'y', 'z', 'sx', 'sy', 'sz'];
const DEF = { rx: 0, ry: 0, rz: 0, x: 0, y: 0, z: 0, sx: 1, sy: 1, sz: 1 };
const ZERO = Object.freeze({ ...DEF });
// Kljuc sa svim kanalima (nezadati = podrazumevani), da render nikad ne dobije undefined.
const full = o => ({ ...DEF, ...o });
const ease = k => (1 - Math.cos(Math.PI * k)) / 2;

function sample(keys, u, loop) {
  if (!keys.length) return ZERO;
  if (keys.length === 1) return full(keys[0][1]);
  const i = keys.findIndex(k => k[0] > u);
  let a, b, ta, tb;
  if (i === -1) {
    // posle poslednjeg kljuca: ka prvom (petlja) ili ostani na poslednjem
    if (!loop) return full(keys.at(-1)[1]);
    [ta, a] = keys.at(-1);
    [tb, b] = keys[0];
    tb += 1;
  } else if (i === 0) {
    if (!loop) return full(keys[0][1]);
    [ta, a] = keys.at(-1);
    ta -= 1;
    [tb, b] = keys[0];
  } else {
    [ta, a] = keys[i - 1];
    [tb, b] = keys[i];
  }
  const k = tb > ta ? ease((u - ta) / (tb - ta)) : 0;
  const out = {};
  for (const c of CH) out[c] = (a[c] ?? DEF[c]) + ((b[c] ?? DEF[c]) - (a[c] ?? DEF[c])) * k;
  return out;
}

// Vraca { delo: { rx, ry, rz, x, y, z } } za animaciju u trenutku `time` (s). Nepoznata animacija = mirovanje.
export function evalPose(md, animName, time) {
  const a = md.anims[animName] ?? md.anims.idle;
  const pose = {};
  if (!a) return pose;
  let u = time / a.dur;
  u = a.loop ? u - Math.floor(u) : Math.max(0, Math.min(1, u));
  for (const [part, keys] of Object.entries(a.keys)) pose[part] = sample(keys, u, a.loop);
  return pose;
}

// Da li je udarac animacije napada prosao (za sinhronizaciju stete sa zamahom).
export const animDone = (md, animName, time) => {
  const a = md.anims[animName];
  return !a || (!a.loop && time >= a.dur);
};
