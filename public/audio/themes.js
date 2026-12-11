// Muzicke teme opsade kao CISTI podaci (svet: tamni slovenski folklor, docs/SVET.md). Kompozitor (compose.js) od
// teme i semena pravi beskonacan komad A/B/C formi; motor (music.js) samo svira ono sto kompozitor kaze.
//
// Takt (meter) je niz grupa u osminama: [3, 2, 2] = 7/8 (balkanski aksak), [2, 2, 2, 2] = 4/4. Korak = sesnaestina.
// Akordi su stepeni modusa (0 = tonika); akord je terca+kvinta iznad stepena, u modusu (diatonski).
// Slojevi (LAYERS): sta svira i od koje jacine borbe (at: prag 0..1) ulazi; sloj bez instrumenta ne postoji.

export const LAYERS = ['drone', 'pad', 'bass', 'riff', 'perc', 'lead', 'counter', 'choir', 'hits'];

// Uobicajeni prelazi forme: posle A najcesce B, C je "slobodna" (generativna) sekcija, retko dvaput zaredom.
const FORM = {
  A: { A: 0.6, B: 3, C: 1.6 },
  B: { A: 2.5, B: 0.4, C: 2 },
  C: { A: 3, B: 1.2, C: 0.2 },
};

export const THEMES = {
  // (alternativa za predvorje) vatra pred bitku. Frula iznad burdona, tihi hor, retka zvona; D eolski, lelujavih 6/8.
  ognjiste: {
    bpm: 66,
    meter: [3, 3],
    root: 'D3',
    scale: 'aeolian',
    intensity: [0.12, 0.45],
    wet: 0.5,
    rhythm: 'slow',
    density: 0.7,
    range: [0, 11],
    oct: { lead: 24, counter: 24 },
    inst: { drone: 'drone', pad: 'choirPad', bass: 'bass', perc: 'tapan', lead: 'frula', counter: 'bell' },
    at: { drone: 0, pad: 0, lead: 0, counter: 0.22, bass: 0.25, perc: 0.38 },
    sections: {
      A: { bars: 4, chords: [0, 5, 6, 0] },
      B: { bars: 4, chords: [3, 0, 5, 4] },
      C: { bars: 4, chords: [0, 0, 6, 6], free: true },
    },
  },
  // rane staze i farma: gusle u E ukrajinskom dorskom, tapan u 7/8; sa borbom ulaze frula, hor i udari
  staze: {
    bpm: 100,
    meter: [3, 2, 2],
    root: 'E3',
    scale: 'ukrDorian',
    intensity: [0.05, 1],
    wet: 0.3,
    rhythm: 'mid',
    density: 0.8,
    range: [-2, 9],
    oct: { lead: 12, counter: 24 },
    inst: {
      drone: 'drone',
      pad: 'strings',
      bass: 'bass',
      perc: 'tapan',
      lead: 'gusle',
      counter: 'frula',
      choir: 'choir',
      hits: 'brass',
    },
    at: { drone: 0, pad: 0.05, lead: 0.12, bass: 0.2, perc: 0.3, counter: 0.55, choir: 0.68, hits: 0.85 },
    sections: {
      A: { bars: 8, chords: [0, 0, 1, 0, 6, 6, 1, 0] },
      B: { bars: 4, chords: [6, 2, 1, 0] },
      C: { bars: 8, chords: [0, 1, 0, 1, 4, 4, 1, 0], free: true },
    },
  },
  // ---- "Pesma o bunaru": epska fantasy metal himna (originalna; nista nije preuzeto). Distorzirane gitare
  // (ritam + solo), bubnjevi sa duplim pedalom, bas gitara, hor, a gusle i frula nose slovenski prizvuk.
  // Forma je pesma (song): uvod, strofa, refren, strofa, refren, most, solo, refren, refren (~3.4 min), pa se
  // ponavlja od strofe sa novim varijacijama. Sekcija bira stil ritam gitare (riff) i bubnjeva (drums).
  napad: {
    family: 'pesma',
    metal: true,
    bpm: 150,
    meter: [2, 2, 2, 2],
    root: 'E2',
    scale: 'aeolian',
    intensity: [0.3, 1],
    wet: 0.18,
    rhythm: 'mid',
    density: 0.8,
    range: [0, 11],
    oct: { lead: 24, counter: 24, riff: 0, pad: 12 },
    inst: {
      pad: 'strings',
      bass: 'bassGtr',
      riff: 'gtr',
      perc: 'kit',
      lead: 'leadGtr',
      counter: 'frula',
      choir: 'choir',
      hits: 'brass',
    },
    at: { riff: 0, bass: 0, perc: 0.1, pad: 0.25, lead: 0.3, choir: 0.55, counter: 0.6, hits: 0.8 },
    song: ['I', 'V', 'C', 'V', 'C', 'B', 'S', 'C', 'C'],
    loopFrom: 1,
    sections: {
      I: { bars: 8, chords: [5, 6, 0, 0], riff: 'hold', drums: 'build', rhythm: 'slow' },
      V: {
        bars: 16,
        chords: [0, 0, 5, 6, 0, 0, 3, 4],
        riff: 'chug',
        drums: 'drive',
        leadInst: 'gusle',
        leadOct: 12,
        density: 0.55,
      },
      C: { bars: 16, chords: [5, 6, 0, 0, 5, 6, 3, 4], riff: 'open', drums: 'double' },
      B: { bars: 8, chords: [3, 3, 5, 5, 3, 3, 4, 4], riff: 'hold', drums: 'half', leadInst: 'gusle', leadOct: 12 },
      S: {
        bars: 16,
        chords: [0, 6, 5, 6],
        riff: 'gallop',
        drums: 'solo',
        rhythm: 'busy',
        density: 0.95,
        range: [4, 15],
        free: true,
      },
    },
  },
  // bos: ista porodica zvuka, ali drop-D frigijski dominantni, brze i teze (vise "chug"-a i limenih udara)
  boss: {
    family: 'bosPesma',
    metal: true,
    bpm: 168,
    meter: [2, 2, 2, 2],
    root: 'D2',
    scale: 'phrygianDom',
    intensity: [0.55, 1],
    wet: 0.18,
    rhythm: 'mid',
    density: 0.8,
    range: [0, 10],
    oct: { lead: 24, counter: 12, riff: 0, pad: 12 },
    inst: {
      pad: 'strings',
      bass: 'bassGtr',
      riff: 'gtr',
      perc: 'kit',
      lead: 'leadGtr',
      counter: 'gusle',
      choir: 'choir',
      hits: 'brass',
    },
    at: { riff: 0, bass: 0, perc: 0, pad: 0.2, lead: 0.3, choir: 0.45, hits: 0.6, counter: 0.7 },
    song: ['I', 'V', 'C', 'S', 'V', 'C', 'B', 'C'],
    loopFrom: 1,
    sections: {
      I: { bars: 4, chords: [0, 1, 0, 1], riff: 'hold', drums: 'build', rhythm: 'slow' },
      V: { bars: 8, chords: [0, 0, 1, 0, 0, 0, 6, 1], riff: 'chug', drums: 'drive', leadInst: 'gusle', leadOct: 12 },
      C: { bars: 8, chords: [3, 1, 0, 0, 3, 1, 6, 1], riff: 'open', drums: 'double' },
      B: { bars: 8, chords: [3, 3, 1, 1, 6, 6, 1, 1], riff: 'hold', drums: 'half', leadInst: 'gusle', leadOct: 12 },
      S: {
        bars: 8,
        chords: [0, 1, 0, 1],
        riff: 'gallop',
        drums: 'solo',
        rhythm: 'busy',
        density: 0.95,
        range: [4, 14],
        free: true,
      },
    },
  },
  // predvorje: mirna varijanta "Pesme o bunaru" - cista gitara u arpedju, frula nosi melodiju refrena (isti motiv
  // kao u napadu, pa igraci prepoznaju temu kad bitka krene), bez duplog pedala; bubanj tek tiho kad se raspali
  lobby: {
    family: 'pesma',
    metal: 'calm',
    bpm: 84,
    meter: [2, 2, 2, 2],
    root: 'E2',
    scale: 'aeolian',
    intensity: [0.15, 0.5],
    wet: 0.4,
    rhythm: 'mid',
    density: 0.8,
    range: [0, 11],
    oct: { lead: 24, counter: 24, riff: 12 },
    inst: {
      pad: 'choirPad',
      bass: 'bass',
      riff: 'cleanGtr',
      perc: 'kit',
      lead: 'frula',
      counter: 'bell',
      choir: 'choir',
    },
    at: { riff: 0, pad: 0, lead: 0, bass: 0.2, perc: 0.3, counter: 0.35, choir: 0.45 },
    start: 'V',
    form: {
      V: { V: 0.4, C: 3, B: 1 },
      C: { V: 2.5, C: 0.3, B: 1.5 },
      B: { V: 2, C: 2, B: 0.2 },
    },
    sections: {
      V: { bars: 8, chords: [0, 0, 5, 6, 0, 0, 3, 4], riff: 'arp', drums: 'soft', density: 0.55 },
      C: { bars: 8, chords: [5, 6, 0, 0, 5, 6, 3, 4], riff: 'arp', drums: 'soft' },
      B: { bars: 8, chords: [3, 3, 5, 5, 3, 3, 4, 4], riff: 'arp', drums: 'none', rhythm: 'slow', free: true },
    },
  },
  // (narodna alternativa za napad) A harmonijski mol, 4/4 koji gura; gusle i frula se dozivaju, hor i "limeni" udari na vrhu borbe
  gusleNapad: {
    bpm: 112,
    meter: [2, 2, 2, 2],
    root: 'A2',
    scale: 'harmonicMinor',
    intensity: [0.3, 1],
    wet: 0.25,
    rhythm: 'busy',
    density: 0.85,
    range: [0, 11],
    oct: { lead: 12, counter: 24 },
    inst: {
      drone: 'drone',
      pad: 'strings',
      bass: 'bass',
      perc: 'tapan',
      lead: 'gusle',
      counter: 'frula',
      choir: 'choir',
      hits: 'brass',
    },
    at: { drone: 0, pad: 0, bass: 0, perc: 0.1, lead: 0.3, counter: 0.5, choir: 0.62, hits: 0.78 },
    sections: {
      A: { bars: 4, chords: [0, 0, 5, 4] },
      B: { bars: 4, chords: [3, 0, 4, 0] },
      C: { bars: 4, chords: [5, 3, 4, 4], free: true },
    },
  },
  // (narodna alternativa za bosa) C frigijski dominantni, aksak 3+3+2, teski tapani, muski hor i limeni udari na svakoj sekciji
  gusleBoss: {
    bpm: 96,
    meter: [3, 3, 2],
    root: 'C3',
    scale: 'phrygianDom',
    intensity: [0.55, 1],
    wet: 0.3,
    rhythm: 'mid',
    density: 0.8,
    range: [-1, 8],
    oct: { lead: 12, counter: 12 },
    inst: {
      drone: 'drone',
      pad: 'strings',
      bass: 'bass',
      perc: 'tapan',
      lead: 'gusle',
      counter: 'gusle',
      choir: 'choir',
      hits: 'brass',
    },
    at: { drone: 0, pad: 0, bass: 0, perc: 0, lead: 0.4, choir: 0.5, counter: 0.7, hits: 0.6 },
    sections: {
      A: { bars: 4, chords: [0, 0, 1, 0] },
      B: { bars: 4, chords: [3, 3, 1, 1] },
      C: { bars: 4, chords: [6, 1, 6, 0], free: true },
    },
  },
  // pobeda: svecana, ali ne vesela; D miksolidijski hor koji se otvara, zvona i frula
  pobeda: {
    bpm: 76,
    meter: [2, 2, 2],
    root: 'D3',
    scale: 'mixolydian',
    intensity: [0.7, 0.7],
    wet: 0.45,
    rhythm: 'slow',
    density: 0.75,
    range: [0, 9],
    oct: { lead: 24, counter: 24 },
    inst: {
      drone: 'drone',
      pad: 'choirPad',
      bass: 'bass',
      perc: 'tapan',
      lead: 'frula',
      counter: 'bell',
      choir: 'choir',
    },
    at: { drone: 0, pad: 0, bass: 0, lead: 0, counter: 0, choir: 0.3, perc: 0.5 },
    sections: {
      A: { bars: 4, chords: [0, 6, 3, 0] },
      B: { bars: 4, chords: [3, 0, 6, 0] },
      C: { bars: 4, chords: [5, 3, 6, 6], free: true },
    },
  },
  // poraz: tuzbalica; gusle same nad burdonom u G frigijskom, daleko zvono i hor
  poraz: {
    bpm: 52,
    meter: [2, 2, 2, 2],
    root: 'G2',
    scale: 'phrygian',
    intensity: [0.35, 0.35],
    wet: 0.55,
    rhythm: 'slow',
    density: 0.65,
    range: [0, 8],
    oct: { lead: 12, counter: 24 },
    inst: { drone: 'drone', pad: 'choirPad', bass: 'bass', lead: 'gusle', counter: 'bell' },
    at: { drone: 0, pad: 0, lead: 0, counter: 0.2, bass: 0.3 },
    sections: {
      A: { bars: 4, chords: [0, 1, 0, 0] },
      B: { bars: 4, chords: [5, 3, 1, 0] },
      C: { bars: 4, chords: [3, 3, 0, 0], free: true },
    },
  },
};

export const THEME_IDS = Object.keys(THEMES);

// Stari id-jevi (stari domacin sa zonama i prvi hero siege) -> nove teme. Seme stare zone ostaje razlicito, pa
// suma i mocvara nisu isti komad iako dele temu.
export const THEME_ALIASES = {
  hub: 'lobby',
  dolina: 'staze',
  mocvara: 'staze',
  suma: 'staze',
  planina: 'napad',
  attack: 'napad',
  victory: 'pobeda',
  defeat: 'poraz',
};

// id -> { theme, def } ili null (nepoznato ili prazno = tisina).
export function resolveTheme(id) {
  if (!id) return null;
  const theme = THEMES[id] ? id : THEME_ALIASES[id];
  return theme ? { theme, def: THEMES[theme] } : null;
}

export const formOf = def => def.form || FORM;
export const stepsPerBar = def => def.meter.reduce((a, b) => a + b, 0) * 2;
export const stepSeconds = def => 60 / def.bpm / 4;
