// Generativni kompozitor: od teme (themes.js) i semena pravi beskonacan niz taktova. CISTO i deterministicki.
// Forma: sekcije A/B/C biraju se tezinskim lancem (A pa najcesce B, C je slobodna sekcija sa novim materijalom).
// Melodija: svaka sekcija ima svoj motiv od dva takta; fraza je motiv + odgovor + kadenca, a svako ponavljanje
// sekcije dobija varijacije (ukrasi kao na guslama i fruli, pomeraj, deljenje nota, oktava, obrtanje), pa se
// ni posle vise minuta ne cuje ista petlja. Svaki dogadjaj nosi sloj (voice) i minI: od koje jacine borbe svira,
// pa jaca borba ne pojacava samo zvuk nego i gustinu (tapan dobija sitne udarce, bas prolazne tonove).
import { SCALES, noteToMidi, scaleNote } from './notes.js';
import { createRng, mixSeed } from './rng.js';
import { metalBar } from './compose-metal.js';
import { THEMES, formOf, stepsPerBar } from './themes.js';

// Ritamske celije po velicini grupe (u osminama), trajanja u sesnaestinama, sa tezinama; po "rhythm" stilu teme.
const CELLS = {
  slow: {
    2: [
      [[4], 4],
      [[3, 1], 2],
      [[2, 2], 1.5],
    ],
    3: [
      [[6], 3],
      [[4, 2], 3],
      [[2, 4], 1.5],
      [[2, 2, 2], 1],
    ],
  },
  mid: {
    2: [
      [[4], 2],
      [[2, 2], 3],
      [[3, 1], 2],
      [[1, 1, 2], 1],
    ],
    3: [
      [[4, 2], 3],
      [[2, 2, 2], 3],
      [[6], 1],
      [[2, 1, 1, 2], 1],
    ],
  },
  busy: {
    2: [
      [[2, 2], 3],
      [[1, 1, 2], 2],
      [[2, 1, 1], 2],
      [[4], 1],
      [[3, 1], 1.5],
    ],
    3: [
      [[2, 2, 2], 3],
      [[2, 1, 1, 2], 2],
      [[4, 2], 1],
    ],
  },
};
const STEP_W = [
  [0, 0.4],
  [1, 3],
  [-1, 3.4],
  [2, 1.4],
  [-2, 1.6],
  [3, 0.4],
  [-3, 0.5],
  [4, 0.3],
];
const VOWELS = { A: 'a', B: 'o', C: 'u' };
// u pesmi: refren i solo na otvorenom "a", strofa i uvod na tamnom "o", most na "u"
const METAL_VOWELS = { I: 'o', V: 'o', C: 'a', B: 'u', S: 'a' };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mod = (a, n) => ((a % n) + n) % n;
const fold = (d, [lo, hi]) => clamp(d < lo && d + 7 <= hi ? d + 7 : d > hi && d - 7 >= lo ? d - 7 : d, lo, hi);
const chordTones = (deg, n = 7) => [deg, deg + 2, deg + 4].map(d => mod(d, n));
const isChordTone = (deg, chord, n = 7) => chordTones(chord, n).includes(mod(deg, n));

// Najblizi ton akorda (u opsegu); pri izjednacenju ide nadole (melodije ovde vise padaju nego sto se penju).
function nearestChordTone(deg, chord, [lo, hi], n = 7) {
  for (let d = 0; d <= n; d++)
    for (const c of [deg - d, deg + d]) if (c >= lo && c <= hi && isChordTone(c, chord, n)) return c;
  return deg;
}

// Pocetak svake grupe u koracima: [3,2,2] -> [0, 6, 10]
const groupStarts = meter => meter.reduce((acc, g, i) => (acc.push(i ? acc[i - 1] + meter[i - 1] * 2 : 0), acc), []);

