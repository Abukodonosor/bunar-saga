// Jedini deo koji dira WebAudio: od opisa tona ili suma pravi kratak lanac cvorova i sam ga posle raskaci.
// Nista se ne pravi pri importu, pa modul moze da se ucita i u node-u.
const noiseBuffers = new WeakMap();

// Jedan bafer belog suma po kontekstu; svaki "sum" ga samo pusta kroz svoj filter.
function noiseBuffer(ctx) {
  if (!noiseBuffers.has(ctx)) {
    const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, b);
  }
  return noiseBuffers.get(ctx);
}

// Mek napad pa eksponencijalno gasenje: nema "klika" na pocetku ni na kraju.
function envelope(ctx, t0, a, d, vol) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  return g;
}

function biquad(ctx, type, f, to, q, t0, end) {
  const flt = ctx.createBiquadFilter();
  flt.type = type;
  flt.Q.value = q;
  flt.frequency.setValueAtTime(f, t0);
  if (to) flt.frequency.exponentialRampToValueAtTime(to, end);
  return flt;
}

export function createSynth(ctx, out) {
  const start = o => (o.t ?? ctx.currentTime) + (o.at || 0);

  function chain(src, nodes, t0, end) {
    let prev = src;
    for (const n of nodes) {
      prev.connect(n);
      prev = n;
    }
    prev.connect(out);
    src.onended = () => [src, ...nodes].forEach(n => n.disconnect());
    src.start(t0);
    src.stop(end + 0.02);
  }

  return {
    // {type, f, to (klizanje frekvencije), at/t, a, d, vol, filter (lowpass Hz), vib (Hz odstupanja), vibRate}
    tone(o) {
      const t0 = start(o),
        a = o.a ?? 0.005,
        end = t0 + a + (o.d ?? 0.15);
      const osc = ctx.createOscillator();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(o.f, t0);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, end);
      if (o.vib) {
        const lfo = ctx.createOscillator(),
          depth = ctx.createGain();
        lfo.frequency.value = o.vibRate || 5;
        depth.gain.value = o.vib;
        lfo.connect(depth);
        depth.connect(osc.frequency);
        lfo.onended = () => (lfo.disconnect(), depth.disconnect());
        lfo.start(t0);
        lfo.stop(end + 0.02);
      }
      const nodes = [];
      if (o.filter) nodes.push(biquad(ctx, 'lowpass', o.filter, 0, 0.7, t0, end));
      nodes.push(envelope(ctx, t0, a, o.d ?? 0.15, o.vol ?? 0.1));
      chain(osc, nodes, t0, end);
    },
    // {filter: tip, f, to, q, at/t, a, d, vol}
    noise(o) {
      const t0 = start(o),
        a = o.a ?? 0.005,
        end = t0 + a + (o.d ?? 0.1);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(ctx);
      src.loop = true;
      const flt = biquad(ctx, o.filter || 'lowpass', o.f || 1000, o.to, o.q ?? 0.7, t0, end);
      chain(src, [flt, envelope(ctx, t0, a, o.d ?? 0.1, o.vol ?? 0.1)], t0, end);
    },
  };
}
