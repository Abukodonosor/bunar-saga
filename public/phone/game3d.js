// Prikaz B: igra na telefonu. Ceo ekran je 3D svet iz snimaka domacina (engine/net/snapshot.js), kamera prati MOG
// junaka, crta se ~100 ms iza domacina (glatko). Telefon nista ne odlucuje: dodir na neprijatelja samo javlja metu.
// Ucitava se tek kad igrac ukljuci B (dinamicki import iz ui.js), pa kontroler A ostaje lak.
import contentIndex from '../content/index.js';
import { createRegistry } from '../engine/content/registry.js';
import { createRenderer } from '../render/three/renderer.js';
import * as sprite from '../render/sprites.js';
import { createVoxelRenderer } from '../render/three/voxel.js';
import { createTerrain } from '../engine/render/terrain.js';
import { createCamera, updateCamera, pickGround } from '../engine/render/camera.js';
import { aimAt, boundsFor } from './cam-aim.js';
import { createClientTable, decodeSnap, createInterp } from '../engine/net/snapshot.js';
import { createSnapDraw } from './draw-snap.js';
import { gfxSettings, weakDevice } from './prefs.js';
import { createAutoQuality } from '../engine/render/autoquality.js';
import { nearestFoe } from './logic.js';
import { followModelStyle } from '../render/model-style.js';

