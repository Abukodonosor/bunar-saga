// Rezija kamere velikog ekrana (vlasnik: kamera). main.js samo zove lobby()/game() svaki frejm.
// Pravila: svi zivi junaci su UVEK u kadru (udaljavanje je brzo, priblizavanje sporo), pretnje blizu junaka
// (bos, napadnut bunar) ulaze u kadar samo ako ne traze mnogo veci pogled, blago vodjenje u pravcu kretanja,
// van bojista se vidi najvise margina. Granice zuma se izvode iz mape (map.play / size), ne iz brojeva.
import {
  createCamera,
  applyView,
  fitView,
  viewLimits,
  clampToRect,
  growToFit,
  pointsInView,
} from '../engine/render/camera.js';
import { PLAYER_CHOICES } from '../render/choices.js';

export const TUNING = Object.freeze({
  minView: [30, 17], // najblizi pogled (polja): ~30 sirine na 16:9 (blizi start; kamera se sama odaljava po potrebi)
  limitMargin: 3, // najdalji pogled = ceo bojiste + ovoliko polja
  edgeMargin: 5, // koliko sme da se vidi van bojista
  edgeSafe: 0.86, // uz ivicu mape junak sme blize rubu ekrana (inace bi kamera bezala van mape)
  safe: 0.78, // cilj: junaci u srednjih 78% ekrana (mesto za HUD i za kretanje)
  hardSafe: 0.92, // tvrda granica: preko ovoga kamera odmah skace nazad
  zoomOut: 7, // brzina udaljavanja (1/s): brzo, da junak ne izadje
  zoomIn: 1.2, // brzina priblizavanja (1/s): sporo i mirno
  follow: 3, // brzina pracenja centra (1/s)
  lead: 0.7, // vodjenje: s unapred u pravcu kretanja
  maxLead: 4, // najvise polja vodjenja
  threatNear: 20, // bos se uzima u obzir ako je ovoliko blizu nekog junaka
  wellNear: 30, // napadnut bunar: koliko daleko od junaka
  wellHot: 3, // s posle poslednje stete bunar se racuna kao napadnut
  threatZoom: 1.5, // pretnja sme da prosiri pogled najvise ovoliko puta
  biasMin: -0.75, // rucni zum (log2): -0,75 = blize, +1,5 = dalje
  biasMax: 1.5,
  maxShake: 1.6, // polja
});

const expK = (rate, dt) => 1 - Math.exp(-rate * Math.max(0, dt));

// Pravougaonik u kom je tim: arena ili bojiste mape.
export function areaRect(map, s) {
  if (s?.areaRect) return s.areaRect;
  return map.play ?? [0, 0, map.size?.[0] ?? 96, map.size?.[1] ?? 96];
}

// Cilj kadra (CISTO): { x, z, viewW } za tacke junaka, pretnje, vodjenje i rucni zum.
// opts: { heroes: [[x,z]], lead: [[x,z]], threats: [[x,z]], rect, aspect, bias, limits }
export function frameTarget(cam, { heroes, lead = [], threats = [], rect, aspect, bias = 0, limits }, T = TUNING) {
  const { minW, maxW } = limits ?? viewLimits(cam, rect, aspect, { minView: T.minView, margin: T.limitMargin });
  const opt = { safe: T.safe, minW, maxW };
  const core = [...heroes, ...lead];
  let f = fitView(cam, core, aspect, opt);
  if (threats.length) {
    const g = fitView(cam, [...core, ...threats], aspect, opt);
    if (g.viewW <= Math.max(f.viewW * T.threatZoom, minW * 1.25)) f = g;
  }
  // rucni zum pomera i donju granicu, da domacin moze malo blize kad su junaci zajedno
  let w = Math.min(Math.max(f.viewW * 2 ** bias, minW * 2 ** Math.min(0, bias)), maxW);
  let t = clampToRect(cam, f.x, f.z, w, aspect, rect, T.edgeMargin);
  t = growToFit(cam, t.x, t.z, t.viewW, aspect, heroes, { safe: T.edgeSafe, maxW });
  w = t.viewW;
  return { x: t.x, z: t.z, viewW: w, minW, maxW };
}

