// Zvuk velikog ekrana: efekti iz dogadjaja igre i generativna muzika (teme, slojevi po jacini borbe), sve
// sintetizovano u WebAudio. AudioContext se pravi tek na unlock() (browser ne pusta zvuk pre prvog klika/tastera);
// do tada je sve tiho no-op, a izbor teme, jacina borbe i podesavanja se pamte.
//
// Teme (themes.js): lobby (mirna varijanta pesme), staze (gusle i tapan), napad i boss (epski metal sa hororm i
// guslama), pobeda, poraz. Ako u public/music/ postoji korisnikov fajl za slot, svira on (usermusic.js).
//
// Miks:  teme -> [stisavanje] -> muzika(jacina) -+-> master(jacina, nemo) -> kompresor -> limiter -> izlaz
//        potpisi faza ------------^               |
//        efekti -> efekti(jacina) ----------------+
//        muzika i efekti salju deo u isti odjek (konvolver sa racunatim impulsnim odzivom) -> master
import { duckFor } from './layers.js';
import { createMusic } from './music.js';
import { DEFAULT_PREFS, PREFS_KEY, parsePrefs, serializePrefs } from './prefs.js';
import { createReverb } from './reverb.js';
import { SFX, sfxForEvent } from './sfx.js';
import { createSynth } from './synth.js';
import { createThrottle } from './throttle.js';
import { createUserMusic } from './usermusic.js';

const SFX_LEVEL = 0.9;
const MUSIC_LEVEL = 0.42; // muzika ide ispod efekata; klizac muzike mnozi ovo
const SFX_WET = 0.12; // efekti dobiju samo malo odjeka, da ostanu jasni
const LOOKAHEAD = 0.2; // koliko unapred zakazujemo note; tajmer ume da kasni, WebAudio sat ne
const TICK_MS = 30;

const audioCtor = () => globalThis.AudioContext || globalThis.webkitAudioContext;
const defaultStorage = () => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
};

