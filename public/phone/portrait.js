// Portreti i pozornica junaka za izbor na telefonu. Jedno WebGL platno (telefonu treba memorija za igru) sluzi za
// oboje: veliki 3D junak na pozornici (dise u idle pozi, okrece se prstom, klizi pri promeni junaka) i portreti za
// traku (voxel model nacrtan jednom i zapamcen kao dataURL u memoriji + sessionStorage). Dok je pozornica otvorena,
// portret se crta u istom kadru pre pozornice (izrez kvadrata iz platna u malo 2D platno), jedan na nekoliko
// kadrova, pa traka dobija slike bez drugog konteksta. Sve se ucitava tek kad zatreba (dinamicki import), a
// dispose() oslobadja WebGL kad se izbor zavrsi.
import { readModelStyle } from '../render/model-style.js';

const KEY = 'tda.portrait.v1.';
const BG = [0.1, 0.08, 0.12]; // boja pozornice (tamna fantastika); CSS pozornice je ista
const SIZE = 112; // CSS piksela portreta (crta se u dpr do 2)
const RUNE = [0.85, 0.64, 0.25]; // zlatni krug pod junakom
const BASE_YAW = -0.35; // junak malo iskosa (lepse od pravog lica)
const SLIDE_MS = 280;
const IDLE_FPS = 30; // bez dodira i prelaza dovoljno je 30 kadrova (telefon se manje greje)

const ss = () => {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
};
const dpr = () => Math.min(2, globalThis.devicePixelRatio || 1);
const ease = t => 1 - (1 - t) ** 3;

