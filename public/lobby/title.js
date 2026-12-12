// Naslovna strana oko menija: pozadina (slika, a na racunaru ziva 3D scena), svici i dugme za muziku. Meni radi i bez
// ovoga; sve tesko se ucitava tek kad je strana vec upotrebljiva.
import { tl } from './lang.js';
import { onLang } from '../logic/i18n.js';

const MAX_PX = 1280; // sirina platna u pikselima: pozadina ne treba punu rezoluciju
const FPS = 30;
const MIN_FPS = 20; // sporije od ovoga: vrati sliku

// Da li uredjaj treba da crta zivu scenu. CISTO (testira se u node-u). `want`: ?scena=ziva | slika (za proveru).
export function wantsLive({ width, height, coarse, reduced, saveData, cores = 4, memory = 8, want = null }) {
  if (want === 'ziva') return true;
  if (want === 'slika') return false;
  return !coarse && !reduced && !saveData && width > 900 && width > height && cores >= 4 && memory >= 4;
}
// Prosek frejmova: true = presporo. Prvih `skip` ms se ne broji (pravljenje mreza). CISTO.
export function createPace({ skip = 1500, window = 2000, min = MIN_FPS } = {}) {
  let t0 = null,
    from = 0,
    n = 0;
  const pace = ms => {
    t0 ??= ms;
    if (ms - t0 < skip) return false;
    if (!n++) from = ms;
    const d = ms - from;
    if (d < window) return false;
    const slow = ((n - 1) * 1000) / d < min;
    n = 0;
    return slow;
  };
  pace.reset = () => ((t0 = null), (n = 0)); // tab je bio skriven: pauza nije sporost
  return pace;
}

const idle = f => (globalThis.requestIdleCallback ? requestIdleCallback(f, { timeout: 2000 }) : setTimeout(f, 400));

function mountScene(bg) {
  const mq = q => matchMedia(q).matches;
  const want = new URLSearchParams(location.search).get('scena');
  const live = wantsLive({
    width: innerWidth,
    height: innerHeight,
    coarse: mq('(pointer: coarse)'),
    reduced: mq('(prefers-reduced-motion: reduce)'),
    saveData: !!navigator.connection?.saveData,
    cores: navigator.hardwareConcurrency,
    memory: navigator.deviceMemory,
    want,
  });
  if (!live) return;
  idle(async () => {
    const canvas = document.createElement('canvas');
    let scene = null,
      raf = 0;
    // nazad na sliku: spor uredjaj, bez WebGL-a, ili odlazak sa strane
    const stop = () => {
      cancelAnimationFrame(raf);
      bg.classList.remove('live');
      canvas.remove();
      scene?.dispose();
      scene = null;
    };
    const size = () => {
      const dpr = Math.min(2, devicePixelRatio || 1),
        k = Math.min(1, MAX_PX / (innerWidth * dpr));
      canvas.style.cssText = `width:${innerWidth * k}px;height:${innerHeight * k}px;transform:scale(${1 / k})`;
    };
    try {
      const { createTitleScene } = await import('./scene.js');
      size();
      bg.append(canvas);
      scene = createTitleScene(canvas, { shift: [0.34, 0] });
      const info = scene.r.gl.getExtension('WEBGL_debug_renderer_info'),
        gpu = info ? String(scene.r.gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
      if (want !== 'ziva' && /swiftshader|llvmpipe|software/i.test(gpu)) return stop();
    } catch {
      return stop();
    }
    const pace = createPace();
    const t0 = performance.now();
    let last = 0;
    const frame = ms => {
      if (!scene) return;
      raf = requestAnimationFrame(frame);
      if (document.hidden || ms - last < 1000 / FPS - 4) return;
      if (ms - last > 1000) pace.reset();
      last = ms;
      scene.draw((ms - t0) / 1000);
      if (ms - t0 > 300) bg.classList.add('live');
      if (want !== 'ziva' && pace(ms)) stop();
    };
    raf = requestAnimationFrame(frame);
    addEventListener('resize', () => scene && size());
    addEventListener('pagehide', stop);
  });
}

// Muzika: motor se ucitava tek na prvi klik (browser pre toga ionako ne pusta zvuk). Izbor je isti kao u igri.
// Na racunaru krece sa prvim klikom ako je muzika ukljucena; na telefonu samo na dugme.
function mountMusic() {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'music';
  b.textContent = '♫';
  document.body.append(b);
  let audio = null,
    loading = null,
    on = false;
  const load = () =>
    (loading ??= import('../audio/audio.js').then(m => {
      audio = m.createAudio();
      document.addEventListener('visibilitychange', () => audio.music(on && !document.hidden ? 'lobby' : null));
      return audio;
    }));
  const sync = () => {
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
    b.title = tl(on ? 'musicOff' : 'musicOn');
    b.setAttribute('aria-label', b.title);
  };
  async function set(v, save) {
    on = v;
    sync();
    await load();
    if (save) audio.setMusicOn(on);
    if (on && audio.muted) audio.setMuted(false);
    audio.music(on ? 'lobby' : null);
    audio.unlock();
  }
  b.addEventListener('click', e => {
    e.stopPropagation();
    set(!on, true);
  });
  if (!matchMedia('(pointer: coarse)').matches)
    addEventListener(
      'click',
      async e => {
        if (e.target === b || on) return;
        const { parsePrefs, PREFS_KEY } = await import('../audio/prefs.js');
        let p;
        try {
          p = parsePrefs(localStorage.getItem(PREFS_KEY));
        } catch {
          p = parsePrefs(null);
        }
        if (p.musicOn && !p.muted) set(true, false);
      },
      { once: true },
    );
  onLang(sync);
  sync();
}

export function mountTitle() {
  mountScene(document.getElementById('bg'));
  mountMusic();
}