// Jedan korak pracenja (CISTO osim izmene `cam`): asimetricno (brzo napolje, sporo unutra), pa tvrda provera da
// su junaci u kadru. Vraca cam.
export function stepCamera(cam, target, heroes, aspect, dt, T = TUNING) {
  if (!cam.started) {
    cam.started = true;
    cam.cx = target.x;
    cam.cz = target.z;
    cam.viewW = target.viewW;
  } else {
    const out = target.viewW > cam.viewW;
    const kz = expK(out ? T.zoomOut : T.zoomIn, dt),
      kc = expK(out ? Math.max(T.follow, T.zoomOut * 0.8) : T.follow, dt);
    cam.viewW += (target.viewW - cam.viewW) * kz;
    cam.cx += (target.x - cam.cx) * kc;
    cam.cz += (target.z - cam.cz) * kc;
  }
  applyView(cam, cam.cx, cam.cz, cam.viewW, aspect);
  if (heroes.length && !pointsInView(cam, heroes, T.hardSafe)) {
    const g = growToFit(cam, cam.cx, cam.cz, cam.viewW, aspect, heroes, {
      safe: T.hardSafe,
      maxW: Math.max(target.maxW ?? Infinity, cam.viewW),
    });
    cam.cx = g.x;
    cam.cz = g.z;
    cam.viewW = g.viewW;
  }
  return cam;
}

// Drmanje: zbir sinusa nesamerljivih frekvencija (glatko, bez nasumicnosti), gasi se kvadratno.
export function shakeOffset(shakes, t, max = TUNING.maxShake) {
  let a = 0;
  for (const k of shakes) {
    const left = 1 - (t - k.t0) / k.dur;
    if (left > 0) a += k.amp * left * left;
  }
  a = Math.min(a, max);
  if (a <= 0) return [0, 0];
  return [
    a * (0.6 * Math.sin(t * 31.7 + 1.3) + 0.4 * Math.sin(t * 53.3 + 4.1)),
    a * (0.6 * Math.sin(t * 27.1 + 2.7) + 0.4 * Math.sin(t * 47.9 + 0.5)),
  ];
}

const lowFx = () => {
  if (!PLAYER_CHOICES.graphics) return false; // izbor je sakriven: uvek pun prikaz (drmanje kamere)
  try {
    return globalThis.localStorage?.getItem('tda.fx') === 'low';
  } catch {
    return false;
  }
};

