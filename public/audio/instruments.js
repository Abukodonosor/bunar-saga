// Sintetizovani narodni instrumenti (WebAudio, bez ijednog snimka). Svaki glas pravi svoj mali lanac cvorova i sam
// ga raskaci kad zavrsi. Recepti:
// - gusle: dve malo razdesene testere (struna od konjske dlake), skok na tonu odozdo, vibrato koji kasni, nazalni
//   formanti (peaking ~1 i ~2.6 kHz) i sum gudala kroz pojasni filter
// - frula: trougao + tiha druga harmonika, dah (filtrirani sum) i "cuf" na napadu, blag vibrato
// - hor: dve razdesene testere kroz tri pojasna filtera na formantima samoglasnika (a/o/u), spor napad
// - tapan: "dum" je sinus koji pada (malj na kozi) + tup sum, "tek" je kratak visok sum (prut)
// - limeni udar: testere kroz nisko-propusni filter koji se naglo otvori pa zatvori
// - zvono: neharmonijski parcijali koji gasnu razlicitom brzinom; burdon: testere tonike i kvinte, filter lagano dise
// Metal instrumenti (gitare, bas gitara, bubnjevi) su u instruments-metal.js.
import { createMetalVoices } from './instruments-metal.js';
import { createRng } from './rng.js';

const noiseBufs = new WeakMap();
// Sum je seedovan: dva rendera iste teme daju isti talas.
function noiseBuf(ctx) {
  if (!noiseBufs.has(ctx)) {
    const len = Math.floor(ctx.sampleRate * 2),
      b = ctx.createBuffer(1, len, ctx.sampleRate),
      d = b.getChannelData(0),
      rng = createRng(4242);
    for (let i = 0; i < len; i++) d[i] = rng.next() * 2 - 1;
    noiseBufs.set(ctx, b);
  }
  return noiseBufs.get(ctx);
}

const VOWELS = {
  a: [
    [700, 1, 8],
    [1150, 0.55, 10],
    [2800, 0.25, 14],
  ],
  o: [
    [450, 1, 7],
    [800, 0.5, 9],
    [2830, 0.15, 14],
  ],
  u: [
    [325, 1, 6],
    [700, 0.3, 8],
    [2530, 0.08, 12],
  ],
};

