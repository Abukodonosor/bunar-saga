// Crtanje sveta hero siege-a iz stanja simulacije: junaci, neprijatelji, prizvani, zgrade. Samo CITA stanje.
// Citljivost borbe: beli bljesak pogodjenih, boja statusa (omama, koren, usporenje...), vidljivo odbacivanje (skok
// sa lukom), zamah oruzja junaka iz blizine, indikator nisanjenja na tlu i jasna oznaka zakljucane mete. Vazne
// oznake rastu sa zumom kamere (feel.zk), pa se vide i kad je kamera daleko. Projektili, zone, cestice, svetla i
// brojevi stete su u fx.js. Modeli dolaze iz registra po id-u (u.model); bez modela se crta jednostavan oblik.
import { hex } from '../render/gl.js';
import { feel, abilityGeom } from './fx.js';
import { HERO_VFX } from '../content/vfx/index.js';
import { buildPreview, pathView, nextGates } from '../engine/sim/td.js';
import { drawPaths } from '../engine/render/td-lines.js';

const HORDE_LOD = 'horde';
const FLY = 1.3; // visina letaca iznad tla
const AIM_DEAD = 0.25; // isto kao u simulaciji: desna palica ispod ovoga = pustena
// smer simulacije (face = atan2(z, x)) -> rotacija modela koji gleda ka +z
const rotOf = face => Math.PI / 2 - (face ?? 0);
const STRUCT_MODEL = { barracks: 'barracks', iceTower: 'icetower' };
const RED = hex('#e2453c'),
  GREEN = hex('#67d15a'),
  BOSS = hex('#b04ad8'),
  DARK = [0.12, 0.08, 0.12, 1],
  WHITE = [1, 1, 1],
  YELLOW = hex('#ffe066'),
  LOCK = hex('#ff3b30'),
  ICE = hex('#9fe3ff'),
  ENEMY_RING = hex('#c0302a'),
  BUILD_OK = hex('#7be07b'),
  BUILD_NO = hex('#e2453c'),
  BUILD_REACH = hex('#9fd8ff'), // krug dometa gradnje oko junaka
  SELECTED = hex('#ffd36b'),
  RECALL = hex('#8fe3ff'), // povratak do Bunara: boja vode Bunara // izabrana TD kula (panel uz nju)
  STRAY = hex('#ffb43a'), // TD lutalica
  CP_LIT = hex('#9fe3ff'), // TD kontrolna tacka kad talas prolazi
  GATE_NEXT = hex('#ff9628'), // TD ulaz koji se otvara sledeci
  BUILD_WARN = hex('#ffc23a'),
  RUBBLE = hex('#4a4640'),
  CHARGE = hex('#8fe0ff'),
  LEVEL = hex('#ffd34e'),
  HP = hex('#6fd06a');
// boja tela po statusu (mnozi boju modela): citljivo i u gomili od 300
const STATUS_TINT = {
  stun: [1.2, 1.12, 0.7],
  root: [0.85, 1.05, 0.7],
  slow: [0.78, 0.9, 1.25],
  chill: [0.72, 0.92, 1.35],
  charged: [0.85, 0.97, 1.4],
  wet: [0.75, 0.86, 1.15],
  burning: [1.35, 0.8, 0.55],
  poison: [0.8, 1.3, 0.6],
  blind: [0.72, 0.72, 0.78],
  marked: [1.3, 0.78, 0.78],
};
const KNOCK_T = 0.24; // trajanje leta posle odbacivanja

