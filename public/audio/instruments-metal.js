// Metal instrumenti (WebAudio, bez snimaka), dodaju se uz narodne u instruments.js. Recepti:
// - gtr (ritam): kvintni akord (koren, kvinta, oktava) od razdesenih testera -> pojacalo: pred-pojacanje, meko
//   odsecanje (WaveShaper), "scoop" srednjih, nisko-propusni "zvucnik". Prigusen ton (palm mute) je kratka
//   anvelopa kroz nizak filter pre distorzije, pa zvuci kao tup "cug".
// - leadGtr (solo): testera + kvadrat, savijanje tona na dugim notama, vibrato, jace pojacalo i eho
// - cleanGtr (predvorje): trzaj bez distorzije, filter koji se brzo zatvara i dugo zvoni
// - bassGtr: testera + sinus kroz blago zasicenje
// - kit: veliki bubanj (sinus koji pada + klik), dobos (sum + telo), cinele/ride/hi-hat (sum + metalni kvadrati),
//   tomovi (sinusi razlicite visine), rim (kratak drveni klik)
// Pojacala su deljena po sloju (jedno po odredistu), da svaka nota ne pravi svoj WaveShaper.

const curves = new Map();
// meko odsecanje: (1 + k) x / (1 + k |x|)
function driveCurve(k) {
  if (!curves.has(k)) {
    const n = 2048,
      c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      c[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
    }
    curves.set(k, c);
  }
  return curves.get(k);
}

