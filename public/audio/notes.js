// Note i lestvice kao cisti brojevi, da se muzika testira u node-u bez WebAudio.
const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// Intervali od tonike (polutonovi). Pentatonike nemaju "pogresnu" notu, pa varijacije uvek zvuce lepo.
export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  majorPent: [0, 2, 4, 7, 9],
  minorPent: [0, 3, 5, 7, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  // tamni modusi za muziku opsade (themes.js)
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  // "ukrajinski dorski" (povisena kvarta): prizvuk balkanskih i karpatskih napeva za gusle i frulu
  ukrDorian: [0, 2, 3, 6, 7, 9, 10],
  // frigijski dominantni (hidzaz): istocni, preteci prizvuk za bosa
  phrygianDom: [0, 1, 4, 5, 7, 8, 10],
};

export const midiToFreq = midi => 440 * Math.pow(2, (midi - 69) / 12);

// 'A4' -> 69, 'C#5' -> 73, 'Bb3' -> 58; broj prolazi kakav jeste.
export function noteToMidi(note) {
  if (typeof note === 'number') return note;
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(note);
  if (!m) throw new Error(`nepoznata nota: ${note}`);
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return (Number(m[3]) + 1) * 12 + NAMES[m[1]] + acc;
}

export const noteToFreq = note => midiToFreq(noteToMidi(note));

// Stepen lestvice -> midi; stepen moze biti van opsega (i negativan), tada prelazi u susednu oktavu.
export function scaleNote(root, scale, degree) {
  const s = SCALES[scale] || scale,
    oct = Math.floor(degree / s.length);
  return noteToMidi(root) + oct * 12 + s[degree - oct * s.length];
}

export function inScale(midi, root, scale) {
  const s = SCALES[scale] || scale;
  return s.includes((((midi - noteToMidi(root)) % 12) + 12) % 12);
}
