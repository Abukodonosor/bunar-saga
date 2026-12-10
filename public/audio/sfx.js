// Recepti zvukova kao cisti podaci + funkcije nad apstraktnim sintom `s` (s.tone, s.noise, s.vary).
// Tako node testira da svaki efekat postoji i da svira nesto razumno, a WebAudio zivi samo u synth.js.
// Ton: zaobljeni oblici (sine/triangle), mek napad, filtrirani sum; nista ostro, sve kao iz crtaca.
import { noteToFreq as N } from './notes.js';

// Dogadjaj iz igre -> ime efekta (null = tisina). Polja dogadjaja biraju varijantu.
export const EVENT_SFX = {
  shot: ev => (ev.kind === 'catapult' ? 'catapult' : 'sling'),
  pulse: () => 'frost',
  boom: () => 'boom',
  hit: () => 'hit',
  kill: ev => (ev.fly ? 'popFly' : ev.type === 'armor' ? 'popBig' : 'pop'),
  leak: () => 'leak',
  build: () => 'build',
  sell: () => 'sell',
  wave: () => 'wave',
  cleared: () => 'cleared',
  won: () => 'won',
  lost: () => 'lost',
  boss: () => 'boss',
  bossSkill: ev => `skill_${ev.boss}`,
  power: ev => `power_${ev.id}`,
};

export function sfxForEvent(ev) {
  const f = ev && EVENT_SFX[ev.e];
  const name = f ? f(ev) : null;
  return name && SFX[name] ? name : null;
}

