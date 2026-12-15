// Parry, izmicanje i kombo (docs/KOMBO.md). Jedno kontekstno dugme (komanda `guard`): melee junak blizu napadaca
// parira, ostali izmicu, a pun brojac daje zavrsni udarac. Vazi SAMO za najavljene udarce (efekat `delay`
// neprijatelja: bosovi i tezak udarac elitnih). Sve brojke su u modu (`mode.kombo`); bez njih je sve iskljuceno.
// Deterministicko: nema slucajnosti, vreme je vreme igre (s.t, dt).
import { emit, damage, dist2, addStatus } from './units.js';
import { run, runEffects } from './effects.js';
import { nearest } from './hash.js';
import { blockByWalls } from './walls.js';

const fail = reason => ({ ok: false, reason });
const SEE = 1.5; // s igre: najavljen udarac koji pada za ovoliko ili manje pali dugme na telefonu (pretnja)
const round1 = v => Math.round(v * 10) / 10;

// Podesavanja kombo-a za partiju ili null. `on` je JEDINI prekidac (pravilo partije, createSiege({ kombo })); mod
// bez `kombo` podataka (TD) ga nema ni kad je ukljucen. Iskljuceno = igra je ista kao bez ove mogucnosti.
export function komboCfg(mode, on = false) {
  return on && mode?.kombo ? mode.kombo : null;
}

// Vrsta zavrsnog udarca: polje `kombo` junaka, inace po ulozi iz moda, inace `area`.
export function finisherOf(cfg, def) {
  const k = def?.kombo ?? cfg?.roles?.[def?.role];
  return cfg?.finishers?.[k] ? k : 'area';
}

export function initKombo(s, h) {
  const cfg = s.kombo;
  h.kombo = cfg ? { n: 0, cd: 0, idle: 0, decayT: 0, guard: null, hit: null, ok: 0, last: '', fin: null } : null;
  if (h.kombo) h.kombo.fin = finisherOf(cfg, h.def);
}

function gain(s, h, n) {
  const k = h.kombo;
  k.n = Math.min(s.kombo.max, k.n + n);
  k.idle = 0;
  k.decayT = 0;
}

// Osnovni napad koji je pogodio (melee zamah ili projektil): +hitGain.
export function komboHit(s, h) {
  if (h?.kombo && !h.dead) gain(s, h, s.kombo.hitGain ?? 1);
}

// Mnozilac snage magije: 1 + powerPerStack * brojac.
export const komboPower = (s, h) => (h?.kombo ? 1 + (s.kombo.powerPerStack ?? 0) * h.kombo.n : 1);

// --- najavljeni udarci ----------------------------------------------------------------------------------------

// Da li najavljen udarac (zona efekta delay) pokriva junaka: isti oblik kao upozorenje na tlu (tg).
export function covers(zn, u) {
  const tg = zn.tg,
    ur = u.r || 0.45,
    dx = u.x - zn.x,
    dz = u.z - zn.z;
  if (tg.shape === 'line') {
    const along = dx * tg.dx + dz * tg.dz,
      side = Math.abs(dx * tg.dz - dz * tg.dx);
    return along >= -0.5 && along <= tg.len + ur && side <= tg.w / 2 + ur;
  }
  const d = Math.hypot(dx, dz);
  if (d > zn.r + ur) return false;
  if (tg.shape === 'cone' && d > 0.6) {
    const l = Math.hypot(tg.dx, tg.dz) || 1;
    return (dx * tg.dx + dz * tg.dz) / (d * l) >= Math.cos(((tg.angle / 2) * Math.PI) / 180);
  }
  return true;
}

// Najavljeni udarci neprijatelja koji jos nisu pali, a pogadjaju junaka; najblizi padu prvi.
export function threats(s, h, within = Infinity) {
  const out = [];
  for (const zn of s.zones) {
    if (!zn.tg || zn.side !== 1 || zn.area !== h.area || zn.t <= 0 || zn.tickT > within) continue;
    if (covers(zn, h)) out.push(zn);
  }
  return out.sort((a, b) => a.tickT - b.tickT || a.id - b.id);
}

// Napadac najavljenog udarca, ako je ziv i u dometu parry-ja.
function attackerNear(s, h, src) {
  const c = s.kombo.parry;
  if (!src || src.dead || src.side === h.side || src.area !== h.area) return null;
  const r = (c.range ?? 2.5) + (src.r || 0) + (h.r || 0);
  return dist2(h, src) <= r * r ? src : null;
}

// Sta bi dugme sada uradilo: 'parry' | 'dodge' | 'fin'. Cisto (pogled i bot ga zovu bez posledica).
export function komboMode(s, h, list = threats(s, h)) {
  const k = h.kombo;
  if (!k) return null;
  if (!list.length && k.n >= s.kombo.max) return 'fin';
  if (h.cls !== 'melee') return 'dodge';
  if (!list.length) return 'parry';
  return attackerNear(s, h, list[0].ctx.caster) ? 'parry' : 'dodge';
}

// --- komanda --------------------------------------------------------------------------------------------------