// Motiv od `bars` taktova nad datim akordima: [{ bar, step, dur, deg }]
function makeMotif(def, rng, chords, bars) {
  const cells = CELLS[def.rhythm] || CELLS.mid,
    [lo, hi] = def.range,
    starts = groupStarts(def.meter),
    out = [];
  let deg = nearestChordTone(Math.round((lo + hi) / 2), chords[0], def.range);
  for (let b = 0; b < bars; b++) {
    def.meter.forEach((g, gi) => {
      const cell = rng.weighted(cells[g] || cells[2]);
      let step = starts[gi];
      cell.forEach((dur, ci) => {
        const strong = ci === 0;
        if (out.length && !strong && !rng.chance(def.density)) {
          step += dur; // pauza
          return;
        }
        if (out.length) deg = clamp(deg + rng.weighted(STEP_W), lo, hi);
        if (strong && rng.chance(0.75)) deg = nearestChordTone(deg, chords[b], def.range);
        out.push({ bar: b, step, dur, deg });
        step += dur;
      });
    });
  }
  return out;
}

const shiftBars = (notes, by) => notes.map(n => ({ ...n, bar: n.bar + by }));

// Prilagodi jake dobe akordima taktova u koje je motiv premesten.
function fitChords(notes, def, chordOf) {
  // samo glavne dobe (pocetak i sredina takta): da se ne "zalepe" sve osmine za isti ton akorda
  const gs = groupStarts(def.meter),
    starts = new Set([gs[0], gs[Math.floor(gs.length / 2)]]);
  return notes.map(n => (starts.has(n.step) ? { ...n, deg: nearestChordTone(n.deg, chordOf(n.bar), def.range) } : n));
}

// Kraj fraze: poslednja nota se produzi do kraja takta i sleti na ton akorda (najcesce toniku).
function cadence(notes, def, chordOf, home) {
  if (!notes.length) return notes;
  const spb = stepsPerBar(def),
    last = notes[notes.length - 1],
    lastBar = last.bar;
  const keep = notes.filter(n => !(n.bar === lastBar && n.step > spb / 2));
  const end = keep[keep.length - 1];
  const target = home
    ? nearestChordTone(end.deg, 0, def.range)
    : nearestChordTone(end.deg, chordOf(lastBar), def.range);
  keep[keep.length - 1] = { ...end, deg: target, dur: Math.max(end.dur, (lastBar - end.bar) * spb + spb - end.step) };
  return keep;
}

// ---- varijacije (svaka vraca nov niz; nista se ne menja na mestu)
const VARIATIONS = {
  // gusle/frula: mordent (nota, gornji sused, nota) na dugoj noti
  orn(notes, rng) {
    const long = notes.map((n, i) => [n, i]).filter(([n]) => n.dur >= 3 && !n.orn);
    if (!long.length) return notes;
    const [n, i] = rng.pick(long);
    const up = rng.chance(0.7) ? 1 : -1;
    const g = [
      { ...n, dur: 1, orn: true },
      { ...n, step: n.step + 1, dur: 1, deg: n.deg + up, orn: true },
      { ...n, step: n.step + 2, dur: n.dur - 2 },
    ];
    return [...notes.slice(0, i), ...g, ...notes.slice(i + 1)];
  },
  // jedan takt pomeren za stepen gore ili dole (sekvenca)
  shift(notes, rng, def) {
    const bar = rng.pick(notes).bar,
      by = rng.chance(0.5) ? 1 : -1;
    return notes.map(n => (n.bar === bar ? { ...n, deg: clamp(n.deg + by, def.range[0], def.range[1]) } : n));
  },
  // duga nota se deli na dve (druga je susedni ton)
  split(notes, rng) {
    const long = notes.map((n, i) => [n, i]).filter(([n]) => n.dur >= 2 && n.dur % 2 === 0);
    if (!long.length) return notes;
    const [n, i] = rng.pick(long),
      h = n.dur / 2;
    const parts = [
      { ...n, dur: h },
      { ...n, step: n.step + h, dur: h, deg: n.deg + (rng.chance(0.5) ? 1 : -1) },
    ];
    return [...notes.slice(0, i), ...parts, ...notes.slice(i + 1)];
  },
  // jedan takt oktavu vise (ako staje u opseg + oktavu; gusle tu zvuce napetije)
  octave(notes, rng, def) {
    const bar = rng.pick(notes).bar;
    if (notes.some(n => n.bar === bar && n.deg + 7 > def.range[1] + 7)) return notes;
    return notes.map(n => (n.bar === bar ? { ...n, deg: n.deg + 7 } : n));
  },
  // obrtanje intervala jednog takta oko njegove prve note
  invert(notes, rng, def) {
    const bar = rng.pick(notes).bar,
      first = notes.find(n => n.bar === bar);
    return notes.map(n =>
      n.bar === bar ? { ...n, deg: clamp(2 * first.deg - n.deg, def.range[0], def.range[1] + 7) } : n,
    );
  },
};
const VAR_W = [
  ['orn', 3],
  ['shift', 2],
  ['split', 2],
  ['invert', 1.2],
  ['octave', 0.6],
];