// len: koliko traje (za brojanje glasova); max: koliko istih u 100 ms; prio: ne gubi mesto kad je gungula.
export const SFX = {
  // pracka: kratak "fiju" gumice
  sling: {
    len: 0.09,
    max: 4,
    play: s => {
      s.tone({ type: 'triangle', f: 950 * s.vary, to: 420 * s.vary, a: 0.004, d: 0.08, vol: 0.12 });
      s.noise({ filter: 'bandpass', f: 2500, q: 2, a: 0.002, d: 0.04, vol: 0.05 });
    },
  },
  // kamenomet: drveni "tunk" poluge
  catapult: {
    len: 0.2,
    max: 3,
    play: s => {
      s.tone({ type: 'sine', f: 190 * s.vary, to: 75, a: 0.005, d: 0.18, vol: 0.3 });
      s.noise({ filter: 'lowpass', f: 600, a: 0.003, d: 0.08, vol: 0.12 });
    },
  },
  // ledeni izvor: zvoncici koji zazvone kao inje
  frost: {
    len: 0.45,
    max: 2,
    play: s => {
      ['G6', 'C7', 'E7'].forEach((n, i) =>
        s.tone({ type: 'sine', f: N(n) * s.vary, at: i * 0.04, a: 0.005, d: 0.3, vol: 0.06 }),
      );
      s.noise({ filter: 'highpass', f: 5000, to: 8000, a: 0.02, d: 0.25, vol: 0.03 });
    },
  },
  // udar kamena: mekan "bum" (nisko, bez krcanja)
  boom: {
    len: 0.4,
    max: 3,
    play: s => {
      s.tone({ type: 'sine', f: 120 * s.vary, to: 45, a: 0.005, d: 0.32, vol: 0.32 });
      s.noise({ filter: 'lowpass', f: 900, to: 150, a: 0.005, d: 0.3, vol: 0.18 });
    },
  },
  // pogodak praćke: sitan "tik"
  hit: {
    len: 0.05,
    max: 3,
    play: s => s.tone({ type: 'sine', f: 720 * s.vary, to: 500, a: 0.002, d: 0.04, vol: 0.06 }),
  },
  // pobedjeno cudoviste: mehuric "pop"
  pop: {
    len: 0.16,
    max: 3,
    play: s => {
      s.tone({ type: 'sine', f: 380 * s.vary, to: 950 * s.vary, a: 0.003, d: 0.08, vol: 0.18 });
      s.tone({ type: 'triangle', f: 1300 * s.vary, at: 0.05, a: 0.003, d: 0.08, vol: 0.06 });
    },
  },
  // oklopnik pada teze: dublji "plop"
  popBig: {
    len: 0.25,
    max: 2,
    play: s => {
      s.tone({ type: 'sine', f: 200 * s.vary, to: 520, a: 0.004, d: 0.14, vol: 0.24 });
      s.tone({ type: 'triangle', f: 780 * s.vary, at: 0.08, a: 0.003, d: 0.12, vol: 0.08 });
    },
  },
  // cadjavko se raspline: "puf" oblacica
  popFly: {
    len: 0.2,
    max: 3,
    play: s => {
      s.noise({ filter: 'bandpass', f: 1800 * s.vary, to: 600, q: 1.5, a: 0.005, d: 0.16, vol: 0.14 });
      s.tone({ type: 'sine', f: 1100 * s.vary, to: 1600, a: 0.003, d: 0.07, vol: 0.06 });
    },
  },
  // blato upade u bunar: tuzan "blup" nadole
  leak: {
    len: 0.45,
    max: 2,
    prio: true,
    play: s => {
      s.tone({ type: 'sine', f: 520, to: 190, a: 0.01, d: 0.3, vol: 0.22, vib: 12, vibRate: 9 });
      s.tone({ type: 'triangle', f: N('Eb4'), at: 0.12, a: 0.01, d: 0.3, vol: 0.06 });
    },
  },
  // gradnja: drveni kucaj + vedar akord nagore
  build: {
    len: 0.35,
    max: 2,
    play: s => {
      s.tone({ type: 'sine', f: 330, to: 200, a: 0.002, d: 0.06, vol: 0.18 });
      ['C5', 'E5', 'G5'].forEach((n, i) =>
        s.tone({ type: 'triangle', f: N(n), at: 0.04 + i * 0.05, a: 0.005, d: 0.16, vol: 0.09 }),
      );
    },
  },
  // prodaja: novcic
  sell: {
    len: 0.3,
    max: 2,
    play: s => {
      s.tone({ type: 'triangle', f: N('B5'), a: 0.003, d: 0.07, vol: 0.09 });
      s.tone({ type: 'triangle', f: N('E6'), at: 0.07, a: 0.003, d: 0.22, vol: 0.09 });
    },
  },
  // pocetak talasa: blagi rog (dve note), da igraci podignu pogled
  wave: {
    len: 0.7,
    max: 1,
    prio: true,
    play: s => {
      [
        ['G4', 0, 0.22],
        ['C5', 0.22, 0.42],
      ].forEach(([n, at, d]) =>
        s.tone({ type: 'sawtooth', f: N(n), at, a: 0.04, d, vol: 0.1, filter: 1400, vib: 4, vibRate: 5 }),
      );
    },
  },
  // talas ociscen: veseli arpedjo
  cleared: {
    len: 0.6,
    max: 1,
    prio: true,
    play: s =>
      ['C5', 'E5', 'G5', 'C6'].forEach((n, i) =>
        s.tone({ type: 'triangle', f: N(n), at: i * 0.07, a: 0.005, d: 0.25, vol: 0.1 }),
      ),
  },
  // pobeda: mala fanfara i akord
  won: {
    len: 1.6,
    max: 1,
    prio: true,
    play: s => {
      ['C5', 'E5', 'G5'].forEach((n, i) =>
        s.tone({ type: 'triangle', f: N(n), at: i * 0.12, a: 0.01, d: 0.14, vol: 0.12 }),
      );
      ['C5', 'E5', 'G5', 'C6'].forEach(n =>
        s.tone({ type: 'triangle', f: N(n), at: 0.4, a: 0.02, d: 1.1, vol: 0.08, vib: 3, vibRate: 5 }),
      );
    },
  },
  // poraz: "va-va-vaaa" nadole, tuzno ali smesno
  lost: {
    len: 1.7,
    max: 1,
    prio: true,
    play: s => {
      [
        ['G4', 0, 0.3],
        ['F#4', 0.35, 0.3],
        ['F4', 0.7, 0.9],
      ].forEach(([n, at, d]) =>
        s.tone({ type: 'triangle', f: N(n), at, a: 0.03, d, vol: 0.14, vib: 8, vibRate: 6, filter: 1600 }),
      );
    },
  },
  // boss stize: dubok crtani "dum-dum" i rezanje
  boss: {
    len: 1.4,
    max: 1,
    prio: true,
    play: s => {
      s.tone({ type: 'sine', f: 90, to: 40, a: 0.005, d: 0.45, vol: 0.35 });
      s.tone({ type: 'sine', f: 90, to: 40, at: 0.3, a: 0.005, d: 0.45, vol: 0.35 });
      s.tone({ type: 'sawtooth', f: N('D3'), to: N('A2'), at: 0.55, a: 0.08, d: 0.8, vol: 0.1, filter: 700 });
    },
  },
  // kraljica: zablje kreketanje
  skill_queen: {
    len: 0.5,
    max: 1,
    prio: true,
    play: s =>
      [0, 0.16].forEach(at =>
        s.tone({ type: 'square', f: 190, to: 140, at, a: 0.01, d: 0.12, vol: 0.08, filter: 900, vib: 30, vibRate: 40 }),
      ),
  },
  // stari panj: skripa drveta i kucaj korena
  skill_stump: {
    len: 0.8,
    max: 1,
    prio: true,
    play: s => {
      s.tone({ type: 'sawtooth', f: 95, to: 65, a: 0.05, d: 0.5, vol: 0.1, filter: 500, vib: 6, vibRate: 11 });
      s.tone({ type: 'sine', f: 260, to: 160, at: 0.5, a: 0.002, d: 0.1, vol: 0.2 });
    },
  },
  // gromoorao: nalet vetra i daleki grom
  skill_eagle: {
    len: 1.1,
    max: 1,
    prio: true,
    play: s => {
      s.noise({ filter: 'bandpass', f: 400, to: 1600, q: 2, a: 0.25, d: 0.6, vol: 0.3 });
      s.noise({ filter: 'lowpass', f: 300, to: 80, at: 0.35, a: 0.02, d: 0.7, vol: 0.38 });
    },
  },
  // jeza: niz bodlji nagore
  power_jez: {
    len: 0.5,
    max: 1,
    prio: true,
    play: s =>
      [0, 1, 2, 3, 4].forEach(i =>
        s.tone({ type: 'triangle', f: 600 * Math.pow(1.19, i), at: i * 0.05, a: 0.002, d: 0.08, vol: 0.09 }),
      ),
  },
  // roda: dve kapi vode
  power_roda: {
    len: 0.5,
    max: 1,
    prio: true,
    play: s =>
      [0, 0.18].forEach((at, i) =>
        s.tone({ type: 'sine', f: 700 + i * 200, to: 1900 + i * 300, at, a: 0.003, d: 0.12, vol: 0.16 }),
      ),
  },
  // lija: zlatni svetlucavi arpedjo
  power_lija: {
    len: 0.7,
    max: 1,
    prio: true,
    play: s =>
      ['E6', 'G#6', 'B6', 'E7'].forEach((n, i) =>
        s.tone({ type: 'sine', f: N(n), at: i * 0.06, a: 0.004, d: 0.35, vol: 0.07 }),
      ),
  },
  // meda: dobrocudna rika
  power_meda: {
    len: 0.7,
    max: 1,
    prio: true,
    play: s => {
      s.tone({ type: 'sawtooth', f: 120, to: 85, a: 0.04, d: 0.55, vol: 0.14, filter: 600, vib: 10, vibRate: 13 });
      s.noise({ filter: 'lowpass', f: 700, to: 250, a: 0.04, d: 0.45, vol: 0.08 });
    },
  },
  // ---- magije junaka (siege/fx.js i content/vfx): imena koja VFX koraci `sfx` koriste
  // grom: prasak pa dugo kotrljanje
  thunder: {
    len: 0.9,
    max: 2,
    prio: true,
    play: s => {
      s.noise({ filter: 'highpass', f: 2500 * s.vary, a: 0.001, d: 0.08, vol: 0.22 });
      s.noise({ filter: 'lowpass', f: 700, to: 90, at: 0.03, a: 0.01, d: 0.8, vol: 0.4 });
      s.tone({ type: 'sine', f: 70 * s.vary, to: 38, at: 0.02, a: 0.01, d: 0.6, vol: 0.3 });
    },
  },
  // varnica / lanac: kratko elektricno zujanje
  zap: {
    len: 0.25,
    max: 3,
    play: s => {
      s.tone({
        type: 'square',
        f: 1400 * s.vary,
        to: 300,
        a: 0.002,
        d: 0.16,
        vol: 0.05,
        filter: 3500,
        vib: 60,
        vibRate: 70,
      });
      s.noise({ filter: 'bandpass', f: 4000, q: 3, a: 0.002, d: 0.12, vol: 0.08 });
    },
  },
  // kalem / magnetno polje: dubok brum
  hum: {
    len: 0.6,
    max: 1,
    play: s => s.tone({ type: 'sawtooth', f: 110, a: 0.05, d: 0.5, vol: 0.07, filter: 600, vib: 4, vibRate: 30 }),
  },
  // koren probija zemlju: skripa drveta i krckanje
  roots: {
    len: 0.6,
    max: 2,
    play: s => {
      s.tone({
        type: 'sawtooth',
        f: 140 * s.vary,
        to: 80,
        a: 0.03,
        d: 0.4,
        vol: 0.1,
        filter: 700,
        vib: 8,
        vibRate: 14,
      });
      s.noise({ filter: 'bandpass', f: 900, q: 1.5, a: 0.01, d: 0.3, vol: 0.12 });
    },
  },
  // tezak udarac u zemlju
  slam: {
    len: 0.5,
    max: 2,
    prio: true,
    play: s => {
      s.tone({ type: 'sine', f: 95 * s.vary, to: 40, a: 0.003, d: 0.4, vol: 0.38 });
      s.noise({ filter: 'lowpass', f: 1200, to: 150, a: 0.003, d: 0.35, vol: 0.25 });
    },
  },
  // nalet (juris, vihor)
  whoosh: {
    len: 0.4,
    max: 2,
    play: s => s.noise({ filter: 'bandpass', f: 500 * s.vary, to: 2400, q: 1.5, a: 0.06, d: 0.3, vol: 0.2 }),
  },
  // kopita Sarca: tri brza udarca
  gallop: {
    len: 0.4,
    max: 1,
    play: s =>
      [0, 0.09, 0.18].forEach(at =>
        s.tone({ type: 'sine', f: 180 * s.vary, to: 90, at, a: 0.002, d: 0.07, vol: 0.25 }),
      ),
  },
  // lecenje / latice: zvoncici nagore
  chime: {
    len: 0.6,
    max: 2,
    play: s =>
      ['E6', 'G#6', 'B6'].forEach((n, i) =>
        s.tone({ type: 'sine', f: N(n) * s.vary, at: i * 0.06, a: 0.004, d: 0.35, vol: 0.07 }),
      ),
  },
  // dim / biber: "puf"
  puff: {
    len: 0.3,
    max: 3,
    play: s => s.noise({ filter: 'lowpass', f: 1500 * s.vary, to: 400, a: 0.01, d: 0.22, vol: 0.2 }),
  },
  // gutljaj (vino, mravojed)
  gulp: {
    len: 0.35,
    max: 2,
    play: s => {
      s.tone({ type: 'sine', f: 300 * s.vary, to: 140, a: 0.005, d: 0.12, vol: 0.2 });
      s.tone({ type: 'sine', f: 260 * s.vary, to: 120, at: 0.14, a: 0.005, d: 0.12, vol: 0.16 });
    },
  },
  // jezik: mokro "slurp"
  slurp: {
    len: 0.35,
    max: 2,
    play: s => {
      s.noise({ filter: 'bandpass', f: 1800 * s.vary, to: 600, q: 4, a: 0.01, d: 0.25, vol: 0.16 });
      s.tone({ type: 'sine', f: 500, to: 900, a: 0.01, d: 0.15, vol: 0.08 });
    },
  },
  // mravi: sitno sustanje
  swarm: {
    len: 0.7,
    max: 1,
    play: s => s.noise({ filter: 'highpass', f: 5000, a: 0.1, d: 0.5, vol: 0.06 }),
  },
  // voda
  splash: {
    len: 0.35,
    max: 2,
    play: s => s.noise({ filter: 'bandpass', f: 2200 * s.vary, to: 800, q: 1, a: 0.005, d: 0.3, vol: 0.18 }),
  },
  // ultimate: dubok udar i sjajni akord (ispod efekta magije)
  ult: {
    len: 1.2,
    max: 1,
    prio: true,
    play: s => {
      s.tone({ type: 'sine', f: 60, to: 35, a: 0.01, d: 0.8, vol: 0.4 });
      ['C4', 'G4', 'C5'].forEach(n =>
        s.tone({ type: 'sawtooth', f: N(n), a: 0.05, d: 0.9, vol: 0.05, filter: 1400, vib: 3, vibRate: 5 }),
      );
    },
  },
  // preobrazaj (nivo 10): rastuci akord i grom
  transform: {
    len: 1.6,
    max: 1,
    prio: true,
    play: s => {
      ['C4', 'E4', 'G4', 'C5', 'E5'].forEach((n, i) =>
        s.tone({ type: 'triangle', f: N(n), at: i * 0.08, a: 0.02, d: 1, vol: 0.08 }),
      );
      s.noise({ filter: 'lowpass', f: 500, to: 80, at: 0.3, a: 0.02, d: 0.9, vol: 0.35 });
    },
  },
  // opsta moc (kad id nije poznat ili za meni): uzlazni sjaj
  power: {
    len: 0.5,
    max: 1,
    play: s => {
      s.tone({ type: 'triangle', f: 400, to: 1600, a: 0.02, d: 0.3, vol: 0.09 });
      s.noise({ filter: 'highpass', f: 4000, a: 0.05, d: 0.25, vol: 0.03 });
    },
  },
  // korak u hubu: tiho "tap" po travi
  step: {
    len: 0.06,
    max: 4,
    play: s => s.noise({ filter: 'lowpass', f: 700 * s.vary, a: 0.003, d: 0.05, vol: 0.07 }),
  },
  // izbor u meniju
  select: {
    len: 0.08,
    max: 3,
    play: s => s.tone({ type: 'triangle', f: 660, to: 880, a: 0.003, d: 0.06, vol: 0.08 }),
  },
  // igrac usao u sobu: "din-don" nagore
  join: {
    len: 0.4,
    max: 2,
    prio: true,
    play: s => {
      s.tone({ type: 'sine', f: N('G5'), a: 0.004, d: 0.15, vol: 0.12 });
      s.tone({ type: 'sine', f: N('C6'), at: 0.12, a: 0.004, d: 0.25, vol: 0.12 });
    },
  },
  // odbrojavanje: kratak pisak
  countdown: {
    len: 0.15,
    max: 1,
    prio: true,
    play: s => s.tone({ type: 'sine', f: N('A5'), a: 0.005, d: 0.12, vol: 0.12 }),
  },
};

