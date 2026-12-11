// WAV (PCM 16 bit) iz uzoraka i merenje nivoa; CISTO, koristi ga tools/render-music.cjs (u browseru) i testovi.

export function encodeWav(samples, rate) {
  const n = samples.length,
    buf = new ArrayBuffer(44 + n * 2),
    v = new DataView(buf);
  const str = (o, s) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + n * 2, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, Math.round(s < 0 ? s * 0x8000 : s * 0x7fff), true);
  }
  return new Uint8Array(buf);
}

const db = x => (x > 0 ? 20 * Math.log10(x) : -Infinity);
const r1 = x => Math.round(x * 10) / 10;

// Vrh, RMS, najglasniji prozor (400 ms) i broj odsecenih uzoraka, u dBFS (zaokruzeno na desetinu).
export function levelStats(samples, rate, { win = 0.4, from = 0 } = {}) {
  let peak = 0,
    sum = 0,
    clipped = 0,
    maxWin = 0,
    wsum = 0;
  const w = Math.max(1, Math.floor(win * rate)),
    start = Math.floor(from * rate),
    sq = i => samples[i] * samples[i];
  for (let i = start; i < samples.length; i++) {
    const x = Math.abs(samples[i]);
    if (x > peak) peak = x;
    if (x >= 0.999) clipped++;
    sum += x * x;
    wsum += x * x;
    if (i - start >= w) wsum -= sq(i - w);
    if (i - start >= w - 1) maxWin = Math.max(maxWin, wsum / w);
  }
  const n = Math.max(1, samples.length - start);
  return {
    peakDb: r1(db(peak)),
    rmsDb: r1(db(Math.sqrt(sum / n))),
    maxWinRmsDb: r1(db(Math.sqrt(Math.max(0, maxWin)))),
    clipped,
  };
}
