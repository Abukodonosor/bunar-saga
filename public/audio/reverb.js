// Odjek kamene dvorane bez snimaka: impulsni odziv se racuna (sum koji eksponencijalno gasne, sa ranim odbijanjima
// i visokim tonovima koji brze nestaju), pa ga ConvolverNode koristi. impulseResponse je CISTA funkcija.
import { createRng } from './rng.js';

// -> niz kanala (Float32Array), vrh normalizovan na `peak`.
export function impulseResponse({ rate = 44100, seconds = 2.6, decay = 2.8, damp = 0.6, channels = 2, seed = 7 } = {}) {
  const len = Math.max(1, Math.floor(rate * seconds)),
    out = [];
  for (let c = 0; c < channels; c++) {
    const rng = createRng(seed * 31 + c),
      d = new Float32Array(len);
    // rana odbijanja (zidovi blizu): retki jaci impulsi u prvih ~80 ms
    for (let k = 0; k < 10; k++) {
      const i = Math.floor(rate * (0.008 + rng.next() * 0.075));
      d[i] += (rng.next() * 2 - 1) * 0.7 * (1 - k / 12);
    }
    // rep: sum kroz jednopolni nisko-propusni filter koji se zatvara kako rep stari (kamen guta visoke tonove)
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / rate,
        env = Math.pow(1 - i / len, decay) * Math.exp(-t * 1.5),
        a = Math.min(0.95, damp * (t / seconds) + 0.05);
      lp = lp * a + (rng.next() * 2 - 1) * (1 - a);
      const fadeIn = Math.min(1, t / 0.012);
      d[i] += lp * env * fadeIn * (1 + a); // (1 + a): nadoknada za energiju koju filter odnese
    }
    out.push(d);
  }
  let peak = 0;
  for (const d of out) for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  if (peak > 0) for (const d of out) for (let i = 0; i < d.length; i++) d[i] /= peak;
  return out;
}

export function createReverb(ctx, opts = {}) {
  const chans = impulseResponse({ rate: ctx.sampleRate, channels: 2, ...opts });
  const buf = ctx.createBuffer(chans.length, chans[0].length, ctx.sampleRate);
  chans.forEach((d, c) => buf.getChannelData(c).set(d));
  const conv = ctx.createConvolver();
  conv.normalize = true;
  conv.buffer = buf;
  return conv;
}