const sig = notes => notes.map(n => `${n.bar}.${n.step}.${n.dur}.${n.deg}`).join(' ');

export function createComposer(themeId, seed = 1) {
  const def = THEMES[themeId];
  if (!def) throw new Error(`nepoznata tema: ${themeId}`);
  const spb = stepsPerBar(def),
    form = formOf(def),
    starts = groupStarts(def.meter),
    base = noteToMidi(def.root),
    n7 = SCALES[def.scale].length;
  const midi = (deg, oct = 0) => scaleNote(def.root, def.scale, deg) + oct;
  const formRng = createRng(mixSeed(seed, themeId, 'forma'));
  const plan = [],
    count = {},
    lastSig = {};
  let prevSig = '';

  // Sledeca sekcija forme. Pesma (def.song) ide redom i posle kraja se vraca na loopFrom; inace tezinski lanac
  // u kome nikad nisu tri iste zaredom.
  function extend() {
    const last = plan[plan.length - 1],
      prev = plan[plan.length - 2];
    let label = def.start || 'A';
    if (def.song) {
      const i = plan.length,
        from = def.loopFrom ?? 0;
      label = def.song[i < def.song.length ? i : from + ((i - def.song.length) % (def.song.length - from))];
    } else if (last) {
      const w = { ...form[last.label] };
      if (prev && prev.label === last.label) delete w[last.label];
      label = formRng.weighted(w);
    }
    const sec = def.sections[label],
      inst = (count[label] = (count[label] ?? -1) + 1);
    const entry = { label, inst, start: last ? last.start + last.bars : 0, bars: sec.bars, sec };
    entry.lead = phrase(entry);
    plan.push(entry);
  }

  function sectionAt(bar) {
    while (!plan.length || plan[plan.length - 1].start + plan[plan.length - 1].bars <= bar) extend();
    // pretraga od kraja: vecina poziva trazi skorasnje taktove
    for (let i = plan.length - 1; i >= 0; i--) if (plan[i].start <= bar) return plan[i];
    return plan[0];
  }

  const chordIn = (entry, b) => entry.sec.chords[b % entry.sec.chords.length];
  // sekcija moze da promeni ritam, gustinu i opseg melodije (npr. solo je brz i visok)
  const phraseDef = sec => ({
    ...def,
    rhythm: sec.rhythm ?? def.rhythm,
    density: sec.density ?? def.density,
    range: sec.range ?? def.range,
  });

  // Melodija cele sekcije: motiv, odgovor (sekvenca), pa ponovo sa varijacijom, i kadenca na kraju.
  function phrase(entry) {
    const { sec, label, inst } = entry,
      def = phraseDef(sec),
      fam = def.family ?? themeId; // ista porodica (napad i predvorje) deli motive sekcija
    const motifSeed = sec.free ? mixSeed(seed, fam, label, 'slobodno', inst) : mixSeed(seed, fam, label);
    const motifRng = createRng(motifSeed);
    const chordOf = b => chordIn(entry, b);
    const motif = makeMotif(def, motifRng, [chordOf(0), chordOf(1)], 2);
    let notes = [];
    for (let p = 0; p < sec.bars / 2; p++) {
      let part = shiftBars(motif, p * 2);
      if (p % 2 === 1) {
        // odgovor: motif pomeren za razliku akorda pa prilagodjen
        // (najkraci put, -3..3 stepena; van opsega se prebaci oktavu umesto da se "zalepi" za ivicu)
        const by = mod(chordOf(p * 2) - chordOf(0) + 3, 7) - 3;
        part = part.map(n => ({ ...n, deg: fold(n.deg + by, def.range) }));
      }
      notes.push(...fitChords(part, def, chordOf));
    }
    notes = cadence(notes, def, chordOf, true);
    const vr = createRng(mixSeed(seed, themeId, label, 'var', inst));
    let ops = inst === 0 ? 0 : 1 + vr.int(0, 1);
    for (let tries = 0; tries < 8; tries++) {
      for (; ops > 0; ops--) notes = VARIATIONS[vr.weighted(VAR_W)](notes, vr, def);
      const s = sig(notes);
      // isto kao prethodna sekcija ili isto ponavljanje ove: jos jedna varijacija
      if (s !== prevSig && (inst === 0 || s !== lastSig[label])) break;
      ops = 1;
    }
    prevSig = lastSig[label] = sig(notes);
    return notes;
  }

  // ---- pratnja jednog takta
  function barEvents(entry, b, bar) {
    const ev = [],
      chord = chordIn(entry, b),
      prevChord = b > 0 ? chordIn(entry, b - 1) : null,
      nextChord = b + 1 < entry.bars ? chordIn(entry, b + 1) : chordIn(entry, 0),
      last = b === entry.bars - 1,
      r = createRng(mixSeed(seed, themeId, 'takt', bar)),
      oct = def.oct || {};

    // burdon: na pocetku sekcije (motor drzi ton i samo ga preusmeri)
    if (b === 0 && def.inst.drone) ev.push({ voice: 'drone', step: 0, dur: entry.bars * spb, midi: base - 12, vel: 1 });

    // pad i hor: akord se drzi dok se ne promeni
    if (chord !== prevChord) {
      let run = 1;
      while (b + run < entry.bars && chordIn(entry, b + run) === chord) run++;
      const voiced = [midi(chord), midi(chord + 2), midi(chord + 4)],
        vowel = (def.metal ? METAL_VOWELS : VOWELS)[entry.label] || 'a';
      for (const m of voiced) ev.push({ voice: 'pad', step: 0, dur: run * spb, midi: m + (oct.pad ?? 0), vel: 0.8 });
      for (const m of voiced) ev.push({ voice: 'choir', step: 0, dur: run * spb, midi: m + 12, vel: 0.85, vowel });
      // basovi hora tek na vrhu borbe
      ev.push({ voice: 'choir', step: 0, dur: run * spb, midi: midi(chord), vel: 0.7, vowel, minI: 0.9 });
    }

    if (def.metal) {
      ev.push(...metalBar({ def, sec: entry.sec, b, bars: entry.bars, chord, nextChord, r, midi, spb }));
    } else {
      folkRhythm(ev, { chord, nextChord, last, r });
    }

    // melodija ove sekcije za ovaj takt (sekcija moze da je da drugom instrumentu ili oktavi)
    const sec = entry.sec;
    if (sec.lead !== false)
      for (const n of entry.lead.filter(x => x.bar === b))
        ev.push({
          voice: 'lead',
          step: n.step,
          dur: n.dur,
          midi: midi(n.deg, sec.leadOct ?? oct.lead ?? 12),
          vel: n.orn ? 0.6 : n.step === 0 ? 1 : 0.85,
          ...(n.orn ? { orn: true } : {}),
          ...(sec.leadInst ? { inst: sec.leadInst } : {}),
        });

    counterVoice(ev, { entry, b, chord, r, oct });

    // "limeni" udari: pocetak sekcije i sredina (na samom vrhu borbe)
    if (b === 0 || (b === 2 && entry.bars >= 4)) {
      const minI = b === 0 ? 0 : 0.9;
      for (const m of [midi(chord, -12), midi(chord + 4, -12), midi(chord)])
        ev.push({ voice: 'hits', step: 0, dur: 4, midi: m + (def.metal ? 12 : 0), vel: b === 0 ? 1 : 0.8, minI });
    }

    return ev.sort((x, y) => x.step - y.step);
  }

  // narodna pratnja: bas na grupama aksaka i tapan
  function folkRhythm(ev, { chord, nextChord, last, r }) {
    // bas: koren na prvoj grupi, koren ili kvinta na ostalima; prolazni ton u sledeci akord pri jacoj borbi
    starts.forEach((st, gi) => {
      const len = def.meter[gi] * 2;
      if (def.rhythm === 'slow' && gi > 0) return;
      const dur = def.rhythm === 'slow' ? spb : len;
      const deg = gi === 0 ? chord : r.chance(0.45) ? chord + 4 - n7 : chord;
      ev.push({
        voice: 'bass',
        step: st,
        dur,
        midi: midi(deg, -12),
        vel: gi === 0 ? 1 : 0.8,
        minI: gi === 0 ? 0 : 0.35,
      });
    });
    if (nextChord !== chord && r.chance(0.7))
      ev.push({
        voice: 'bass',
        step: spb - 2,
        dur: 2,
        midi: midi(nextChord + (r.chance(0.5) ? 1 : -1), -12),
        vel: 0.7,
        minI: 0.6,
      });

    // tapan: "dum" (malj) na grupama, "tek" (prut) na osminama, sitne sesnaestine i virtuozni kraj sekcije
    starts.forEach((st, gi) => {
      const len = def.meter[gi] * 2;
      ev.push({ voice: 'perc', step: st, dur: 1, kind: 'dum', vel: gi === 0 ? 1 : 0.72 });
      for (let k = 2; k < len; k += 2) ev.push({ voice: 'perc', step: st + k, dur: 1, kind: 'tek', vel: 0.5 });
      for (let k = 1; k < len; k += 2)
        if (r.chance(0.55)) ev.push({ voice: 'perc', step: st + k, dur: 1, kind: 'tek', vel: 0.3, minI: 0.62 });
      if (gi > 0 && r.chance(0.5)) ev.push({ voice: 'perc', step: st + 2, dur: 1, kind: 'dum', vel: 0.55, minI: 0.85 });
    });
    if (last) {
      const st = starts[starts.length - 1],
        len = def.meter[def.meter.length - 1] * 2;
      for (let k = 1; k < len; k++)
        ev.push({ voice: 'perc', step: st + k, dur: 1, kind: 'tek', vel: 0.35 + (0.4 * k) / len, minI: 0.45 });
    }
  }

  // kontra-glas po instrumentu: zvono kuca koren, frula prede arpedjo, druge gusle sviraju tercu ispod
  function counterVoice(ev, { entry, b, chord, r, oct }) {
    const cInst = def.inst?.counter;
    if (cInst === 'bell') {
      if (b % 2 === 0)
        ev.push({ voice: 'counter', step: 0, dur: spb * 2, midi: midi(chord, oct.counter ?? 24), vel: 0.9 });
      if (r.chance(0.35))
        ev.push({
          voice: 'counter',
          step: starts[starts.length - 1],
          dur: spb,
          midi: midi(chord + 4, oct.counter ?? 24),
          vel: 0.6,
        });
    } else if (cInst === 'frula') {
      const pat = r.pick([
        [0, 2, 4, 2],
        [4, 2, 0, 2],
        [0, 4, 2, 4],
        [2, 4, 7, 4],
      ]);
      for (let st = 0, k = 0; st < spb; st += 2, k++)
        if (!(entry.lead.some(n => n.bar === b && n.step === st && n.dur >= 4) && r.chance(0.5)))
          ev.push({
            voice: 'counter',
            step: st,
            dur: 2,
            midi: midi(chord + pat[k % pat.length], oct.counter ?? 24),
            vel: k % 2 ? 0.6 : 0.8,
          });
    } else if (cInst) {
      for (const n of entry.lead.filter(x => x.bar === b && x.dur >= 2 && !x.orn))
        ev.push({ voice: 'counter', step: n.step, dur: n.dur, midi: midi(n.deg - 2, oct.counter ?? 12), vel: 0.7 });
    }
  }

  return {
    themeId,
    def,
    stepsPerBar: spb,
    sectionAt,
    // Takt n (n = 0, 1, 2, ... bez kraja): sekcija, akord i dogadjaji (koraci su unutar takta).
    bar(n) {
      const entry = sectionAt(n),
        b = n - entry.start;
      return {
        bar: n,
        label: entry.label,
        inst: entry.inst,
        barInSection: b,
        chord: chordIn(entry, b),
        steps: spb,
        events: barEvents(entry, b, n),
      };
    },
  };
}

