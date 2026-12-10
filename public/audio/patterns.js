// Muzika kao podaci: kratke petlje po zoni i deterministicki "sekvencer" koji kaze sta svira na koraku n.
// Korak je sesnaestina; staza je niz tokena: broj = stepen lestvice, '-' = drzi prethodnu, '.' = pauza.
// Kod udaraljki 'x' je naglasen, 'o' tih udarac.
import { scaleNote } from './notes.js';

const STEPS_PER_BAR = 16;
// Akord koji traje ceo takt (pad ispod melodije).
const hold = d => [d, ...Array(STEPS_PER_BAR - 1).fill('-')].join(' ');
const pads = (...degs) => degs.map(hold).join(' ');

// lead svira u oktavi korena, bas dve oktave nize, pad oktavu nize. Svaka zona ima svoju boju i lestvicu.
export const MUSIC = {
  // lobby: poziva da se udje, zvonce u C pentatonici
  lobby: {
    bpm: 100,
    root: 'C5',
    scale: 'majorPent',
    swing: 0,
    vary: 0.15,
    inst: { lead: 'bell', bass: 'bass', pad: 'pad' },
    lead: '0 . 2 . 4 . 2 . 5 . 4 . 2 . . . 3 . 2 . 0 . 1 . 2 - - - . . . .',
    bass: '0 . . . 3 . . . 0 . . . 3 . . . 0 . . . 3 . . . 0 . . . . . . .',
    pad: pads(0, 3),
  },
  // hub: nezna uspavanka u F duru, sporo i meko
  hub: {
    bpm: 80,
    root: 'F4',
    scale: 'major',
    swing: 0.1,
    vary: 0.12,
    inst: { lead: 'soft', bass: 'bass', pad: 'pad' },
    lead: [
      '2 - - . 4 - 3 - 2 - 1 - 0 - - .',
      '1 - - . 2 - 4 - 3 - - - . . . .',
      '2 - - . 4 - 5 - 7 - 6 - 5 - - .',
      '4 - 3 - 2 - 1 - 0 - - - . . . .',
    ].join(' '),
    bass: [
      '0 . . . . . . . 4 . . . . . . .',
      '3 . . . . . . . 4 . . . . . . .',
      '0 . . . . . . . 5 . . . . . . .',
      '3 . . . 4 . . . 0 . . . . . . .',
    ].join(' '),
    pad: pads(0, 3, 5, 4),
  },
  // dolina: lagano i veselo, G dur sa tihim tikom
  dolina: {
    bpm: 112,
    root: 'G4',
    scale: 'major',
    swing: 0,
    vary: 0.15,
    inst: { lead: 'pluck', bass: 'bass', pad: 'pad', perc: 'tick' },
    lead: [
      '4 . 4 . 5 . 4 . 2 . 0 . 1 . 2 .',
      '3 . 3 . 2 . 1 . 0 - - . . . . .',
      '4 . 4 . 5 . 7 . 6 . 4 . 5 . 6 .',
      '7 . 6 . 4 . 2 . 4 - - . . . . .',
    ].join(' '),
    bass: [
      '0 . . . 4 . . . 0 . . . 4 . . .',
      '3 . . . 4 . . . 0 . . . . . . .',
      '0 . . . 4 . . . 5 . . . 3 . . .',
      '4 . . . 4 . . . 0 . . . 4 . . .',
    ].join(' '),
    pad: pads(0, 3, 5, 4),
    perc: 'o . . . x . . . o . . . x . . . '.repeat(4).trim(),
  },
  // mocvara: nisko i lenjo, A dorski sa ljuljanjem i kapima vode umesto bubnja
  mocvara: {
    bpm: 70,
    root: 'A3',
    scale: 'dorian',
    swing: 0.25,
    vary: 0.1,
    inst: { lead: 'soft', bass: 'bass', pad: 'pad', perc: 'drop' },
    lead: [
      '0 - - . 2 - . 3 4 - - - . . . .',
      '3 - 2 - 0 - - - . . -1 . 0 - - .',
      '4 - - . 6 - 5 - 4 - - - 3 - 2 -',
      '0 - - - - - - - . . . . . . . .',
    ].join(' '),
    bass: [
      '0 . . . . . 0 . 3 . . . . . . .',
      '0 . . . . . 0 . 4 . . . -2 . . .',
      '3 . . . . . 3 . 0 . . . . . . .',
      '4 . . . . . . . 0 . . . . . . .',
    ].join(' '),
    pad: pads(0, 0, 3, 0),
    perc: 'x . . . . . o . . . . . . . o . '.repeat(4).trim(),
  },
  // suma: drveni marimba zvuk, D pentatonika i klepet drveta
  suma: {
    bpm: 100,
    root: 'D5',
    scale: 'majorPent',
    swing: 0.08,
    vary: 0.2,
    inst: { lead: 'marimba', bass: 'bass', perc: 'wood' },
    lead: [
      '0 . 2 3 . 2 3 . 4 . 3 . 2 . 1 .',
      '0 . 2 3 . 2 3 . 5 - - . . . . .',
      '4 . 5 . 4 . 3 . 2 . 3 . 4 . . .',
      '3 . 2 . 1 . 2 . 0 - - . . . . .',
    ].join(' '),
    bass: [
      '0 . . 0 . . 3 . 0 . . 0 . . 3 .',
      '0 . . 0 . . 3 . 0 . . 0 . . 3 .',
      '4 . . 4 . . 3 . 2 . . 2 . . 3 .',
      '3 . . 3 . . 1 . 0 . . 0 . . . .',
    ].join(' '),
    perc: 'x . o . x . o o x . o . x . o . '.repeat(4).trim(),
  },
  // planina: vazdusasto i svetlije, E lidijski (povisena kvarta) sa zvoncima i sistanjem vetra
  planina: {
    bpm: 120,
    root: 'E5',
    scale: 'lydian',
    swing: 0,
    vary: 0.15,
    inst: { lead: 'bell', bass: 'bass', pad: 'pad', perc: 'shaker' },
    lead: [
      '0 . . 4 . . 7 . . . 6 . 4 . . .',
      '3 . . 4 . . 1 . . . 2 - - . . .',
      '0 . . 4 . . 7 . . . 9 . 8 . 7 .',
      '6 - - . 4 . . . 2 . 1 . 0 - - .',
    ].join(' '),
    bass: [
      '0 . . . . . . . 0 . . . . . . .',
      '1 . . . . . . . 1 . . . . . . .',
      '0 . . . . . . . 0 . . . . . . .',
      '1 . . . . . . . 4 . . . . . . .',
    ].join(' '),
    pad: pads(0, 1, 0, 1),
    perc: 'o . . . . . . . o . . . . . . . '.repeat(4).trim(),
  },
};

