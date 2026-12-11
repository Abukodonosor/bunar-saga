// Muzika korisnika: ako u public/music/ postoje fajlovi (na koje korisnik ima prava), sviraju UMESTO sintetizovane
// teme za taj "slot", kroz istu muzicku magistralu (klizac, stisavanje, nemo). Konvencija je u public/music/README.md:
// music.json ({ "lobby": "moja.ogg", ... }) ili poznata imena (lobby.ogg, borba.mp3, ...). Svaka greska (404,
// pokvaren fajl, browser ne zna format) znaci samo: sviraj sintetizovanu temu. Delovi bez browsera su CISTI.

// tema -> slot (ime fajla bez ekstenzije)
export const THEME_SLOTS = {
  lobby: 'lobby',
  staze: 'staze',
  napad: 'borba',
  boss: 'boss',
  pobeda: 'pobeda',
  poraz: 'poraz',
};
export const SLOTS = [...new Set(Object.values(THEME_SLOTS))];
export const EXTENSIONS = ['ogg', 'mp3', 'opus', 'm4a', 'webm', 'wav'];
const FILE_RE = new RegExp(`^[\\w][\\w .-]{0,80}\\.(${EXTENSIONS.join('|')})$`, 'i');

export const slotForTheme = theme => THEME_SLOTS[theme] ?? null;

// Samo ime fajla u istom folderu (bez putanja, bez "..", bez URL-ova), poznata ekstenzija.
export const safeFileName = name => typeof name === 'string' && FILE_RE.test(name) && !name.includes('..');

// music.json -> { slot: imeFajla }; nepoznati slotovi i sumnjiva imena se odbacuju.
export function parseManifest(raw) {
  let o = raw;
  if (typeof raw === 'string')
    try {
      o = JSON.parse(raw);
    } catch {
      return {};
    }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
  const out = {};
  for (const slot of SLOTS) if (safeFileName(o[slot])) out[slot] = o[slot];
  return out;
}

// Kandidati za slot kad nema manifesta: borba.ogg, borba.mp3, ...
export const candidates = slot => EXTENSIONS.slice(0, 2).map(ext => `${slot}.${ext}`);

// Pronalazac fajlova: jednom procita manifest, a bez njega proba poznata imena tek kad slot zatreba (HEAD).
export function createUserMusic({ base, fetchFn = globalThis.fetch?.bind(globalThis) } = {}) {
  const found = new Map(); // slot -> Promise<url|null>
  let manifest = null;
  const ok = async url => {
    try {
      const r = await fetchFn(url, { method: 'HEAD', cache: 'no-cache' });
      return !!r?.ok;
    } catch {
      return false;
    }
  };
  function loadManifest() {
    if (!manifest)
      manifest = (async () => {
        try {
          const r = await fetchFn(new URL('music.json', base).href, { cache: 'no-cache' });
          return r?.ok ? parseManifest(await r.text()) : null;
        } catch {
          return null;
        }
      })();
    return manifest;
  }
  return {
    // -> Promise<url|null>
    lookup(slot) {
      if (!slot || !fetchFn || !base) return Promise.resolve(null);
      if (!found.has(slot))
        found.set(
          slot,
          (async () => {
            const m = await loadManifest();
            if (m) return m[slot] ? new URL(m[slot], base).href : null;
            for (const name of candidates(slot)) {
              const url = new URL(name, base).href;
              if (await ok(url)) return url;
            }
            return null;
          })(),
        );
      return found.get(slot);
    },
  };
}

// Pusta fajl (u petlji) kroz <audio> element u WebAudio graf: strimuje se, ne dekodira ceo u memoriju.
// onFail se zove ako browser ne moze da ga pusti (pa motor vraca sintetizovanu temu).
export function playUserTrack(ctx, url, out, at, { fadeIn = 1.6, onFail } = {}) {
  const el = new Audio();
  el.crossOrigin = 'anonymous';
  el.loop = true;
  el.preload = 'auto';
  el.src = url;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(1, at + fadeIn);
  g.connect(out);
  let src = null,
    dead = false;
  try {
    src = ctx.createMediaElementSource(el);
    src.connect(g);
  } catch {
    dead = true;
  }
  el.addEventListener('error', () => !dead && ((dead = true), onFail?.()));
  if (!dead) el.play().catch(() => !dead && ((dead = true), onFail?.()));
  else queueMicrotask(() => onFail?.());
  return {
    stop(t, fade = 2.4) {
      dead = true;
      const p = g.gain;
      p.cancelScheduledValues(t);
      p.setValueAtTime(p.value, t);
      p.linearRampToValueAtTime(0, t + fade);
      setTimeout(
        () => {
          el.pause();
          el.removeAttribute('src');
          el.load();
          src?.disconnect();
          g.disconnect();
        },
        (fade + 0.3) * 1000,
      );
    },
  };
}
