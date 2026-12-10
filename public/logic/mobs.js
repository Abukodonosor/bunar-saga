// Cudovista: tipovi i kretanje. CISTO.
// Zemaljsko ide od centra do centra polja: `at` je polje sa kog je krenulo, `to` polje ka kom ide, `t` koliko je
// preslo (0-1). `to` se bira tek kad stigne u `at`, iz flow field-a koji vazi U TOM TRENUTKU; zato promena lavirinta
// nikad ne vuce cudoviste kroz kulu (a gradnja na `at` i `to` je zabranjena, vidi grid.canPlace).
// Leteca cudovista lete pravom linijom od kapije do centra bunara i ignorisu lavirint.
import { WELL, xy } from './grid.js';

// hp: zivot, speed: polja u sekundi, dirt: koliko prljaju bunar, reward: zelje, size: velicina za crtanje
export const MOB_TYPES = {
  mud: { id: 'mud', name: 'Blatnjak', hp: 30, speed: 1.2, dirt: 5, reward: 2, size: 0.55, fly: false },
  quick: { id: 'quick', name: 'Brzac', hp: 18, speed: 2.2, dirt: 4, reward: 2, size: 0.4, fly: false },
  armor: { id: 'armor', name: 'Oklopnik', hp: 130, speed: 0.7, dirt: 15, reward: 6, size: 0.75, fly: false },
  soot: { id: 'soot', name: 'Cadjavko', hp: 24, speed: 1.5, dirt: 6, reward: 3, size: 0.5, fly: true },
  // bosovi (poslednji talas zone); sposobnosti su u bosses.js
  queen: {
    id: 'queen',
    name: 'Kraljica Zabokrecina',
    hp: 900,
    speed: 0.45,
    dirt: 40,
    reward: 40,
    size: 1.3,
    fly: false,
    boss: true,
  },
  stump: {
    id: 'stump',
    name: 'Stari Panj',
    hp: 1100,
    speed: 0.4,
    dirt: 40,
    reward: 40,
    size: 1.3,
    fly: false,
    boss: true,
  },
  eagle: {
    id: 'eagle',
    name: 'Gromoorao',
    hp: 700,
    speed: 0.8,
    dirt: 40,
    reward: 40,
    size: 1.2,
    fly: true,
    boss: true,
  },
};

const center = (g, i) => {
  const { x, y } = xy(g, i);
  return { x: x + 0.5, z: y + 0.5 };
};

// Novo cudoviste na kapiji (indeks polja). `well` je centar bunara u svetu ({x, z}), treba letacima.
export function spawnMob(g, typeId, gate, { id = 0, hpMul = 1, well } = {}) {
  const type = MOB_TYPES[typeId];
  if (!type) throw new Error(`Nepoznato cudoviste: ${typeId}`);
  const hp = Math.round(type.hp * hpMul),
    c = center(g, gate);
  return {
    id,
    type: typeId,
    fly: type.fly,
    boss: !!type.boss,
    hp,
    maxHp: hp,
    at: gate,
    to: -1,
    t: 0,
    x: c.x,
    z: c.z,
    goal: type.fly ? { ...well } : null,
    slowUntil: 0,
    slowFactor: 1,
    shieldUntil: 0,
  };
}

// Sva steta ide ovuda: Gromoorao pod olujom (shieldUntil) ne prima stetu. Vraca stvarnu stetu.
export function hurt(mob, dmg, now) {
  if (now < mob.shieldUntil || mob.hp <= 0) return 0;
  mob.hp -= dmg;
  return dmg;
}

// Omamljenost (Medina rika) je odvojena od usporavanja: inace bi led stalno produzavao faktor 0 (vecno stajanje).
export const speedOf = (mob, now) =>
  now < (mob.stunUntil ?? 0) ? 0 : MOB_TYPES[mob.type].speed * (now < mob.slowUntil ? mob.slowFactor : 1);
export function stun(mob, until) {
  mob.stunUntil = Math.max(mob.stunUntil ?? 0, until);
}

// Usporavanje: dok traje, jace usporavanje pobedjuje i trajanje se produzava; posle isteka krece iz pocetka.
export function slow(mob, factor, until, now) {
  const active = now < mob.slowUntil;
  mob.slowFactor = active ? Math.min(mob.slowFactor, factor) : factor;
  mob.slowUntil = active ? Math.max(mob.slowUntil, until) : until;
}

// Jedan korak. Vraca true kad je cudoviste stiglo do bunara.
export function stepMob(g, field, mob, dt, now) {
  let move = speedOf(mob, now) * dt;
  if (mob.fly) {
    const dx = mob.goal.x - mob.x,
      dz = mob.goal.z - mob.z,
      d = Math.hypot(dx, dz);
    if (d <= move || d < 0.6) return true;
    mob.x += (dx / d) * move;
    mob.z += (dz / d) * move;
    return false;
  }
  while (move > 0) {
    if (g.cells[mob.at] === WELL) return true;
    if (mob.to < 0) {
      mob.to = field.next[mob.at];
      mob.t = 0;
      if (mob.to < 0) return false; // nema puta (ne bi smelo da se desi): stoji
    }
    const step = Math.min(move, 1 - mob.t);
    mob.t += step;
    move -= step;
    if (mob.t >= 1 - 1e-9) {
      mob.at = mob.to;
      mob.to = -1;
      mob.t = 0;
    }
  }
  const a = center(g, mob.at);
  if (mob.to >= 0) {
    const b = center(g, mob.to);
    mob.x = a.x + (b.x - a.x) * mob.t;
    mob.z = a.z + (b.z - a.z) * mob.t;
  } else ((mob.x = a.x), (mob.z = a.z));
  return g.cells[mob.at] === WELL;
}

// Polja koja zemaljska cudovista drze (ne sme se graditi na njima, i moraju da ostanu povezana sa bunarom).
export function occupiedCells(mobs) {
  const out = new Set();
  for (const m of mobs)
    if (!m.fly) {
      out.add(m.at);
      if (m.to >= 0) out.add(m.to);
    }
  return [...out];
}

// Koliko je jos ostalo do bunara (manje = opasnije). Kule gadjaju onog sa najmanjom vrednoscu.
export function remaining(mob, field) {
  if (mob.fly) return Math.hypot(mob.goal.x - mob.x, mob.goal.z - mob.z);
  if (mob.to >= 0) return Math.max(0, field.dist[mob.to]) + (1 - mob.t);
  return Math.max(0, field.dist[mob.at]);
}