export const MUSIC_IDS = Object.keys(MUSIC);
export const VOICES = ['lead', 'bass', 'pad', 'perc'];
const OCTAVE = { lead: 0, bass: -24, pad: -12 };

// Staza -> niz po koracima: null (nista ne pocinje) ili { deg, steps } / { hit } za udaraljke.
export function parseTrack(str) {
  const tok = str.trim().split(/\s+/);
  return tok.map((t, i) => {
    if (t === '.' || t === '-') return null;
    if (t === 'x' || t === 'o') return { hit: t === 'x' ? 1 : 0.55 };
    const deg = Number(t);
    if (!Number.isInteger(deg)) throw new Error(`los token "${t}" na koraku ${i}`);
    let steps = 1;
    while (tok[i + steps] === '-') steps++;
    return { deg, steps };
  });
}

const compiled = new Map();
function compile(id) {
  if (!compiled.has(id)) {
    const p = MUSIC[id],
      tracks = {};
    for (const v of VOICES) if (p[v]) tracks[v] = parseTrack(p[v]);
    compiled.set(id, { p, tracks, length: tracks.lead.length });
  }
  return compiled.get(id);
}

export const patternLength = id => compile(id).length;
export const stepSeconds = id => 60 / MUSIC[id].bpm / 4;

// Mali celobrojni hes: ista petlja i korak uvek daju istu "slucajnu" odluku.
function hash(a, b) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

// Sta pocinje na koraku n (n raste bez kraja). Svaki drugi prolaz petlje melodija malo odluta za stepen gore ili
// dole, da se kratka petlja ne slusa kao pokvarena ploca; ostaje u lestvici, pa uvek zvuci lepo.
export function notesAt(id, n) {
  const { p, tracks, length } = compile(id),
    step = n % length,
    cycle = Math.floor(n / length),
    out = [];
  for (const voice of VOICES) {
    const ev = tracks[voice]?.[step];
    if (!ev) continue;
    if (ev.hit) {
      out.push({ voice, midi: null, steps: 1, vel: ev.hit });
      continue;
    }
    let deg = ev.deg;
    if (voice === 'lead' && cycle % 2 === 1 && hash(cycle, step) < p.vary) deg += hash(step, cycle) < 0.5 ? -1 : 1;
    if (voice === 'pad') {
      for (const d of [deg, deg + 2, deg + 4])
        out.push({ voice, midi: scaleNote(p.root, p.scale, d) + OCTAVE.pad, steps: ev.steps, vel: 1 });
    } else {
      const accent = step % 4 === 0 ? 1 : 0.8;
      out.push({ voice, midi: scaleNote(p.root, p.scale, deg) + OCTAVE[voice], steps: ev.steps, vel: accent });
    }
  }
  return out;
}