// parent: element u koji ide platno (ispod palica i HUD-a). opts: { gfx: 'low'|'high', onGap() }
export function createGame3D(parent, opts = {}) {
  const content = createRegistry(contentIndex);
  const canvas = document.createElement('canvas');
  canvas.className = 'g3d';
  parent.prepend(canvas);
  const r = createRenderer(canvas);
  r.setAtlas(sprite.buildAtlas());
  const vox = createVoxelRenderer(r);
  followModelStyle(vox); // isti stil modela kao na velikom ekranu ovog uredjaja
  const sdraw = createSnapDraw(r, vox, content, sprite);
  const table = createClientTable();
  const interp = createInterp({ delay: 100 });
  // Jedinica pogleda (sirina i dubina); stvarni pogled je VIEW x zoom, gde zoom dolazi iz zoom.js (viewScale: vec na
  // podrazumevanom zumu 1,3 ili vise, jer je igrac na 19 polja bio preblizu).
  const VIEW = [19, 9];
  let zoom = 1.3;
  const cam = createCamera({
    minView: VIEW.map(v => v * zoom),
    maxView: VIEW.map(v => v * zoom),
    margin: 1,
    smooth: 6,
  });
  // Cilj kamere: junak uvek u kadru, granica je oblast u kojoj stoji (igriva oblast, arena, soba): cam-aim.js
  // focus: dok je gornja polovina ekrana zauzeta panelom (glasanje, izbor), junak se pokazuje nize
  let focus = 0;
  function aim(x, z, aspect) {
    const w = Math.max(VIEW[0], VIEW[1] * aspect) * zoom,
      p = aimAt(cam, x, z, w, aspect, boundsFor(curMap, x, z), 2);
    return focus ? { x: p.x, z: p.z - (w / aspect) * focus } : p;
  }
  let bld = new Map(); // stanja predstraza i kuca sela (setBuildings)
  let terrain = null,
    curMap = null, // podaci mape (oblasti za granicu kamere)
    mapId = null,
    level = opts.gfx ?? 'low',
    gfx = null,
    running = false,
    raf = 0,
    last = performance.now(),
    lastFrame = null;
  const st = { snaps: 0, bytes: 0, first: 0, last: 0, gaps: 0, frames: 0, fpsT: performance.now(), fps: 0 };

  // Rezolucija: renderer racuna platno kao clientWidth x min(dpr, 2); da bi telefon crtao sa `scale` piksela po CSS
  // pikselu, platno se pravi manje i rasiri CSS transformacijom (bez izmene renderera).
  // auto: nivo menja autoquality po vremenu frejma (cilj 30 fps na telefonu u prikazu B)
  let auto = null,
    prevMs = null; // vreme proslog frejma (za automatski kvalitet)
  function applyGfx() {
    const dpr = devicePixelRatio || 1,
      weak = weakDevice();
    if (level === 'auto' && !auto) auto = createAutoQuality({ fps: 30, start: weak ? 'low' : 'medium' });
    if (level !== 'auto') auto = null;
    gfx = gfxSettings(auto ? auto.level : level, dpr, weak);
    r.setGfx(gfx.render);
    const k = gfx.scale / Math.min(dpr, 2);
    canvas.style.width = `${100 * k}%`;
    canvas.style.height = `${100 * k}%`;
    canvas.style.transform = k === 1 ? '' : `scale(${1 / k})`;
    r.setPost(gfx.outline ? { outline: 1 } : null);
  }
  applyGfx();

  function ensureMap(id) {
    if (!id || id === mapId) return;
    const map = content.map(id);
    if (!map) return;
    terrain?.dispose();
    mapId = id;
    // kao na velikom ekranu: mapa ciji mod nema kapije zamka (TD) ih ne crta
    const noGates = content.modes.some(m => m.map === id && m.castle?.gates === false);
    terrain = createTerrain(r, map, {
      castleStructures: !noGates,
      buildingState: id => bld.get(id) ?? 0, // predstraze i kuce sela: cela / gori / ruševina (iz pogleda domacina)
      drawProp: (rr, p, y, t) => {
        const md = content.model(p.model);
        if (md) vox.add(md, p.x, y, p.z, p.rot ?? 0, 'idle', t);
      },
    });
    // centar kamere ne steze updateCamera (cam.bounds bi ga drzao u igrivoj oblasti i u areni, daleko od junaka);
    // granicu po oblasti u kojoj je junak racuna aim (cam-aim.js)
    cam.bounds = null;
    curMap = map;
    opts.onMap?.(map);
    cam.started = false;
  }
  const heightAt = (x, z) => terrain?.heightAt(x, z) ?? 0;
  // tacka sveta (lift = visina iznad tla) -> CSS pikseli prozora
  function toScreen(x, z, lift = 0.5) {
    const v = cam.vp;
    if (!v) return null;
    const y = heightAt(x, z) + lift;
    const w = v[3] * x + v[7] * y + v[11] * z + v[15];
    const nx = (v[0] * x + v[4] * y + v[8] * z + v[12]) / w,
      ny = (v[1] * x + v[5] * y + v[9] * z + v[13]) / w;
    const b = canvas.getBoundingClientRect();
    return { x: b.left + ((nx + 1) / 2) * b.width, y: b.top + ((1 - ny) / 2) * b.height };
  }

  function frame(ms) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.25, (ms - last) / 1000);
    last = ms;
    const f = interp.sample(performance.now());
    lastFrame = f;
    const aspect = r.resize();
    r.begin();
    if (f) {
      ensureMap(f.map);
      const me = f.ents.find(e => e.id === f.me);
      if (me) updateCamera(cam, { points: [aim(me.x, me.z, aspect)], aspect, dt });
      else updateCamera(cam, { points: [{ x: cam.cx, z: cam.cz }], aspect, dt });
      terrain?.draw(cam, ms / 1000, 1);
      sdraw.draw(f, heightAt, gfx, ms / 1000);
    } else updateCamera(cam, { points: [{ x: cam.cx, z: cam.cz }], aspect, dt });
    r.draw(cam);
    api.onFrame?.(f?.ents ?? [], toScreen);
    st.frames++;
    if (auto && prevMs !== null && auto.feed(ms - prevMs)) applyGfx();
    prevMs = ms;
    if (ms - st.fpsT > 1000) {
      st.fps = Math.round((st.frames * 1000) / (ms - st.fpsT));
      st.frames = 0;
      st.fpsT = ms;
    }
  }

  const api = {
    canvas,
    // poruka { k: 'snap' } sa domacina; vraca false kad fale niske (ui javlja domacinu da posalje ponovo)
    push(d, size = 0) {
      const res = decodeSnap(d, table);
      if (!res) return true;
      if (res.gap) {
        st.gaps++;
        opts.onGap?.();
        return false;
      }
      const now = performance.now();
      interp.push(res.frame, now);
      st.snaps++;
      st.bytes += size;
      st.first ||= now;
      st.last = now;
      return true;
    },
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    // posle povratka u B: stari snimci ne vaze (domacin salje celu tabelu ponovo)
    reset() {
      interp.clear();
      table.match = null;
      table.list = [''];
    },
    // sirina pogleda kao mnozilac VIEW (zoom.js, viewScale): kamera se do nje pomera glatko
    setZoom(z) {
      zoom = z;
      cam.minView = cam.maxView = VIEW.map(v => v * z);
    },
    get zoom() {
      return zoom;
    },
    // sirina pogleda koja je sada na ekranu (za proveru)
    get viewW() {
      return cam.viewW;
    },
    setGfx(l) {
      level = l;
      applyGfx();
    },
    get gfx() {
      return { level, ...gfx };
    },
    get ready() {
      return interp.size > 0; // stigao bar jedan snimak (crtanje moze da kasni dok je tab u pozadini)
    },
    // dodir na ekranu (CSS pikseli u odnosu na prozor) -> { id } najblizeg neprijatelja ili { tap: { x, z } } ili null
    pick(px, py) {
      if (!cam.inv) return null;
      const b = canvas.getBoundingClientRect(); // posle transformacije: stvarna velicina na ekranu
      const nx = ((px - b.left) / b.width) * 2 - 1,
        ny = 1 - ((py - b.top) / b.height) * 2;
      const g = pickGround(cam, nx, ny, heightAt);
      if (!g) return null;
      // prst pada na TELO modela (iznad tla): prvo najblizi neprijatelj na ekranu (do 40 px od sredine tela),
      // pa tek onda najblizi tacki na tlu
      let best = null,
        bd = 40 * 40;
      for (const e of lastFrame?.ents ?? []) {
        if (!(e.flags & 128) || e.flags & 1 || e.type === 'projectile' || e.type === 'zone') continue;
        const p = toScreen(e.x, e.z, e.type === 'structure' ? 1.5 : 0.6);
        const d = p ? (p.x - px) ** 2 + (p.y - py) ** 2 : Infinity;
        if (d < bd) ((bd = d), (best = e));
      }
      const foe = best ?? (lastFrame ? nearestFoe(lastFrame.ents, g.x, g.z) : null);
      return foe ? { id: foe.id, x: g.x, z: g.z } : { tap: { x: g.x, z: g.z } };
    },
    // TD: nasa kula ili zid pod prstom (telo na ekranu do 44 px od sredine, ili tlo do 1,3 polja od sredine);
    // vraca { x, z } sredinu kule (domacin trazi kulu na tom polju) ili null
    pickTower(px, py) {
      if (!cam.inv || !lastFrame) return null;
      const b = canvas.getBoundingClientRect();
      const g = pickGround(cam, ((px - b.left) / b.width) * 2 - 1, 1 - ((py - b.top) / b.height) * 2, heightAt);
      let best = null,
        bd = 44 * 44;
      for (const e of lastFrame.ents) {
        if (e.type !== 'structure' || e.flags & 128) continue;
        const p = toScreen(e.x, e.z, 1.4);
        let d = p ? (p.x - px) ** 2 + (p.y - py) ** 2 : Infinity;
        if (g && Math.hypot(e.x - g.x, e.z - g.z) < 1.3) d = 0;
        if (d < bd) ((bd = d), (best = e));
      }
      return best ? { x: best.x, z: best.z } : null;
    },
    // stil modela iz podesavanja telefona (render/model-style.js), vazi odmah
    setModelStyle(s) {
      vox.setModelStyle(s);
    },
    // deo dubine pogleda za koji se junak pokazuje nize (0 = sredina); kamera do toga ide glatko
    setFocus(f) {
      focus = f;
    },
    // TD: kontrolne tacke koje svetle (talas prolazi): [[x, z], ...]
    setLit(list) {
      sdraw.lit = list;
    },
    // TD: izabrana kula { x, z, range, wall } (krug dometa na tlu) ili null
    setSel(sel) {
      sdraw.sel = sel ? { x: sel.x, z: sel.z, range: sel.wall ? 0 : sel.range } : null;
    },
    // za proveru (tools/phone-b-check.cjs)
    stats() {
      const secs = Math.max(0.001, (st.last - st.first) / 1000);
      return {
        snaps: st.snaps,
        avgBytes: st.snaps ? Math.round(st.bytes / st.snaps) : 0,
        rate: st.snaps > 1 ? +((st.snaps - 1) / secs).toFixed(1) : 0,
        gaps: st.gaps,
        fps: st.fps,
        ents: lastFrame?.ents.length ?? 0,
        me: lastFrame?.ents.find(e => e.id === lastFrame.me) ?? null,
        missing: [...sdraw.missing].filter(Boolean),
        canvas: [canvas.width, canvas.height],
        gfx: level,
        autoLevel: auto?.level ?? null, // trenutni nivo kad je izbor 'auto'
      };
    },
    entities: () => lastFrame?.ents ?? [],
    // TD: mesto za kulu ispred junaka { cx, cz, ok, range } (null = traka je zatvorena)
    // rings: { reach, keep } iz view.td (krug dometa oko junaka, zabranjeni krug oko Bunara)
    setBuild(spot, size = 2, rings = null) {
      sdraw.build = spot ? { ...spot, size } : null;
      sdraw.rings = spot ? rings : null;
    },
    setPath(lanes) {
      sdraw.path = lanes;
    },
    // stanja zgrada uz staze [[id, 1 | 2]] iz pogleda (view.bld)
    setBuildings(list) {
      bld = new Map(list ?? []);
    },
    // tacka tla ispod piksela (klik misem)
    ground(px, py) {
      if (!cam.inv) return null;
      const b = canvas.getBoundingClientRect();
      return pickGround(cam, ((px - b.left) / b.width) * 2 - 1, 1 - ((py - b.top) / b.height) * 2, heightAt);
    },
    // moj junak na ekranu (mis nisani u odnosu na njega), ili null
    heroScreen() {
      const me = lastFrame?.ents.find(e => e.id === lastFrame.me);
      return me ? toScreen(me.x, me.z, 1) : null;
    },
    // poziva se posle svakog frejma (natpisi iznad junaka): f(entiteti, toScreen)
    onFrame: null,
    // tacka sveta -> CSS pikseli prozora (za proveru: gde je neprijatelj na ekranu)
    toScreen: (x, z) => toScreen(x, z),
  };
  return api;
}
