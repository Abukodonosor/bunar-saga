// Crtanje snimka (prikaz B) na telefonu: isti modeli iz registra sadrzaja i ista pravila kao siege/draw.js, ali
// iz interpoliranih entiteta snimka (engine/net/snapshot.js), sa podesavanjima za slabije telefone (gfx).
import { MECH_LOOK } from '../logic/boss-alerts.js';
import { drawPaths } from '../engine/render/td-lines.js';
import { hex } from '../render/common.js';
import { FLAG } from '../engine/net/snapshot.js';

const FLY = 1.3;
const rotOf = face => Math.PI / 2 - (face ?? 0);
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
  GOLD = hex('#ffd23f'),
  WOOD = hex('#8a5a32'),
  RUBBLE = hex('#6a6058'),
  DARK = [0.12, 0.08, 0.12, 1],
  TELE = hex('#ff4a2a'); // upozorenje pred udar (isto kao na velikom ekranu)
const colorOf = c => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? hex(c) : [1, 1, 1]);
const REACH = colorOf('#9fd8ff'); // TD: krug dometa gradnje oko junaka
const SELECTED = colorOf('#ffd36b'); // TD: izabrana kula
const STRAY = colorOf('#ffb43a'); // TD: lutalica
const CP_LIT = colorOf('#9fe3ff'); // TD: kontrolna tacka kad talas prolazi