// opts.listen = false: bez tastature i tocka (testovi)
export function createDirector({ map, listen = true, tuning = TUNING }) {
  const T = tuning;
  const cam = createCamera({ bounds: map.play, x: map.well.x, z: map.well.z, minView: T.minView });
  const st = {
    t: 0,
    bias: 0,
    reduced: lowFx(),
    shakes: [],
    vel: new Map(), // id -> { x, z, vx, vz }
    area: null,
    wellHp: null,
    wellHitT: -1e9,
    limits: null,
    limitsKey: '',
    // gledalac: 'auto' (svi junaci u kadru), 'follow' (jedan junak, po pid-u), 'free' (rucno, WASD/mis/tocak)
    mode: 'auto',
    followId: null,
    free: null, // { x, z, viewW } cilj slobodne kamere
  };
  const limitsFor = (rect, aspect) => {
    const key = `${rect.join(',')}|${aspect.toFixed(3)}`;
    if (key !== st.limitsKey) {
      st.limitsKey = key;
      st.limits = viewLimits(cam, rect, aspect, { minView: T.minView, margin: T.limitMargin });
    }
    return st.limits;
  };
  const finish = aspect => {
    let ox = 0,
      oz = 0;
    if (!st.reduced && st.shakes.length) {
      st.shakes = st.shakes.filter(k => st.t - k.t0 < k.dur);
      const k = cam.viewW / T.minView[0]; // drmanje je isto na ekranu bez obzira na zum
      [ox, oz] = shakeOffset(st.shakes, st.t, T.maxShake).map(v => v * k);
    }
    applyView(cam, cam.cx, cam.cz, cam.viewW, aspect, ox, oz);
  };
  // slobodna kamera zumira svoj pogled (u granicama mape), ostali nacini menjaju rucnu korekciju kadra
  const zoomBy = d => {
    if (st.mode === 'free' && st.free) {
      const L = st.limits;
      st.free.viewW = Math.min(L?.maxW ?? Infinity, Math.max(L?.minW ?? 1, st.free.viewW * 2 ** d));
      return st.bias;
    }
    return (st.bias = Math.min(T.biasMax, Math.max(T.biasMin, st.bias + d)));
  };
  const toFree = () => {
    if (st.mode !== 'free' || !st.free)
      st.free = { x: cam.cx ?? map.well.x, z: cam.cz ?? map.well.z, viewW: cam.viewW };
    st.mode = 'free';
  };

  if (listen && typeof addEventListener === 'function') {
    // tocak i +/-: rucna korekcija preko automatskog kadra (domacin)
    addEventListener('wheel', e => zoomBy(Math.sign(e.deltaY) * 0.15), { passive: true });
    addEventListener('keydown', e => {
      if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') zoomBy(-0.25);
      else if (e.key === '-' || e.code === 'NumpadSubtract') zoomBy(0.25);
      else if (e.code === 'Digit0' || e.code === 'Numpad0') st.bias = 0;
    });
  }

  return {
    cam,
    get bias() {
      return st.bias;
    },
    setBias: v => (st.bias = Math.min(T.biasMax, Math.max(T.biasMin, +v || 0))),
    zoomBy,
    // --- gledalac
    get mode() {
      return st.mode;
    },
    get followId() {
      return st.followId;
    },
    // 'auto' | 'free' | 'follow' (id = pid junaka)
    setMode(m, id = null) {
      if (m === 'free') return toFree();
      st.mode = m === 'follow' && id !== null && id !== undefined ? 'follow' : 'auto';
      st.followId = st.mode === 'follow' ? id : null;
      st.free = null;
    },
    // slobodna kamera: smer sa ekrana (x desno, y nadole), brzina u sirinama pogleda u sekundi
    pan(x, y, dt, rate = 0.9) {
      if (!x && !y) return;
      toFree();
      st.free.x += x * st.free.viewW * rate * dt;
      st.free.z += y * st.free.viewW * rate * dt;
    },
    // prevlacenje misem: pomeraj u pikselima platna sirine `w` (tlo "prati" mis)
    drag(dx, dy, w) {
      if (!(w > 0)) return;
      toFree();
      const k = st.free.viewW / w;
      st.free.x -= dx * k;
      st.free.z -= (dy * k) / Math.max(0.3, Math.sin(cam.pitch ?? 1)); // nagnuta kamera: dubina je duza
    },
    // amp u poljima (na najblizem zumu), dur u s; vise drmanja se sabira do granice
    shake(amp, dur = 0.3) {
      if (st.reduced || !(amp > 0) || !(dur > 0)) return;
      st.shakes.push({ amp: Math.min(amp, T.maxShake), dur: Math.min(dur, 2), t0: st.t });
      if (st.shakes.length > 8) st.shakes.shift();
    },
    setReduced(v) {
      st.reduced = !!v;
      if (st.reduced) st.shakes.length = 0;
    },
    get reduced() {
      return st.reduced;
    },
    // lobby: kamera lagano kruzi iznad bunara
    lobby(t, dt, aspect) {
      st.t += dt;
      const rect = areaRect(map, null),
        limits = limitsFor(rect, aspect);
      const p = [[map.well.x + Math.sin(t * 0.1) * 6, map.well.z + Math.cos(t * 0.1) * 4]];
      const tg = frameTarget(cam, { heroes: p, rect, aspect, bias: st.bias, limits }, T);
      stepCamera(cam, tg, [], aspect, dt, T);
      finish(aspect);
    },
    // partija: uokviri zive junake u oblasti u kojoj je tim
    game(s, dt, aspect) {
      st.t += dt;
      if (st.area !== s.area) {
        st.area = s.area;
        cam.started = false; // teleport u arenu i nazad: rez, ne vozi se preko praznine
        st.vel.clear();
      }
      const rect = areaRect(map, s),
        limits = limitsFor(rect, aspect);
      const alive = s.heroes.filter(h => !h.dead && (h.area ?? 'main') === s.area);
      const heroes = alive.map(h => [h.x, h.z]);
      // vodjenje: glatka brzina svakog junaka
      const lead = [];
      const ks = expK(4, dt);
      for (const h of alive) {
        let v = st.vel.get(h.id);
        if (!v) st.vel.set(h.id, (v = { x: h.x, z: h.z, vx: 0, vz: 0 }));
        if (dt > 0) {
          let ix = (h.x - v.x) / dt,
            iz = (h.z - v.z) / dt;
          if (Math.hypot(ix, iz) > 20) ix = iz = 0; // skok (povratak, teleport) nije kretanje
          v.vx += (ix - v.vx) * ks;
          v.vz += (iz - v.vz) * ks;
        }
        v.x = h.x;
        v.z = h.z;
        let lx = v.vx * T.lead,
          lz = v.vz * T.lead;
        const l = Math.hypot(lx, lz);
        if (l > T.maxLead) ((lx *= T.maxLead / l), (lz *= T.maxLead / l));
        if (l > 0.5) lead.push([h.x + lx, h.z + lz]);
      }
      // pretnje: bos blizu junaka, bunar koji je skoro primio stetu
      const threats = [];
      const nearHero = (x, z, r) => heroes.some(p => Math.hypot(p[0] - x, p[1] - z) <= r);
      for (const e of s.enemies) {
        if (e.boss && !e.dead && (e.area ?? 'main') === s.area && nearHero(e.x, e.z, T.threatNear))
          threats.push([e.x, e.z]);
      }
      if (st.wellHp !== null && s.well.hp < st.wellHp - 1e-6) st.wellHitT = st.t;
      st.wellHp = s.well.hp;
      if (s.area === 'main' && st.t - st.wellHitT < T.wellHot && nearHero(s.well.x, s.well.z, T.wellNear))
        threats.push([s.well.x, s.well.z]);
      if (!heroes.length) heroes.push([s.well?.x ?? map.well.x, s.well?.z ?? map.well.z]);
      if (st.mode === 'free' && st.free) {
        // slobodna: drzi se bojista (ne odlazi u prazninu), bez pravila "svi junaci u kadru"
        const c = clampToRect(cam, st.free.x, st.free.z, st.free.viewW, aspect, rect, T.edgeMargin);
        Object.assign(st.free, { x: c.x, z: c.z, viewW: c.viewW });
        stepCamera(cam, { x: c.x, z: c.z, viewW: c.viewW, maxW: limits.maxW }, [], aspect, dt, T);
        return finish(aspect);
      }
      const fh = st.mode === 'follow' ? s.heroes.find(h => h.pid === st.followId) : null;
      if (fh && (fh.area ?? 'main') === s.area) {
        // prati jednog junaka: samo on (i njegovo vodjenje) u kadru, bez pretnji
        const one = [[fh.x, fh.z]],
          v = st.vel.get(fh.id),
          ld = v && Math.hypot(v.vx, v.vz) > 0.5 ? [[fh.x + v.vx * T.lead * 0.5, fh.z + v.vz * T.lead * 0.5]] : [];
        const tg = frameTarget(cam, { heroes: one, lead: ld, rect, aspect, bias: st.bias, limits }, T);
        stepCamera(cam, tg, one, aspect, dt, T);
        return finish(aspect);
      }
      const tg = frameTarget(cam, { heroes, lead, threats, rect, aspect, bias: st.bias, limits }, T);
      stepCamera(cam, tg, alive.length ? heroes : [], aspect, dt, T);
      finish(aspect);
    },
  };
}