export function createSiegeDraw(r, vox, content, sprite) {
  // dark fantasy (ENGINE 7.11): noc, mesec, baklje; grading i senke radi renderer
  r.setMood?.('night');
  if (globalThis.window) globalThis.window.__render = r; // za alate (merenje, screenshotovi stila)
  const warned = new Set();
  const model = id => {
    const md = content.model(id);
    if (!md && !warned.has(id)) {
      warned.add(id);
      console.warn(`[siege] model nedostaje: ${id} (crta se zamena)`);
    }
    return md;
  };
  const colorOf = c => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? hex(c) : [1, 1, 1]);
  const colors = new Map();
  const colorCached = c => {
    let v = colors.get(c);
    if (!v) colors.set(c, (v = colorOf(c)));
    return v;
  };
  // po jedinici: prosli polozaj i let posle odbacivanja (WeakMap: nestaje sa jedinicom)
  const motion = new WeakMap();
  const tint = [1, 1, 1, 0];
  let lastT = null,
    dt = 0;

  // boja trake sa alfom, jednom po boji (bez novog niza po traci u svakom frejmu)
  const rgbaCache = new Map();
  const rgba = c => {
    let v = rgbaCache.get(c);
    if (!v) rgbaCache.set(c, (v = [c[0], c[1], c[2], 1]));
    return v;
  };
  function bar(x, y, z, k, w, color, h = 0.1) {
    r.sprite(x, y, z, w + 0.06, h + 0.04, sprite.WHITE, DARK);
    r.sprite(x - (w / 2) * (1 - k), y + 0.01, z, Math.max(0.001, w * k), h, sprite.WHITE, rgba(color));
  }
  // svetla duz (zamah, oznake)
  function seg(x0, y0, z0, x1, y1, z1, w, c, a) {
    const dx = x1 - x0,
      dy = y1 - y0,
      dz = z1 - z0,
      l = Math.hypot(dx, dy, dz);
    if (l < 1e-4) return;
    r.glow('box', x0, y0, z0, w, l, w, Math.atan2(dx, dz), c, a, Math.acos(Math.max(-1, Math.min(1, dy / l))), 0);
  }
  // zamah oruzja: luk koji prelazi preko mete, tri koncentricne linije koje blede ka repu
  function slash(x, y, z, rad, th0, arc, k, c, a) {
    const e = 1 - (1 - Math.min(1, k * 1.3)) ** 3,
      head = th0 - arc / 2 + arc * e,
      trail = Math.min(arc * 0.75, 2.2),
      M = 9,
      fade = a * (1 - k * k),
      zk = feel.zk;
    for (let ring = 0; ring < 3; ring++) {
      const rr = rad * (1 - ring * 0.13);
      for (let i = 0; i < M; i++) {
        const t0 = head - (trail * i) / M,
          t1 = head - (trail * (i + 1)) / M,
          f = 1 - i / M;
        seg(
          x + Math.cos(t0) * rr,
          y - ring * 0.05,
          z + Math.sin(t0) * rr,
          x + Math.cos(t1) * rr,
          y - ring * 0.05,
          z + Math.sin(t1) * rr,
          0.13 * (0.35 + 0.65 * f) * zk,
          ring ? c : WHITE,
          fade * f * (1 - ring * 0.25),
        );
      }
    }
  }

  // Odbacivanje: sim pomera jedinicu odjednom; ovde se skok vidi kao kratak let u luku sa starog mesta.
  function knock(u, t) {
    let m = motion.get(u);
    if (!m) {
      motion.set(u, (m = { px: u.x, pz: u.z, ox: 0, oz: 0, kt: -9, hop: 0 }));
      return m;
    }
    const d = Math.hypot(u.x - m.px, u.z - m.pz),
      normal = (u.speed ?? 5) * dt * 1.6 + 0.12;
    // skok (leap) sim sam vodi kroz vazduh: to nije odbacivanje
    if (!u.leap && d > Math.max(0.45, normal) && d < 14 && dt > 0) {
      // ako je jos u letu, nastavi od trenutne vidljive tacke
      const e = Math.min(1, (t - m.kt) / KNOCK_T),
        rest = 1 - (1 - (1 - e) ** 2);
      m.ox = m.px - u.x + m.ox * rest;
      m.oz = m.pz - u.z + m.oz * rest;
      m.kt = t;
      m.hop = u.type === 'hero' ? 0 : Math.min(0.9, d * 0.35);
      if (u.type !== 'hero' && feel.knocks.length < 24) feel.knocks.push({ x: u.x, z: u.z });
    }
    m.px = u.x;
    m.pz = u.z;
    return m;
  }

  // Jedna jedinica: model (ili zamena), senka, traka zivota, bljesak pogotka, boja statusa, let posle udarca.
  // Povratak do Bunara (R) dok traje kanalisanje: runski krug na tlu koji se okrece, isecak koji se puni (napredak),
  // stub svetla koji raste i iskre koje se dizu. Crta se iz stanja junaka svaki frejm, pa prekid nestaje odmah.
  function recallChannel(h, pos, t, total, nav) {
    const p = Math.max(0, Math.min(1, 1 - (h.recall.t ?? 0) / total)),
      gy = nav.height(pos.x, pos.z) + 0.05,
      R = 1.35;
    r.decal(pos.x, gy, pos.z, R, R, 0, 4, t * 0.7, RECALL, 1, true);
    r.decal(pos.x, gy, pos.z, R, R, 0, 1, 0.06, RECALL, 1, true);
    r.decal(pos.x, gy + 0.005, pos.z, R * 0.72, R * 0.72, 0, 1, 0.08, RECALL, 0.8, true);
    r.decal(pos.x, gy + 0.01, pos.z, R * 0.7, R * 0.7, t * 0.2, 3, Math.max(0.02, p * Math.PI), RECALL, 0.32, true);
    for (let i = 0; i < 6; i++) {
      const a = t * 0.9 + (i / 6) * Math.PI * 2;
      r.glow(
        'star',
        pos.x + Math.cos(a) * R * 0.86,
        gy + 0.08,
        pos.z + Math.sin(a) * R * 0.86,
        0.22,
        0.04,
        0.22,
        a,
        RECALL,
        0.9,
      );
    }
    r.glow('cyl', pos.x, gy, pos.z, 0.5, 0.4 + 3.2 * p, 0.5, 0, RECALL, 0.03 + 0.06 * p);
    for (let i = 0; i < 12; i++) {
      const k = (t * (0.5 + p) + i / 12) % 1,
        a = i * 2.4 + t * 2;
      r.glow(
        'oct',
        pos.x + Math.cos(a) * (0.7 - k * 0.4),
        gy + k * (1 + 2.5 * p),
        pos.z + Math.sin(a) * (0.7 - k * 0.4),
        0.07,
        0.07,
        0.07,
        a,
        RECALL,
        1 - k,
      );
    }
  }
  function unit(u, t, nav, { lod = null, ring = null, barW = 0.8, showBar = true, scale = 1, spirit = false } = {}) {
    // preobrazaj (nivo 10): veci junak i kad nema poseban '-t' model
    if (u.transformed && u.def?.transform?.scale) scale *= u.def.transform.scale;
    const dying = u.dead,
      dieT = dying ? (u.deadT ?? u.animT ?? 0) : 0;
    if (dying && dieT > 0.45 && u.type !== 'hero') return;
    const m = knock(u, t),
      kk = Math.min(1, (t - m.kt) / KNOCK_T),
      left = kk < 1 ? (1 - kk) * (1 - kk) : 0,
      x = u.x + m.ox * left,
      z = u.z + m.oz * left,
      hop = kk < 1 ? Math.sin(Math.PI * kk) * m.hop : 0;
    if (kk >= 1) m.ox = m.oz = 0;
    const ground = nav.height(x, z),
      sink = dying ? Math.min(1, dieT / (u.type === 'hero' ? 1 : 0.45)) : 0,
      y = ground + (u.fly ? FLY : 0) - (u.type === 'hero' ? sink * 0.8 : 0) + hop + (u.air ?? 0) * 1.8,
      s = scale * (dying ? 1 - sink * (u.type === 'hero' ? 0.6 : 0.85) : 1);
    // boja: beli bljesak kad je pogodjen, pa boja statusa
    tint[0] = tint[1] = tint[2] = 1;
    tint[3] = 0;
    const ht = feel.hitT.get(u.id);
    if (ht !== undefined) {
      const f = 1 - (t - ht) / 0.14;
      if (f > 0) tint[3] = (u.type === 'hero' ? 0.4 : 0.55) * f;
      else if (t - ht > 1) feel.hitT.delete(u.id);
    }
    if (dying) tint[3] = Math.max(tint[3], 0.8 * (1 - sink));
    // prizvani u liku junaka (Enkidu, mamci, sestre vile...): utvarno plavicasti, da se ne mesaju sa pravim junacima
    if (spirit) ((tint[0] *= 0.7), (tint[1] *= 0.85), (tint[2] *= 1.25));
    let stunned = false,
      marked = false,
      rooted = false;
    const sts = u.statuses;
    if (sts && sts.length)
      for (let i = 0; i < sts.length; i++) {
        const id = sts[i].id,
          c = STATUS_TINT[id];
        if (c) ((tint[0] *= c[0]), (tint[1] *= c[1]), (tint[2] *= c[2]));
        if (id === 'stun') stunned = true;
        else if (id === 'marked') marked = true;
        else if (id === 'root') rooted = true;
      }
    const id = u.transformed ? (u.def?.transform?.model ?? `${u.model}-t`) : u.model;
    const md = model(id) ?? (u.transformed ? model(u.model) : null);
    let top;
    if (md) {
      // povratak (R): junak drzi podignute ruke iz svoje magije dok kanalise (isto za hyper i pixel modele)
      const anim = dying ? 'idle' : u.recall ? 'cast' : u.anim,
        animT = u.recall ? 0.4 + 0.02 * Math.sin(t * 5) : (u.animT ?? 0);
      vox.add(md, x, y, z, rotOf(u.face), anim, animT, { lod, scale: s, tint });
      top = (md.meta?.height ?? 34) * md.voxel * s;
    } else {
      // zamena: stub u boji strane (junak zlatan, neprijatelj ljubicast), da se vidi gde je ko
      const c = u.type === 'hero' ? hex('#f2c14e') : u.boss ? BOSS : hex('#7a4a8a');
      const hgt = u.boss ? 3 : u.type === 'hero' ? 1.6 : 1;
      r.shape('box', x, y, z, 0.6 * s * (u.boss ? 2 : 1), hgt * s, 0.6 * s * (u.boss ? 2 : 1), rotOf(u.face), c);
      top = hgt * s;
    }
    r.blob(x, z, (u.r ?? 0.4) * 1.2 * s, u.fly ? 0.18 : 0.35, ground + 0.03);
    if (ring) r.ring(x, z, (u.r ?? 0.4) + 0.25, ring, 0.9, ground + 0.04);
    if (dying) return;
    // omamljen: zvezdice kruze iznad glave; obelezen: crvena strelica; vezan: koren oko nogu
    if (stunned)
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + (i * Math.PI * 2) / 3,
          sz = 0.16 * Math.min(1.6, feel.zk);
        r.glow('star', x + Math.cos(a) * 0.35, y + top + 0.12, z + Math.sin(a) * 0.35, sz, sz * 0.5, sz, a, YELLOW, 1);
      }
    if (marked) {
      const b = Math.sin(t * 6) * 0.08,
        sz = 0.28 * Math.min(1.8, feel.zk);
      r.glow('pyr', x, y + top + 0.75 + b + sz * 1.2, z, sz, sz * 1.2, sz, t * 2, RED, 0.95, Math.PI, 0);
    }
    if (rooted) r.decal(x, ground + 0.05, z, (u.r ?? 0.4) + 0.3, (u.r ?? 0.4) + 0.3, 0, 1, 0.35, ROOT, 0.8, false);
    if (showBar && u.maxHp > 0) {
      const k = Math.max(0, Math.min(1, u.hp / u.maxHp));
      if (u.boss) bar(x, y + top + 0.5, z, k, 2.4, BOSS, 0.18);
      else if (u.type === 'hero' || k < 1) bar(x, y + top + 0.25, z, k, barW, k > 0.4 ? GREEN : RED);
    }
    return { x, z, y, top };
  }
  const ROOT = hex('#6b4528');
  // Velicina prizvanih: `scale` iz podataka magije (unit.scale), inace model junaka na ~0.75 + utvarna boja.
  let summonIdx = null;
  function summonScale(modelId) {
    if (!summonIdx) {
      summonIdx = new Map();
      const heroModels = new Set(content.heroes.map(h => h.model ?? h.id));
      const scan = list => {
        for (const e of list ?? []) {
          if (e.type === 'summon' && e.unit?.model && !summonIdx.has(e.unit.model)) {
            const hm = heroModels.has(e.unit.model);
            summonIdx.set(e.unit.model, { scale: e.unit.scale ?? (hm ? 0.75 : 1), spirit: hm });
          }
          scan(e.effects);
        }
      };
      for (const h of content.heroes) {
        for (const ab of h.abilities ?? []) scan(ab.effects);
        for (const up of Object.values(h.transform?.upgrades ?? {})) scan(up.effects);
        if (h.passive) scan(h.passive.effects);
      }
    }
    return summonIdx.get(modelId) ?? { scale: 1, spirit: false };
  }

  // Napad iz blizine: luk zamaha kroz metu (junaci, elitni i bosovi), boja po junaku iz VFX zapisa.
  function swing(u, pos, color, range, arcDeg) {
    if (u.anim !== 'attack' || !pos) return;
    const k = (u.animT ?? 0) / 0.26;
    if (k < 0 || k >= 1) return;
    slash(pos.x, pos.y + 0.75, pos.z, range, u.face ?? 0, (arcDeg * Math.PI) / 180, k, color, 1);
  }

  // Indikator nisanjenja na tlu: smer osnovnog napada + oblik spremnih magija (linija, kupa, krug na tacki).
  function aimIndicator(h, pos, nav, color) {
    const inp = h.input;
    if (!inp || inp.ax === undefined) return;
    const al = Math.hypot(inp.ax, inp.ay);
    if (al <= AIM_DEAD) return;
    const dx = inp.ax / al,
      dz = inp.ay / al,
      rot = Math.atan2(dx, dz),
      y = nav.height(pos.x, pos.z) + 0.09,
      zk = feel.zk;
    // napad: tanka linija do dometa i vrh strelice
    const reach = Math.max(1.5, (h.range ?? 2) + 0.4);
    r.decal(
      pos.x + (dx * reach) / 2,
      y,
      pos.z + (dz * reach) / 2,
      0.06 * zk,
      reach / 2,
      rot,
      2,
      0.6,
      WHITE,
      0.45,
      true,
    );
    r.decal(pos.x + dx * (reach - 0.55), y, pos.z + dz * (reach - 0.55), 0.6, 0.6, rot, 3, 0.5, WHITE, 0.6, true);
    const abs = h.def?.abilities ?? [];
    const slot = Number.isInteger(inp.slot) ? inp.slot : Number.isInteger(h.aimSlot) ? h.aimSlot : -1;
    let shown = 0;
    for (let i = 0; i < abs.length && shown < 3; i++) {
      const ab = abs[i];
      if (slot >= 0 ? i !== slot : (h.cds?.[i] ?? 0) > 0) continue;
      if (slot < 0 && ab.target !== 'aim' && ab.target !== 'point') continue;
      const up = h.transformed ? h.def?.transform?.upgrades?.[ab.id] : null,
        g = abilityGeom(ab, h.level ?? 1, up?.radius ?? 1),
        a = slot >= 0 ? 0.75 : 0.4;
      shown++;
      if (g.shape === 'line') {
        r.decal(
          pos.x + (dx * g.len) / 2,
          y,
          pos.z + (dz * g.len) / 2,
          g.w / 2,
          g.len / 2,
          rot,
          2,
          0.18,
          color,
          a,
          true,
        );
      } else if (g.shape === 'cone') {
        r.decal(pos.x, y, pos.z, g.r, g.r, rot, 3, ((g.angle ?? 90) * Math.PI) / 360, color, a, true);
      } else if (g.shape === 'wall') {
        // zid: poprecno na nisan, na dometu magije
        const d = Math.min(g.range || 6, 6),
          px = pos.x + dx * d,
          pz = pos.z + dz * d;
        r.decal(px, nav.height(px, pz) + 0.09, pz, g.len / 2, g.w / 2, rot, 2, 0.3, color, a, true);
      } else if (g.shape === 'circle' || g.shape === 'point') {
        // simulacija nisanjenu magiju na tacku spusta na gomilu u smeru nisana (ili na kraj dometa)
        const d = (g.range || 6) * 0.85,
          px = pos.x + dx * d,
          pz = pos.z + dz * d,
          py = nav.height(px, pz) + 0.09;
        r.decal(px, py, pz, g.r, g.r, 0, 1, 0.1, color, a, true);
        r.decal(px, py, pz, 0.25 * zk, 0.25 * zk, 0, 0, 0, color, a, true);
        r.decal(pos.x + (dx * d) / 2, y, pos.z + (dz * d) / 2, 0.04 * zk, d / 2, rot, 2, 0.5, color, a * 0.6, true);
      } else if (slot >= 0) r.decal(pos.x, y, pos.z, g.r, g.r, 0, 1, 0.1, color, a, true);
    }
  }

  // Zakljucana meta: crveni isprekidan prsten koji se okrece + strelica iznad glave; trenutna meta napada: tanak prsten.
  function targetMarker(tg, nav, t, locked) {
    const y = nav.height(tg.x, tg.z) + 0.07,
      rr = (tg.r ?? 0.4) + 0.5,
      zk = feel.zk;
    if (!locked) {
      r.decal(tg.x, y, tg.z, rr, rr, 0, 1, 0.12, WHITE, 0.45, true);
      return;
    }
    r.decal(tg.x, y, tg.z, rr * 1.15, rr * 1.15, 0, 4, t * 0.8, LOCK, 1, true);
    r.decal(tg.x, y, tg.z, rr, rr, 0, 1, 0.16, LOCK, 0.8, false);
    const md = content.model(tg.model),
      top = md ? (md.meta?.height ?? 30) * md.voxel : 1.2,
      b = Math.sin(t * 5) * 0.1,
      sz = 0.35 * Math.min(2.2, zk);
    r.glow(
      'pyr',
      tg.x,
      y + top + (tg.fly ? FLY : 0) + 0.9 + sz * 1.3 + b,
      tg.z,
      sz,
      sz * 1.3,
      sz,
      t * 3,
      LOCK,
      1,
      Math.PI,
      0,
    );
  }

  return {
    draw(s, t, nav, cursor = null) {
      dt = lastT === null || t < lastT ? 0 : Math.min(0.1, t - lastT);
      lastT = t;
      const here = e => (e.area ?? 'main') === s.area;
      for (const st of s.structures ?? []) {
        if (!here(st) || st.dead) continue;
        const md = model(STRUCT_MODEL[st.kind] ?? st.kind),
          y = nav.height(st.x, st.z);
        const ht = feel.hitT.get(st.id),
          f = ht !== undefined ? Math.max(0, 1 - (t - ht) / 0.12) : 0;
        tint[0] = tint[1] = tint[2] = 1;
        tint[3] = 0.5 * f;
        if (md) vox.add(md, st.x, y, st.z, 0, st.anim ?? 'idle', st.animT ?? t, { tint });
        else r.shape('box', st.x, y, st.z, 2.4, 3, 2.4, 0, hex(st.kind === 'iceTower' ? '#9fe3ff' : '#5a3a2a'));
        bar(st.x, y + 4.2, st.z, Math.max(0, st.hp / st.maxHp), 2.6, st.kind === 'iceTower' ? ICE : RED, 0.16);
      }
      // predstraze i kuce sela (model i ruševinu crta teren): traka zivota samo dok je ostecena, plava za predstrazu
      if (s.area === 'main')
        for (const list of [s.outposts, s.houses])
          for (const d of list ?? [])
            if (!d.broken && d.hp < d.maxHp - 0.5) {
              const y = nav.height(d.x, d.z);
              bar(
                d.x,
                y + (d.kind === 'outpost' ? 3.8 : 3.2),
                d.z,
                d.hp / d.maxHp,
                2.2,
                d.kind === 'outpost' ? HP : RED,
                0.14,
              );
            }
      // kule igraca (TD rezim): model po nivou, krug u boji graditelja, zvezdice nivoa, zivot kad je ostecena
      for (const tw of s.td?.towers ?? []) {
        const md = model(tw.model),
          y = nav.height(tw.x, tw.z),
          charged = tw.chargeT > 0;
        tint[0] = tint[1] = tint[2] = tw.broken ? 0.32 : charged ? 1.25 : 1;
        tint[3] = 0;
        // rusevina: potonula, tamna, sa razbacanim kamenjem; vidi se da tu moze da se obnovi
        if (md)
          vox.add(md, tw.x, y - (tw.broken ? 0.75 : 0), tw.z, tw.broken ? 0.12 : 0, tw.anim ?? 'idle', tw.animT ?? t, {
            tint,
          });
        if (tw.broken)
          for (let k = 0; k < 6; k++)
            r.shape(
              'box',
              tw.x + Math.sin(k * 2.1 + tw.x) * 0.95,
              y,
              tw.z + Math.cos(k * 1.7 + tw.z) * 0.95,
              0.34,
              0.22 + (k % 3) * 0.08,
              0.3,
              k,
              RUBBLE,
            );
        r.decal(tw.x, y + 0.05, tw.z, 1.05, 1.05, 0, 1, 0.12, colorCached(tw.owner?.color), 0.55, true);
        if (charged) r.ring(tw.x, tw.z, 1.3 + 0.1 * Math.sin(t * 9), CHARGE, 0.8, y + 0.08);
        for (let k = 0; k < tw.level; k++)
          r.glow('oct', tw.x + (k - (tw.level - 1) / 2) * 0.34, y + 0.35, tw.z + 1.12, 0.2, 0.2, 0.2, 0, LEVEL, 0.85);
        if (tw.hp < tw.maxHp) bar(tw.x, y + 3.1, tw.z, Math.max(0, tw.hp / tw.maxHp), 1.8, tw.broken ? RED : HP, 0.14);
      }
      // TD: put cudovista na zahtev bilo kog igraca (h.tdPath), a zatvorena staza uvek crveno
      if (s.td && !s.over) {
        const all = (s.heroes ?? []).some(h => h.tdPath);
        drawPaths(
          r,
          pathView(s).lanes.filter(l => all || !l.open),
          (x, z) => nav.height(x, z),
          t,
        );
      }
      // TD: ulaz koji se otvara sledeci: narandzast pulsirajuci prsten i svetlo na kapiji (svi sledeci)
      if (s.td && !s.over) {
        const nx = nextGates(s);
        for (const g of nx?.lanes ?? []) {
          const y = nav.height(g.x, g.z),
            k = (Math.sin(t * 4) + 1) / 2;
          r.ring(g.x, g.z, 3 + k * 1.5, GATE_NEXT, 0.9 - k * 0.5, y + 0.12);
          r.decal(g.x, y + 0.1, g.z, 3, 3, 0, 1, 0.05, GATE_NEXT, 0.3, true);
          r.glow('pyr', g.x, y + 6 + k * 0.6, g.z, 0.9, 1.1, 0.9, 0, GATE_NEXT, 0.95, Math.PI);
        }
      }
      // TD: kontrolna tacka svetli kratko kad je cudoviste prodje (s.td.cpT: kljuc tacke -> vreme)
      if (s.td?.cpT)
        for (const [key, t0] of s.td.cpT) {
          const age = (s.t ?? 0) - t0;
          if (age > 1.2) continue;
          const [x, z] = key.split(',').map(Number),
            y = nav.height(x, z),
            a = 1 - age / 1.2;
          r.ring(x, z, 2.2 + age, CP_LIT, 0.9 * a, y + 0.1);
          r.decal(x, y + 0.09, z, 2, 2, 0, 1, 0.04, CP_LIT, 0.35 * a, true);
        }
      // TD: kula koju je igrac kliknuo (h.tdSel, panel uz nju): zlatni okvir otiska i krug dometa
      if (s.td && !s.over)
        for (const h of s.heroes ?? []) {
          const tw = h.tdSel ? s.td.byId.get(h.tdSel) : null;
          if (!tw || h.dead || !here(h)) continue;
          const y = nav.height(tw.x, tw.z),
            n = s.mode?.td?.build?.size ?? 2;
          r.ring(tw.x, tw.z, n * 0.75, SELECTED, 0.95, y + 0.09);
          if (!tw.def.wall && tw.range) {
            r.ring(tw.x, tw.z, tw.range, SELECTED, 0.75, y + 0.1);
            r.decal(tw.x, y + 0.09, tw.z, tw.range, tw.range, 0, 1, 0.03, SELECTED, 0.35, true);
          }
        }
      // TD: mesto i domet kule koju igrac drzi u ruci (h.tdPick): ispred junaka, a za racunar ispod misa (`cursor`).
      // Uz to krug dometa gradnje oko junaka i mali crveni krug oko Bunara u kom se ne gradi.
      if (s.td && !s.over) {
        const g = s.td.grid,
          reachR = s.mode?.td?.build?.reach ?? 3.5;
        let keepShown = false;
        const picks = []; // Three backend: polja u dometu i duh kule (r.dress('build')); stari renderer ga nema
        for (const h of s.heroes ?? []) {
          if (h.dead || !here(h) || !h.tdPick) continue;
          const pick = { x: h.x, z: h.z, reach: reachR, spot: null };
          picks.push(pick);
          r.ring(h.x, h.z, reachR, BUILD_REACH, 0.55, nav.height(h.x, h.z) + 0.06);
          if (!keepShown && g?.well) {
            keepShown = true;
            const wy = nav.height(g.well.x, g.well.z) + 0.07;
            r.ring(g.well.x, g.well.z, g.keep, BUILD_NO, 0.85 + 0.1 * Math.sin(t * 4), wy);
            r.decal(g.well.x, wy - 0.01, g.well.z, g.keep, g.keep, 0, 1, 0.04, BUILD_NO, 0.25, true);
          }
          const n = s.mode?.td?.build?.size ?? 2;
          const at =
            cursor?.hero === h ? { cx: Math.round(cursor.x - n / 2), cz: Math.round(cursor.z - n / 2) } : undefined;
          const p = buildPreview(s, h, at);
          if (!p) continue;
          pick.spot = { cx: p.cx, cz: p.cz, n, ok: p.ok, closes: p.closes };
          const cx = p.cx + n / 2,
            cz = p.cz + n / 2,
            c = !p.ok ? BUILD_NO : p.closes ? BUILD_WARN : BUILD_OK, // zuto: zatvara put, kula postaje meta
            y = nav.height(cx, cz);
          r.decal(cx, y + 0.08, cz, n / 2, n / 2, 0, 2, 0.35, c, 0.7, true);
          if (p.range) r.decal(cx, y + 0.1, cz, p.range, p.range, 0, 1, 0.03, c, 0.7, true);
        }
        if (picks.length) r.dress?.('build', { nav, grid: g, cell: s.td.cell, picks });
      }
      // neprijatelji: horde u jednostavnijem LOD-u (300+ na ekranu), bosovi i elitni u punom
      for (const e of s.enemies ?? []) {
        if (!here(e)) continue;
        const pos = unit(e, t, nav, {
          lod: e.boss || e.elite ? null : HORDE_LOD,
          barW: e.elite ? 1.4 : 0.8,
          scale: e.champion ? 1.3 : 1, // elitno cudoviste visih tezina: veci isti model
        });
        // tamnocrven krug ispod: neprijatelj se cita i na tamnom tlu
        if (pos) {
          const rr = (e.r ?? 0.4) + (e.boss ? 0.5 : 0.2);
          r.decal(
            pos.x,
            nav.height(pos.x, pos.z) + 0.05,
            pos.z,
            rr,
            rr,
            0,
            1,
            0.22,
            ENEMY_RING,
            e.boss || e.elite ? 0.8 : 0.45,
            true,
          );
        }
        if ((e.boss || e.elite) && pos && e.range < 3) swing(e, pos, e.boss ? BOSS : RED, (e.range ?? 1.5) + 0.6, 120);
        // TD lutalica (izasla iz koridora zbog guzve): zuta oznaka iznad glave i isprekidan put ispred nje
        if (pos && e.td?.stray) {
          const y = nav.height(pos.x, pos.z);
          r.glow('pyr', pos.x, y + 2.6 + Math.sin(t * 5) * 0.15, pos.z, 0.35, 0.45, 0.35, 0, STRAY, 0.95, Math.PI);
          const c = e.td.path?.cells ?? [],
            w = s.td?.grid.w ?? 1;
          for (let k = (e.td.path?.k ?? 0) + 2; k < c.length && k < (e.td.path?.k ?? 0) + 40; k += 3) {
            const x = (c[k] % w) + 0.5,
              z = Math.floor(c[k] / w) + 0.5;
            r.decal(x, nav.height(x, z) + 0.08, z, 0.22, 0.22, 0, 1, 0, STRAY, 0.7, true);
          }
        }
      }
      for (const m of s.summons ?? []) {
        if (!here(m)) continue;
        const sc = summonScale(m.model);
        unit(m, t, nav, { lod: HORDE_LOD, barW: 0.5, scale: sc.scale, spirit: sc.spirit });
      }
      for (const h of s.heroes ?? []) {
        if (!here(h) || (h.dead && (h.animT ?? 0) > 1.2)) continue;
        const hc = colorCached(h.color);
        const pos = unit(h, t, nav, { ring: hc, barW: 1.1 });
        if (!pos) continue;
        // svetionik u boji igraca: junak se nadje i kad je kamera daleko
        const zk = feel.zk,
          gy = nav.height(pos.x, pos.z) + 0.06;
        r.decal(pos.x, gy, pos.z, 0.95 * zk, 0.95 * zk, 0, 0, 0, hc, 0.22, true);
        if (zk > 1.3) r.decal(pos.x, gy, pos.z, 1.1 * zk, 1.1 * zk, 0, 1, 0.12, hc, 0.7, true);
        const vfx = HERO_VFX[h.heroId],
          melee = (h.def?.class ?? h.def?.attack?.kind) === 'melee';
        if (melee) {
          const cl = h.def?.attack?.cleave,
            arcDeg = typeof cl === 'object' ? (cl.arc ?? 150) : 150,
            rad = (typeof cl === 'object' ? cl.r : null) ?? Math.max(1.3, (h.range ?? 1.5) + 0.2);
          swing(h, pos, colorCached(vfx?.slash ?? '#fff1c8'), rad, arcDeg);
        }
        aimIndicator(h, pos, nav, colorCached(vfx?.color ?? h.color));
        if (h.recall) recallChannel(h, pos, t, s.mode?.recall?.channel ?? 3, nav);
        // zakljucana meta: jasno vidljiva; inace tanka oznaka trenutne mete napada
        const tg = h.target ? s.byId?.get(h.target) : null;
        if (tg && !tg.dead) targetMarker(tg, nav, t, true);
        else if (h.atk) {
          const at = s.byId?.get(h.atk);
          if (at && !at.dead) targetMarker(at, nav, t, false);
        }
      }
    },
  };
}
