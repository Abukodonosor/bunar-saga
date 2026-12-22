// Dogadjaji simulacije -> vizuelni efekti, svetla, bljesak, drmanje i zvuk (vlasnik: borbeni osecaj).
// Izgled magija je PODATAK (content/vfx/<junak>.js, opsti izgled po oznaci u content/vfx/index.js); ovde je samo
// "masina" koja izvodi korake (munja, talas, pukotine, cestice, svetlo...). Natpise radi HUD (hud.js).
// Vreme je vreme simulacije (s.t): pauza zamrzne efekte. Budzeti (cestice, svetla, brojevi, iskre po frejmu) su
// fiksni, bez rasta i bez alokacije po frejmu u vrucim petljama, pa 300+ cudovista ostaje glatko.
// Manje efekata: localStorage 'tda.fx' = 'low' (ili taster F): bez bljeska i drmanja, manje cestica.
import { MECH_LOOK } from '../logic/boss-alerts.js';
import { createParticles, emit, updateParticles, drawParticles } from '../render/particles.js';
import { hex, MAX_LIGHTS } from '../render/common.js';
import { GLYPH_RECTS, GLYPH_W, GLYPH_H } from '../render/sprites.js';
import {
  HERO_VFX,
  STYLES,
  PROJECTILES,
  missileDefault,
  wallDefault,
  PROJECTILE_DEFAULT,
  zoneDefault,
  abilityGeom,
  genericSteps,
  styleOf,
  TRANSFORM_DEFAULT,
  LEVELUP,
} from '../content/vfx/index.js';
import { PLAYER_CHOICES } from '../render/choices.js';

export { abilityGeom };
const FX_KEY = 'tda.fx';
const TAU = Math.PI * 2;
const FLASH_GAP = 0.34; // najvise ~3 bljeska u sekundi, i u punom rezimu
const FLASH_MAX = 0.35;
const MAX_NUMBERS = 48;
const MAX_LIGHT_CAND = 48;

// Zajednicka memorija za crtanje jedinica (draw.js): kad je ko pogodjen (beli bljesak), kvalitet i zum.
export const feel = { hitT: new Map(), q: 1, zk: 1, low: false, knocks: [] };

// ---- boje: '#rrggbb' -> [r,g,b] jednom; niz boja -> nasumicna iz niza
const colorCache = new Map();
export function col(c) {
  if (Array.isArray(c) && typeof c[0] === 'number') return c;
  let v = colorCache.get(c);
  if (!v) colorCache.set(c, (v = typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? hex(c) : [1, 1, 1]));
  return v;
}
let seed = 12345;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const pick = c => (Array.isArray(c) && typeof c[0] !== 'number' ? col(c[(rnd() * c.length) | 0]) : col(c));
// sum sa semenom (isti cik-cak munje tokom 50 ms, pa novi)
let sseed = 1;
const sr = () => {
  sseed = (sseed * 1103515245 + 12345) & 0x7fffffff;
  return sseed / 0x7fffffff;
};
const num = v => (typeof v === 'number' ? v : (v?.base ?? 0));
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = k => 1 - (1 - k) * (1 - k) * (1 - k);
const WHITE = [1, 1, 1];

// Kvalitet iz localStorage (podrazumevano pun).
function readQuality() {
  if (!PLAYER_CHOICES.graphics) return 'high'; // izbor je sakriven: uvek pun prikaz
  try {
    return globalThis.localStorage?.getItem(FX_KEY) === 'low' ? 'low' : 'high';
  } catch {
    return 'high';
  }
}