// context: gotov (npr. OfflineAudioContext za render) - tada nema tajmera, a note zakazuje pump(t).
export function createAudio({
  volume = DEFAULT_PREFS.volume,
  context = null,
  storage = defaultStorage(),
  seed,
  userMusic = true,
} = {}) {
  let ctx = null,
    master = null,
    musicVol = null,
    duck = null,
    sfxVol = null,
    sfxSynth = null,
    music = null,
    timer = null,
    lastTick = 0,
    duckUntil = 0,
    duckDepth = 1,
    want = null, // tema koja treba da svira (pamti se i pre unlock-a)
    wantSection = null,
    intensity = 0;
  const manual = !!context;
  let saved;
  try {
    saved = storage?.getItem(PREFS_KEY);
  } catch {
    saved = null; // zabranjen storage (privatni rezim): podrazumevana podesavanja
  }
  const prefs = parsePrefs(saved, { ...DEFAULT_PREFS, volume });
  const listeners = new Set();
  const throttle = createThrottle({ window: 0.1, maxVoices: 24 });
  const musicSeed = seed ?? Math.floor(Math.random() * 1e9);

  function save() {
    try {
      storage?.setItem(PREFS_KEY, serializePrefs(prefs));
    } catch {
      // pun ili zabranjen storage: podesavanje vazi do kraja sesije
    }
    for (const fn of listeners) fn(api.settings);
  }

  function init() {
    if (ctx) return true;
    if (context) ctx = context;
    else {
      const Ctor = audioCtor();
      if (!Ctor) return false;
      try {
        ctx = new Ctor();
      } catch {
        return false;
      }
    }
    // Kompresor "lepi" miks; limiter iza njega hvata vrhove kad mnogo efekata padne zajedno (60 kula + ult).
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 10;
    comp.ratio.value = 3;
    comp.attack.value = 0.006;
    comp.release.value = 0.25;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -3;
    limit.knee.value = 0;
    limit.ratio.value = 20;
    limit.attack.value = 0.001;
    limit.release.value = 0.1;
    master = ctx.createGain();
    master.gain.value = prefs.muted ? 0 : prefs.volume;
    master.connect(comp);
    comp.connect(limit);
    limit.connect(ctx.destination);

    const reverb = createReverb(ctx, { seconds: 2.8, decay: 2.6 }),
      revOut = ctx.createGain();
    revOut.gain.value = 0.9;
    reverb.connect(revOut);
    revOut.connect(master);

    duck = ctx.createGain();
    musicVol = ctx.createGain();
    musicVol.gain.value = prefs.musicOn ? MUSIC_LEVEL * prefs.music : 0;
    duck.connect(musicVol);
    musicVol.connect(master);
    const musicWet = ctx.createGain();
    musicWet.gain.value = 0.3;
    musicVol.connect(musicWet);
    musicWet.connect(reverb);

    sfxVol = ctx.createGain();
    sfxVol.gain.value = prefs.sfxOn ? SFX_LEVEL * prefs.sfx : 0;
    sfxVol.connect(master);
    const sfxWet = ctx.createGain();
    sfxWet.gain.value = SFX_WET;
    sfxVol.connect(sfxWet);
    sfxWet.connect(reverb);
    sfxSynth = createSynth(ctx, sfxVol);

    // korisnikovi fajlovi iz public/music/ (samo u igri; render uvek svira sintetizovanu muziku)
    const user = manual || !userMusic ? null : createUserMusic({ base: new URL('../music/', import.meta.url).href });
    music = createMusic(ctx, { out: duck, stingerOut: musicVol, wet: musicWet, seed: musicSeed, live: !manual, user });
    music.setMuted(prefs.muted);
    music.setIntensity(intensity, true);
    return true;
  }

  const live = () => ctx && (manual || ctx.state === 'running');
  const ramp = (param, v) => param.setTargetAtTime(v, ctx.currentTime, 0.05);
  const applyLevels = () => {
    if (!ctx) return;
    ramp(master.gain, prefs.muted ? 0 : prefs.volume);
    ramp(musicVol.gain, prefs.musicOn ? MUSIC_LEVEL * prefs.music : 0);
    ramp(sfxVol.gain, prefs.sfxOn ? SFX_LEVEL * prefs.sfx : 0);
    music.setMuted(prefs.muted);
  };

  // Kratko stisaj muziku (ne efekte) da se veliki efekat cuje; dublje stisavanje ima prednost nad plicim.
  function duckMusic(name, at) {
    const d = duckFor(name);
    if (!d || !duck) return;
    if (at < duckUntil && d.depth > duckDepth) return;
    const p = duck.gain;
    p.cancelScheduledValues(at);
    p.setTargetAtTime(d.depth, at, 0.025);
    p.setTargetAtTime(1, at + d.hold, 0.4);
    duckUntil = at + d.hold;
    duckDepth = d.depth;
  }

  // when: apsolutno vreme WebAudio sata (render); izostavljeno = sada.
  function sfx(name, when) {
    const def = SFX[name];
    if (!def || !live() || prefs.muted || !prefs.sfxOn) return false;
    const t = when ?? ctx.currentTime;
    if (!throttle.allow(name, t, def)) return false;
    // Mala slucajna promena visine: deset istih pucnjeva ne zvuci kao mitraljez.
    const vary = 0.94 + Math.random() * 0.12;
    def.play({
      tone: o => sfxSynth.tone({ ...o, t: o.t ?? t }),
      noise: o => sfxSynth.noise({ ...o, t: o.t ?? t }),
      vary,
    });
    duckMusic(name, t);
    return true;
  }

  function tick() {
    const now = ctx.currentTime,
      dt = Math.min(0.5, Math.max(0, now - lastTick));
    lastTick = now;
    music.tick(dt, LOOKAHEAD);
  }

  function applyMusic() {
    if (!ctx) return;
    music.music(want, ctx.currentTime, { section: wantSection });
    if (!manual && !timer) {
      lastTick = ctx.currentTime;
      timer = setInterval(tick, TICK_MS);
    }
    if (!manual) tick();
  }

  const api = {
    unlock() {
      if (!init()) return;
      if (!manual && ctx.state === 'suspended') ctx.resume().catch(() => {});
      applyMusic();
    },
    event(ev) {
      if (ev?.e === 'phase') return void api.stinger('phase');
      if (ev?.e === 'kill' && ev.boss) api.stinger('bossDown');
      const name = sfxForEvent(ev);
      if (name) sfx(name);
      if (ev?.e === 'boss') api.stinger('boss');
    },
    sfx,
    // Teme: lobby, staze, napad, boss, pobeda, poraz (i stari id-jevi zona). Nepoznat id gasi muziku (kao null);
    // isti id ne pocinje ispocetka.
    // opts.section: pocni od te sekcije (npr. 'C' = refren pesme; za render i proveru)
    music(id, opts = {}) {
      want = id ?? null;
      wantSection = opts.section ?? null;
      applyMusic();
    },
    // Muzicki potpis u tonalitetu teme (phase, boss, bossDown).
    stinger(kind, when) {
      return !!(live() && music?.stinger(kind, when ?? ctx.currentTime));
    },
    // Jacina borbe 0..1 (combatIntensity iz intensity.js); motor je sam ublazava. instant: bez ublazavanja.
    setIntensity(v, instant = false) {
      intensity = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
      music?.setIntensity(intensity, instant);
    },
    get intensity() {
      return music ? music.intensity : intensity;
    },
    get theme() {
      return music?.theme ?? null;
    },
    // 'file' (korisnikov fajl iz public/music), 'synth' ili null
    get musicSource() {
      return music?.source ?? null;
    },
    setMuted(m) {
      prefs.muted = !!m;
      applyLevels();
      save();
    },
    get muted() {
      return prefs.muted;
    },
    // Bez argumenta vraca trenutnu jacinu (ukupnu, muzike, efekata).
    volume(v) {
      if (v !== undefined && Number.isFinite(v)) {
        prefs.volume = Math.min(1, Math.max(0, v));
        applyLevels();
        save();
      }
      return prefs.volume;
    },
    musicVolume(v) {
      if (v !== undefined && Number.isFinite(v)) {
        prefs.music = Math.min(1, Math.max(0, v));
        applyLevels();
        save();
      }
      return prefs.music;
    },
    sfxVolume(v) {
      if (v !== undefined && Number.isFinite(v)) {
        prefs.sfx = Math.min(1, Math.max(0, v));
        applyLevels();
        save();
      }
      return prefs.sfx;
    },
    // Posebno muzika i posebno efekti (dugmad na velikom ekranu); jacina ostaje zapamcena.
    setMusicOn(on) {
      prefs.musicOn = !!on;
      applyLevels();
      save();
    },
    get musicOn() {
      return prefs.musicOn;
    },
    setSfxOn(on) {
      prefs.sfxOn = !!on;
      applyLevels();
      save();
    },
    get sfxOn() {
      return prefs.sfxOn;
    },
    get settings() {
      return { ...prefs };
    },
    // Javi kad se promeni jacina ili nemo (klizaci u UI-ju prate i taster M); vraca odjavu.
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    // Za render: zakazi muziku do vremena t (samo kad je kontekst dat spolja).
    pump(t) {
      if (manual && music) music.pump(t);
    },
  };
  return api;
}
