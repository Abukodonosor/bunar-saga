// Kule: tipovi, ciljanje, projektili, usporavanje. CISTO.
// Kula gadja "prvo" cudoviste: ono kome je najmanje ostalo do bunara (mobs.remaining). Domet se meri od centra kule
// do cudovista. Projektil prati metu; ako meta nestane, pada na poslednje poznato mesto (kamen i tad ima splash).
import { remaining, slow, hurt } from './mobs.js';

// range/splash u poljima, cooldown u sekundama, slow = faktor brzine, slowTime u sekundama
export const TOWER_TYPES = {
  sling: { id: 'sling', name: 'Pracka', cost: 10, range: 3, cooldown: 0.55, dmg: 8, ground: true, air: true, shot: 12 },
  catapult: {
    id: 'catapult',
    name: 'Kamenomet',
    cost: 25,
    range: 3.5,
    cooldown: 1.9,
    dmg: 24,
    splash: 1.2,
    ground: true,
    air: false,
    shot: 6,
  },
  frost: {
    id: 'frost',
    name: 'Ledeni izvor',
    cost: 20,
    range: 2.5,
    cooldown: 1.2,
    dmg: 4,
    slow: 0.5,
    slowTime: 1.6,
    ground: true,
    air: true,
    pulse: true,
  },
};
export const TOWER_IDS = Object.keys(TOWER_TYPES);

export const createTower = (typeId, x, y, id = 0) => ({ id, type: typeId, x, y, cd: 0, aim: 0, fired: 0 });

const canHit = (type, mob) => (mob.fly ? type.air : type.ground);
const inRange = (t, type, mob) => Math.hypot(mob.x - (t.x + 0.5), mob.z - (t.y + 0.5)) <= type.range;

export function pickTarget(tower, mobs, field) {
  const type = TOWER_TYPES[tower.type];
  let best = null,
    bestR = Infinity;
  for (const m of mobs) {
    if (m.hp <= 0 || !canHit(type, m) || !inRange(tower, type, m)) continue;
    const r = remaining(m, field);
    if (r < bestR || (r === bestR && m.id < best.id)) ((best = m), (bestR = r));
  }
  return best;
}

// Jedan korak svih kula: puca, pravi projektile, ledeni izvor odmah pogadja sve u dometu.
// Vraca dogadjaje za render ({ e: 'shot' | 'pulse', ... }).
export function updateTowers(state, dt) {
  const { towers, mobs, field, shots, time } = state,
    events = [];
  for (const t of towers) {
    t.cd = Math.max(0, t.cd - dt);
    if (t.cd > 0 || time < (t.rootedUntil ?? 0)) continue; // ukorenjena kula (Stari Panj) ne puca
    const type = TOWER_TYPES[t.type];
    if (type.pulse) {
      const hit = mobs.filter(m => m.hp > 0 && canHit(type, m) && inRange(t, type, m));
      if (!hit.length) continue;
      for (const m of hit) {
        hurt(m, type.dmg, time);
        slow(m, type.slow, time + type.slowTime, time);
      }
      t.cd = type.cooldown;
      t.fired = time;
      events.push({ e: 'pulse', tower: t.id, x: t.x + 0.5, z: t.y + 0.5, r: type.range });
      continue;
    }
    const target = pickTarget(t, mobs, field);
    if (!target) continue;
    t.cd = type.cooldown;
    t.fired = time;
    t.aim = Math.atan2(target.x - (t.x + 0.5), target.z - (t.y + 0.5));
    shots.push({
      id: state.nextId++,
      kind: t.type,
      x: t.x + 0.5,
      z: t.y + 0.5,
      h: 0,
      target: target.id,
      tx: target.x,
      tz: target.z,
      dmg: type.dmg,
      splash: type.splash ?? 0,
      speed: type.shot,
      dist0: Math.hypot(target.x - t.x - 0.5, target.z - t.y - 0.5),
    });
    events.push({ e: 'shot', tower: t.id, kind: t.type });
  }
  return events;
}

// Projektili: lete ka meti (prate je), na dolasku stete jednoj meti ili svima u krugu (samo zemlja za kamen).
export function updateShots(state, dt) {
  const { shots, mobs, time = 0 } = state,
    events = [],
    byId = new Map(mobs.map(m => [m.id, m]));
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i],
      target = byId.get(s.target);
    if (target && target.hp > 0) ((s.tx = target.x), (s.tz = target.z));
    const dx = s.tx - s.x,
      dz = s.tz - s.z,
      d = Math.hypot(dx, dz),
      move = s.speed * dt;
    if (d > move) {
      s.x += (dx / d) * move;
      s.z += (dz / d) * move;
      const p = Math.min(1, 1 - d / Math.max(0.01, s.dist0));
      s.h = Math.sin(p * Math.PI) * (s.splash ? 1.6 : 0.3);
      continue;
    }
    shots.splice(i, 1);
    if (s.splash) {
      for (const m of mobs)
        if (m.hp > 0 && !m.fly && Math.hypot(m.x - s.tx, m.z - s.tz) <= s.splash) hurt(m, s.dmg, time);
      events.push({ e: 'boom', x: s.tx, z: s.tz, r: s.splash });
    } else if (target && target.hp > 0) {
      hurt(target, s.dmg, time);
      events.push({ e: 'hit', x: s.tx, z: s.tz });
    }
  }
  return events;
}
