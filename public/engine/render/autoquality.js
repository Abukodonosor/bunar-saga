// Automatski kvalitet grafike po uredjaju: meri vreme frejma i spusta ili dize nivo (high -> medium -> low) da igra
// drzi ciljni broj frejmova (racunar 60, telefon 30). CISTO (bez DOM-a), testira se u node-u.
//
// Pravila (histereza, da ne skace napred-nazad):
//   - spusta: kad je u prozoru od `window` s 90. percentil frejma iznad `budget * slack` (npr. 60 fps -> > ~19 ms);
//   - dize: tek posle `upAfter` s mirnog rada sa 90. percentilom ispod `budget * 0.7`, i nikad iznad nivoa sa kog je
//     vec dva puta morao da padne (uredjaj koji ne moze "high" ne proba ga svakih pola minuta);
//   - prvih `warmup` s se ne meri (ucitavanje, pravljenje mreza i senki).
export const LEVELS = ['low', 'medium', 'high'];

export function createAutoQuality({
  fps = 60,
  start = 'high',
  window: win = 2,
  slack = 1.15,
  upAfter = 20,
  warmup = 3,
  minFrames = 30,
} = {}) {
  const budget = 1000 / fps;
  let level = Math.max(0, LEVELS.indexOf(start));
  let t = 0,
    calm = 0,
    samples = [];
  const drops = new Array(LEVELS.length).fill(0);
  const p90 = list => {
    const a = [...list].sort((x, y) => x - y);
    return a[Math.min(a.length - 1, Math.floor(a.length * 0.9))];
  };
  return {
    get level() {
      return LEVELS[level];
    },
    // ms: trajanje poslednjeg frejma. Vraca novi nivo kad se promeni, inace null.
    feed(ms) {
      if (!(ms > 0) || ms > 1000) return null; // tab je spavao: ne racuna se
      t += ms / 1000;
      if (t < warmup) return null;
      samples.push(ms);
      const span = samples.reduce((a, b) => a + b, 0) / 1000;
      if (span < win || samples.length < minFrames) return null;
      const p = p90(samples);
      samples = [];
      if (p > budget * slack && level > 0) {
        drops[level]++;
        level--;
        calm = 0;
        return LEVELS[level];
      }
      calm = p < budget * 0.7 ? calm + span : 0;
      if (calm >= upAfter && level < LEVELS.length - 1 && drops[level + 1] < 2) {
        level++;
        calm = 0;
        return LEVELS[level];
      }
      return null;
    },
  };
}

// Brojac za prikaz (F3) i merenje: fps, prosek i 90/99. percentil frejma u poslednjih `keep` frejmova.
export function createFrameStats(keep = 240) {
  const ring = new Float32Array(keep);
  let n = 0,
    i = 0;
  return {
    add(ms) {
      if (!(ms > 0) || ms > 1000) return;
      ring[i] = ms;
      i = (i + 1) % keep;
      n = Math.min(keep, n + 1);
    },
    get() {
      if (!n) return { fps: 0, avg: 0, p90: 0, p99: 0, n: 0 };
      const a = Array.from(ring.subarray(0, n)).sort((x, y) => x - y);
      const avg = a.reduce((s, v) => s + v, 0) / n;
      const at = q => a[Math.min(n - 1, Math.floor(n * q))];
      return {
        fps: Math.round(1000 / avg),
        avg: +avg.toFixed(2),
        p90: +at(0.9).toFixed(2),
        p99: +at(0.99).toFixed(2),
        n,
      };
    },
  };
}
