// Zvuk velikog ekrana: efekti iz dogadjaja igre i generativna muzika po zoni, sve sintetizovano u WebAudio.
// AudioContext se pravi tek na unlock() (browser ne pusta zvuk pre prvog klika/tastera); do tada je sve tiho no-op.
import { midiToFreq } from './notes.js';
import { MUSIC, notesAt, stepSeconds } from './patterns.js';
import { INSTRUMENTS, SFX, sfxForEvent } from './sfx.js';
import { createSynth } from './synth.js';
import { createThrottle } from './throttle.js';

const SFX_LEVEL = 0.9;
const MUSIC_LEVEL = 0.4; // muzika ide ispod efekata
const FADE = 1.2; // sekunde prelaza izmedju dve muzike
const LOOKAHEAD = 0.15; // koliko unapred zakazujemo note; tajmer ume da kasni, WebAudio sat ne
const TICK_MS = 30;

const audioCtor = () => globalThis.AudioContext || globalThis.webkitAudioContext;

export function createAudio({ volume = 0.7 } = {}) {
  let ctx = null,
    master = null,
    musicBus = null,
    sfxSynth = null,
    vol = volume,
    muted = false,
    want = null, // muzika koja treba da svira (pamti se i pre unlock-a)
    track = null,
    timer = null;
  const throttle = createThrottle({ window: 0.1, maxVoices: 24 });

  function init() {
    if (ctx) return true;
    const Ctor = audioCtor();
    if (!Ctor) return false;
    try {
      ctx = new Ctor();
    } catch {
      return false;
    }
    // Kompresor hvata vrhove kad mnogo efekata padne zajedno, pa nema klipovanja ni pri 60 kula.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : vol;
    const sfxBus = ctx.createGain();
    sfxBus.gain.value = SFX_LEVEL;
    musicBus = ctx.createGain();
    musicBus.gain.value = MUSIC_LEVEL;
    sfxBus.connect(master);
    musicBus.connect(master);
    master.connect(comp);
    comp.connect(ctx.destination);
    sfxSynth = createSynth(ctx, sfxBus);
    return true;
  }

  const live = () => ctx && ctx.state === 'running';
  const applyLevel = () => master?.gain.setTargetAtTime(muted ? 0 : vol, ctx.currentTime, 0.05);

  function sfx(name) {
    const def = SFX[name];
    if (!def || !live() || muted) return false;
    if (!throttle.allow(name, ctx.currentTime, def)) return false;
    // Mala slucajna promena visine: deset istih pucnjeva ne zvuci kao mitraljez.
    def.play({ ...sfxSynth, vary: 0.94 + Math.random() * 0.12 });
    return true;
  }

  function startTrack(id) {
    const g = ctx.createGain(),
      now = ctx.currentTime;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(1, now + FADE);
    g.connect(musicBus);
    return { id, gain: g, synth: createSynth(ctx, g), n: 0, next: now + 0.05 };
  }

  function fadeOut(tr) {
    const now = ctx.currentTime;
    tr.gain.gain.cancelScheduledValues(now);
    tr.gain.gain.setValueAtTime(tr.gain.gain.value, now);
    tr.gain.gain.linearRampToValueAtTime(0, now + FADE);
    setTimeout(() => tr.gain.disconnect(), FADE * 1000 + 600);
  }

  function schedule() {
    if (!track) return;
    const now = ctx.currentTime,
      p = MUSIC[track.id],
      sp = stepSeconds(track.id);
    // Tab je spavao: ne sustizi propustene korake u jednom naletu, samo nastavi.
    if (track.next < now) track.next = now + 0.02;
    while (track.next < now + LOOKAHEAD) {
      if (!muted) {
        const t = track.next + (track.n % 2 ? p.swing * sp : 0);
        for (const nt of notesAt(track.id, track.n)) {
          const f = nt.midi === null ? 0 : midiToFreq(nt.midi);
          INSTRUMENTS[p.inst[nt.voice]]?.(track.synth, { t, f, dur: nt.steps * sp, vel: nt.vel });
        }
      }
      track.n++;
      track.next += sp;
    }
  }

  function applyMusic() {
    if (!ctx || track?.id === want) return;
    if (track) fadeOut(track);
    track = want ? startTrack(want) : null;
    if (track && !timer) timer = setInterval(schedule, TICK_MS);
    if (!track && timer) {
      clearInterval(timer);
      timer = null;
    }
    if (track) schedule();
  }

  return {
    unlock() {
      if (!init()) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      applyMusic();
    },
    event(ev) {
      const name = sfxForEvent(ev);
      if (name) sfx(name);
    },
    sfx,
    // Nepoznat id gasi muziku (kao null); isti id ne pocinje ispocetka.
    music(id) {
      want = id && MUSIC[id] ? id : null;
      applyMusic();
    },
    setMuted(m) {
      muted = !!m;
      applyLevel();
    },
    get muted() {
      return muted;
    },
    // Bez argumenta vraca trenutnu jacinu.
    volume(v) {
      if (v !== undefined && Number.isFinite(v)) {
        vol = Math.min(1, Math.max(0, v));
        applyLevel();
      }
      return vol;
    },
  };
}