export function guardCommand(s, h) {
  const cfg = s.kombo,
    k = h.kombo;
  if (!cfg || !k) return fail('off');
  if (h.dead) return fail('dead');
  if (h.stun) return fail('stunned');
  if (h.leap) return fail('airborne');
  if (k.cd > 0) return fail('cooldown');
  const all = threats(s, h),
    late = k.hit && s.t - k.hit.t <= (cfg.late ?? 0) + 1e-9 ? k.hit : null;
  const mode = late
    ? h.cls === 'melee' && attackerNear(s, h, s.byId.get(late.src))
      ? 'parry'
      : 'dodge'
    : komboMode(s, h, all);
  if (mode === 'fin') return finisher(s, h);
  k.cd = cfg.cd;
  const t = mode === 'dodge' ? (cfg.dodge.iframes ?? cfg.window) : cfg.window;
  k.guard = { mode, t, ok: false, zones: all.filter(z => z.tickT <= t + 1e-9).map(z => z.id) };
  if (mode === 'dodge') dash(s, h, all[0]);
  emit(s, { e: 'guard', id: h.id, mode, ok: false, x: round1(h.x), z: round1(h.z) });
  // tolerancija za kasnjenje mreze: pritisak je stigao malo posle udarca, a junak je ziv
  if (late) {
    k.hit = null;
    const back = Math.min(late.amt, h.maxHp - h.hp);
    if (back > 0) {
      h.hp += back;
      emit(s, { e: 'heal', id: h.id, x: h.x, z: h.z, n: Math.round(back) });
    }
    success(s, h, s.byId.get(late.src), true);
  }
  return { ok: true, mode };
}

// Izmicanje: kratak skok u smeru hodanja, inace od udarca, inace unazad. Zid i stena ga skracuju (kao hodanje).
function dash(s, h, zn) {
  if (h.root) return;
  const inp = h.input;
  let dx = inp.mx,
    dz = inp.my;
  if (Math.hypot(dx, dz) < 0.15 && zn) ((dx = h.x - zn.x), (dz = h.z - zn.z));
  if (Math.hypot(dx, dz) < 0.15) ((dx = -Math.cos(h.face)), (dz = -Math.sin(h.face)));
  const l = Math.hypot(dx, dz);
  dx /= l;
  dz /= l;
  const total = s.kombo.dodge.dist ?? 2.5;
  for (let d = 0; d < total - 1e-6; d += 0.25) {
    const st = Math.min(0.25, total - d),
      ox = h.x,
      oz = h.z,
      p = s.nav.move(h.x, h.z, dx * st, dz * st, h.r);
    h.x = p.x;
    h.z = p.z;
    blockByWalls(s, h, ox, oz);
  }
  h.face = Math.atan2(dz, dx);
  s.dirty = true;
}

// Uspesan parry ili izmicanje (jednom po pritisku): brojac, krace hladjenje, parry omamljuje i uzvraca.
function success(s, h, src, late = false) {
  const cfg = s.kombo,
    k = h.kombo,
    g = k.guard;
  if (!g || g.ok) return;
  g.ok = true;
  k.cd = Math.min(k.cd, cfg.cdOk ?? cfg.cd);
  gain(s, h, cfg.guardGain ?? 3);
  k.ok++;
  k.last = g.mode;
  let counter = 0;
  if (g.mode === 'parry') {
    const a = attackerNear(s, h, src);
    if (a) {
      addStatus(s, a, 'stun', cfg.parry.stun ?? 1.5, 0, h);
      counter = damage(s, h, a, h.dmg * (cfg.parry.counter ?? 2.5));
    }
  }
  emit(s, {
    e: 'guard',
    id: h.id,
    mode: g.mode,
    ok: true,
    late,
    counter: Math.round(counter),
    x: round1(h.x),
    z: round1(h.z),
  });
}

// Kuka iz effects.select: najavljen udarac bira mete; junak sa aktivnim prozorom se preskace (blokirano).
export function teleSkip(s, zn, u) {
  const k = u.kombo;
  if (!k?.guard || u.type !== 'hero') return false;
  success(s, u, zn?.ctx?.caster);
  return true;
}

// Kuka iz units.damage: junak je primio najavljen udarac bez prozora (pamti se za toleranciju kasnjenja).
export function teleTaken(s, zn, u, amt) {
  const k = u.kombo;
  if (!k || !(amt > 0)) return;
  const src = zn?.ctx?.caster?.id ?? 0;
  if (k.hit && k.hit.zone === zn?.id) k.hit.amt += amt;
  else k.hit = { t: s.t, amt, src, zone: zn?.id ?? 0 };
}

// Kuka iz effects.tickZones: udarac je pao. Junak koji je pritisnuo na vreme (prozor jos traje), a udarac ga vise
// ne pogadja (izmakao je), dobija uspeh.
export function teleDone(s, zn) {
  for (const h of s.heroes) {
    const g = h.kombo?.guard;
    if (g && !g.ok && g.zones.includes(zn.id) && !h.dead) success(s, h, zn.ctx?.caster);
  }
}