export function createFx({ audio, content = null } = {}) {
  let quality = readQuality();
  const Q = { parts: 1, flash: true, shake: true, dim: 1 };
  const applyQuality = () => {
    const low = quality === 'low';
    Q.parts = low ? 0.4 : 1;
    Q.flash = !low;
    Q.shake = !low;
    Q.dim = low ? 0.4 : 1;
    feel.q = Q.parts;
    feel.low = low;
  };
  applyQuality();
  // taster F u lobiju: pun / smanjen prikaz (pamti se); u partiji je F torba
  globalThis.addEventListener?.('keydown', e => {
    if (!PLAYER_CHOICES.graphics || e.code !== 'KeyF' || e.repeat || e.target?.tagName === 'INPUT') return;
    if (globalThis.document?.getElementById('lobby')?.hidden) return;
    quality = quality === 'low' ? 'high' : 'low';
    try {
      globalThis.localStorage?.setItem(FX_KEY, quality);
    } catch {
      /* privatni rezim: samo za ovu sesiju */
    }
    applyQuality();
  });

  const pool = createParticles(2600);
  let prims = [],
    pending = [],
    s = null, // stanje partije iz poslednjeg poziva (za 'self' i visine tla)
    now = 0,
    last = null,
    hitBudget = 0,
    killBudget = 0,
    numBudget = 0,
    flashA = 0,
    flashT = -9,
    shakeReq = null,
    statsMs = 0;
  const flashC = [1, 1, 1, 0];
  let dims = [];
  const numbers = Array.from({ length: MAX_NUMBERS }, () => ({ live: false }));
  const zoneState = new WeakMap();
  const lastCast = new Map(); // id bacaca -> { ability, hero, t }
  const lpos = new Float32Array(MAX_LIGHT_CAND * 4),
    lcol = new Float32Array(MAX_LIGHT_CAND * 3),
    lint = new Float32Array(MAX_LIGHT_CAND),
    outPos = new Float32Array(MAX_LIGHTS * 4),
    outCol = new Float32Array(MAX_LIGHTS * 3);
  let nl = 0;

  const ground = (x, z) => (s?.nav ? s.nav.height(x, z) : 0);
  const reg = () => content ?? s?.content ?? null;

  // ---------------- svetla: kandidati u frejmu, na kraju najjacih 12 ide u shader
  function light(x, y, z, r, c, i) {
    if (!(i > 0.02) || !(r > 0)) return;
    let k = nl;
    if (nl >= MAX_LIGHT_CAND) {
      // pun: zameni najslabije ako je ovo jace
      let min = 0;
      for (let j = 1; j < nl; j++) if (lint[j] < lint[min]) min = j;
      if (lint[min] >= i) return;
      k = min;
    } else nl++;
    lpos[k * 4] = x;
    lpos[k * 4 + 1] = y;
    lpos[k * 4 + 2] = z;
    lpos[k * 4 + 3] = r;
    lcol[k * 3] = c[0] * i;
    lcol[k * 3 + 1] = c[1] * i;
    lcol[k * 3 + 2] = c[2] * i;
    lint[k] = i;
  }
  function flushLights(r) {
    const n = Math.min(MAX_LIGHTS, nl);
    // izbor najjacih (n je mali, pa obican izbor bez sortiranja niza)
    for (let o = 0; o < n; o++) {
      let best = o;
      for (let j = o + 1; j < nl; j++) if (lint[j] > lint[best]) best = j;
      if (best !== o) {
        let tmp;
        for (let q = 0; q < 4; q++)
          ((tmp = lpos[o * 4 + q]), (lpos[o * 4 + q] = lpos[best * 4 + q]), (lpos[best * 4 + q] = tmp));
        for (let q = 0; q < 3; q++)
          ((tmp = lcol[o * 3 + q]), (lcol[o * 3 + q] = lcol[best * 3 + q]), (lcol[best * 3 + q] = tmp));
        ((tmp = lint[o]), (lint[o] = lint[best]), (lint[best] = tmp));
      }
      for (let q = 0; q < 4; q++) outPos[o * 4 + q] = lpos[o * 4 + q];
      for (let q = 0; q < 3; q++) outCol[o * 3 + q] = lcol[o * 3 + q];
    }
    r.setLights?.(outPos, outCol, n);
    nl = 0;
  }

  // ---------------- cestice: jedan objekat se ponovo koristi (bez alokacije po cestici)
  const P = {};
  function particle(x, y, z, vx, vy, vz, o, c) {
    P.x = x;
    P.y = y;
    P.z = z;
    P.vx = vx;
    P.vy = vy;
    P.vz = vz;
    P.life = (o.life ?? 0.8) * (0.7 + rnd() * 0.6);
    const sz = (o.size ?? 0.1) * (0.7 + rnd() * 0.6);
    P.size = sz;
    P.size1 = o.size1 !== undefined ? o.size1 * (0.7 + rnd() * 0.6) : sz * 0.25;
    P.spin = (rnd() - 0.5) * 12;
    P.rot = rnd() * TAU;
    P.gravity = o.gravity ?? 0;
    P.drag = o.drag ?? 1;
    P.color = c;
    P.alpha = o.alpha ?? 1;
    P.mesh = o.mesh ?? 'box';
    P.glow = o.add ? 1 : (o.glow ?? 0.25);
    P.fade = o.alpha !== undefined || o.add ? true : false;
    P.floor = o.floor ?? ground(x, z) + 0.02;
    P.tilt = 0;
    P.add = !!o.add;
    P.stretch = o.stretch ?? 0;
    emit(pool, P);
  }
  // jacina budzeta: kad je bazen skoro pun, nove eksplozije su redje
  let liveParts = 0;
  const budget = () => Q.parts * (liveParts > pool.max * 0.8 ? 0.4 : 1);

  function burst(o, x, z, ctx, y0) {
    const n = Math.round((o.n ?? 12) * budget());
    const sp = o.speed ?? 3,
      up = o.up ?? 2;
    for (let i = 0; i < n; i++) {
      let px = x,
        pz = z;
      if (o.along && ctx) {
        const t = rnd();
        px = ctx.x + ctx.dx * ctx.len * t + (rnd() - 0.5) * (ctx.w || 0.6);
        pz = ctx.z + ctx.dz * ctx.len * t + (rnd() - 0.5) * (ctx.w || 0.6);
      } else if (o.spread) {
        const a = rnd() * TAU,
          d = Math.sqrt(rnd()) * o.spread;
        px += Math.cos(a) * d;
        pz += Math.sin(a) * d;
      }
      const a = rnd() * TAU,
        v = sp * (0.35 + 0.65 * rnd());
      let vx = Math.cos(a) * v,
        vz = Math.sin(a) * v;
      if (o.toCaster && ctx) {
        const dx = ctx.x - px,
          dz = ctx.z - pz,
          l = Math.hypot(dx, dz) || 1;
        vx = (dx / l) * o.toCaster;
        vz = (dz / l) * o.toCaster;
      }
      const gy = y0 ?? ground(px, pz);
      particle(px, gy + (o.y ?? 0.5) + rnd() * 0.3, pz, vx, up * (0.5 + rnd() * 0.7), vz, o, pick(o.color ?? WHITE));
    }
  }
  // cestice u krugu (zone, kisa): rain = padaju odozgo, inward/outward = brzina ka centru/od centra,
  // crawl = mravi koji gmizu po tlu, float = latice koje lebde
  const derived = new WeakMap();
  const variant = o => {
    let v = derived.get(o);
    if (!v) {
      v = o.rain ? { ...o, life: 0.4, stretch: 0.04, drag: 0 } : o.float ? { ...o, drag: 0.5 } : o;
      derived.set(o, v);
    }
    return v;
  };
  function emitIn(o, x, z, R, n) {
    const ov = variant(o);
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU,
        d = Math.sqrt(rnd()) * R,
        px = x + Math.cos(a) * d,
        pz = z + Math.sin(a) * d,
        g = ground(px, pz),
        c = pick(o.color ?? WHITE);
      if (o.rain) particle(px, g + 5 + rnd() * 2, pz, 0, -16, 0, ov, c);
      else if (o.inward || o.outward) {
        const v = (o.inward ? -o.inward : o.outward) * (0.6 + rnd() * 0.6);
        particle(px, g + (o.y ?? 0.4), pz, Math.cos(a) * v, o.up ?? 0.3, Math.sin(a) * v, o, c);
      } else if (o.float)
        particle(px, g + 0.2, pz, (rnd() - 0.5) * 0.6, (o.up ?? 1) * (0.5 + rnd()), (rnd() - 0.5) * 0.6, ov, c);
      else
        particle(px, g + (o.y ?? 0.3), pz, (rnd() - 0.5) * 1.2, (o.up ?? 1) * (0.5 + rnd()), (rnd() - 0.5) * 1.2, o, c);
    }
  }

  // ---------------- crtanje osnovnih oblika efekata
  let R = null; // renderer tekuceg frejma
  // svetla duz od tacke do tacke (munja, sečivo): kvadar okrenut ka drugoj tacki
  function seg(x0, y0, z0, x1, y1, z1, w, c, a) {
    const dx = x1 - x0,
      dy = y1 - y0,
      dz = z1 - z0,
      l = Math.hypot(dx, dy, dz);
    if (l < 1e-4) return;
    R.glow('box', x0, y0, z0, w, l, w, Math.atan2(dx, dz), c, a, Math.acos(Math.max(-1, Math.min(1, dy / l))), 0);
  }
  // cik-cak munja izmedju dve tacke; grane (br) se odvajaju nadole
  const ZX = new Float32Array(16),
    ZY = new Float32Array(16),
    ZZ = new Float32Array(16);
  function zig(x0, y0, z0, x1, y1, z1, n, jit, w, c, a, br, arch = 0) {
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        e = i === 0 || i === n ? 0 : 1;
      ZX[i] = x0 + (x1 - x0) * t + (sr() - 0.5) * 2 * jit * e;
      ZY[i] = y0 + (y1 - y0) * t + (sr() - 0.5) * jit * e + Math.sin(Math.PI * t) * arch;
      ZZ[i] = z0 + (z1 - z0) * t + (sr() - 0.5) * 2 * jit * e;
    }
    for (let i = 0; i < n; i++) {
      seg(ZX[i], ZY[i], ZZ[i], ZX[i + 1], ZY[i + 1], ZZ[i + 1], w * 2.6, c, a * 0.35);
      seg(ZX[i], ZY[i], ZZ[i], ZX[i + 1], ZY[i + 1], ZZ[i + 1], w, WHITE, a);
    }
    for (let b = 0; b < br; b++) {
      const i = 2 + ((sr() * (n - 4)) | 0);
      let bx = ZX[i],
        by = ZY[i],
        bz = ZZ[i];
      const ang = sr() * TAU,
        len = (Math.abs(y1 - y0) + Math.hypot(x1 - x0, z1 - z0)) / n;
      for (let k = 0; k < 3; k++) {
        const nx = bx + Math.cos(ang) * len * 0.6 + (sr() - 0.5) * jit,
          ny = by - len * 0.7,
          nz = bz + Math.sin(ang) * len * 0.6 + (sr() - 0.5) * jit;
        seg(bx, by, bz, nx, ny, nz, w * 0.6 * (1 - k * 0.25), c, a * 0.8);
        bx = nx;
        by = ny;
        bz = nz;
      }
    }
  }
  // zamah oruzja: tri koncentricna luka iza "glave" zamaha (export: draw.js ga koristi za osnovni napad)
  function slashArc(x, y, z, rad, th0, arc, k, c, a, w = 0.12) {
    const head = th0 - arc / 2 + arc * easeOut(Math.min(1, k * 1.25)),
      trail = Math.min(arc * 0.7, 2.2),
      M = 10,
      fade = a * (1 - k * k);
    if (fade <= 0.01) return;
    for (let ring = 0; ring < 3; ring++) {
      const rr = rad * (1 - ring * 0.12),
        ra = fade * (1 - ring * 0.3);
      for (let i = 0; i < M; i++) {
        const t0 = head - (trail * i) / M,
          t1 = head - (trail * (i + 1)) / M,
          f = 1 - i / M;
        seg(
          x + Math.cos(t0) * rr,
          y,
          z + Math.sin(t0) * rr,
          x + Math.cos(t1) * rr,
          y,
          z + Math.sin(t1) * rr,
          w * (0.4 + 0.6 * f) * feel.zk,
          ring ? c : WHITE,
          ra * f,
        );
      }
    }
  }

  // ---------------- koraci (data-driven): pravljenje i crtanje
  const DECAL_KIND = { disc: 0, ring: 1, line: 2, cone: 3, dash: 4, crack: 5, scorch: 0 };
  function where(at, ctx) {
    switch (at) {
      case 'self': {
        const u = s?.byId?.get(ctx.id);
        return u && !u.dead ? [u.x, u.z] : [ctx.x, ctx.z];
      }
      case 'caster':
        return [ctx.x, ctx.z];
      case 'target':
        return ctx.gx !== undefined ? [ctx.gx, ctx.gz] : [ctx.tx, ctx.tz];
      case 'end':
        return [ctx.x + ctx.dx * ctx.len, ctx.z + ctx.dz * ctx.len];
      case 'mid':
        return [ctx.x + (ctx.dx * ctx.len) / 2, ctx.z + (ctx.dz * ctx.len) / 2];
      default:
        return [ctx.tx, ctx.tz];
    }
  }
  const radiusOf = (st, ctx) => (typeof st.r === 'number' ? st.r : (ctx.r || 2) * (st.rk ?? 1));

  // Jedan korak magije (odmah ili posle `delay`).
  function step(st, ctx) {
    if (st.delay > 0) {
      pending.push({ at: now + st.delay, st, ctx });
      return;
    }
    const at = st.at ?? ctx.at,
      [x, z] = where(at, ctx),
      c = st.color ?? ctx.color,
      rad = radiusOf(st, ctx);
    const base = { fx: st.fx, t0: now, dur: st.dur ?? 0.5, x, z, y: ground(x, z), c, st, ctx, follow: at === 'self' };
    switch (st.fx) {
      case 'burst':
        burst({ ...st, color: st.color ?? [ctx.color, ctx.color2 ?? ctx.color] }, x, z, ctx);
        return;
      case 'sfx':
        if (st.name) audio?.sfx?.(st.name);
        return;
      case 'flash':
        requestFlash(st.a ?? 0.2, st.color ?? '#ffffff');
        return;
      case 'shake':
        requestShake(st.amp ?? 0.3, st.dur ?? 0.3);
        return;
      case 'dim':
        dims.push({ t0: now, dur: st.dur ?? 1, to: 1 - (1 - (st.to ?? 0.6)) * Q.dim });
        return;
      case 'shock':
        base.r = rad;
        if (st.dust)
          for (let i = 0, n = Math.round(22 * budget()); i < n; i++) {
            const a = (i / n) * TAU,
              v = (rad / base.dur) * 0.9;
            particle(x, base.y + 0.2, z, Math.cos(a) * v, 0.4, Math.sin(a) * v, DUST, pick(DUST.color));
          }
        break;
      case 'crack': {
        const n = st.n ?? 8;
        base.data = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) {
          base.data[i * 4] = (i / n) * TAU + (rnd() - 0.5) * 0.6;
          base.data[i * 4 + 1] = rad * (0.55 + 0.45 * rnd());
          base.data[i * 4 + 2] = (rnd() - 0.5) * 0.9; // pregib
          base.data[i * 4 + 3] = 0.06 + rnd() * 0.05;
        }
        break;
      }
      case 'spikes': {
        const n = Math.max(1, Math.round((st.n ?? 10) * (Q.parts < 1 ? 0.7 : 1)));
        base.data = new Float32Array(n * 6);
        for (let i = 0; i < n; i++) {
          let px, pz;
          if (st.line) {
            const t = (i / Math.max(1, n - 1) - 0.5) * 2 * rad;
            px = x - ctx.dz * t;
            pz = z + ctx.dx * t;
          } else {
            const a = st.ring ? (i / n) * TAU + rnd() * 0.2 : rnd() * TAU,
              d = st.ring
                ? rad * (0.9 + rnd() * 0.15)
                : rad * (st.fill ? Math.sqrt(rnd()) : 0.35 + 0.65 * Math.sqrt(rnd()));
            px = x + Math.cos(a) * d;
            pz = z + Math.sin(a) * d;
          }
          const o = i * 6;
          base.data[o] = px;
          base.data[o + 1] = pz;
          base.data[o + 2] = (st.h ?? 1) * (0.6 + 0.6 * rnd());
          base.data[o + 3] = Math.atan2(pz - z, px - x);
          base.data[o + 4] = rnd() * 0.12; // kasnjenje
          base.data[o + 5] = rnd();
        }
        base.gy = new Float32Array(n);
        for (let i = 0; i < n; i++) base.gy[i] = ground(base.data[i * 6], base.data[i * 6 + 1]);
        break;
      }
      case 'swirl': {
        const n = Math.max(1, Math.round((st.n ?? 12) * (Q.parts < 1 ? 0.5 : 1)));
        base.data = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) {
          base.data[i * 4] = rnd() * TAU;
          base.data[i * 4 + 1] = 0.35 + 0.65 * Math.sqrt(rnd());
          base.data[i * 4 + 2] = rnd();
          base.data[i * 4 + 3] = rnd();
        }
        base.r = rad;
        break;
      }
      case 'beam': {
        let L = ctx.len || ctx.range || 6,
          dx = ctx.dx,
          dz = ctx.dz;
        if (st.len === 'target' && ctx.gx !== undefined) {
          dx = ctx.gx - ctx.x;
          dz = ctx.gz - ctx.z;
          L = Math.hypot(dx, dz) || 1;
          dx /= L;
          dz /= L;
        } else if (typeof st.len === 'number') L = st.len;
        Object.assign(base, { x: ctx.x, z: ctx.z, y: ground(ctx.x, ctx.z), L, dx, dz, follow: false });
        break;
      }
      case 'lob':
        Object.assign(base, { x0: ctx.x, z0: ctx.z, x1: ctx.tx, z1: ctx.tz, follow: false });
        break;
      case 'arc': {
        const [fx0, fz0] = [ctx.x, ctx.z];
        Object.assign(base, { x0: fx0, z0: fz0, x1: x, z1: z, follow: false });
        break;
      }
      case 'emit':
        base.acc = 0;
        base.r = rad;
        break;
      default:
        base.r = rad;
    }
    base.seed = (rnd() * 1e6) | 0;
    prims.push(base);
  }
  const DUST = {
    mesh: 'ball',
    size: 0.35,
    size1: 0.8,
    life: 0.7,
    alpha: 0.55,
    drag: 2.2,
    color: ['#c9b08a', '#b8a080', '#d8c4a0'],
  };

  function run(steps, ctx) {
    for (const st of steps) step(st, ctx);
  }

  // Crtanje jednog aktivnog koraka; vraca false kad je gotov.
  function drawPrim(p, dt) {
    const age = now - p.t0,
      k = age / p.dur;
    if (k >= 1) return false;
    if (p.follow) {
      const u = s?.byId?.get(p.ctx.id);
      if (u && !u.dead) ((p.x = u.x), (p.z = u.z), (p.y = ground(u.x, u.z)));
    }
    const st = p.st,
      c = pick(p.c ?? WHITE),
      zk = feel.zk;
    switch (p.fx) {
      case 'bolt': {
        sseed = p.seed + Math.floor(age / 0.05) * 7919;
        const count = st.count ?? 1,
          h = st.h ?? 10,
          w = (st.w ?? 0.25) * (0.45 + 0.3 * zk),
          a = Math.pow(1 - k, 0.6) * (0.7 + 0.3 * sr());
        for (let i = 0; i < count; i++) {
          const ox = (sr() - 0.5) * 2 * (st.spread ?? 0),
            oz = (sr() - 0.5) * 2 * (st.spread ?? 0);
          const bx = p.x + ox,
            bz = p.z + oz,
            by = ground(bx, bz);
          zig(
            bx + (sr() - 0.5) * h * 0.3,
            by + h,
            bz + (sr() - 0.5) * h * 0.3,
            bx,
            by,
            bz,
            10,
            0.45,
            w,
            c,
            a,
            st.branches ?? 2,
          );
          // sjajna tacka udara na tlu
          R.glow('ball', bx, by - 0.1, bz, w * 6, w * 3, w * 6, 0, c, a * 0.8);
        }
        return true;
      }
      case 'arc': {
        sseed = p.seed + Math.floor(age / 0.05) * 7919;
        const y0 = ground(p.x0, p.z0) + 1.1,
          y1 = ground(p.x1, p.z1) + 0.7,
          n = Math.min(12, (3 + Math.hypot(p.x1 - p.x0, p.z1 - p.z0) / 0.8) | 0);
        zig(p.x0, y0, p.z0, p.x1, y1, p.z1, n, 0.3, (st.w ?? 0.1) * (0.6 + 0.4 * zk), c, Math.pow(1 - k, 0.5), 0, 0.4);
        return true;
      }
      case 'shock': {
        const rr = p.r * (0.12 + 0.88 * easeOut(k)),
          a = Math.pow(1 - k, 1.3),
          th = Math.min(0.7, Math.max(0.05, ((st.w ?? 0.3) * zk) / Math.max(0.1, rr)));
        R.decal(p.x, p.y + 0.08, p.z, rr, rr, 0, 1, th, c, a, true);
        R.decal(p.x, p.y + 0.07, p.z, rr * 1.04, rr * 1.04, 0, 1, th * 0.5, WHITE, a * 0.6, true);
        return true;
      }
      case 'decal': {
        const kind = DECAL_KIND[st.kind ?? 'disc'] ?? 0,
          fin = clamp01(age / 0.06),
          a = fin * (1 - clamp01((k - 0.55) / 0.45)) * (st.alpha ?? 0.8);
        if (st.kind === 'scorch') R.decal(p.x, p.y + 0.05, p.z, p.r, p.r, 0, 0, 0, col('#1c140e'), 0.55 * a, false);
        else if (st.kind === 'line') {
          const cx = p.ctx;
          R.decal(
            p.x,
            p.y + 0.07,
            p.z,
            (cx.w || 1) / 2,
            (cx.len || 1) / 2,
            Math.atan2(cx.dx, cx.dz),
            2,
            0.25,
            c,
            a,
            !!st.add,
          );
        } else if (st.kind === 'cone') {
          const ang = ((p.ctx.angle ?? 90) * Math.PI) / 360;
          R.decal(p.x, p.y + 0.07, p.z, p.r, p.r, Math.atan2(p.ctx.dx, p.ctx.dz), 3, ang, c, a, !!st.add);
        } else
          R.decal(
            p.x,
            p.y + 0.06,
            p.z,
            p.r,
            p.r,
            0,
            kind,
            kind === 4 ? age * 0.6 : kind === 1 ? 0.12 : 0,
            c,
            a,
            !!st.add,
          );
        return true;
      }
      case 'crack': {
        const grow = easeOut(clamp01(age / 0.15)),
          a = 1 - clamp01((k - 0.4) / 0.6),
          d = p.data,
          dark = !!st.dark,
          cc = dark ? c : c;
        for (let i = 0; i < d.length; i += 4) {
          const ang = d[i],
            L = d[i + 1] * grow,
            bend = d[i + 2],
            w = d[i + 3] * (dark ? 1.6 : 1) * zk;
          // dva dela sa pregibom: izgleda kao prava pukotina
          const mx = p.x + Math.cos(ang) * L * 0.5,
            mz = p.z + Math.sin(ang) * L * 0.5;
          R.decal(
            (p.x + mx) / 2,
            p.y + 0.09,
            (p.z + mz) / 2,
            w,
            L * 0.25,
            Math.atan2(Math.cos(ang), Math.sin(ang)),
            5,
            0,
            cc,
            a,
            !dark,
          );
          const a2 = ang + bend * 0.5,
            ex = mx + Math.cos(a2) * L * 0.5,
            ez = mz + Math.sin(a2) * L * 0.5;
          R.decal(
            (mx + ex) / 2,
            p.y + 0.09,
            (mz + ez) / 2,
            w * 0.7,
            L * 0.25,
            Math.atan2(Math.cos(a2), Math.sin(a2)),
            5,
            0,
            cc,
            a,
            !dark,
          );
        }
        if (!dark) R.decal(p.x, p.y + 0.08, p.z, p.r * 0.5, p.r * 0.5, 0, 0, 0, c, a * 0.35, true);
        return true;
      }
      case 'column': {
        const rr = (st.r ?? 1) * zk,
          h = (st.h ?? 6) * easeOut(clamp01(k * 4)),
          a = Math.pow(1 - k, 1.2);
        R.glow('cyl', p.x, p.y, p.z, rr * 2 * (1 + k * 0.4), h, rr * 2 * (1 + k * 0.4), age * 2, c, a * 0.45);
        R.glow('cyl', p.x, p.y, p.z, rr * 0.7, h * 1.1, rr * 0.7, 0, WHITE, a * 0.8);
        R.decal(p.x, p.y + 0.08, p.z, rr * 2.2, rr * 2.2, 0, 0, 0, c, a * 0.8, true);
        return true;
      }
      case 'halo': {
        const n = st.n ?? 2,
          h = st.h ?? 2;
        for (let i = 0; i < n; i++) {
          const e = clamp01(k * 1.2 - (i / n) * 0.5);
          if (e <= 0 || e >= 1) continue;
          const rr = (st.r ?? 1) * (1 - 0.35 * e) * zk;
          R.decal(p.x, p.y + 0.15 + h * easeOut(e), p.z, rr, rr, 0, 1, 0.22, c, (1 - e) * 0.95, true);
        }
        return true;
      }
      case 'spikes': {
        const d = p.data,
          mesh = st.mesh ?? 'cone',
          flower = !!st.flower;
        for (let i = 0, j = 0; i < d.length; i += 6, j++) {
          const t = age - d[i + 4];
          if (t <= 0) continue;
          const rise = clamp01(t / 0.13),
            pop = rise < 1 ? easeOut(rise) * 1.15 : 1,
            sink = 1 - clamp01((k - 0.75) / 0.25),
            g = Math.min(1, pop) * sink;
          if (g <= 0.01) continue;
          const H = d[i + 2],
            cc = pick(st.color ?? c),
            gy = p.gy[j];
          if (flower) {
            const sz = 0.35 * g * (st.size ?? 1);
            R.shape('box', d[i], gy, d[i + 1], 0.05, H * g, 0.05, 0, col('#4f8a2a'));
            R.shape('star', d[i], gy + H * g, d[i + 1], sz, sz * 0.5, sz, d[i + 5] * TAU, cc, 1, 0, 0, 0.45);
          } else if (mesh === 'box') {
            const sz = H * 0.7 * g * (st.size ?? 1);
            R.shape('box', d[i], gy - sz * 0.3, d[i + 1], sz, sz, sz, d[i + 5] * TAU, cc, 1, d[i + 5] * 0.6, 0.3);
          } else {
            const base = (st.size ?? 1) * 0.32 * H;
            R.shape(mesh, d[i], gy - 0.1, d[i + 1], base, H * g + 0.1, base, d[i + 3], cc, 1, 0.25 + d[i + 5] * 0.3, 0);
          }
        }
        return true;
      }
      case 'swirl': {
        const d = p.data,
          spin = st.spin ?? 2,
          rise = st.rise ?? 1.5,
          sz0 = (st.size ?? 0.15) * (st.solid ? 1 : 0.8 + 0.2 * zk),
          a = 1 - clamp01((k - 0.7) / 0.3),
          y0 = p.y + (st.y ?? 0.5);
        for (let i = 0; i < d.length; i += 4) {
          const ang = d[i] + spin * age * (0.7 + 0.6 * d[i + 2]);
          let rr = p.r * d[i + 1];
          if (st.grow) rr *= 0.25 + Math.min(1, k * st.grow) * 0.75;
          if (st.shrink) rr *= 1 - k;
          const px = p.x + Math.cos(ang) * rr,
            pz = p.z + Math.sin(ang) * rr,
            py =
              (st.y && st.y > 3 ? y0 : Math.max(y0, ground(px, pz) + 0.1)) +
              rise * k * (0.4 + d[i + 3]) +
              Math.sin(age * 4 + d[i]) * 0.12,
            cc = pick(st.color ?? c),
            sz = sz0 * (0.7 + 0.6 * d[i + 3]);
          if (st.add) R.glow(st.mesh ?? 'oct', px, py, pz, sz, sz, sz, ang * 2, cc, a);
          else if (st.solid && st.y > 3)
            R.shape(st.mesh ?? 'ball', px, py, pz, sz * 1.3, sz * 0.6, sz, -ang, cc, (st.alpha ?? 0.6) * a + 0.02); // oblak
          else if (st.solid)
            R.shape(st.mesh ?? 'box', px, ground(px, pz) + 0.02, pz, sz, sz * 0.6, sz * 1.6, -ang, cc); // mrav po tlu
          else R.shape(st.mesh ?? 'star', px, py, pz, sz, sz * 0.45, sz, ang * 3, cc, 1, d[i + 2] * 2, 0, 0.45);
        }
        return true;
      }
      case 'beam': {
        const solid = !!st.solid,
          e = solid ? (k < 0.35 ? easeOut(k / 0.35) : k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1) : easeOut(clamp01(k / 0.12)),
          L = p.L * e,
          a = solid ? 1 : Math.pow(1 - k, 0.8),
          y = p.y + 0.8,
          rot = Math.atan2(p.dx, p.dz),
          w = (st.w ?? 0.4) * (solid ? 1 : 0.7 + 0.3 * zk);
        if (L < 0.05) return true;
        if (solid) {
          R.shape('box', p.x, y, p.z, w, L, w * 0.6, rot, c, 1, Math.PI / 2, 0, 0.15);
          const tip = st.tip ?? 0;
          if (tip) R.shape('ball', p.x + p.dx * L, y - tip / 2, p.z + p.dz * L, tip, tip, tip, 0, c, 1, 0, 0, 0.2);
        } else {
          R.glow('box', p.x, y, p.z, w * 2.2, L, w * 2.2, rot, c, a * 0.35, Math.PI / 2, 0);
          R.glow('box', p.x, y, p.z, w, L, w, rot, WHITE, a * 0.8, Math.PI / 2, 0);
          R.decal(
            p.x + (p.dx * L) / 2,
            p.y + 0.07,
            p.z + (p.dz * L) / 2,
            w * 1.6,
            L / 2,
            rot,
            2,
            0.5,
            c,
            a * 0.6,
            true,
          );
        }
        return true;
      }
      case 'slash': {
        const arc = ((st.arc ?? 140) * Math.PI) / 180,
          th0 = Math.atan2(p.ctx.dz, p.ctx.dx),
          turns = st.turns ?? 1,
          rr = p.r;
        slashArc(p.x, p.y + (st.h ?? 0.8), p.z, rr, th0, arc * turns, k, c, 1, 0.16);
        return true;
      }
      case 'dome': {
        const rr = (st.r ?? 1.3) * easeOut(clamp01(k * 5)),
          a = 1 - clamp01((k - 0.5) / 0.5);
        R.shape('ball', p.x, p.y - rr * 0.25, p.z, rr * 2, rr * 2, rr * 2, age, c, 0.22 * a + 0.02, 0, 0, 0.7);
        R.decal(p.x, p.y + 0.07, p.z, rr, rr, 0, 1, 0.15, c, a, true);
        return true;
      }
      case 'lob': {
        const e = clamp01(k),
          x = p.x0 + (p.x1 - p.x0) * e,
          z = p.z0 + (p.z1 - p.z0) * e,
          y = ground(x, z) + 0.8 + (st.h ?? 2) * 4 * e * (1 - e),
          sz = (st.size ?? 0.3) * zk;
        R.shape(st.mesh ?? 'ball', x, y - sz / 2, z, sz, sz, sz, age * 9, c, 1, age * 5, 0, 0.5);
        if (rnd() < 0.8)
          particle(x, y, z, 0, 0.3, 0, { mesh: 'ball', size: 0.18, size1: 0.4, life: 0.4, alpha: 0.6 }, c);
        return true;
      }
      case 'light': {
        const env = clamp01(age / 0.04) * Math.pow(1 - k, 1.4),
          fl = st.flicker ?? 0;
        const f = fl ? 1 - fl + fl * (0.5 + 0.5 * Math.sin(age * 47 + p.seed) * Math.sin(age * 23 + p.seed * 0.3)) : 1;
        light(p.x, p.y + (st.y ?? 1.5), p.z, (st.r ?? 6) * (0.8 + 0.2 * zk), c, (st.i ?? 2) * env * f * 0.6);
        return true;
      }
      case 'emit': {
        p.acc += (st.rate ?? 20) * dt * Q.parts;
        const n = p.acc | 0;
        p.acc -= n;
        if (n) emitIn(st, p.x, p.z, p.r, n);
        return true;
      }
    }
    return false;
  }

  // ---------------- bljesak, zatamnjenje, drmanje
  function requestFlash(a, color) {
    if (!Q.flash) return;
    if (now - flashT < FLASH_GAP) {
      // u razmaku: samo pojacaj tekuci, ne pravi novi treptaj
      flashA = Math.max(flashA, Math.min(FLASH_MAX, a) * 0.5);
      return;
    }
    flashT = now;
    flashA = Math.max(flashA, Math.min(FLASH_MAX, a));
    const c = col(color);
    flashC[0] = c[0];
    flashC[1] = c[1];
    flashC[2] = c[2];
  }
  function requestShake(amp, dur) {
    if (!Q.shake) return;
    if (!shakeReq) shakeReq = { amp, dur };
    else ((shakeReq.amp = Math.max(shakeReq.amp, amp)), (shakeReq.dur = Math.max(shakeReq.dur, dur)));
  }
  function exposure() {
    let e = 1;
    for (let i = dims.length - 1; i >= 0; i--) {
      const d = dims[i],
        t = (now - d.t0) / d.dur;
      if (t >= 1 || t < -0.1) {
        dims.splice(i, 1);
        continue;
      }
      const down = clamp01((now - d.t0) / 0.15),
        up = clamp01((t - 0.55) / 0.45);
      e = Math.min(e, 1 - (1 - d.to) * down * (1 - up));
    }
    return e;
  }

  // ---------------- izgled po vrsti (zone, udari, prizvani): od podataka junaka ili opsti
  let index = null;
  function buildIndex() {
    index = {
      zone: new Map(),
      boom: new Map(),
      summon: new Map(),
      ab: new Map(),
      missile: new Map(),
      wall: new Map(),
      lag: new Map(), // id magije -> sekunde do udara (odlozen udar ili skok)
    };
    const heroes = reg()?.heroes ?? [];
    for (const h of heroes) {
      const spec = HERO_VFX[h.id];
      const scan = (ab, effects) => {
        for (const e of effects ?? []) {
          const kind = e.model || ab.id;
          if (e.type === 'missile' && !index.missile.has(kind))
            index.missile.set(kind, spec?.missiles?.[kind] ?? missileDefault(styleOf(ab)));
          if (e.type === 'wall' && !index.wall.has(kind))
            index.wall.set(kind, spec?.walls?.[kind] ?? wallDefault(styleOf(ab)));
          if (e.type === 'zone' || e.type === 'barrage' || e.type === 'aura' || e.type === 'delay') {
            if (!index.zone.has(kind)) index.zone.set(kind, spec?.zones?.[kind] ?? zoneDefault(styleOf(ab)));
            if (e.type === 'barrage' && !index.boom.has(kind))
              index.boom.set(kind, spec?.booms?.[kind] ?? boomDefault(ab));
          }
          if (e.type === 'summon' && e.unit?.model && !index.summon.has(e.unit.model))
            index.summon.set(e.unit.model, spec?.summons?.[e.unit.model] ?? null);
          scan(ab, e.effects);
        }
      };
      for (const ab of h.abilities ?? []) {
        index.ab.set(ab.id, { hero: h, ab });
        // koraci magije se vide kad udar stvarno padne: posle odlozenog udara ili doskoka
        const first = (ab.effects ?? []).find(e => e.type === 'delay' || e.type === 'leap');
        if (first) index.lag.set(ab.id, first.type === 'delay' ? num(first.t ?? 0.6) : (first.air ?? 0.45));
        scan(ab, ab.effects);
        for (const up of Object.values(h.transform?.upgrades ?? {})) scan(ab, up.effects);
      }
    }
  }
  function boomDefault(ab) {
    const st = STYLES[styleOf(ab)];
    const out = [
      { fx: 'shock', r: 1.8, w: 0.3, dur: 0.35 },
      { fx: 'burst', n: 14, speed: 4, up: 3, size: 0.1, life: 0.5, gravity: 8, add: true },
      { fx: 'light', i: 3, r: 5, dur: 0.3 },
      { fx: 'sfx', name: 'boom' },
    ];
    if (st.bolt) out.unshift({ fx: 'bolt', w: 0.25, h: 11, branches: 1, dur: 0.25 });
    return out;
  }
  const abInfo = id => (index ??= (buildIndex(), index)).ab.get(id) ?? null;

  // ---------------- jedinice: boje ostataka po modelu (kocke u bojama palete)
  const bits = new Map();
  function bitsOf(kind) {
    let b = bits.get(kind);
    if (b) return b;
    const C = reg(),
      def = C?.unit?.(kind) ?? null,
      md = C?.model?.(def?.model ?? kind),
      pal = md?.palette
        ? Object.values(md.palette).filter(v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v))
        : [];
    b = pal.length ? pal.slice(0, 6).map(col) : [col('#7a4a8a'), col('#a8c49a')];
    bits.set(kind, b);
    return b;
  }

  // ---------------- brojevi stete
  function addNumber(u, n, kind, ev) {
    if (numBudget <= 0) return;
    // isti cilj u poslednjih 0.25 s: saberi (horde ne prave zid od brojeva)
    let free = null,
      oldest = null;
    for (const m of numbers) {
      if (m.live && m.id === u && m.kind === kind && now - m.t0 < 0.25) {
        m.n += n;
        m.t0 = now - 0.02;
        return;
      }
      if (!m.live) free ??= m;
      else if (!oldest || m.t0 < oldest.t0) oldest = m;
    }
    const m = free ?? oldest;
    numBudget--;
    m.live = true;
    m.id = u;
    m.n = n;
    m.kind = kind;
    m.t0 = now;
    m.x = ev.x + (rnd() - 0.5) * 0.5;
    m.z = ev.z + (rnd() - 0.5) * 0.3;
    m.y = ground(ev.x, ev.z) + (kind === 'hero' ? 2.2 : 1.6);
  }
  const NUM_STYLE = {
    dmg: { c: [1, 0.96, 0.85, 1], s: 0.42 },
    big: { c: [1, 0.72, 0.2, 1], s: 0.6 },
    combo: { c: [1, 0.45, 0.95, 1], s: 0.66 },
    crit: { c: [1, 0.85, 0.15, 1], s: 0.72 },
    hero: { c: [1, 0.32, 0.28, 1], s: 0.48 },
    heal: { c: [0.45, 1, 0.45, 1], s: 0.48 },
  };
  const DIG = new Int8Array(8),
    TINT = [1, 1, 1, 1];
  function drawNumbers(r, cam) {
    if (!cam?.right || !r.overlaySprite) return;
    const rx = cam.right[0],
      rz = cam.right[2],
      zk = feel.zk;
    for (const m of numbers) {
      if (!m.live) continue;
      const age = now - m.t0,
        life = m.kind === 'dmg' ? 0.85 : 1.15;
      if (age > life || age < -0.1) {
        m.live = false;
        continue;
      }
      const st = NUM_STYLE[m.kind] ?? NUM_STYLE.dmg,
        pop = age < 0.12 ? 1 + (1 - age / 0.12) * 0.6 : 1,
        h = st.s * Math.min(zk, 1.7) * pop,
        w = (h * GLYPH_W) / GLYPH_H,
        y = m.y + age * 1.3 * zk,
        a = 1 - clamp01((age - life * 0.6) / (life * 0.4));
      // cifre broja (bez pravljenja stringa)
      let v = Math.max(0, Math.round(m.n)),
        nd = 0;
      do {
        DIG[nd++] = v % 10;
        v = (v / 10) | 0;
      } while (v > 0 && nd < 7);
      const pre = m.kind === 'heal' ? '+' : m.kind === 'hero' ? '-' : '',
        post = m.kind === 'combo' || m.kind === 'crit' ? '!' : '',
        total = nd + (pre ? 1 : 0) + (post ? 1 : 0),
        step = w * 0.86;
      let i = 0;
      TINT[0] = st.c[0];
      TINT[1] = st.c[1];
      TINT[2] = st.c[2];
      TINT[3] = a;
      const put = rect => {
        const off = (i - (total - 1) / 2) * step;
        r.overlaySprite(m.x + rx * off, y, m.z + rz * off, w, h, rect, TINT);
        i++;
      };
      if (pre) put(GLYPH_RECTS[pre]);
      for (let d = nd - 1; d >= 0; d--) put(GLYPH_RECTS[DIG[d]]);
      if (post) put(GLYPH_RECTS[post]);
    }
  }

  // ---------------- projektili: sjajno jezgro, rep i iskre; svetlo za najblize
  function drawProjectiles(r) {
    let lights = 0;
    const zk = feel.zk;
    for (const p of s.projectiles ?? []) {
      if ((p.area ?? 'main') !== s.area) continue;
      const L = PROJECTILES[p.kind] ?? PROJECTILE_DEFAULT,
        c = col(L.color),
        core = col(L.core),
        y = ground(p.x, p.z) + 0.95,
        dl = Math.hypot(p.dx, p.dz),
        dx = dl > 0 ? p.dx / dl : 0,
        dz = dl > 0 ? p.dz / dl : 0,
        sz = L.size * (0.75 + 0.25 * zk) * (p.side === 0 ? 1.15 : 1);
      // rep: kockice sve manje i providnije iza projektila (pravac kretanja je poznat, bez istorije)
      for (let i = 1; i <= L.trail; i++) {
        const f = 1 - i / (L.trail + 1),
          wob = L.zig ? (Math.sin(now * 40 + i * 2.1 + p.id) * 0.06 * i) / L.trail : 0;
        r.glow(
          L.mesh,
          p.x - dx * i * 0.22 + dz * wob,
          y - sz * f * 0.5,
          p.z - dz * i * 0.22 - dx * wob,
          sz * f,
          sz * f,
          sz * f,
          now * 8 + i,
          c,
          0.55 * f,
        );
      }
      if (L.streak) {
        seg(p.x - dx * 0.5, y, p.z - dz * 0.5, p.x + dx * 0.15, y, p.z + dz * 0.15, sz * 0.5, core, 1);
      } else {
        r.glow(L.mesh, p.x, y - sz * 0.9, p.z, sz * 1.8, sz * 1.8, sz * 1.8, now * (L.spin ?? 6), c, 0.6);
        r.shape(L.mesh, p.x, y - sz / 2, p.z, sz, sz, sz, now * (L.spin ?? 6), core, 1, 0, 0, 1);
      }
      if (L.spark && rnd() < L.spark * 0.016 * Q.parts)
        particle(p.x, y, p.z, (rnd() - 0.5) * 2, rnd() * 1.5, (rnd() - 0.5) * 2, SPARK, c);
      if (L.light && lights < 6 && p.side === 0) {
        lights++;
        light(p.x, y + 0.3, p.z, 3.2, c, L.light);
      }
      // mrlja svetla na tlu: projektil se vidi i iz daleka
      r.decal(p.x, y - 0.88, p.z, 0.45 * zk, 0.45 * zk, 0, 0, 0, c, 0.5, true);
    }
  }
  const SPARK = { mesh: 'box', size: 0.06, life: 0.35, gravity: 6, add: true, stretch: 0.04 };

  // ---------------- zone: ivica koja se okrece, ispuna, cestice, svetlo, povremeni udari
  // projektil magije (skillshot): jezgro + rep + svetlo; `tether` = jezik/lanac od bacaca do vrha
  function drawMissile(r, z) {
    let look = index.missile.get(z.kind);
    if (!look) index.missile.set(z.kind, (look = missileDefault('physical')));
    const c = col(look.color),
      core = col(look.core ?? look.color),
      y = ground(z.x, z.z) + 0.95,
      sz = (look.size ?? 0.4) * (0.75 + 0.25 * feel.zk),
      dx = z.dx,
      dz = z.dz;
    if (look.tether) {
      const u = z.ctx?.caster;
      if (u && !u.dead) {
        const L = Math.hypot(z.x - u.x, z.z - u.z),
          y0 = ground(u.x, u.z) + 0.85;
        if (L > 0.05) {
          const rot = Math.atan2(z.x - u.x, z.z - u.z);
          r.shape('box', u.x, y0, u.z, sz * 0.55, L, sz * 0.35, rot, c, 1, Math.atan2(L, y - y0 + 1e-6), 0, 0.15);
        }
      }
      r.shape(look.mesh ?? 'ball', z.x, y - sz / 2, z.z, sz, sz, sz, 0, core, 1, 0, 0, 0.2);
      return;
    }
    for (let i = 1; i <= (look.trail ?? 8); i++) {
      const f = 1 - i / ((look.trail ?? 8) + 1),
        wob = look.zig ? Math.sin(now * 45 + i * 2.3 + z.id) * 0.1 * (i / 4) : 0;
      r.glow(
        look.mesh ?? 'oct',
        z.x - dx * i * 0.28 + dz * wob,
        y - sz * f * 0.5,
        z.z - dz * i * 0.28 - dx * wob,
        sz * f,
        sz * f,
        sz * f,
        now * 7 + i,
        c,
        0.6 * f,
      );
    }
    if (look.bolt) {
      sseed = z.id * 31 + Math.floor(now / 0.05);
      zig(z.x - dx * 2.2, y, z.z - dz * 2.2, z.x, y, z.z, 6, 0.22, 0.07 * feel.zk, c, 0.9, 0, 0);
    }
    if (look.solid)
      r.shape(look.mesh ?? 'box', z.x, y - sz / 2, z.z, sz, sz, sz, now * (look.spin ?? 4), c, 1, now * 3, 0, 0.1);
    else {
      r.glow(look.mesh ?? 'oct', z.x, y - sz * 0.9, z.z, sz * 1.8, sz * 1.8, sz * 1.8, now * 6, c, 0.6);
      r.shape(look.mesh ?? 'oct', z.x, y - sz / 2, z.z, sz, sz, sz, now * 6, core, 1, 0, 0, 1);
    }
    if (look.spark && rnd() < look.spark * 0.016 * Q.parts)
      particle(z.x, y, z.z, (rnd() - 0.5) * 2, rnd() * 1.5, (rnd() - 0.5) * 2, SPARK, c);
    if (look.light) light(z.x, y + 0.3, z.z, 4, c, look.light);
    r.decal(z.x, y - 0.88, z.z, 0.6 * feel.zk, 0.6 * feel.zk, 0, 0, 0, c, 0.45, true);
  }
  // odlozen udar: upozorenje na tlu koje se puni do trenutka udara (vidi se gde ce pasti)
  // upozorenje odlozenog udara: obris oblika (krug, kupa, linija) treperi, unutra raste ispuna do trenutka udara
  function drawTelegraph(r, z, info) {
    const k = clamp01(1 - (z.t - 0.1) / Math.max(0.05, z.dur - 0.1)),
      y = ground(z.x, z.z) + 0.08,
      c = col(info.color),
      pulse = 0.75 + 0.25 * Math.sin(now * 22),
      tg = z.tg;
    if (tg?.shape === 'line') {
      const rot = Math.atan2(tg.dx, tg.dz),
        hw = tg.w / 2,
        hl = tg.len / 2;
      r.decal(z.x + tg.dx * hl, y, z.z + tg.dz * hl, hw, hl, rot, 2, 0.25, c, 0.35 * pulse, true);
      r.decal(z.x + tg.dx * hl * k, y + 0.01, z.z + tg.dz * hl * k, hw, hl * k, rot, 2, 0.25, c, 0.3 + 0.3 * k, true);
      return;
    }
    if (tg?.shape === 'cone') {
      const rot = Math.atan2(tg.dx, tg.dz),
        ang = ((tg.angle ?? 90) * Math.PI) / 360;
      r.decal(z.x, y, z.z, z.r, z.r, rot, 3, ang, c, 0.35 * pulse, true);
      r.decal(z.x, y + 0.01, z.z, z.r * k, z.r * k, rot, 3, ang, c, 0.3 + 0.3 * k, true);
      return;
    }
    r.decal(z.x, y, z.z, z.r, z.r, 0, 1, 0.08 * feel.zk, c, 0.9 * pulse, true);
    r.decal(z.x, y, z.z, z.r * k, z.r * k, 0, 1, 1, c, 0.22 + 0.25 * k, true);
    r.decal(z.x, y + 0.01, z.z, z.r, z.r, 0, 4, now * 1.5, c, 0.5, true);
  }
  // zid: blokovi/koren/svetlo duz zida, izranja na pocetku, tone na kraju
  function drawWalls(r) {
    for (const w of s.walls ?? []) {
      if ((w.area ?? 'main') !== s.area) continue;
      let look = index.wall.get(w.kind);
      if (!look) index.wall.set(w.kind, (look = wallDefault('earth')));
      const len = Math.hypot(w.bx - w.ax, w.bz - w.az),
        n = Math.max(2, Math.ceil(len / 0.55)),
        rise = easeOut(clamp01((w.dur - w.t) / 0.25)),
        sink = clamp01(w.t / 0.4),
        g = rise * sink,
        rot = Math.atan2(w.bx - w.ax, w.bz - w.az),
        wd = w.w ?? 0.8;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n,
          x = w.ax + (w.bx - w.ax) * t,
          z = w.az + (w.bz - w.az) * t,
          hsh = Math.abs(Math.sin(i * 12.9898 + w.id * 78.233) * 43758.5453) % 1,
          H = (look.h ?? 1.2) * (0.7 + 0.5 * hsh) * g,
          gy = ground(x, z),
          cc = pick(look.color ?? '#7c776e');
        if (H < 0.02) continue;
        if (look.add)
          r.glow(
            look.mesh ?? 'box',
            x,
            gy,
            z,
            wd * 0.9,
            H,
            (len / n) * 0.95,
            rot,
            cc,
            (look.alpha ?? 0.5) * (0.7 + 0.3 * Math.sin(now * 4 + i)),
          );
        else if (look.mesh === 'cone')
          r.shape(
            'cone',
            x,
            gy - 0.05,
            z,
            wd * 0.7,
            H,
            wd * 0.7,
            hsh * 6,
            cc,
            1,
            (hsh - 0.5) * 0.5,
            (0.5 - hsh) * 0.4,
            look.glow ?? 0,
          );
        else
          r.shape(
            look.mesh ?? 'box',
            x,
            gy - 0.1,
            z,
            wd * (0.85 + 0.2 * hsh),
            H,
            (len / n) * 1.05,
            rot + (hsh - 0.5) * 0.2,
            cc,
            look.alpha ?? 1,
            0,
            0,
            look.glow ?? 0,
          );
        if (look.thorns && hsh > 0.5)
          r.shape(
            'cone',
            x + (hsh - 0.75) * wd,
            gy + H * 0.5,
            z,
            0.12,
            0.35,
            0.12,
            0,
            col(look.thorns),
            1,
            1.2,
            0,
            0.2,
          );
      }
      const cx = (w.ax + w.bx) / 2,
        cz = (w.az + w.bz) / 2,
        c0 = pick(look.color ?? '#7c776e');
      r.decal(cx, ground(cx, cz) + 0.06, cz, wd, len / 2 + 0.2, rot, 2, 0.5, c0, 0.45 * g, !!look.add);
      if (look.add) light(cx, ground(cx, cz) + 1, cz, len * 0.8, c0, 1.2 * g);
    }
  }
  const delayIds = new Map(); // id odlozenog udara -> { color }
  function drawZones(r, dt) {
    if (!index) buildIndex();
    if (s.walls?.length) drawWalls(r);
    for (const z of s.zones ?? []) {
      if ((z.area ?? 'main') !== s.area) continue;
      if (z.missile) {
        drawMissile(r, z);
        continue;
      }
      const tg = delayIds.get(z.id);
      if (tg) {
        drawTelegraph(r, z, tg);
        continue;
      }
      // markeri mehanika bosa (rasirivanje, lanac, kugle, sigurni krugovi) imaju svoj izgled
      let look = MECH_LOOK[z.kind] ?? index.zone.get(z.kind);
      if (!look) index.zone.set(z.kind, (look = zoneDefault('physical')));
      let st = zoneState.get(z);
      if (!st) zoneState.set(z, (st = { acc: 0, next: 0.1, seed: (rnd() * 1000) | 0 }));
      const age = z.dur - z.t,
        a = clamp01(age / 0.3) * clamp01(z.t / 0.4),
        y = ground(z.x, z.z),
        c = col(look.color),
        c2 = col(look.color2 ?? look.color),
        Rz = z.r;
      r.decal(z.x, y + 0.05, z.z, Rz, Rz, 0, 1, 1, c, (look.fill ?? 0.16) * a, false);
      if (look.edge === 'ring') r.decal(z.x, y + 0.07, z.z, Rz, Rz, 0, 1, 0.07 * feel.zk, c, 0.85 * a, true);
      else r.decal(z.x, y + 0.07, z.z, Rz, Rz, 0, 4, now * (look.spin ?? 0.3), c, 0.9 * a, true);
      const pk = (now * 0.7 + st.seed * 0.01) % 1;
      r.decal(
        z.x,
        y + 0.06,
        z.z,
        Rz * (0.2 + 0.8 * pk),
        Rz * (0.2 + 0.8 * pk),
        0,
        1,
        0.08,
        c2,
        0.45 * (1 - pk) * a,
        true,
      );
      if (look.cloud) {
        const cl = look.cloud,
          n = cl.n ?? 8;
        for (let i = 0; i < n; i++) {
          const ang = (i / n) * TAU + now * 0.25 + st.seed,
            rr = Rz * (0.35 + 0.45 * ((i * 7) % 5) * 0.25),
            sz = (cl.size ?? 1.2) * (0.8 + 0.4 * ((i * 3) % 4) * 0.33);
          r.shape(
            'ball',
            z.x + Math.cos(ang) * rr,
            y + (cl.h ?? 5) + Math.sin(now * 1.3 + i) * 0.15,
            z.z + Math.sin(ang) * rr,
            sz * 1.4,
            sz * 0.8,
            sz * 1.2,
            ang,
            pick(cl.color ?? '#556070'),
            (cl.alpha ?? 0.6) * a,
          );
        }
      }
      if (look.whirl) {
        const wl = look.whirl,
          bl = wl.blades ?? 3;
        for (let b = 0; b < bl; b++) {
          const th = now * (wl.speed ?? 12) + (b / bl) * TAU;
          slashArc(z.x, y + (wl.h ?? 0.8), z.z, Rz * 0.75, th, 0.001, 0.6, col(wl.color ?? '#ffffff'), a, 0.14);
          slashArc(z.x, y + (wl.h ?? 0.8) + 0.3, z.z, Rz * 0.5, th + 1, 0.001, 0.6, c, a * 0.8, 0.1);
        }
      }
      if (look.emit) {
        st.acc += (look.emit.rate ?? 10) * dt * Q.parts * Math.min(1.6, Rz / 3);
        const n = st.acc | 0;
        st.acc -= n;
        if (n) emitIn(look.emit, z.x, z.z, Rz, n);
      }
      if (look.light?.i > 0) {
        const fl = look.light.flicker ?? 0,
          f = 1 - fl + fl * (0.5 + 0.5 * Math.sin(now * 37 + st.seed) * Math.sin(now * 13 + st.seed * 2));
        light(
          z.x,
          y + (look.light.y ?? 1.5),
          z.z,
          Math.max(look.light.r ?? 5, Rz * 1.6),
          col(look.light.color ?? look.color),
          look.light.i * a * f,
        );
      }
      if (look.every && (st.next -= dt) <= 0) {
        st.next = look.every.t * (0.7 + rnd() * 0.6);
        const ang = rnd() * TAU,
          d = Math.sqrt(rnd()) * Rz;
        const ctx = {
          ...ctxBase,
          x: z.x,
          z: z.z,
          tx: z.x + Math.cos(ang) * d,
          tz: z.z + Math.sin(ang) * d,
          r: Rz,
          color: look.color,
          color2: look.color2,
          at: 'point',
          id: 0,
        };
        run(look.every.steps, ctx);
      }
    }
  }
  const ctxBase = { x: 0, z: 0, tx: 0, tz: 0, dx: 1, dz: 0, len: 0, w: 1, r: 2, angle: 90, id: 0 };

  // prizvani: kalem zuji i svetli, mamci itd. (iz `summons` u zapisu junaka)
  function drawSummons(r) {
    if (!index) buildIndex();
    for (const m of s.summons ?? []) {
      if (m.dead || (m.area ?? 'main') !== s.area) continue;
      const look = index.summon.get(m.model);
      if (!look) continue;
      const y = ground(m.x, m.z),
        c = col(look.color ?? '#ffffff');
      if (look.light) {
        const fl = look.light.flicker ?? 0,
          f = 1 - fl + fl * Math.abs(Math.sin(now * 31 + m.id));
        light(m.x, y + (look.light.y ?? 1.5), m.z, look.light.r ?? 4, c, look.light.i * f);
      }
      if (look.ring) r.decal(m.x, y + 0.07, m.z, 1.1, 1.1, 0, 4, now * 1.5, c, 0.8, true);
      if (look.spark && rnd() < look.spark * 0.016 * Q.parts)
        particle(
          m.x + (rnd() - 0.5) * 0.5,
          y + 1.2 + rnd() * 0.8,
          m.z + (rnd() - 0.5) * 0.5,
          (rnd() - 0.5) * 3,
          rnd() * 2,
          (rnd() - 0.5) * 3,
          SPARK,
          c,
        );
    }
  }

  // ---------------- dogadjaji
  function castCtx(ev, info) {
    const ab = info?.ab ?? null,
      g = abilityGeom(ab, ev.level ?? 1, ev.rmult ?? 1);
    const spec = HERO_VFX[ev.hero ?? info?.hero?.id];
    const tgt = ev.target ? s?.byId?.get(ev.target) : null;
    const dl = Math.hypot(ev.dx ?? 0, ev.dz ?? 0) || 1;
    return {
      x: ev.x,
      z: ev.z,
      tx: ev.tx ?? ev.x,
      tz: ev.tz ?? ev.z,
      dx: (ev.dx ?? 1) / dl,
      dz: (ev.dz ?? 0) / dl,
      len: g.shape === 'line' ? g.len : g.range || 6,
      w: g.w || 1,
      r: ev.r ?? g.r,
      angle: g.angle,
      range: g.range,
      at: g.at === 'self' ? 'caster' : 'point',
      id: ev.id,
      gx: tgt?.x,
      gz: tgt?.z,
      ult: !!ev.ult,
      color: spec?.color ?? STYLES[styleOf(ab)].color,
      color2: STYLES[styleOf(ab)].color2,
      geom: g,
    };
  }
  // telegraf: tacan oblik magije bljesne na tlu (vidi se sta je pogodjeno)
  function telegraph(ctx) {
    const g = ctx.geom,
      c = ctx.color;
    if (g.shape === 'line')
      step({ fx: 'decal', kind: 'line', dur: 0.35, add: true, alpha: 0.55, color: c, at: 'mid', line: true }, ctx);
    else if (g.shape === 'cone')
      step({ fx: 'decal', kind: 'cone', dur: 0.35, add: true, alpha: 0.6, color: c, at: 'caster', r: g.r }, ctx);
    else if (g.r > 0)
      step(
        {
          fx: 'decal',
          kind: 'ring',
          dur: 0.4,
          add: true,
          alpha: 0.7,
          color: c,
          at: g.at === 'self' ? 'caster' : 'point',
        },
        ctx,
      );
  }

  function onCast(ev) {
    const info = abInfo(ev.ability),
      ctx = castCtx(ev, info),
      spec = HERO_VFX[ev.hero ?? info?.hero?.id],
      own = spec?.abilities?.[ev.ability],
      steps = own ? (Array.isArray(own) ? own : own.steps) : genericSteps(info?.ab, !!ev.ult).steps;
    lastCast.set(ev.id, { ability: ev.ability, hero: ev.hero, t: now });
    telegraph(ctx);
    if (!index) buildIndex();
    const lag = index.lag.get(ev.ability) ?? 0;
    if (lag > 0) for (const st of steps) step({ ...st, delay: (st.delay ?? 0) + lag }, ctx);
    else run(steps, ctx);
    // svaki ultimate je dogadjaj: i bez posebnog zapisa dobija zatamnjenje, bljesak i drmanje
    if (ev.ult && own) {
      if (!steps.some(x => x.fx === 'dim')) step({ fx: 'dim', to: 0.65, dur: 1 }, ctx);
      if (!steps.some(x => x.fx === 'shake')) step({ fx: 'shake', amp: 0.4, dur: 0.4 }, ctx);
      if (!steps.some(x => x.fx === 'flash')) step({ fx: 'flash', a: 0.2 }, ctx);
    }
  }
  // lanac munje: skok po skok (mala pauza), svaka meta zasvetli
  function onChain(ev) {
    const pts = ev.pts ?? [];
    const lc = lastCast.get(ev.id),
      fresh = lc && now - lc.t < 0.2,
      spec = HERO_VFX[(fresh && lc.hero) || s?.byId?.get(ev.id)?.heroId],
      look = (fresh && spec?.chainBy?.[lc.ability]) || spec?.chain || { color: '#bfe9ff', w: 0.1 },
      gap = look.step ?? 0.03;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1],
        b = pts[i],
        ctx = { ...ctxBase, x: a[0], z: a[1], tx: b[0], tz: b[1], color: look.color, id: ev.id };
      const d = (i - 1) * gap;
      step({ fx: 'arc', at: 'point', w: look.w ?? 0.1, dur: 0.32, delay: d, color: look.color }, ctx);
      step(
        {
          fx: 'arc',
          at: 'point',
          w: (look.w ?? 0.1) * 0.5,
          dur: 0.22,
          delay: d + 0.02,
          color: look.color2 ?? '#ffffff',
        },
        ctx,
      );
      step(
        {
          fx: 'burst',
          at: 'point',
          n: 7,
          mesh: 'box',
          speed: 4,
          up: 2.5,
          size: 0.06,
          life: 0.35,
          gravity: 8,
          add: true,
          stretch: 0.05,
          delay: d,
          color: [look.color, '#ffffff'],
        },
        ctx,
      );
      if (i % 2 === 1 || look.light)
        step(
          {
            fx: 'light',
            at: 'point',
            i: look.light ?? 2.2,
            r: 4.5,
            dur: 0.3,
            flicker: 0.5,
            delay: d,
            color: look.color,
          },
          ctx,
        );
    }
    if (pts.length > 1) audio?.sfx?.('zap');
  }
  function onBoom(ev) {
    if (!index) buildIndex();
    const steps = index.boom.get(ev.kind) ?? boomDefault(null),
      ctx = { ...ctxBase, x: ev.x, z: ev.z, tx: ev.x, tz: ev.z, at: 'point', r: 1.8 };
    ctx.color = index.zone.get(ev.kind)?.color ?? '#ffe0a0';
    run(steps, ctx);
  }
  function onPulse(ev) {
    const ctx = { ...ctxBase, x: ev.x, z: ev.z, tx: ev.tx ?? ev.x, tz: ev.tz ?? ev.z, at: 'caster', id: ev.id };
    const L = Math.hypot(ctx.tx - ctx.x, ctx.tz - ctx.z) || 1;
    ctx.dx = (ctx.tx - ctx.x) / L;
    ctx.dz = (ctx.tz - ctx.z) / L;
    ctx.len = L;
    if (ev.kind === 'dash' || ev.kind === 'leap') {
      run(
        [
          { fx: 'burst', along: true, n: 22, ...DUST },
          {
            fx: 'burst',
            along: true,
            n: 12,
            mesh: 'box',
            speed: 2,
            up: 3,
            size: 0.06,
            life: 0.35,
            gravity: 9,
            add: true,
            color: '#fff1c8',
          },
          { fx: 'sfx', name: 'whoosh' },
        ],
        ctx,
      );
      if (ev.kind === 'leap')
        step({ fx: 'shock', at: 'point', r: 2.5, w: 0.3, dur: 0.45, dust: true, color: '#fff1c8' }, ctx);
    } else if (ev.kind === 'blink') {
      const smoke = {
        fx: 'burst',
        n: 18,
        mesh: 'ball',
        speed: 2,
        up: 1,
        size: 0.35,
        size1: 0.8,
        life: 0.6,
        alpha: 0.7,
        drag: 2.5,
        color: ['#3a2a4a', '#5a4a6a', '#e8e0f0'],
      };
      run(
        [
          { ...smoke, at: 'caster' },
          { ...smoke, at: 'point' },
          { fx: 'beam', len: L, w: 0.25, dur: 0.2, color: '#c0a0ff' },
          { fx: 'sfx', name: 'puff' },
        ],
        ctx,
      );
    } else if (ev.kind === 'execute')
      run(
        [
          {
            fx: 'swirl',
            n: 16,
            r: 1.1,
            mesh: 'oct',
            size: 0.14,
            dur: 0.45,
            rise: 0.3,
            spin: -7,
            shrink: true,
            add: true,
            color: ['#a05fe0', '#ff7aa8'],
            at: 'caster',
          },
          {
            fx: 'burst',
            n: 16,
            mesh: 'box',
            speed: 3,
            up: 2,
            size: 0.1,
            life: 0.6,
            gravity: 8,
            at: 'caster',
            color: ['#5a2a3a', '#a05fe0'],
          },
        ],
        ctx,
      );
    else if (ev.kind === 'drain')
      run(
        [
          {
            fx: 'swirl',
            at: 'caster',
            n: 14,
            r: 1,
            mesh: 'oct',
            size: 0.12,
            dur: 0.6,
            rise: 1.5,
            spin: 5,
            add: true,
            color: '#e2453c',
          },
        ],
        ctx,
      );
    else if (ev.kind === 'vulnerable')
      run(
        [
          {
            fx: 'burst',
            at: 'caster',
            n: 24,
            mesh: 'oct',
            speed: 5,
            up: 4,
            size: 0.14,
            life: 0.8,
            gravity: 8,
            add: true,
            color: ['#c060ff', '#ffffff'],
          },
          { fx: 'shock', at: 'caster', r: 3, dur: 0.5, color: '#c060ff' },
        ],
        ctx,
      );
    else if (ev.kind === 'rage')
      run(
        [
          { fx: 'shock', at: 'caster', r: 2, dur: 0.4, color: '#ff4030' },
          { fx: 'light', at: 'caster', i: 2, r: 4, dur: 0.4, color: '#ff4030' },
        ],
        ctx,
      );
  }
  function onHit(ev) {
    if (ev.well) return;
    const u = s?.byId?.get(ev.id);
    if (!u) return;
    // bljesak samo za pravu stetu (imun / stit bez stete ne treperi)
    if (!(ev.n > 0)) return;
    feel.hitT.set(ev.id, now);
    const src = ev.src ? s.byId.get(ev.src) : null,
      hero = src?.type === 'hero' ? src : src?.owner?.type === 'hero' ? src.owner : null;
    if (hitBudget > 0) {
      hitBudget--;
      const y = ground(ev.x, ev.z) + (u.fly ? 1.8 : 0.6),
        c =
          u.side === 0
            ? col('#ff6050')
            : hero
              ? col(HERO_VFX[hero.heroId]?.slash ?? HERO_VFX[hero.heroId]?.color ?? '#fff0a0')
              : col('#fff0a0'),
        n = Math.round((hero ? 6 : 3) * Q.parts);
      for (let i = 0; i < n; i++) {
        const a = rnd() * TAU,
          v = 2 + rnd() * 3;
        particle(ev.x, y, ev.z, Math.cos(a) * v, 1 + rnd() * 2.5, Math.sin(a) * v, SPARK, i & 1 ? WHITE : c);
      }
    }
    if (u.type === 'hero') addNumber(ev.id, ev.n, 'hero', ev);
    else if (hero || src?.type === 'structure') {
      const kind = ev.crit ? 'crit' : ev.combo ? 'combo' : ev.n >= 120 ? 'big' : 'dmg';
      addNumber(ev.id, ev.n, kind, ev);
    }
  }
  function onKill(ev) {
    const u = s?.byId?.get(ev.id);
    if (u?.type === 'summon') {
      if (!index) buildIndex();
      const die = index.summon.get(u.model)?.die;
      const ctx = { ...ctxBase, x: ev.x, z: ev.z, tx: ev.x, tz: ev.z, at: 'caster', id: 0 };
      run(
        die ?? [
          {
            fx: 'burst',
            n: 12,
            mesh: 'ball',
            speed: 2,
            up: 1,
            size: 0.3,
            size1: 0.7,
            life: 0.6,
            alpha: 0.7,
            drag: 2.5,
            color: '#e8e0f0',
            at: 'caster',
          },
        ],
        ctx,
      );
      return;
    }
    if (killBudget <= 0 && !ev.boss) return;
    killBudget--;
    const b = bitsOf(ev.kind),
      big = ev.boss ? 4 : u?.elite ? 2 : 1,
      y = ground(ev.x, ev.z) + (u?.fly ? 1.5 : 0.5),
      n = Math.round((ev.boss ? 60 : 12) * Q.parts * (liveParts > pool.max * 0.8 ? 0.5 : 1));
    // telo se raspadne u voxel kocke u bojama modela
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU,
        v = (1.2 + rnd() * 2.5) * Math.sqrt(big);
      particle(
        ev.x + (rnd() - 0.5) * 0.4,
        y + rnd() * 0.5 * big,
        ev.z + (rnd() - 0.5) * 0.4,
        Math.cos(a) * v,
        2 + rnd() * 3,
        Math.sin(a) * v,
        CUBE,
        b[(rnd() * b.length) | 0],
      );
    }
    particle(ev.x, y + 0.2, ev.z, 0, 0.6, 0, SOUL, WHITE);
    if (ev.boss) {
      const ctx = { ...ctxBase, x: ev.x, z: ev.z, tx: ev.x, tz: ev.z, at: 'point', color: '#c060ff' };
      run(
        [
          { fx: 'shock', r: 6, w: 0.4, dur: 0.8, dust: true },
          { fx: 'column', r: 1.5, h: 10, dur: 1 },
          { fx: 'light', i: 5, r: 10, dur: 1 },
          { fx: 'flash', a: 0.3 },
          { fx: 'shake', amp: 0.7, dur: 0.6 },
        ],
        ctx,
      );
    }
  }
  const CUBE = { mesh: 'box', size: 0.19, size1: 0.07, life: 1.1, gravity: 11, drag: 0.6, glow: 0.1 };
  const SOUL = { mesh: 'ball', size: 0.5, size1: 1, life: 0.5, alpha: 0.6, drag: 2 };

  const audioCompat = ev => {
    const fx = { ...ev };
    if (ev.e === 'kill') fx.type = ev.kind;
    if (ev.e === 'heal') ((fx.e = 'pulse'), (fx.r = 0.9));
    if (ev.e === 'spawn' && ev.boss) ((fx.e = 'boss'), (fx.type = ev.kind));
    audio?.event?.(fx);
  };

  // bosovi: nova faza (udarni talas i drmanje), slomljen oklop (gvozdeni krsevi), pad (stub zlatne svetlosti)
  function onBoss(ev) {
    const at = { ...ctxBase, x: ev.x, z: ev.z, tx: ev.x, tz: ev.z, at: 'point' };
    if (ev.kind === 'phase') {
      run(
        [
          { fx: 'shock', r: 6, w: 0.5, dur: 0.8, dust: true },
          { fx: 'light', i: 4, r: 9, dur: 0.8 },
          { fx: 'shake', amp: 0.45, dur: 0.45 },
          { fx: 'flash', a: 0.15 },
        ],
        { ...at, color: '#ff5a3a' },
      );
      audio?.stinger?.('boss');
    } else if (ev.kind === 'armor' && !ev.on) {
      run(
        [
          {
            fx: 'burst',
            n: 26,
            mesh: 'box',
            speed: 6,
            up: 4,
            size: 0.16,
            life: 0.9,
            gravity: 12,
            color: ['#9aa3ad', '#5c636b', '#ffd34e'],
          },
          { fx: 'shock', r: 4, w: 0.35, dur: 0.6 },
          { fx: 'light', i: 3, r: 7, dur: 0.6 },
          { fx: 'shake', amp: 0.3, dur: 0.3 },
        ],
        { ...at, color: '#ffd34e' },
      );
      audio?.stinger?.('phase');
    } else if (ev.kind === 'down')
      run(
        [
          { fx: 'column', r: 1.6, h: 12, dur: 1.8 },
          { fx: 'halo', r: 4, h: 2, dur: 1.4, n: 3 },
          { fx: 'light', i: 5, r: 12, dur: 1.8 },
          { fx: 'shake', amp: 0.5, dur: 0.6 },
        ],
        { ...at, color: '#ffd34e' },
      );
  }

  function onEvent(ev) {
    switch (ev.e) {
      case 'cast':
        onCast(ev);
        return;
      case 'chain':
        onChain(ev);
        return;
      case 'boom':
        onBoom(ev);
        return;
      case 'pulse':
        onPulse(ev);
        return;
      case 'hit':
        onHit(ev);
        if (ev.n > 0) audioCompat(ev);
        return;
      case 'kill':
        onKill(ev);
        audioCompat(ev);
        return;
      case 'heal': {
        const u = s?.byId?.get(ev.id);
        if (ev.well) {
          const ctx = { ...ctxBase, x: ev.x, z: ev.z, tx: ev.x, tz: ev.z, at: 'point', color: '#9dff8a' };
          run(
            [
              { fx: 'column', r: 1.2, h: 6, dur: 0.8 },
              { fx: 'halo', r: 2.5, h: 1.5, dur: 0.8, n: 2 },
              { fx: 'light', i: 2.5, r: 8, dur: 0.8 },
            ],
            ctx,
          );
        } else if (u && ev.n >= 5) {
          addNumber(ev.id, ev.n, 'heal', ev);
          for (let i = 0, n = Math.round(4 * Q.parts); i < n; i++)
            particle(
              ev.x + (rnd() - 0.5) * 0.8,
              ground(ev.x, ev.z) + 0.4,
              ev.z + (rnd() - 0.5) * 0.8,
              0,
              1.6 + rnd(),
              0,
              HEALP,
              col('#9dff8a'),
            );
        }
        return;
      }
      case 'telegraph': {
        if (!index) buildIndex();
        const look = index.zone.get(ev.kind);
        // udarci bosa su uvek crveno-narandzasti (prepoznaju se kao opasnost, bez obzira na izgled magije)
        delayIds.set(ev.id, { color: ev.boss ? '#ff4a2a' : (look?.color ?? '#ff6a4a') });
        if (delayIds.size > 64) delayIds.delete(delayIds.keys().next().value);
        return;
      }
      case 'missile': {
        if (!index) buildIndex();
        if (ev.phase === 'fire') return;
        const zn = (s?.zones ?? []).find(z => z.id === ev.id),
          look = (zn && index.missile.get(zn.kind)) || missileDefault('physical');
        const ctx = { ...ctxBase, x: ev.x, z: ev.z, tx: ev.x, tz: ev.z, at: 'point', color: look.color };
        if (ev.phase === 'hit')
          run(
            [
              {
                fx: 'burst',
                n: 10,
                mesh: 'box',
                speed: 4,
                up: 2.5,
                size: 0.07,
                life: 0.4,
                gravity: 8,
                add: !look.solid,
                stretch: 0.05,
                color: [look.color, look.core ?? '#ffffff'],
              },
              { fx: 'light', i: look.light ? 2.5 : 0, r: 4, dur: 0.25 },
            ],
            ctx,
          );
        else
          run(
            [
              {
                fx: 'burst',
                n: 8,
                mesh: 'ball',
                speed: 1.5,
                up: 1,
                size: 0.25,
                size1: 0.5,
                life: 0.4,
                alpha: 0.6,
                color: look.color,
              },
            ],
            ctx,
          );
        return;
      }
      case 'wall': {
        if (ev.phase !== 'up') return;
        const ctx = { ...ctxBase, x: ev.ax, z: ev.az, tx: ev.bx, tz: ev.bz, at: 'point' };
        const L = Math.hypot(ev.bx - ev.ax, ev.bz - ev.az) || 1;
        Object.assign(ctx, { dx: (ev.bx - ev.ax) / L, dz: (ev.bz - ev.az) / L, len: L, w: ev.w ?? 1 });
        run(
          [
            { fx: 'burst', along: true, n: 18, ...DUST },
            { fx: 'shake', amp: 0.12, dur: 0.2 },
            { fx: 'sfx', name: 'slam' },
          ],
          ctx,
        );
        return;
      }
      case 'leap': {
        const ctx = { ...ctxBase, x: ev.x, z: ev.z, tx: ev.tx ?? ev.x, tz: ev.tz ?? ev.z, at: 'caster', id: ev.id };
        if (ev.phase === 'start')
          run(
            [
              { fx: 'burst', at: 'caster', n: 14, ...DUST },
              { fx: 'sfx', name: 'whoosh' },
            ],
            ctx,
          );
        else if (ev.phase === 'land')
          run([{ fx: 'shock', at: 'caster', r: ev.r ?? 2.5, w: 0.3, dur: 0.4, dust: true, color: '#fff1c8' }], ctx);
        return;
      }
      case 'aura':
        if (ev.phase === 'start') {
          if (!index) buildIndex();
          const look = index.zone.get(ev.kind),
            ctx = {
              ...ctxBase,
              x: ev.x,
              z: ev.z,
              tx: ev.x,
              tz: ev.z,
              at: 'caster',
              id: ev.hero,
              color: look?.color ?? '#ffffff',
            };
          run([{ fx: 'shock', at: 'self', r: ev.r ?? 4, w: 0.2, dur: 0.5 }], ctx);
        }
        return;
      // kontekstno dugme (docs/KOMBO.md): uspesan parry (zlatne varnice), izmicanje (plavi trag), zavrsni udarac
      case 'guard':
      case 'finisher': {
        if (ev.e === 'guard' && !ev.ok) return;
        const color =
          ev.e === 'finisher'
            ? ({ area: '#ffb03a', chain: '#bfe9ff', aura: '#9dff8a' }[ev.kind] ?? '#ffd34e')
            : ev.mode === 'parry'
              ? '#ffd34e'
              : '#7fd8ff';
        const ctx = { ...ctxBase, x: ev.x, z: ev.z, tx: ev.x, tz: ev.z, at: 'caster', id: ev.id, color };
        run(
          ev.e === 'finisher'
            ? [
                { fx: 'shock', at: 'self', r: 3.2, w: 0.35, dur: 0.5, dust: true },
                { fx: 'burst', n: 14, mesh: 'star', speed: 5, up: 4, size: 0.18, life: 0.6, gravity: 6, add: true },
                { fx: 'light', i: 3, r: 7, dur: 0.5 },
                { fx: 'shake', amp: 0.25, dur: 0.25 },
              ]
            : [
                { fx: 'shock', at: 'self', r: 1.6, w: 0.25, dur: 0.3 },
                { fx: 'burst', n: 10, mesh: 'star', speed: 4, up: 3, size: 0.15, life: 0.45, gravity: 6, add: true },
              ],
          ctx,
        );
        audioCompat(ev);
        return;
      }
      case 'combo': {
        const ctx = {
          ...ctxBase,
          x: ev.x,
          z: ev.z,
          tx: ev.x,
          tz: ev.z,
          at: 'point',
          color: ev.tag === 'lightning' ? '#bfe9ff' : '#ff7ae0',
        };
        run(
          [
            { fx: 'shock', r: 1.4, w: 0.2, dur: 0.3 },
            { fx: 'burst', n: 8, mesh: 'star', speed: 3, up: 3, size: 0.14, life: 0.5, gravity: 6, add: true },
          ],
          ctx,
        );
        return;
      }
      case 'levelup':
      case 'respawn': {
        const ctx = { ...ctxBase, x: ev.x, z: ev.z, tx: ev.x, tz: ev.z, at: 'caster', id: ev.id, color: '#ffd34e' };
        run(ev.e === 'levelup' ? LEVELUP : [{ fx: 'column', at: 'self', r: 0.9, h: 6, dur: 0.8 }, ...LEVELUP], ctx);
        audio?.sfx?.(ev.e === 'levelup' ? 'chime' : 'power');
        return;
      }
      case 'transform': {
        const u = s?.byId?.get(ev.id),
          spec = HERO_VFX[u?.heroId],
          ctx = {
            ...ctxBase,
            x: ev.x,
            z: ev.z,
            tx: ev.x,
            tz: ev.z,
            at: 'caster',
            id: ev.id,
            color: spec?.color ?? '#ffd34e',
          };
        run(TRANSFORM_DEFAULT, ctx);
        if (spec?.transform) run(spec.transform, ctx);
        return;
      }
      case 'boss':
        onBoss(ev);
        return;
      case 'spawn':
        if (ev.boss) {
          const ctx = { ...ctxBase, x: ev.x, z: ev.z, tx: ev.x, tz: ev.z, at: 'point', color: '#c060ff' };
          run(
            [
              { fx: 'column', r: 1.4, h: 9, dur: 1.4 },
              { fx: 'shock', r: 5, w: 0.4, dur: 0.9, dust: true },
              { fx: 'light', i: 4, r: 9, dur: 1.4 },
              { fx: 'shake', amp: 0.5, dur: 0.5 },
              { fx: 'dim', to: 0.7, dur: 1.4 },
            ],
            ctx,
          );
          audioCompat(ev);
        }
        return;
      case 'recall': {
        const ctx = { ...ctxBase, x: ev.x, z: ev.z, tx: ev.x, tz: ev.z, at: 'caster', id: ev.id, color: '#9fdcff' };
        // kanalisanje crta draw.js iz stanja junaka (prekid nestaje odmah); ovde su samo pocetak, prekid i dolazak
        if (ev.phase === 'start') run([{ fx: 'light', at: 'self', i: 1.5, r: 4, dur: 0.4 }], ctx);
        else if (ev.phase === 'cancel')
          run(
            [
              { fx: 'decal', kind: 'ring', r: 1.2, dur: 0.35, add: true },
              { fx: 'burst', n: 10, mesh: 'oct', speed: 2, up: 1.5, size: 0.06, life: 0.4, gravity: 3, add: true },
            ],
            ctx,
          );
        else if (ev.phase === 'done')
          run(
            [
              { fx: 'column', r: 1.1, h: 8, dur: 0.8 },
              { fx: 'light', i: 4, r: 7, dur: 0.7 },
              { fx: 'shock', r: 2.6, w: 0.35, dur: 0.5 },
              {
                fx: 'burst',
                n: 28,
                mesh: 'oct',
                speed: 3,
                up: 5,
                size: 0.08,
                life: 0.9,
                gravity: 2,
                add: true,
                color: ['#8fe3ff', '#ffffff'],
              },
            ],
            ctx,
          );
        return;
      }
      case 'maze': {
        // TD: gradnja i unapredjenje (stub svetla i prasina), prodaja (iverje), curenje (udar u bunar)
        audio?.event?.({ ...ev, e: ev.kind === 'upgrade' ? 'build' : ev.kind });
        // nov ulaz se otvara: bljesak na kapiji
        if (ev.kind === 'gate' && ev.px !== undefined) {
          const g = { ...ctxBase, x: ev.px, z: ev.pz, tx: ev.px, tz: ev.pz, at: 'point', color: '#ff9628' };
          run(
            [
              { fx: 'column', r: 2.5, h: 10, dur: 0.9 },
              { fx: 'shock', r: 6, w: 0.5, dur: 0.8 },
              { fx: 'light', i: 4, r: 10, dur: 1.2 },
            ],
            g,
          );
          return;
        }
        if (ev.x === undefined) return;
        const leak = ev.kind === 'leak',
          ctx = { ...ctxBase, x: ev.x, z: ev.z, tx: ev.x, tz: ev.z, at: 'point', color: leak ? '#ff5a4a' : '#ffd34e' };
        if (ev.kind === 'build' || ev.kind === 'upgrade')
          run(
            [
              { fx: 'column', r: 1, h: ev.kind === 'upgrade' ? 6 : 4, dur: 0.6 },
              { fx: 'burst', n: 14, ...DUST },
            ],
            ctx,
          );
        else if (ev.kind === 'sell') run([{ fx: 'burst', n: 16, ...CUBE }], ctx);
        else if (leak)
          run(
            [
              { fx: 'shock', r: 2.5, w: 0.3, dur: 0.5 },
              { fx: 'shake', amp: 0.25, dur: 0.25 },
            ],
            ctx,
          );
        return;
      }
      case 'drop': {
        const ctx = { ...ctxBase, x: ev.x, z: ev.z, tx: ev.x, tz: ev.z, at: 'point', color: '#ffd34e' };
        run(
          [{ fx: 'burst', n: 10, mesh: 'star', speed: 1.5, up: 3, size: 0.16, life: 0.8, gravity: 5, add: true }],
          ctx,
        );
        return;
      }
      default:
        audioCompat(ev);
    }
  }
  const HEALP = { mesh: 'oct', size: 0.12, size1: 0.04, life: 0.8, add: true, drag: 1 };

  const api = {
    // nova partija: vreme simulacije krece od 0, efekti stare ne smeju da procure
    reset() {
      prims = [];
      pending = [];
      dims = [];
      pool.data.fill(0);
      last = null;
      flashA = 0;
      flashT = -9;
      shakeReq = null;
      for (const m of numbers) m.live = false;
      feel.hitT.clear();
      feel.knocks.length = 0;
      lastCast.clear();
      index = null;
    },
    event(ev, st) {
      s = st;
      now = st?.t ?? now;
      if (last === null) last = now;
      onEvent(ev);
    },
    // Drmanje kamere koje efekti traze ({ amp, dur } ili null); main.js ga prosledjuje director.shake.
    takeShake() {
      const r = shakeReq;
      shakeReq = null;
      return r;
    },
    get quality() {
      return quality;
    },
    setQuality(q) {
      quality = q === 'low' ? 'low' : 'high';
      applyQuality();
    },
    draw(r, st) {
      const t0 = globalThis.performance?.now?.() ?? 0;
      s = st;
      R = r;
      now = st.t;
      // vreme se vratilo unazad (nova partija): stari efekti vise ne vaze
      if (last !== null && now < last - 0.5) api.reset();
      const dt = last === null ? 0 : Math.min(0.1, Math.max(0, now - last));
      last = now;
      const cam = r.cam;
      feel.zk = cam?.viewW ? Math.max(1, Math.min(2.6, cam.viewW / 30)) : 1;
      hitBudget = feel.low ? 6 : 18;
      killBudget = feel.low ? 5 : 14;
      numBudget = feel.low ? 3 : 7;
      // odlozeni koraci kojima je doslo vreme
      if (pending.length) {
        const list = pending;
        pending = [];
        for (const p of list) {
          if (p.at <= now) step({ ...p.st, delay: 0 }, p.ctx);
          else pending.push(p);
        }
      }
      liveParts = updateParticles(pool, dt);
      // aktivni koraci (kompakcija na mestu, bez novog niza)
      let w = 0;
      for (let i = 0; i < prims.length; i++) if (drawPrim(prims[i], dt)) prims[w++] = prims[i];
      prims.length = w;
      if (st.projectiles?.length) drawProjectiles(r);
      if (st.zones?.length || st.walls?.length) drawZones(r, dt);
      if (st.summons?.length) drawSummons(r);
      // odbacivanje (draw.js javlja skok jedinice): oblak prasine gde je pala
      for (const k of feel.knocks) burstAt(k.x, k.z, 3, DUST);
      feel.knocks.length = 0;
      // svetla sa mape (baklje, fenjeri): prop sa `light` (ili model sa delovima koji sami svetle)
      if (st.map && cam) {
        if (propLights.map !== st.map) collectPropLights(st);
        const reach = cam.viewW * 0.85 + 6;
        for (const L of propLights.list) {
          if (Math.abs(L.x - cam.cx) > reach || Math.abs(L.z - cam.cz) > reach) continue;
          const f =
            1 - L.flicker + L.flicker * (0.6 + 0.4 * Math.sin(now * 11 + L.seed) * Math.sin(now * 7.3 + L.seed * 2));
          light(L.x, L.y, L.z, L.r, L.c, L.i * f);
        }
      }
      // sneg u noci (raspolozenje kaze, a igrac ga nije iskljucio): retke pahulje oko kamere, sporo padaju i nose ih vetar
      if (r.mood?.snow && r.options?.snow !== false && cam && dt > 0) {
        snowAcc += dt * 26 * Q.parts * Math.min(2.5, cam.viewW / 30);
        for (; snowAcc >= 1; snowAcc--) {
          const x = cam.cx + (rnd() - 0.5) * cam.viewW * 1.1,
            z = cam.cz + (rnd() - 0.6) * cam.viewW * 0.8;
          particle(x, ground(x, z) + 5 + rnd() * 3, z, 0.5 + rnd() * 0.4, -1.1 - rnd() * 0.5, 0.15, SNOW, SNOW_C);
        }
      }
      // sjaj bunara: meko plavo svetlo koje pulsira (Bunar dobrih zelja je zivo srce mape)
      if (st.well && !st.well.dead) {
        const k = Math.max(0, st.well.hp / st.well.maxHp);
        light(
          st.well.x,
          ground(st.well.x, st.well.z) + 1.2,
          st.well.z,
          6,
          col('#7fd8ff'),
          (0.5 + 0.15 * Math.sin(now * 2)) * k,
        );
      }
      drawParticles(pool, r, 1 + (feel.zk - 1) * 0.45);
      drawNumbers(r, cam);
      flushLights(r);
      // bljesak se brzo gasi; ekspozicija prati aktivna zatamnjenja
      flashA *= Math.exp(-dt * 9);
      flashC[3] = flashA;
      r.setScreen?.(flashA > 0.003 ? flashC : null, exposure());
      statsMs = (globalThis.performance?.now?.() ?? 0) - t0;
    },
    stats() {
      return {
        particles: liveParts,
        prims: prims.length,
        numbers: numbers.filter(m => m.live).length,
        ms: +statsMs.toFixed(2),
        quality,
      };
    },
  };
  const propLights = { map: null, list: [] };
  let snowAcc = 0;
  const SNOW = { mesh: 'box', size: 0.06, size1: 0.05, life: 5, gravity: 0, drag: 0, glow: 0.7, alpha: 0.85 },
    SNOW_C = [0.85, 0.9, 1];
  function collectPropLights(st) {
    propLights.map = st.map;
    propLights.list = [];
    const C = reg();
    for (const p of st.map.props ?? []) {
      const md = C?.model?.(p.model),
        def = p.light ?? md?.light ?? md?.meta?.light ?? (md?.glow?.length ? {} : null);
      if (!def) continue;
      if (st.well && Math.hypot(p.x - st.well.x, p.z - st.well.z) < 2) continue; // bunar ima svoje svetlo
      const h = md ? (md.meta?.height ?? 30) * md.voxel : 1.5;
      propLights.list.push({
        x: p.x,
        y: ground(p.x, p.z) + (def.y ?? h * 0.8),
        z: p.z,
        r: def.r ?? 6.5,
        c: col(def.color ?? '#ffa850'),
        i: def.i ?? 1.5,
        flicker: def.flicker ?? 0.25,
        seed: (p.x * 13.7 + p.z * 7.1) % 100,
      });
    }
  }
  function burstAt(x, z, n, o) {
    const g = ground(x, z);
    for (let i = 0; i < Math.round(n * Q.parts); i++) {
      const a = rnd() * TAU;
      particle(x, g + 0.15, z, Math.cos(a) * 1.2, 0.5, Math.sin(a) * 1.2, o, pick(o.color));
    }
  }
  // za merenje i rucnu proveru (alat za screenshotove cita window.__fx.stats())
  if (globalThis.window) globalThis.window.__fx = api;
  return api;
}
