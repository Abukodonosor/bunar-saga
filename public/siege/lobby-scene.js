// 3D lobi velikog ekrana: trg oko fontane (Bunar), svi junaci u krugu na postoljima (gotovi osvetljeni, nacrti
// zatamnjeni "uskoro"), a svaki igrac vodi svog duha u svojoj boji i bira junaka stajanjem pored njega (prsten
// napretka). Izabrani junak igra animaciju magije i dobija prsten boje igraca. Imena i oznake BLIZU/DALEKO su
// HTML natpisi iznad glava (ostri na TV-u), pozicionirani projekcijom kroz kameru ovog prizora.
import { hex } from '../render/gl.js';
import { modelHeight } from '../engine/voxel/builder.js';
import { createCamera, frameCamera } from '../engine/render/camera.js';
import { tx, onLang } from './lang.js';
import { esc, setHtml, setStyle, setClass, setHidden } from './ui-dom.js';
import { heroClass, rosterOrder, displayNames } from './ui-format.js';
import { heroRing, createLobbyPick } from './lobby-pick.js';

const RING_R = 7.5, // poluprecnik kruga junaka (van fenjera oko bunara)
  PLAZA_R = 10,
  PODIUM_H = 0.3;
const STONE = [0.86, 0.82, 0.72],
  STONE_DARK = [0.55, 0.52, 0.5],
  GOLD = [1, 0.8, 0.3];