// Kratki muzicki potpisi za promene faze; sviraju u tonalitetu teme koja trenutno svira.
// Dogadjaji nose instrument direktno (inst), a koraci su sesnaestine u tempu teme.
export function stingerEvents(def, kind) {
  const midi = (deg, oct = 0) => scaleNote(def.root, def.scale, deg) + oct,
    ev = [];
  const chordHit = (step, deg, vel, oct = -12) =>
    [midi(deg, oct), midi(deg + 4, oct), midi(deg, oct + 12)].forEach(m =>
      ev.push({ inst: 'brass', step, dur: 6, midi: m, vel }),
    );
  if (kind === 'phase') {
    for (let k = 0; k < 6; k++) ev.push({ inst: 'tapan', kind: 'tek', step: k, dur: 1, vel: 0.35 + k * 0.1 });
    [0, 1, 2, 3, 4].forEach((d, i) =>
      ev.push({ inst: 'gusle', step: 4 + i, dur: i === 4 ? 6 : 1, midi: midi(d, 12), vel: 0.9 }),
    );
    ev.push({ inst: 'tapan', kind: 'dum', step: 8, dur: 1, vel: 1 });
    chordHit(8, 0, 0.9);
    [0, 2, 4].forEach(d => ev.push({ inst: 'choir', step: 8, dur: 16, midi: midi(d, 12), vel: 0.8, vowel: 'a' }));
  } else if (kind === 'boss') {
    [0, 3, 6].forEach(st => ev.push({ inst: 'tapan', kind: 'dum', step: st, dur: 1, vel: 1 }));
    chordHit(6, 1, 1);
    chordHit(12, 0, 1);
    [0, 2, 4].forEach(d => ev.push({ inst: 'choir', step: 6, dur: 20, midi: midi(d), vel: 0.9, vowel: 'o' }));
  } else if (kind === 'bossDown') {
    [0, 4, 7].forEach((d, i) => ev.push({ inst: 'bell', step: i * 2, dur: 16, midi: midi(d, 24), vel: 0.8 }));
    [0, 2, 4].forEach(d => ev.push({ inst: 'choir', step: 4, dur: 16, midi: midi(d, 12), vel: 0.8, vowel: 'a' }));
    ev.push({ inst: 'tapan', kind: 'dum', step: 4, dur: 1, vel: 0.9 });
  } else return [];
  return ev.sort((a, b) => a.step - b.step);
}
export const STINGERS = ['phase', 'boss', 'bossDown'];
