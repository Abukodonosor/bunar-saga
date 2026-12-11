// Muzicki motor: svira teme iz kompozitora (compose.js) na WebAudio satu, sa slojevima po jacini borbe.
// Ne zna za tajmere: audio.js ga tera tick()-om u igri, a render (OfflineAudioContext) zove pump() do kraja.
// Svaki sloj teme ima svoj gain; jacina borbe menja gainove (glatko) i bira koji dogadjaji uopste sviraju (minI).
// Ako korisnik ima svoj fajl za slot teme (usermusic.js), on zameni sintetizovanu temu cim se pronadje.
import { createComposer, stingerEvents } from './compose.js';
import { createInstruments } from './instruments.js';
import { LAYER_MIX, layerLevels, smoothIntensity, themeIntensity } from './layers.js';
import { midiToFreq } from './notes.js';
import { mixSeed } from './rng.js';
import { LAYERS, resolveTheme, stepSeconds } from './themes.js';
import { playUserTrack, slotForTheme } from './usermusic.js';

const FADE_IN = 1.6,
  FADE_OUT = 2.4,
  LAYER_TAU = 0.35, // koliko brzo sloj prati promenu jacine (s)
  SILENT = 0.02; // sloj tisi od ovoga se ne svira (stedi glasove)

export function createMusic(ctx, { out, stingerOut = out, wet = null, seed = 1, live = true, user = null } = {}) {
  const ins = createInstruments(ctx),
    stingBus = ctx.createGain();
  stingBus.gain.value = 0.9;
  stingBus.connect(stingerOut);
  let track = null,
    target = 0,
    cur = 0,
    muted = false;
  const failed = new Set(); // slotovi ciji fajl browser nije mogao da pusti: ostaje sintetizovana tema

  // section: pocni od prve pojave te sekcije (render refrena), inace od pocetka komada
  function start(id, at, section) {
    const r = resolveTheme(id),
      g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(1, at + FADE_IN);
    g.connect(out);
    const layers = {};
    for (const l of LAYERS) {
      layers[l] = ctx.createGain();
      layers[l].gain.value = 0;
      layers[l].connect(g);
    }
    // ista porodica (napad i predvorje) dobija isto seme, pa deli motive i forma se prepoznaje
    const comp = createComposer(r.theme, mixSeed(seed, r.def.family ?? id));
    let n = 0;
    if (section)
      while (n < 500 && comp.sectionAt(n).label !== section) n = comp.sectionAt(n).start + comp.sectionAt(n).bars;
    if (n >= 500) n = 0;
    const tr = { id, def: r.def, comp, g, layers, levels: {}, sp: stepSeconds(r.def), n, barT: at, drone: null };
    tr.cur = comp.bar(n);
    tr.idx = 0;
    if (wet) wet.gain.setTargetAtTime(r.def.wet ?? 0.3, at, 0.6);
    applyLevels(tr, at, true);
    return tr;
  }

  // Korisnikov fajl za temu, ako postoji: kad se pronadje (asinhrono), sintetizovana tema se pretopi u njega.
  function tryUser(tr) {
    const slot = slotForTheme(resolveTheme(tr.id).theme);
    if (!user || !slot || failed.has(slot)) return;
    user.lookup(slot).then(url => {
      if (!url || track !== tr) return;
      const at = ctx.currentTime,
        ft = { id: tr.id, def: tr.def, file: null };
      stop(tr, at);
      ft.file = playUserTrack(ctx, url, out, at, {
        onFail: () => {
          failed.add(slot);
          if (track === ft) {
            ft.file.stop(ctx.currentTime, 0.3);
            track = start(ft.id, ctx.currentTime + 0.05);
          }
        },
      });
      track = ft;
    });
  }

  function stop(tr, at) {
    if (tr.file) return tr.file.stop(at, FADE_OUT);
    const p = tr.g.gain;
    p.cancelScheduledValues(at);
    p.setValueAtTime(p.value, at);
    p.linearRampToValueAtTime(0, at + FADE_OUT);
    tr.drone?.stop(at + FADE_OUT);
    if (live) setTimeout(() => tr.g.disconnect(), (FADE_OUT + 4) * 1000);
  }

  const effective = tr => themeIntensity(tr.def, cur);

  function applyLevels(tr, now, instant = false) {
    const lv = layerLevels(tr.def, effective(tr));
    for (const l of LAYERS) {
      const v = lv[l] * LAYER_MIX[l];
      if (!instant && Math.abs(v - (tr.levels[l] ?? -1)) < 0.01) continue;
      tr.levels[l] = v;
      if (instant) tr.layers[l].gain.setValueAtTime(v, now);
      else tr.layers[l].gain.setTargetAtTime(v, now, LAYER_TAU);
    }
  }

  const play = (name, dest, ev, t, sp) =>
    ins.play(name, dest, {
      t,
      f: ev.midi === undefined ? 0 : midiToFreq(ev.midi),
      dur: ev.dur * sp,
      vel: ev.vel ?? 1,
      kind: ev.kind,
      vowel: ev.vowel,
      orn: ev.orn,
    });

  function playEvent(tr, ev, t) {
    if (ev.voice === 'drone') {
      const f = midiToFreq(ev.midi);
      if (!tr.drone) tr.drone = ins.drone(tr.layers.drone, t, f);
      else tr.drone.set(f, t);
      return;
    }
    if (muted || (tr.levels[ev.voice] ?? 0) < SILENT || (ev.minI ?? 0) > effective(tr)) return;
    play(ev.inst ?? tr.def.inst[ev.voice], tr.layers[ev.voice], ev, t, tr.sp);
  }

  // Zakazi sve note teme koje pocinju pre `until` (sekunde WebAudio sata).
  function pump(until) {
    const tr = track;
    if (!tr || tr.file) return;
    const late = ctx.currentTime - 0.03;
    for (;;) {
      if (tr.idx >= tr.cur.events.length) {
        const next = tr.barT + tr.cur.steps * tr.sp;
        if (next >= until) break;
        tr.barT = next;
        tr.cur = tr.comp.bar(++tr.n);
        tr.idx = 0;
        continue;
      }
      const ev = tr.cur.events[tr.idx],
        t = tr.barT + ev.step * tr.sp;
      if (t >= until) break;
      tr.idx++;
      // tab je spavao: propustene note se preskacu, ne sviraju u gomili
      if (t >= late || ev.voice === 'drone') playEvent(tr, ev, Math.max(t, ctx.currentTime));
    }
  }

  return {
    // id teme (ili stari id); null/nepoznato = tisina. Ista tema ne pocinje ispocetka.
    music(id, at = ctx.currentTime, { section } = {}) {
      const want = resolveTheme(id) ? id : null;
      if ((track?.id ?? null) === want) return;
      if (track) stop(track, at);
      track = want ? start(want, at + 0.05, section) : null;
      if (track) tryUser(track);
    },
    // 'file' kad svira korisnikov fajl, 'synth' kad sintetizovana tema, null kad je tisina
    get source() {
      return track ? (track.file ? 'file' : 'synth') : null;
    },
    get theme() {
      return track ? resolveTheme(track.id).theme : null;
    },
    get id() {
      return track?.id ?? null;
    },
    setIntensity(v, instant = false) {
      target = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
      if (instant) {
        cur = target;
        if (track && !track.file) applyLevels(track, ctx.currentTime, true);
      }
    },
    get intensity() {
      return cur;
    },
    setMuted(m) {
      muted = !!m;
    },
    // Jedan korak motora: ublazi jacinu, osvezi slojeve i zakazi note do now + lookahead.
    tick(dt, lookahead = 0.2) {
      cur = smoothIntensity(cur, target, dt);
      if (!track || track.file) return;
      applyLevels(track, ctx.currentTime);
      pump(ctx.currentTime + lookahead);
    },
    pump,
    // Muzicki potpis (promena faze, bos): krece na sledecoj osmini teme koja svira, u njenom tonalitetu.
    stinger(kind, at = ctx.currentTime) {
      if (!track || track.file || muted) return false;
      const evs = stingerEvents(track.def, kind);
      if (!evs.length) return false;
      const eighth = track.sp * 2,
        t0 = track.barT + Math.ceil(Math.max(0, at - track.barT) / eighth + 1e-6) * eighth;
      for (const ev of evs) play(ev.inst, stingBus, ev, t0 + ev.step * track.sp, track.sp);
      return true;
    },
  };
}