export function createMetalVoices(ctx, { osc, noise, gain, filt, link, cleanup, env, vibrato }) {
  const amps = new WeakMap();
  // Pojacalo za (odrediste, vrsta): pravi se jednom i zivi dok zivi sloj teme.
  function amp(dest, kind) {
    if (!amps.has(dest)) amps.set(dest, new Map());
    const m = amps.get(dest);
    if (m.has(kind)) return m.get(kind);
    const lead = kind === 'lead',
      bass = kind === 'bass';
    const input = gain(bass ? 2 : lead ? 9 : 6),
      hp = filt('highpass', bass ? 35 : 90),
      sh = ctx.createWaveShaper();
    sh.curve = driveCurve(bass ? 2 : lead ? 60 : 35);
    sh.oversample = '2x';
    const scoop = filt('peaking', bass ? 400 : lead ? 1200 : 700, 1, bass ? -2 : lead ? 4 : -5),
      pres = filt('peaking', 2400, 1.2, lead ? 2 : 3),
      cab = filt('lowpass', bass ? 1600 : 4800, 0.8),
      cab2 = filt('lowpass', bass ? 3000 : 6500, 0.7),
      out = gain(bass ? 0.35 : lead ? 0.13 : 0.16);
    link(input, hp, sh, scoop, pres, cab, cab2, out, dest);
    if (lead) {
      // eho za solo (cetvrtina sekunde, tri-cetiri odbijanja)
      const dl = ctx.createDelay(1),
        fb = gain(0.3),
        wet = gain(0.25);
      dl.delayTime.value = 0.32;
      link(out, dl, fb, dl);
      link(dl, wet, dest);
    }
    m.set(kind, input);
    return input;
  }

  return {
    gtr(dest, { t, f, dur, vel, kind }) {
      const mute = kind === 'mute',
        e = gain(0);
      const end = mute
        ? env(e, t, { a: 0.002, hold: 0.03, r: 0.09, peak: 0.55 * vel, sus: 0.4, dec: 0.03 })
        : env(e, t, { a: 0.004, hold: dur, r: 0.12, peak: 0.45 * vel, sus: 0.75, dec: 0.4 });
      const ratios = mute ? [1, 1.4983] : [1, 1.006, 1.4983, 2];
      const os = ratios.map(k => osc('sawtooth', f * k, t, end));
      const pre = filt('lowpass', mute ? 650 : 3200, mute ? 1.2 : 0.7);
      for (const o of os) o.connect(pre);
      link(pre, e, amp(dest, 'rhythm'));
      cleanup(os[0], [...os, pre, e]);
    },
    leadGtr(dest, { t, f, dur, vel, orn }) {
      const e = gain(0),
        end = env(e, t, { a: 0.006, hold: dur, r: 0.15, peak: 0.5 * vel, sus: 0.85, dec: 0.3 });
      const o1 = osc('sawtooth', f, t, end),
        o2 = osc('square', f * 1.003, t, end),
        g2 = gain(0.5);
      // dugu notu gitarista "povuce" odozdo (bend), kao sto guslar klizne na ton
      if (!orn && dur >= 0.25)
        [
          [o1, f],
          [o2, f * 1.003],
        ].forEach(([o, f0]) => {
          o.frequency.setValueAtTime(f0 * 0.94, t);
          o.frequency.exponentialRampToValueAtTime(f0, t + 0.09);
        });
      const vib =
        dur > 0.3 ? vibrato([o1.frequency, o2.frequency], f, t, end, { rate: 6, depth: 0.014, delay: 0.25 }) : [];
      const pre = filt('lowpass', 2800, 0.8);
      link(o1, pre);
      link(o2, g2, pre, e, amp(dest, 'lead'));
      cleanup(o1, [o1, o2, g2, pre, e, ...vib]);
    },
    cleanGtr(dest, { t, f, dur, vel }) {
      const e = gain(0),
        end = env(e, t, { a: 0.003, hold: 0.01, r: Math.max(0.8, dur * 1.5), peak: 0.16 * vel, sus: 1 });
      const o1 = osc('sawtooth', f, t, end),
        o2 = osc('triangle', f * 1.004, t, end),
        g1 = gain(0.5),
        lp = filt('lowpass', 3200, 0.9);
      lp.frequency.setValueAtTime(3200, t);
      lp.frequency.setTargetAtTime(650, t + 0.01, 0.22);
      link(o1, g1, lp);
      link(o2, lp, e, dest);
      cleanup(o1, [o1, o2, g1, lp, e]);
    },
    bassGtr(dest, { t, f, dur, vel }) {
      const e = gain(0),
        end = env(e, t, { a: 0.005, hold: dur * 0.9, r: 0.1, peak: 0.4 * vel, sus: 0.7, dec: 0.2 });
      const o1 = osc('sawtooth', f, t, end),
        o2 = osc('sine', f, t, end),
        lp = filt('lowpass', 900, 0.9);
      link(o1, lp, e, amp(dest, 'bass'));
      link(o2, e);
      cleanup(o1, [o1, o2, lp, e]);
    },
    kit(dest, { t, vel, kind }) {
      const parts = [];
      let lastSrc = null,
        lastEnd = 0;
      const src = (node, end) => {
        parts.push(node);
        if (end > lastEnd) ((lastSrc = node), (lastEnd = end));
        return node;
      };
      const decayGain = (peak, tau, at = t) => {
        const g = gain(0);
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(peak, at + 0.002);
        g.gain.setTargetAtTime(0, at + 0.003, tau);
        parts.push(g);
        return g;
      };
      const noiseHit = (type, fr, q, peak, tau) => {
        const end = t + tau * 6,
          n = src(noise(t, end), end),
          b = filt(type, fr, q);
        parts.push(b);
        link(n, b, decayGain(peak * vel, tau), dest);
      };
      const toneHit = (type, f0, f1, drop, peak, tau) => {
        const end = t + tau * 6,
          o = src(osc(type, f0, t, end), end);
        o.frequency.exponentialRampToValueAtTime(f1, t + drop);
        link(o, decayGain(peak * vel, tau), dest);
      };
      const metal = (peak, tau, base) => {
        const end = t + tau * 6,
          bp = filt('bandpass', 8500, 0.8),
          hp = filt('highpass', 6000);
        parts.push(bp, hp);
        for (const k of [1, 1.483, 1.932, 2.546, 2.63, 3.897]) src(osc('square', base * k, t, end), end).connect(bp);
        link(bp, hp, decayGain(peak * vel, tau), dest);
      };
      switch (kind) {
        case 'kick':
          toneHit('sine', 150, 42, 0.07, 0.9, 0.11);
          noiseHit('highpass', 3000, 0.7, 0.12, 0.006);
          break;
        case 'snare':
          noiseHit('bandpass', 1900, 0.6, 0.7, 0.06);
          toneHit('triangle', 230, 170, 0.04, 0.35, 0.04);
          break;
        case 'rim':
          toneHit('triangle', 1700, 1200, 0.01, 0.25, 0.012);
          noiseHit('bandpass', 3500, 2, 0.15, 0.01);
          break;
        case 'hat':
          noiseHit('highpass', 7500, 0.7, 0.28, 0.018);
          break;
        case 'ride':
          noiseHit('bandpass', 6500, 1.5, 0.2, 0.12);
          metal(0.12, 0.1, 330);
          break;
        case 'crash':
          noiseHit('highpass', 4500, 0.6, 0.45, 0.35);
          metal(0.2, 0.25, 290);
          break;
        case 'tomH':
        case 'tomM':
        case 'tomL': {
          const f0 = { tomH: 210, tomM: 160, tomL: 115 }[kind];
          toneHit('sine', f0, f0 * 0.6, 0.18, 0.75, 0.09);
          noiseHit('lowpass', 900, 0.7, 0.15, 0.02);
          break;
        }
        default:
          return;
      }
      if (lastSrc) cleanup(lastSrc, parts);
    },
  };
}