// opts: r (renderer), vox (voxel renderer), content, nav, map; hostId (racunar kao igrac, bez nadimka)
export function createLobbyScene({ r, vox, content, nav, map, hostId = 'host' }) {
  const center = { x: map.well.x, z: map.well.z };
  const heroes = rosterOrder(content.heroes),
    slots = heroRing(heroes, center, RING_R, 0.42),
    pick = createLobbyPick({ center, plaza: PLAZA_R, inner: 3.2, slots });
  const cam = createCamera({ pitch: 0.85, fovy: 0.6 });
  const groundY = (x, z) => nav?.height?.(x, z) ?? 0;
  const heightOf = new Map(
    heroes.map(h => {
      const md = content.model(h.model ?? h.id);
      return [h.id, md ? modelHeight(md) * md.voxel : 2];
    }),
  );

  // ---------------- HTML natpisi (jedan po junaku + jedan po duhu)
  const layer = typeof document !== 'undefined' ? document.getElementById('lobby-tags') : null;
  const tags = new Map();
  function buildTags() {
    if (!layer) return;
    layer.textContent = '';
    tags.clear();
    for (const s of slots) {
      const h = content.hero(s.id),
        cls = heroClass(h),
        e = document.createElement('div');
      e.className = `htag${s.draft ? ' draft' : ''}`;
      e.innerHTML =
        `<b>${esc(h.name)}</b><span class="row"><span class="cls ${cls}">${esc(tx(`class.${cls}`))}</span>` +
        `<small>${esc(s.draft ? tx('soon') : tx(`role.${h.role}`))}</small></span><span class="owners"></span>`;
      layer.append(e);
      tags.set(s.id, { e, owners: e.querySelector('.owners') });
    }
  }
  buildTags();
  onLang(buildTags);
  const ghostTags = new Map();
  function ghostTag(id) {
    let g = ghostTags.get(id);
    if (!g && layer) {
      const e = document.createElement('div');
      e.className = 'gtag';
      layer.append(e);
      ghostTags.set(id, (g = { e }));
    }
    return g;
  }

  const remPx = () =>
    typeof document === 'undefined' ? 16 : parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

  // svet -> piksel na ekranu (null iza kamere)
  function project(x, y, z) {
    const v = cam.vp,
      w = v[3] * x + v[7] * y + v[11] * z + v[15];
    if (w <= 0) return null;
    const nx = (v[0] * x + v[4] * y + v[8] * z + v[12]) / w,
      ny = (v[1] * x + v[5] * y + v[9] * z + v[13]) / w;
    return [((nx + 1) / 2) * innerWidth, ((1 - ny) / 2) * innerHeight];
  }
  const place = (e, p) => {
    setHidden(e, !p);
    if (p) setStyle(e, 'transform', `translate(${Math.round(p[0])}px, ${Math.round(p[1])}px) translate(-50%, -100%)`);
  };

  function syncAvatars(players) {
    for (const id of players.keys()) pick.join(id);
    for (const id of [...pick.avatars.keys()])
      if (!players.has(id)) {
        pick.leave(id);
        ghostTags.get(id)?.e.remove();
        ghostTags.delete(id);
      }
  }

  return {
    cam,
    slots,
    // duhovi igraca (id -> { x, z, near, t }), samo za citanje (provera, alati)
    avatars: pick.avatars,
    progress: id => pick.progress(id),
    // ulaz leve palice / WASD u lobiju: { mx, my }
    input: (id, inp) => pick.input(id, inp),
    // pomeri duhove; vraca nove izbore [{ id, hero }] koje main.js upisuje u players[id].hero
    step(dt, players) {
      syncAvatars(players);
      return pick.step(dt, id => players.get(id)?.hero ?? null);
    },
    // crta trg, junake i duhove; vraca kameru za r.draw / terrain.draw
    draw(t, players, aspect) {
      syncAvatars(players);
      // trg u sredini ekrana; ceo krug sa natpisima staje izmedju kartica levo i desno
      // slobodan deo ekrana izmedju kartice sa QR kodom (levo) i spiska igraca (desno), u rem iz siege.css
      const rem = remPx(),
        W = innerWidth || 1,
        left = (12.3 * rem) / W,
        right = (15.8 * rem) / W,
        free = Math.max(0.35, 1 - left - right - 0.02);
      const viewW = Math.max(17.5 * aspect, (2 * RING_R + 8) / free);
      frameCamera(
        cam,
        center.x + ((right - left) / 2) * viewW + Math.sin(t * 0.12) * 0.3,
        center.z + 0.4,
        viewW,
        aspect,
      );
      const gy = groundY(center.x, center.z);
      r.shape('cyl', center.x, gy - 0.08, center.z, PLAZA_R * 2 + 1.5, 0.12, PLAZA_R * 2 + 1.5, 0, STONE_DARK);
      r.shape('cyl', center.x, gy - 0.04, center.z, PLAZA_R * 2, 0.12, PLAZA_R * 2, 0, STONE);
      // ko je koga izabrao
      const owners = new Map();
      for (const p of players.values()) {
        if (!owners.has(p.hero)) owners.set(p.hero, []);
        owners.get(p.hero).push(p);
      }
      for (const s of slots) {
        const h = content.hero(s.id),
          md = content.model(h.model ?? h.id),
          y = groundY(s.x, s.z),
          mine = owners.get(s.id) ?? [];
        r.shape('hex', s.x, y, s.z, 1.7, PODIUM_H, 1.7, s.face, s.draft ? STONE_DARK : mine.length ? GOLD : STONE);
        if (md)
          vox.add(
            md,
            s.x,
            y + PODIUM_H,
            s.z,
            s.face,
            mine.length ? 'cast' : 'idle',
            mine.length ? (t * 0.8) % 1.5 : t + s.x,
            s.draft ? { tint: [0.42, 0.42, 0.5, 0] } : {},
          );
        mine.forEach((p, i) => r.ring(s.x, s.z, 1.05 + i * 0.22, hex(p.color), 0.95, y + PODIUM_H + 0.03));
        const tg = tags.get(s.id);
        if (tg) {
          place(tg.e, project(s.x, y + PODIUM_H + (heightOf.get(s.id) ?? 2) + 0.25, s.z));
          setClass(tg.e, 'picked', mine.length > 0);
          setHtml(tg.owners, mine.map(p => `<i style="background:${esc(p.color)}"></i>`).join(''));
        }
      }
      // duhovi igraca: lebdeca kapljica u boji igraca, prsten ispod i prsten napretka oko junaka koga bira
      let i = 0;
      for (const [id, a] of pick.avatars) {
        const p = players.get(id),
          seat = [...players.keys()].indexOf(id) + 1;
        if (!p) continue;
        const c = hex(p.color),
          y = groundY(a.x, a.z),
          bob = Math.sin(t * 3 + i++) * 0.12;
        r.blob(a.x, a.z, 0.45, 0.3, y + 0.02);
        r.ring(a.x, a.z, 0.55, c, 0.9, y + 0.04);
        r.shape('cone', a.x, y + 0.35 + bob, a.z, 0.75, 0.8, 0.75, a.face, c, 0.85, 0, 0, 0.5);
        r.shape('ball', a.x, y + 0.85 + bob, a.z, 0.62, 0.62, 0.62, a.face, c, 0.9, 0, 0, 0.6);
        r.shape('ball', a.x - 0.12, y + 1.08 + bob, a.z + 0.27, 0.13, 0.15, 0.08, 0, [0.1, 0.08, 0.15]);
        r.shape('ball', a.x + 0.12, y + 1.08 + bob, a.z + 0.27, 0.13, 0.15, 0.08, 0, [0.1, 0.08, 0.15]);
        const k = pick.progress(id),
          target = a.near && slots.find(s => s.id === a.near);
        if (target && k > 0) {
          const ty = groundY(target.x, target.z) + PODIUM_H + 0.05;
          r.ring(target.x, target.z, 1.9 - k * 0.85, c, 0.5 + k * 0.5, ty);
        }
        const g = ghostTag(id);
        if (g) {
          const isHost = id === hostId,
            n = displayNames(isHost ? '' : p.name, isHost ? tx('keyboard') : tx('playerN', { n: seat }));
          setHtml(
            g.e,
            `<b style="--pc:${esc(p.color)}">${esc(n.main || '?')}</b>${k > 0 ? `<i class="prog" style="--p:${k.toFixed(2)}"></i>` : ''}`,
          );
          place(g.e, project(a.x, y + 1.6 + bob, a.z));
        }
      }
      return cam;
    },
  };
}