// --- zavrsni udarac -------------------------------------------------------------------------------------------

function finisher(s, h) {
  const cfg = s.kombo,
    k = h.kombo,
    kind = k.fin,
    effects = cfg.finishers[kind] || [];
  const t = nearest(s.hash[1], h.x, h.z, cfg.finisherRange ?? 8, null);
  let dir = { x: Math.cos(h.face), z: Math.sin(h.face) };
  if (t) {
    const l = Math.hypot(t.x - h.x, t.z - h.z);
    if (l > 1e-3) dir = { x: (t.x - h.x) / l, z: (t.z - h.z) / l };
  }
  k.n = 0;
  k.idle = 0;
  k.decayT = 0;
  k.cd = cfg.cd;
  k.ok++;
  k.last = 'fin';
  emit(s, { e: 'finisher', id: h.id, kind, x: round1(h.x), z: round1(h.z) });
  const origin = { x: h.x, z: h.z };
  runEffects(
    s,
    {
      caster: h,
      side: h.side,
      level: h.level,
      power: h.power || 1,
      mult: 1,
      rmult: 1,
      tags: ['kombo'],
      ability: `kombo-${kind}`,
      origin,
      point: t ? { x: t.x, z: t.z } : origin,
      dir,
      target: t,
      area: h.area,
    },
    effects,
  );
  return { ok: true, mode: 'fin', kind };
}

// --- tik ------------------------------------------------------------------------------------------------------

export function tickKombo(s, h, dt) {
  const k = h.kombo;
  if (!k) return;
  if (k.cd > 0) k.cd = Math.max(0, k.cd - dt);
  if (h.dead) {
    k.n = 0;
    k.guard = null;
    k.hit = null;
    return;
  }
  if (k.guard && (k.guard.t -= dt) <= 1e-9) k.guard = null;
  if (k.hit && s.t - k.hit.t > (s.kombo.late ?? 0) + 1e-9) k.hit = null;
  if (k.n > 0 && (k.idle += dt) > s.kombo.decayAfter) {
    k.decayT += dt;
    const every = s.kombo.decayEvery;
    while (k.decayT >= every - 1e-9 && k.n > 0) {
      k.decayT -= every;
      k.n--;
    }
  }
}

// --- tezak udarac elitnih -------------------------------------------------------------------------------------

// Elitno cudoviste (i super-creep) svaki `every`-ti napad na junaka pretvara u najavljen tezak udarac: stoji (`hold`),
// krug upozorenja oko mete, pa `mult` puta jaca steta. Vraca true kad je napad zamenjen.
export function heavyStrike(s, e, t) {
  const H = s.kombo?.heavy;
  if (!H || !e.elite || e.boss || t.type !== 'hero') return false;
  e.heavyN = (e.heavyN || 0) + 1;
  if (e.heavyN % (H.every ?? 4) !== 0) return false;
  e.atkT = e.atkCd;
  const l = Math.hypot(t.x - e.x, t.z - e.z) || 1;
  const dir = { x: (t.x - e.x) / l, z: (t.z - e.z) / l };
  e.face = Math.atan2(dir.z, dir.x);
  const origin = { x: e.x, z: e.z };
  run(
    s,
    {
      caster: e,
      side: e.side,
      level: 1,
      power: 1,
      mult: 1,
      rmult: 1,
      tags: [],
      ability: 'tezak-udarac',
      origin,
      point: { x: t.x, z: t.z },
      dir,
      target: t,
      area: e.area,
    },
    {
      type: 'delay',
      t: H.t ?? 0.8,
      hold: true,
      radius: H.radius ?? 1.3,
      effects: [{ type: 'damage', atk: H.mult ?? 1.6 }],
    },
  );
  return true;
}

// --- pogled i bot ---------------------------------------------------------------------------------------------

// Za pogled telefona (vremena u sekundama igre; view.js ih pretvara u prave).
export function komboView(s, h) {
  const k = h.kombo;
  if (!k) return null;
  const list = threats(s, h);
  return {
    mode: komboMode(s, h, list),
    n: k.n,
    max: s.kombo.max,
    cd: k.cd,
    cdMax: s.kombo.cd,
    threat: list.some(z => z.tickT <= SEE),
    fin: k.fin,
    ok: k.ok,
    last: k.last,
  };
}

// Bot: pritisne kad najavljen udarac koji ga pogadja pada unutar prozora, ili za zavrsni kad je brojac pun i
// neprijatelj blizu. Bot misli svakih 0,2 s igre, a prozor je duzi, pa udarac ne promakne izmedju dva razmisljanja.
export function botWantsGuard(s, h) {
  const k = h.kombo;
  if (!k || h.dead || k.cd > 0 || h.stun) return false;
  const cfg = s.kombo,
    list = threats(s, h);
  if (list.length) {
    const w = komboMode(s, h, list) === 'dodge' ? (cfg.dodge.iframes ?? cfg.window) : cfg.window;
    return list[0].tickT <= w - 1 / 30;
  }
  return k.n >= cfg.max && !!nearest(s.hash[1], h.x, h.z, 5, null);
}