export function createInstruments(ctx) {
  const osc = (type, f, t0, t1) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t0);
    o.start(t0);
    if (t1 !== undefined) o.stop(t1);
    return o;
  };
  let noiseOff = 0;
  const noise = (t0, t1) => {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf(ctx);
    s.loop = true;
    noiseOff = (noiseOff + 0.377) % 1.9; // svaki glas krece sa drugog mesta u baferu
    s.start(t0, noiseOff);
    s.stop(t1);
    return s;
  };
  const gain = v => {
    const g = ctx.createGain();
    g.gain.value = v;
    return g;
  };
  const filt = (type, f, q = 0.7, db = 0) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    if (db) b.gain.value = db;
    return b;
  };
  const link = (...nodes) => {
    for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
    return nodes[nodes.length - 1];
  };
  // Kad poslednji izvor zavrsi, ceo glas se raskaci (inace bi graf rastao do kraja partije).
  const cleanup = (last, nodes) => {
    last.onended = () => nodes.forEach(n => n.disconnect());
  };
  // Anvelopa: napad do vrha, pad na sus, pustanje posle `hold` sekundi; vraca kraj glasa.
  function env(g, t, { a, hold, r, peak, sus = 1, dec = 0.3 }) {
    const p = g.gain;
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak, t + a);
    if (sus < 1) p.setTargetAtTime(peak * sus, t + a, dec);
    const off = t + Math.max(a, hold);
    p.setTargetAtTime(0, off, r / 3);
    return off + r * 1.6;
  }
  // Vibrato koji krece tek posle `delay` (pevaci i guslari tako drze dugu notu).
  function vibrato(params, f, t, end, { rate, depth, delay }) {
    const lfo = osc('sine', rate, t, end),
      g = gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0, t + delay * 0.5);
    g.gain.linearRampToValueAtTime(f * depth, t + delay);
    lfo.connect(g);
    for (const p of params) g.connect(p);
    return [lfo, g];
  }

  const I = {
    gusle(dest, { t, f, dur, vel, orn }) {
      const e = gain(0),
        end = env(e, t, { a: orn ? 0.01 : 0.045, hold: dur, r: 0.14, peak: 0.19 * vel, sus: 0.85, dec: 0.2 });
      const o1 = osc('sawtooth', f, t, end),
        o2 = osc('sawtooth', f * 1.004, t, end);
      if (!orn)
        [
          [o1, f],
          [o2, f * 1.004],
        ].forEach(([o, f0]) => {
          o.frequency.setValueAtTime(f0 * 0.955, t);
          o.frequency.exponentialRampToValueAtTime(f0, t + 0.06);
        });
      const vib =
        dur > 0.25 ? vibrato([o1.frequency, o2.frequency], f, t, end, { rate: 5.8, depth: 0.012, delay: 0.3 }) : [];
      const mix = gain(0.5),
        hp = filt('highpass', 220),
        p1 = filt('peaking', 1000, 1.8, 9),
        p2 = filt('peaking', 2600, 3, 6),
        lp = filt('lowpass', 4200);
      o1.connect(mix);
      o2.connect(mix);
      // sum gudala: hrapavost koja prati ton
      const n = noise(t, end),
        nb = filt('bandpass', 2800, 0.9),
        ng = gain(0.5);
      link(n, nb, ng, hp);
      link(mix, hp, p1, p2, lp, e, dest);
      cleanup(o1, [o1, o2, n, nb, ng, mix, hp, p1, p2, lp, e, ...vib]);
    },
    frula(dest, { t, f, dur, vel, orn }) {
      const e = gain(0),
        end = env(e, t, { a: orn ? 0.008 : 0.035, hold: dur, r: 0.09, peak: 0.26 * vel, sus: 0.9 });
      const o1 = osc('triangle', f, t, end),
        o2 = osc('sine', f * 2, t, end),
        g2 = gain(0.12);
      if (!orn) {
        o1.frequency.setValueAtTime(f * 0.985, t);
        o1.frequency.exponentialRampToValueAtTime(f, t + 0.035);
      }
      const vib =
        dur > 0.3 ? vibrato([o1.frequency, o2.frequency], f, t, end, { rate: 5.2, depth: 0.006, delay: 0.25 }) : [];
      // dah: pojasni sum oko druge harmonike (stalno), i kratak "cuf" na napadu
      const n = noise(t, end),
        nb = filt('bandpass', Math.min(8000, f * 2), 1.4),
        ng = gain(0.45),
        chiff = gain(0);
      chiff.gain.setValueAtTime(0, t);
      chiff.gain.linearRampToValueAtTime(orn ? 0 : 0.7, t + 0.006);
      chiff.gain.setTargetAtTime(0, t + 0.012, 0.015);
      const nh = filt('highpass', 3000);
      link(n, nb, ng, e);
      link(n, nh, chiff, e);
      link(o2, g2, e);
      link(o1, e, dest);
      cleanup(o1, [o1, o2, g2, n, nb, ng, nh, chiff, e, ...vib]);
    },
    choir(dest, o) {
      I.voices(dest, o, { a: Math.min(0.6, o.dur * 0.3), peak: 0.11, vowel: o.vowel || 'a' });
    },
    choirPad(dest, o) {
      I.voices(dest, o, { a: Math.min(1.2, o.dur * 0.4), peak: 0.06, vowel: 'u' });
    },
    voices(dest, { t, f, dur, vel }, { a, peak, vowel }) {
      const e = gain(0),
        end = env(e, t, { a, hold: dur, r: 0.8, peak: peak * vel });
      const o1 = osc('sawtooth', f * 0.9965, t, end),
        o2 = osc('sawtooth', f * 1.0035, t, end);
      const vib = vibrato([o1.frequency, o2.frequency], f, t, end, { rate: 4.8, depth: 0.005, delay: 0.5 });
      const src = gain(0.5),
        lp = filt('lowpass', 3600),
        sum = gain(4.5); // pojasni filtri odnesu vecinu energije; ovo je vraca
      link(o1, src);
      link(o2, src, lp);
      const fs = (VOWELS[vowel] || VOWELS.a).map(([fr, g, q]) => {
        const b = filt('bandpass', fr, q),
          bg = gain(g);
        link(lp, b, bg, sum);
        return [b, bg];
      });
      link(sum, e, dest);
      cleanup(o1, [o1, o2, src, lp, sum, e, ...fs.flat(), ...vib]);
    },
    strings(dest, { t, f, dur, vel }) {
      const e = gain(0),
        end = env(e, t, { a: Math.min(0.7, dur * 0.3), hold: dur, r: 0.9, peak: 0.045 * vel });
      const o1 = osc('sawtooth', f * 0.997, t, end),
        o2 = osc('sawtooth', f * 1.003, t, end),
        lp = filt('lowpass', 500, 0.5);
      lp.frequency.setValueAtTime(500, t);
      lp.frequency.linearRampToValueAtTime(1500, t + Math.min(1.5, dur * 0.5));
      link(o1, lp);
      link(o2, lp, e, dest);
      cleanup(o1, [o1, o2, lp, e]);
    },
    bass(dest, { t, f, dur, vel }) {
      const e = gain(0),
        end = env(e, t, { a: 0.012, hold: dur * 0.9, r: 0.15, peak: 0.09 * vel, sus: 0.75, dec: 0.25 });
      const o1 = osc('sawtooth', f, t, end),
        o2 = osc('sine', f, t, end),
        lp = filt('lowpass', 360, 1.4),
        g2 = gain(1.2);
      link(o1, lp, e, dest);
      link(o2, g2, e);
      cleanup(o1, [o1, o2, lp, g2, e]);
    },
    tapan(dest, { t, vel, kind }) {
      if (kind === 'tek') {
        const n = noise(t, t + 0.12),
          hp = filt('highpass', 2500),
          bp = filt('bandpass', 4500, 1),
          e = gain(0);
        e.gain.setValueAtTime(0, t);
        e.gain.linearRampToValueAtTime(0.35 * vel, t + 0.002);
        e.gain.setTargetAtTime(0, t + 0.004, 0.018);
        const c = osc('sine', 1900, t, t + 0.05),
          ce = gain(0);
        c.frequency.exponentialRampToValueAtTime(1100, t + 0.03);
        ce.gain.setValueAtTime(0.08 * vel, t);
        ce.gain.setTargetAtTime(0, t + 0.002, 0.008);
        link(n, hp, bp, e, dest);
        link(c, ce, dest);
        cleanup(n, [n, hp, bp, e, c, ce]);
        return;
      }
      const end = t + 0.9,
        b = osc('sine', 110, t, end),
        be = gain(0);
      b.frequency.exponentialRampToValueAtTime(50, t + 0.2);
      be.gain.setValueAtTime(0, t);
      be.gain.linearRampToValueAtTime(0.55 * vel, t + 0.003);
      be.gain.setTargetAtTime(0, t + 0.01, 0.16);
      const n = noise(t, t + 0.3),
        nl = filt('lowpass', 520),
        ne = gain(0);
      ne.gain.setValueAtTime(0.3 * vel, t);
      ne.gain.setTargetAtTime(0, t + 0.004, 0.03);
      const s = osc('triangle', 190, t, t + 0.2),
        se = gain(0);
      s.frequency.exponentialRampToValueAtTime(95, t + 0.08);
      se.gain.setValueAtTime(0.14 * vel, t);
      se.gain.setTargetAtTime(0, t + 0.004, 0.03);
      link(b, be, dest);
      link(n, nl, ne, dest);
      link(s, se, dest);
      cleanup(b, [b, be, n, nl, ne, s, se]);
    },
    brass(dest, { t, f, dur, vel }) {
      const e = gain(0),
        end = env(e, t, { a: 0.018, hold: Math.min(dur, 0.6), r: 0.35, peak: 0.12 * vel, sus: 0.55, dec: 0.25 });
      const o1 = osc('sawtooth', f, t, end),
        o2 = osc('sawtooth', f * 1.003, t, end),
        lp = filt('lowpass', 250, 2);
      [
        [o1, f],
        [o2, f * 1.003],
      ].forEach(([o, f0]) => {
        o.frequency.setValueAtTime(f0 * 0.97, t);
        o.frequency.exponentialRampToValueAtTime(f0, t + 0.05);
      });
      lp.frequency.setValueAtTime(250, t);
      lp.frequency.exponentialRampToValueAtTime(2600, t + 0.05);
      lp.frequency.setTargetAtTime(800, t + 0.06, 0.2);
      link(o1, lp);
      link(o2, lp, e, dest);
      cleanup(o1, [o1, o2, lp, e]);
    },
    bell(dest, { t, f, vel }) {
      const parts = [
        [0.5, 0.5, 3.5],
        [1, 1, 2.6],
        [1.19, 0.45, 2],
        [1.56, 0.3, 1.6],
        [2, 0.35, 1.4],
        [2.51, 0.22, 1],
        [3.01, 0.12, 0.7],
        [4.1, 0.08, 0.5],
      ];
      const nodes = [];
      let last = null,
        lastEnd = 0;
      for (const [ratio, g, decay] of parts) {
        if (f * ratio > ctx.sampleRate / 2.2) continue;
        const end = t + decay * 1.8,
          o = osc('sine', f * ratio, t, end),
          e = gain(0);
        e.gain.setValueAtTime(0, t);
        e.gain.linearRampToValueAtTime(0.2 * vel * g, t + 0.004);
        e.gain.setTargetAtTime(0, t + 0.005, decay / 3);
        link(o, e, dest);
        nodes.push(o, e);
        if (end > lastEnd) ((last = o), (lastEnd = end));
      }
      if (last) cleanup(last, nodes);
    },
  };
  Object.assign(I, createMetalVoices(ctx, { osc, noise, gain, filt, link, cleanup, env, vibrato }));

  return {
    // ime instrumenta -> svira u dest; nepoznato ime se tiho preskace
    play(name, dest, o) {
      if (name === 'voices' || !I[name]) return false;
      I[name](dest, o);
      return true;
    },
    has: name => name !== 'voices' && !!I[name],
    // Burdon zivi dok tema svira; set() ga klizanjem prebaci na novi ton.
    drone(dest, t, f) {
      const e = gain(0);
      e.gain.setValueAtTime(0, t);
      e.gain.linearRampToValueAtTime(0.07, t + 2.5);
      const o1 = osc('sawtooth', f, t),
        o2 = osc('sawtooth', f * 1.5, t),
        o3 = osc('sine', f / 2, t),
        g2 = gain(0.45),
        g3 = gain(1.4),
        lp = filt('lowpass', 420, 0.8),
        lfo = osc('sine', 0.07, t),
        lg = gain(160);
      link(lfo, lg, lp.frequency);
      link(o1, lp);
      link(o2, g2, lp);
      link(o3, g3, e);
      link(lp, e, dest);
      const all = [o1, o2, o3, g2, g3, lp, lfo, lg, e];
      return {
        set(f2, at) {
          o1.frequency.setTargetAtTime(f2, at, 0.4);
          o2.frequency.setTargetAtTime(f2 * 1.5, at, 0.4);
          o3.frequency.setTargetAtTime(f2 / 2, at, 0.4);
        },
        stop(at) {
          e.gain.setTargetAtTime(0, at, 0.5);
          for (const o of [o1, o2, o3, lfo]) o.stop(at + 3);
          o1.onended = () => all.forEach(n => n.disconnect());
        },
      };
    },
  };
}

export const INSTRUMENT_NAMES = [
  'gusle',
  'frula',
  'choir',
  'choirPad',
  'strings',
  'bass',
  'tapan',
  'brass',
  'bell',
  'gtr',
  'leadGtr',
  'cleanGtr',
  'bassGtr',
  'kit',
];
