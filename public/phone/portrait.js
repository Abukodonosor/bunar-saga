// Portreti junaka za izbor na telefonu: voxel model (isti kao u igri) nacrtan jednom u malo platno i zapamcen kao
// dataURL (memorija + sessionStorage), jedan po jedan da telefon ne zastane. Isto platno sluzi i za veliki 3D
// pregled koji se okrece prstom. Sve se ucitava tek kad zatreba (dinamicki import), a dispose() oslobadja WebGL
// kad se izbor zavrsi (telefonu treba memorija za igru).
const KEY = 'tda.portrait.v1.';
const BG = [0.1, 0.08, 0.12]; // boja panela (tamna fantastika)
const SIZE = 112; // CSS piksela portreta (crta se u dpr do 2)

const ss = () => {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
};

export function createPortraits() {
  const done = new Map(); // model -> dataURL | null
  const waiting = new Map(); // model -> [resolve]
  const queue = [];
  let gfx = null, // { r, vox, content, modelHeight, mats, canvas }
    loading = null,
    busy = false,
    view = null; // { box, model, yaw, raf, drag }

  async function load() {
    loading ??= Promise.all([
      import('../render/gl.js'),
      import('../render/mat4.js'),
      import('../engine/voxel/render.js'),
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

  // jedan kadar modela: portret (glava i ramena) ili ceo junak (pregled), yaw u stepenima
  function shot(model, { yaw = 25, full = false, t = 0 } = {}) {
    const { r, vox, content, modelHeight, mats } = gfx;
    const md = content.model(model);
    if (!md) return false;
    const aspect = r.resize();
    r.begin();
    const h = modelHeight(md) * md.voxel;
    vox.add(md, 0, 0, 0, 0, 'idle', t);
    if (full) r.blob(0, 0, h * 0.35, 0.35, 0.005);
    const dist = full ? h * 2.1 + 1.2 : h * 1.15 + 0.4,
      a = (yaw * Math.PI) / 180,
      p = (full ? 14 : 8) * (Math.PI / 180),
      target = [0, h * (full ? 0.45 : 0.68), 0],
      eye = [Math.sin(a) * Math.cos(p) * dist, target[1] + Math.sin(p) * dist, Math.cos(a) * Math.cos(p) * dist];
    const v = mats.lookAt(eye, target);
    r.draw(
      {
        vp: mats.multiply(mats.perspective(0.6, aspect, 0.2, 200), v),
        eye,
        right: v.right,
        up: v.up,
        near: 0.2,
        far: 200,
      },
      BG,
    );
    return true;
  }

  async function pump() {
    if (busy) return;
    busy = true;
    try {
      while (queue.length && !view) {
        const model = queue.shift();
        await load();
        gfx.canvas.style.cssText = `width:${SIZE}px;height:${SIZE}px`;
        // istim zadatkom: crtanje pa toDataURL (bez preserveDrawingBuffer)
        const url = shot(model) ? gfx.canvas.toDataURL('image/webp', 0.85) : null;
        done.set(model, url);
        try {
          if (url) ss()?.setItem(KEY + model, url);
        } catch {
          /* puno skladiste: portret vazi do zatvaranja */
        }
        for (const f of waiting.get(model) ?? []) f(url);
        waiting.delete(model);
        await new Promise(res => setTimeout(res, 16)); // pusti dodire izmedju dva portreta
      }
    } catch {
      // bez WebGL-a: kartice ostaju sa inicijalima
      for (const [m, fs] of waiting) for (const f of fs) (done.set(m, null), f(null));
      waiting.clear();
      queue.length = 0;
    }
    busy = false;
  }

  return {
    // Promise<dataURL | null>; null = nema modela ili WebGL-a (kartica ostaje sa inicijalima)
    get(model) {
      if (done.has(model)) return Promise.resolve(done.get(model));
      const saved = ss()?.getItem(KEY + model);
      if (saved) return (done.set(model, saved), Promise.resolve(saved));
      return new Promise(res => {
        if (!waiting.has(model)) (waiting.set(model, []), queue.push(model));
        waiting.get(model).push(res);
        pump();
      });
    },
    // veliki pregled u `box` (okrece se prstom, sam polako kad se ne dira); portreti cekaju dok je otvoren
    async preview(box, model) {
      this.closePreview();
      const me = (view = { box, model, yaw: 25, raf: 0, drag: null, t0: performance.now() });
      await load().catch(() => null);
      if (!gfx || view !== me) return false;
      gfx.canvas.style.cssText = '';
      gfx.canvas.classList.add('big');
      box.append(gfx.canvas);
      const down = e => {
        me.drag = { x: e.clientX, yaw: me.yaw };
        gfx.canvas.setPointerCapture?.(e.pointerId);
      };
      const move = e => me.drag && (me.yaw = me.drag.yaw - (e.clientX - me.drag.x) * 0.6);
      const up = () => (me.drag = null);
      gfx.canvas.addEventListener('pointerdown', down);
      gfx.canvas.addEventListener('pointermove', move);
      gfx.canvas.addEventListener('pointerup', up);
      me.off = () => {
        gfx.canvas.removeEventListener('pointerdown', down);
        gfx.canvas.removeEventListener('pointermove', move);
        gfx.canvas.removeEventListener('pointerup', up);
      };
      let last = performance.now();
      const frame = ms => {
        if (view !== me) return;
        if (!me.drag) me.yaw += (ms - last) * 0.02; // ~20 stepeni u sekundi
        last = ms;
        shot(model, { yaw: me.yaw, full: true, t: (ms - me.t0) / 1000 });
        me.raf = requestAnimationFrame(frame);
      };
      me.raf = requestAnimationFrame(frame);
      return true;
    },
    closePreview() {
      if (!view) return;
      cancelAnimationFrame(view.raf);
      view.off?.();
      view = null;
      if (gfx) {
        gfx.canvas.classList.remove('big');
        document.body.append(gfx.canvas);
      }
      pump();
    },
    // kraj izbora: oslobodi WebGL (portreti ostaju u memoriji kao slike)
    dispose() {
      this.closePreview();
      if (!gfx) return;
      gfx.r.gl.getExtension('WEBGL_lose_context')?.loseContext();
      gfx.canvas.remove();
      gfx = null;
      loading = null;
    },
  };
}
