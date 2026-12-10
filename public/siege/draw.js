// Crtanje sveta hero siege-a iz stanja simulacije: junaci, neprijatelji, prizvani, zgrade, projektili, zone.
// Samo CITA stanje. Modeli dolaze iz registra sadrzaja po id-u (u.model); kad model jos ne postoji, crta se
// jednostavan oblik, da igra bude igriva i dok sadrzaj nije gotov.
import { hex } from '../render/gl.js';

const HORDE_LOD = 'horde';
const FLY = 1.3; // visina letaca iznad tla
// smer simulacije (face = atan2(z, x)) -> rotacija modela koji gleda ka +z
const rotOf = face => Math.PI / 2 - (face ?? 0);
const STRUCT_MODEL = { barracks: 'barracks', iceTower: 'icetower' };
const ZONE_COLOR = {
  oluja: '#7fd3ff',
  munja: '#bfe9ff',
  livada: '#8bd45c',
  'magnetno-polje': '#9fb7ff',
  mravinjak: '#b07a3a',
  'biber-oblak': '#e0b050',
  'biber-vihor': '#f2c14e',
  kazan: '#7a5a8a',
  mraz: '#cfefff',
};
const SHOT_COLOR = {
  munja: '#bfe9ff',
  latica: '#ffb3d1',
  iskra: '#ffe08a',
  strela: '#d9c28a',
  kost: '#efe6d0',
  kap: '#4aa3df',
  kletva: '#9b5fd0',
  led: '#cfefff',
};
const RED = hex('#e2453c'),
  GREEN = hex('#67d15a'),
  BOSS = hex('#b04ad8'),
  DARK = [0.12, 0.08, 0.12, 1];

export function createSiegeDraw(r, vox, content, sprite) {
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

  function bar(x, y, z, k, w, color, h = 0.1) {
    r.sprite(x, y, z, w + 0.06, h + 0.04, sprite.WHITE, DARK);
    r.sprite(x - (w / 2) * (1 - k), y + 0.01, z, Math.max(0.001, w * k), h, sprite.WHITE, [...color, 1]);
  }

  // Jedna jedinica: model (ili zamena), senka, traka zivota.
  function unit(u, t, nav, { lod = null, ring = null, barW = 0.8, showBar = true, scale = 1 } = {}) {
    const ground = nav.height(u.x, u.z),
      dying = u.dead,
      sink = dying ? Math.min(1, u.animT ?? 0) : 0,
      y = ground + (u.fly ? FLY : 0) - sink * 0.8,
      s = scale * (dying ? 1 - sink * 0.6 : 1);
    const id = u.transformed ? (u.def?.transform?.model ?? `${u.model}-t`) : u.model;
    const md = model(id) ?? (u.transformed ? model(u.model) : null);
    let top = 1.8 * s;
    if (md) {
      vox.add(md, u.x, y, u.z, rotOf(u.face), dying ? 'idle' : u.anim, u.animT ?? 0, { lod, scale: s });
      top = (md.meta?.height ?? 34) * md.voxel * s;
    } else {
      // zamena: stub u boji strane (junak zlatan, neprijatelj ljubicast), da se vidi gde je ko
      const c = u.type === 'hero' ? hex('#f2c14e') : u.boss ? BOSS : hex('#7a4a8a');
      const hgt = u.boss ? 3 : u.type === 'hero' ? 1.6 : 1;
      r.shape('box', u.x, y, u.z, 0.6 * s * (u.boss ? 2 : 1), hgt * s, 0.6 * s * (u.boss ? 2 : 1), rotOf(u.face), c);
      top = hgt * s;
    }
    r.blob(u.x, u.z, (u.r ?? 0.4) * 1.2 * s, u.fly ? 0.18 : 0.35, ground + 0.03);
    if (ring) r.ring(u.x, u.z, (u.r ?? 0.4) + 0.25, ring, 0.9, ground + 0.04);
    if (showBar && !dying && u.maxHp > 0) {
      const k = Math.max(0, Math.min(1, u.hp / u.maxHp));
      if (u.boss) bar(u.x, y + top + 0.5, u.z, k, 2.4, BOSS, 0.18);
      else if (u.type === 'hero' || k < 1) bar(u.x, y + top + 0.25, u.z, k, barW, k > 0.4 ? GREEN : RED);
    }
  }

  return {
    draw(s, t, nav) {
      const here = e => (e.area ?? 'main') === s.area;
      // zone ispod svega (prsten + meka mrlja u boji zone)
      for (const z of s.zones ?? []) {
        if (!here(z)) continue;
        const c = colorOf(ZONE_COLOR[z.kind] ?? '#ffffff'),
          y = nav.height(z.x, z.z) + 0.05,
          k = z.dur > 0 ? Math.max(0, z.t / z.dur) : 1;
        r.ring(z.x, z.z, z.r, c, 0.5 + 0.4 * k, y);
        r.blob(z.x, z.z, z.r, 0.18 * k + 0.05, y - 0.01, c);
      }
      for (const st of s.structures ?? []) {
        if (!here(st) || st.dead) continue;
        const md = model(STRUCT_MODEL[st.kind] ?? st.kind),
          y = nav.height(st.x, st.z);
        if (md) vox.add(md, st.x, y, st.z, 0, st.anim ?? 'idle', st.animT ?? t);
        else r.shape('box', st.x, y, st.z, 2.4, 3, 2.4, 0, hex(st.kind === 'iceTower' ? '#9fe3ff' : '#5a3a2a'));
        bar(
          st.x,
          y + 4.2,
          st.z,
          Math.max(0, st.hp / st.maxHp),
          2.6,
          st.kind === 'iceTower' ? hex('#9fe3ff') : RED,
          0.16,
        );
      }
      // neprijatelji: horde u jednostavnijem LOD-u (300+ na ekranu), bosovi i elitni u punom
      for (const e of s.enemies ?? [])
        if (here(e)) unit(e, t, nav, { lod: e.boss || e.elite ? null : HORDE_LOD, barW: e.elite ? 1.4 : 0.8 });
      for (const m of s.summons ?? []) if (here(m)) unit(m, t, nav, { lod: HORDE_LOD, barW: 0.5 });
      for (const h of s.heroes ?? []) {
        if (!here(h) || (h.dead && (h.animT ?? 0) > 1.2)) continue;
        unit(h, t, nav, { ring: colorOf(h.color), barW: 1.1 });
        // zakljucana meta: crven prsten oko nje, jasno vidljiv
        const tg = h.target ? s.byId?.get(h.target) : null;
        if (tg && !tg.dead) r.ring(tg.x, tg.z, (tg.r ?? 0.4) + 0.45, RED, 0.95, nav.height(tg.x, tg.z) + 0.06);
      }
      for (const p of s.projectiles ?? []) {
        if (!here(p)) continue;
        const c = colorOf(SHOT_COLOR[p.kind] ?? '#ffffff'),
          y = nav.height(p.x, p.z) + 0.9;
        r.shape('oct', p.x, y, p.z, 0.22, 0.22, 0.22, t * 6, c, 1, 0, 0, 0.8);
      }
    },
  };
}