export const SFX_NAMES = Object.keys(SFX);

// Instrumenti za muziku: (s, {t, f, dur, vel}); t je apsolutno vreme konteksta, vol je tih jer muzika ide ispod efekata.
export const INSTRUMENTS = {
  soft: (s, o) =>
    s.tone({ type: 'triangle', f: o.f, t: o.t, a: 0.03, d: o.dur + 0.15, vol: 0.12 * o.vel, filter: 1800 }),
  pluck: (s, o) => s.tone({ type: 'triangle', f: o.f, t: o.t, a: 0.004, d: 0.25, vol: 0.12 * o.vel, filter: 2500 }),
  bell: (s, o) => {
    s.tone({ type: 'sine', f: o.f, t: o.t, a: 0.004, d: 0.5 + o.dur, vol: 0.1 * o.vel });
    s.tone({ type: 'sine', f: o.f * 2.76, t: o.t, a: 0.002, d: 0.15, vol: 0.025 * o.vel });
  },
  marimba: (s, o) => {
    s.tone({ type: 'sine', f: o.f, t: o.t, a: 0.003, d: 0.3, vol: 0.13 * o.vel });
    s.tone({ type: 'sine', f: o.f * 4, t: o.t, a: 0.001, d: 0.05, vol: 0.03 * o.vel });
  },
  bass: (s, o) => s.tone({ type: 'sine', f: o.f, t: o.t, a: 0.01, d: o.dur + 0.1, vol: 0.16 * o.vel }),
  pad: (s, o) =>
    s.tone({ type: 'triangle', f: o.f, t: o.t, a: 0.3, d: o.dur + 0.4, vol: 0.025, filter: 900, vib: 2, vibRate: 4 }),
  tick: (s, o) => s.noise({ filter: 'highpass', f: 6000, t: o.t, a: 0.001, d: 0.03, vol: 0.03 * o.vel }),
  wood: (s, o) => s.tone({ type: 'sine', f: 900 + 300 * o.vel, t: o.t, a: 0.001, d: 0.05, vol: 0.06 * o.vel }),
  drop: (s, o) => s.tone({ type: 'sine', f: 600, to: 1300, t: o.t, a: 0.002, d: 0.09, vol: 0.06 * o.vel }),
  shaker: (s, o) => s.noise({ filter: 'bandpass', f: 7000, q: 1, t: o.t, a: 0.02, d: 0.08, vol: 0.025 * o.vel }),
};