// heightAt(x, z) = visina tla (teren); gfx = gfxSettings(...) iz prefs.js
export function createSnapDraw(r, vox, content, sprite) {
  const missing = new Set();
  const model = id => {
    const md = id ? content.model(id) : null;
    if (!md) missing.add(id);
    return md;
  };

  function bar(x, y, z, k, w, color, h = 0.1) {
    r.sprite(x, y, z, w + 0.06, h + 0.04, sprite.WHITE, DARK);
    r.sprite(x - (w / 2) * (1 - k), y + 0.01, z, Math.max(0.001, w * k), h, sprite.WHITE, [...color, 1]);
  }

  function unit(u, heightAt, gfx, { lod = null, ring = null, barW = 0.8, mine = false } = {}) {
    const ground = heightAt(u.x, u.z),
      dead = u.flags & FLAG.dead,
      fly = u.flags & FLAG.fly,
      boss = u.flags & FLAG.boss,
      sink = dead ? Math.min(1, u.animT ?? 0) : 0,
      y = ground + (fly ? FLY : 0) - sink * 0.8,
      s = dead ? 1 - sink * 0.6 : 1;
    const md = model(u.model);
    let top;
    if (md) {
      vox.add(md, u.x, y, u.z, rotOf(u.face), dead ? 'idle' : u.anim, u.animT ?? 0, { lod, scale: s });
      top = (md.meta?.height ?? 34) * md.voxel * s;
    } else {
      const c = u.type === 'hero' ? hex('#f2c14e') : boss ? BOSS : hex('#7a4a8a');
      const hgt = boss ? 3 : u.type === 'hero' ? 1.6 : 1;
      r.shape('box', u.x, y, u.z, 0.6 * (boss ? 2 : 1), hgt * s, 0.6 * (boss ? 2 : 1), rotOf(u.face), c);
      top = hgt * s;
    }
    if (gfx.shadows || u.type === 'hero' || boss)
      r.blob(u.x, u.z, (u.r ?? 0.4) * 1.2 * s, fly ? 0.18 : 0.35, ground + 0.03);
    if (ring) r.ring(u.x, u.z, (u.r ?? 0.4) + (mine ? 0.35 : 0.25), ring, mine ? 1 : 0.9, ground + 0.04);
    if (!dead) {
      const k = Math.max(0, Math.min(1, u.hp));
      if (boss) bar(u.x, y + top + 0.5, u.z, k, 2.4, BOSS, 0.18);
      else if (u.type === 'hero' || k < 1) bar(u.x, y + top + 0.25, u.z, k, barW, k > 0.4 ? GREEN : RED);
    }
  }

  // kapija zamka (ENGINE.md 7.10): model 'gate' ako postoji, inace vrata od dasaka; srusena = gomila kamenja
  function gate(st, y, t) {
    const md = model(st.model);
    const broken = st.flags & FLAG.dead || st.hp <= 0;
    const rot = rotOf(st.face) - Math.PI / 2;
    if (md && !broken) vox.add(md, st.x, y, st.z, rot, st.anim, st.animT ?? t);
    else if (broken) {
      for (let i = -1; i <= 1; i++)
        r.shape('box', st.x + Math.cos(rot) * i * 0.9, y, st.z - Math.sin(rot) * i * 0.9, 0.8, 0.35, 0.7, i, RUBBLE);
    } else {
      const k = Math.max(0.15, st.hp);
      r.shape(
        'box',
        st.x,
        y,
        st.z,
        3,
        2.4,
        0.4,
        rot,
        WOOD.map(c => c * (0.6 + 0.4 * k)),
      );
      r.shape('box', st.x, y + 2.4, st.z, 3.3, 0.3, 0.6, rot, RUBBLE);
    }
    bar(st.x, y + 3.2, st.z, Math.max(0, st.hp), 2.6, broken ? RED : st.hp > 0.4 ? GREEN : GOLD, 0.16);
  }

  // upozorenje odlozenog udara (model tg-c / tg-k-<ugao> / tg-l-<sirina x10>, snapshots.js): obris treperi,
  // ispuna raste do udara (hp = koliko je ostalo)
  function telegraph(z, y, t) {
    const [, kind, arg] = z.model.split('-'),
      k = 1 - Math.max(0, Math.min(1, z.hp)),
      pulse = 0.75 + 0.25 * Math.sin(t * 22),
      dx = Math.cos(z.face),
      dz = Math.sin(z.face),
      rot = Math.atan2(dx, dz);
    if (kind === 'l') {
      const hw = (Number(arg) || 10) / 20,
        hl = z.r / 2;
      r.decal(z.x + dx * hl, y, z.z + dz * hl, hw, hl, rot, 2, 0.25, TELE, 0.35 * pulse, true);
      r.decal(z.x + dx * hl * k, y + 0.01, z.z + dz * hl * k, hw, hl * k, rot, 2, 0.25, TELE, 0.3 + 0.3 * k, true);
    } else if (kind === 'k') {
      const ang = ((Number(arg) || 90) * Math.PI) / 360;
      r.decal(z.x, y, z.z, z.r, z.r, rot, 3, ang, TELE, 0.35 * pulse, true);
      r.decal(z.x, y + 0.01, z.z, z.r * k, z.r * k, rot, 3, ang, TELE, 0.3 + 0.3 * k, true);
    } else {
      r.ring(z.x, z.z, z.r, TELE, 0.9 * pulse, y);
      r.blob(z.x, z.z, z.r * k, 0.25 + 0.25 * k, y - 0.01, TELE);
    }
  }

  const api = {
    missing,
    build: null, // TD: mesto za kulu (game3d.setBuild)
    rings: null, // TD: { reach, keep } dok je gradnja otvorena
    sel: null, // TD: izabrana kula { x, z, range }
    lit: [], // TD: kontrolne tacke koje svetle
    path: [], // TD: put cudovista kroz lavirint (game3d.setPath)
    // frame = interp.sample(...); meId = moj junak; color = moja boja
    draw(frame, heightAt, gfx, t) {
      drawPaths(r, api.path, heightAt, t);
      for (const [x, z] of api.lit ?? []) {
        const y = heightAt(x, z);
        r.ring(x, z, 2.4, CP_LIT, 0.8, y + 0.1);
        r.decal(x, y + 0.09, z, 2, 2, 0, 1, 0.04, CP_LIT, 0.3, true);
      }
      if (api.sel) {
        const q = api.sel,
          y = heightAt(q.x, q.z);
        r.ring(q.x, q.z, 1.5, SELECTED, 0.95, y + 0.09);
        if (q.range) {
          r.ring(q.x, q.z, q.range, SELECTED, 0.75, y + 0.1);
          r.decal(q.x, y + 0.09, q.z, q.range, q.range, 0, 1, 0.03, SELECTED, 0.35, true);
        }
      }
      if (api.build) {
        const b = api.build,
          x = b.cx + b.size / 2,
          z = b.cz + b.size / 2,
          y = heightAt(x, z),
          c = colorOf(b.ok ? '#7be07b' : '#e2453c');
        r.decal(x, y + 0.08, z, b.size / 2, b.size / 2, 0, 2, 0.35, c, 0.7, true);
        if (b.range) r.decal(x, y + 0.1, z, b.range, b.range, 0, 1, 0.03, c, 0.7, true);
        const me = frame.ents.find(e => e.id === frame.me),
          k = api.rings?.keep;
        if (me && api.rings?.reach) r.ring(me.x, me.z, api.rings.reach, REACH, 0.55, heightAt(me.x, me.z) + 0.06);
        if (k?.r) {
          const wy = heightAt(k.x, k.z) + 0.07;
          r.ring(k.x, k.z, k.r, colorOf('#e2453c'), 0.85 + 0.1 * Math.sin(t * 4), wy);
          r.decal(k.x, wy - 0.01, k.z, k.r, k.r, 0, 1, 0.04, colorOf('#e2453c'), 0.25, true);
        }
      }
      for (const z of frame.ents) {
        if (z.type !== 'zone') continue;
        const mech = MECH_LOOK[z.model];
        if (mech) {
          // marker mehanike bosa: pun ili isprekidan okvir, kugla je svetla i ima stub svetla (vidi se i bez boje)
          const c = colorOf(mech.color),
            y = heightAt(z.x, z.z) + 0.06;
          r.ring(z.x, z.z, z.r, c, 0.95, y);
          r.blob(z.x, z.z, z.r, mech.fill, y - 0.01, c);
          if (z.model.startsWith('orb-'))
            r.glow('oct', z.x, y + 0.8 + Math.sin(t * 4) * 0.15, z.z, 0.45, 0.45, 0.45, t, c, 0.95);
          continue;
        }
        if (z.model.startsWith('tg-')) {
          telegraph(z, heightAt(z.x, z.z) + 0.08, t);
          continue;
        }
        const c = colorOf(ZONE_COLOR[z.model] ?? '#ffffff'),
          y = heightAt(z.x, z.z) + 0.05;
        r.ring(z.x, z.z, z.r, c, 0.5 + 0.4 * z.hp, y);
        r.blob(z.x, z.z, z.r, 0.18 * z.hp + 0.05, y - 0.01, c);
      }
      for (const e of frame.ents) {
        switch (e.type) {
          case 'structure': {
            const y = heightAt(e.x, e.z);
            if (e.model === 'gate') gate(e, y, t);
            else {
              const md = model(e.model);
              if (md) vox.add(md, e.x, y, e.z, 0, e.anim ?? 'idle', e.animT ?? t);
              else r.shape('box', e.x, y, e.z, 2.4, 3, 2.4, 0, hex(e.model === 'icetower' ? '#9fe3ff' : '#5a3a2a'));
              bar(e.x, y + 4.2, e.z, e.hp, 2.6, e.model === 'icetower' ? hex('#9fe3ff') : RED, 0.16);
            }
            if (e.flags & FLAG.target) r.ring(e.x, e.z, (e.r ?? 1) + 0.5, RED, 0.95, y + 0.06);
            break;
          }
          case 'enemy':
          case 'summon': {
            const big = e.flags & (FLAG.boss | FLAG.elite);
            const lod = gfx.hordeLod === 'all' ? (e.flags & FLAG.boss ? null : 'horde') : big ? null : 'horde';
            unit(e, heightAt, gfx, { lod, barW: e.flags & FLAG.elite ? 1.4 : e.type === 'summon' ? 0.5 : 0.8 });
            if (e.flags & FLAG.target && !(e.flags & FLAG.dead))
              r.ring(e.x, e.z, (e.r ?? 0.4) + 0.45, RED, 0.95, heightAt(e.x, e.z) + 0.06);
            // TD lutalica: zuta oznaka iznad glave
            if (e.flags & FLAG.stray && !(e.flags & FLAG.dead))
              r.glow(
                'pyr',
                e.x,
                heightAt(e.x, e.z) + 2.6 + Math.sin(t * 5) * 0.15,
                e.z,
                0.35,
                0.45,
                0.35,
                0,
                STRAY,
                0.95,
                Math.PI,
              );
            break;
          }
          case 'hero':
            if (e.flags & FLAG.dead && e.animT > 1.2) break;
            unit(e, heightAt, gfx, { ring: colorOf(e.color), barW: 1.1, mine: !!(e.flags & FLAG.me) });
            break;
          case 'projectile': {
            const c = colorOf(SHOT_COLOR[e.model] ?? '#ffffff'),
              y = heightAt(e.x, e.z) + 0.9;
            r.shape('oct', e.x, y, e.z, 0.22, 0.22, 0.22, t * 6, c, 1, 0, 0, 0.8);
            break;
          }
        }
      }
    },
  };
  return api;
}