export function createPortraits() {
  // portret zavisi od stila modela: kljuc keša je stil + model, a renderer crta u izabranom stilu
  const keyOf = model => `${readModelStyle()}.${model}`;
  const done = new Map(); // stil.model -> dataURL | null
  const waiting = new Map(); // model -> [resolve]
  const queue = [];
  let gfx = null, // { r, vox, content, modelHeight, mats, canvas }
    loading = null,
    busy = false,
    st = null; // otvorena pozornica

  async function load() {
    loading ??= Promise.all([
      import('../render/three/renderer.js'),
      import('../render/mat4.js'),
      import('../render/three/voxel.js'),
      import('../engine/voxel/builder.js'),
      import('../engine/content/registry.js'),
      import('../content/index.js'),
    ]).then(([gl, mats, vr, builder, reg, idx]) => {
      const canvas = document.createElement('canvas');
      canvas.className = 'portrait-gl';
      document.body.append(canvas);
      const r = gl.createRenderer(canvas);
      r.setPost({ outline: 1 });
      r.setLook({ fogNear: 1e4, fogFar: 2e4, vignette: 0 });
      gfx = {
        r,
        vox: vr.createVoxelRenderer(r),
        content: reg.createRegistry(idx.default),
        modelHeight: builder.modelHeight,
        mats,
        canvas,
      };
      return gfx;
    });
    return loading;
  }

  function camera(eye, target, aspect) {
    const { mats } = gfx;
    const v = mats.lookAt(eye, target);
    return {
      vp: mats.multiply(mats.perspective(0.6, aspect, 0.2, 200), v),
      eye,
      right: v.right,
      up: v.up,
      near: 0.2,
      far: 200,
    };
  }

  // portret (glava i ramena), kamera malo iskosa
  function portraitShot(model) {
    const { r, vox, content, modelHeight } = gfx;
    const md = content.model(model);
    if (!md) return false;
    vox.setModelStyle(readModelStyle());
    const aspect = r.resize();
    r.begin();
    const h = modelHeight(md) * md.voxel;
    vox.add(md, 0, 0, 0, 0, 'idle', 0);
    const dist = h * 1.15 + 0.4,
      a = (25 * Math.PI) / 180,
      p = (8 * Math.PI) / 180,
      target = [0, h * 0.68, 0],
      eye = [Math.sin(a) * Math.cos(p) * dist, target[1] + Math.sin(p) * dist, Math.cos(a) * Math.cos(p) * dist];
    r.draw(camera(eye, target, aspect), BG);
    return true;
  }

  // kvadrat iz sredine platna -> dataURL (isti zadatak kao crtanje: bez preserveDrawingBuffer)
  let crop = null;
  function grab() {
    const c = gfx.canvas,
      side = Math.min(c.width, c.height),
      px = Math.round(SIZE * dpr());
    if (c.width === c.height && c.width === px) return c.toDataURL('image/webp', 0.85);
    crop ??= document.createElement('canvas');
    crop.width = crop.height = px;
    const g = crop.getContext('2d');
    g.clearRect(0, 0, px, px);
    g.drawImage(c, (c.width - side) / 2, (c.height - side) / 2, side, side, 0, 0, px, px);
    return crop.toDataURL('image/webp', 0.85);
  }

  function finish(model, url) {
    done.set(keyOf(model), url);
    try {
      if (url) ss()?.setItem(KEY + keyOf(model), url);
    } catch {
      /* puno skladiste: portret vazi do zatvaranja */
    }
    for (const f of waiting.get(model) ?? []) f(url);
    waiting.delete(model);
  }
  function fail() {
    // bez WebGL-a: portreti ostaju sa inicijalima
    for (const [m, fs] of waiting) for (const f of fs) (done.set(m, null), f(null));
    waiting.clear();
    queue.length = 0;
  }

  // bez pozornice: portreti jedan po jedan u malom platnu van ekrana
  async function pump() {
    if (busy) return;
    busy = true;
    try {
      while (queue.length && !st) {
        const model = queue.shift();
        const g = await load();
        if (st || g !== gfx) {
          // pozornica se otvorila dok se ucitavalo (ona nastavlja) ili je izbor zavrsen (dispose): portret ceka
          queue.unshift(model);
          break;
        }
        gfx.canvas.style.cssText = `width:${SIZE}px;height:${SIZE}px`;
        finish(model, portraitShot(model) ? grab() : null);
        await new Promise(res => setTimeout(res, 16)); // pusti dodire izmedju dva portreta
      }
    } catch {
      fail();
    }
    busy = false;
  }

  // kadar pozornice: jedan ili (u prelazu) dva junaka, zlatni krug i senka
  function stageShot(s, ms) {
    const { r, vox, content, modelHeight } = gfx;
    vox.setModelStyle(readModelStyle());
    const aspect = r.resize();
    r.begin();
    const md = content.model(s.model);
    const h = md ? modelHeight(md) * md.voxel : 2;
    // kamera: ceo junak po visini (uspravno) i malo prostora za krug pod nogama
    const dist = h * 2.05 + 0.8,
      p = (10 * Math.PI) / 180,
      target = [0, h * 0.47, 0],
      eye = [0, target[1] + Math.sin(p) * dist, Math.cos(p) * dist];
    const viewW = 2 * dist * Math.tan(0.3) * aspect;
    const t = (ms - s.t0) / 1000;
    const k = s.slide ? Math.min(1, (ms - s.slide.t0) / SLIDE_MS) : 1;
    const off = s.slide ? (1 - ease(k)) * s.slide.dir * (viewW * 0.5 + h * 0.6) : 0;
    const put = (m, x) => {
      const d = m && content.model(m);
      if (!d) return;
      vox.add(d, x, 0, 0, s.yaw, 'idle', t);
      r.blob(x, 0, h * 0.32, 0.45, 0.01);
    };
    r.ring(off, 0, h * 0.36, RUNE, 0.9);
    r.ring(off, 0, h * 0.3, RUNE, 0.35);
    put(s.model, off);
    if (s.slide && k < 1) put(s.slide.from, off - s.slide.dir * (viewW * 0.5 + h * 0.6));
    if (k >= 1) s.slide = null;
    r.draw(camera(eye, target, aspect), BG);
  }

  return {
    // Promise<dataURL | null>; null = nema modela ili WebGL-a (portret ostaje sa inicijalima)
    get(model) {
      const k = keyOf(model);
      if (done.has(k)) return Promise.resolve(done.get(k));
      const saved = ss()?.getItem(KEY + k);
      if (saved) return (done.set(k, saved), Promise.resolve(saved));
      return new Promise(res => {
        if (!waiting.has(model)) (waiting.set(model, []), queue.push(model));
        waiting.get(model).push(res);
        if (!st) pump();
      });
    },
    // Pozornica u `box`: vraca upravljac { show(model, dir), turn(deg), hold(on), warm(models) } ili null bez
    // WebGL-a; zatvara je closeStage() ili dispose().
    // Pokrete prsta prati ekran izbora (pick-carousel.js odlucuje); ovde je samo crtanje.
    async stage(box) {
      this.closeStage();
      const s = (st = { box, model: null, yaw: BASE_YAW, held: false, idleAt: 0, t0: performance.now(), raf: 0 });
      s.slide = null;
      await load().catch(() => null);
      if (!gfx || st !== s) return null;
      gfx.canvas.style.cssText = '';
      gfx.canvas.classList.add('big');
      box.prepend(gfx.canvas);
      let last = 0,
        frames = 0;
      const frame = ms => {
        if (st !== s) return;
        s.raf = requestAnimationFrame(frame);
        const busyFrame = s.held || s.slide;
        if (!busyFrame && ms - last < 1000 / IDLE_FPS - 2) return;
        const dt = Math.min(0.1, (ms - (last || ms)) / 1000);
        last = ms;
        // bez dodira: posle kratke pauze junak se vraca iskosa i blago se njise
        if (!s.held && ms > s.idleAt) {
          const want = BASE_YAW + 0.3 * Math.sin((ms - s.t0) / 1600);
          s.yaw += (want - s.yaw) * Math.min(1, dt * 2.5);
        }
        try {
          // portret za traku: jedan na svaka cetiri kadra, nacrtan pre pozornice (vidi se samo pozornica)
          if (queue.length && ++frames % 4 === 0) {
            const m = queue.shift();
            finish(m, portraitShot(m) ? grab() : null);
          }
          if (s.model) stageShot(s, ms);
        } catch {
          fail();
        }
      };
      s.raf = requestAnimationFrame(frame);
      return {
        // dir: +1 novi dolazi zdesna (sledeci), -1 sleva, 0 bez prelaza
        show(model, dir = 0) {
          if (model === s.model) return;
          s.slide = dir && s.model ? { from: s.model, dir, t0: performance.now() } : null;
          s.model = model;
          s.yaw = BASE_YAW; // novi junak stize iskosa, bez okreta prethodnog
          s.idleAt = 0;
          const md = gfx?.content.model(model);
          if (md) gfx.vox.warm(md);
        },
        turn(deg) {
          s.yaw += (deg * Math.PI) / 180;
        },
        hold(on) {
          s.held = on;
          if (!on) s.idleAt = performance.now() + 2500;
        },
        // susedni modeli unapred (da prelaz ne zastane na pravljenju mreza)
        warm(models) {
          for (const m of models) {
            const md = gfx?.content.model(m);
            if (md) gfx.vox.warm(md);
          }
        },
      };
    },
    // resume = false: bez nastavka portreta (dispose)
    closeStage(resume = true) {
      if (!st) return;
      cancelAnimationFrame(st.raf);
      st = null;
      if (gfx) {
        gfx.canvas.classList.remove('big');
        document.body.append(gfx.canvas);
      }
      if (resume) pump();
    },
    // kraj izbora: oslobodi WebGL (gotovi portreti ostaju u memoriji kao slike; nedovrseni cekaju sledeci izbor)
    dispose() {
      this.closeStage(false);
      if (!gfx) return;
      gfx.r.gl.getExtension('WEBGL_lose_context')?.loseContext();
      gfx.canvas.remove();
      gfx = null;
      loading = null;
    },
  };
}
