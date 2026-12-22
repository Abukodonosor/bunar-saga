// Izgled igre koji ne zavisi od GPU koda: brojevi materijala, podrazumevano svetlo i magla, raspolozenja (mood),
// nivoi grafike i boje. Koriste ga Three engine (render/three) i kod scene koji opisuje sta se crta. CISTO, testira se u node-u.
// Brojevi materijala su ugovor (ENGINE 7.11):
// 0 ravna boja, 1 zemlja, 2 kamen, 3 sneg, 4 blato, 5 trava, 6 kaldrma/staza, 7 drvo, 8 voda, 9 led, 10 metal.
import { PLAYER_CHOICES } from './choices.js';
export const MAX_LIGHTS = 16;
export const MAT = {
  flat: 0,
  dirt: 1,
  stone: 2,
  snow: 3,
  mud: 4,
  grass: 5,
  cobble: 6,
  wood: 7,
  water: 8,
  ice: 9,
  metal: 10,
};

// Neutralan grading (dan): stranice bez noci (alati, stari TD ekran).
export const GRADE_NEUTRAL = {
  expo: 1,
  sat: 1,
  con: 0,
  shadow: [1, 1, 1],
  high: [1, 1, 1],
  vig: 0.25,
  vigColor: [0.05, 0.07, 0.12],
  bloom: 0,
  bloomThr: 0.9,
  fog: 0,
  ssao: 0,
};

// Podrazumevani izgled (svetlo, nebo, izmaglica); teme ga menjaju preko setLook.
export const DEFAULT_LOOK = {
  sky: [0.53, 0.72, 0.86],
  light: [-0.45, -0.8, -0.35],
  sun: [0.75, 0.71, 0.64],
  ambSky: [0.62, 0.68, 0.78],
  ambGround: [0.42, 0.38, 0.45],
  fog: [0.62, 0.78, 0.9],
  fogNear: 3,
  fogFar: 14,
  vignette: 0.25,
  vignetteColor: [0.05, 0.07, 0.12],
};

export const hex = s => {
  const v = parseInt(s.slice(1), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
};

// Raspolozenje (mood): menja svetlo BILO KOJE teme (mnozioci sunca/ambijenta, smer meseca, boja neba i magle) i
// grading posle scene. 'day' je neutralan; siege koristi 'night'.
export const MOODS = {
  day: { grade: GRADE_NEUTRAL },
  // dark fantasy (ENGINE 7.11): sumrak/noc, hladan mesec sa dugim senkama, prigusena paleta, topla svetla baklji
  night: {
    sun: [0.95, 1.0, 1.25],
    amb: [0.36, 0.39, 0.52],
    light: [-0.5, -0.62, -0.6],
    sky: [0.06, 0.07, 0.1],
    autoMat: true,
    snow: true, // fx.js pusta retke pahulje oko kamere
    fog: [0.06, 0.07, 0.1],
    grade: {
      tone: 1,
      expo: 1.3,
      sat: 0.78,
      con: 0.22,
      shadow: [0.82, 0.92, 1.12],
      high: [1.08, 1.0, 0.9],
      vig: 0.4,
      vigColor: [0.01, 0.012, 0.02],
      bloom: 0.55,
      bloomThr: 0.88,
      fog: 0.35,
      fogColor: [0.05, 0.06, 0.09],
      ssao: 0.55,
    },
  },
};

// Kvalitet grafike: 'high' (senke, bloom, SSAO, puna rezolucija), 'medium' (senke i bloom, bez SSAO, ~85%
// rezolucije) ili 'low' (bez senki i obrade, 70% rezolucije). Izbor igraca je jos i 'auto' (podrazumevano): nivo
// tada bira autoquality.js po vremenu frejma. Pamti se izbor igraca, ne trenutni automatski nivo.
const GFX_KEY = 'tda.gfx';
export const GFX_LEVELS = ['low', 'medium', 'high'];
export function readGfx() {
  try {
    const v = globalThis.localStorage?.getItem(GFX_KEY);
    return GFX_LEVELS.includes(v) ? v : 'auto';
  } catch {
    return 'auto';
  }
}

// Graficke opcije igraca (kvacice u podesavanjima): svaka moze samo da ISKLJUCI deo slike koji nivo grafike ima, pa
// automatski kvalitet i dalje spusta nivo kad uredjaj ne stize. Pamte se na uredjaju (localStorage 'tda.gfxOpts', JSON
// objekat); podrazumevano je sve ukljuceno. Stil modela ('tda.models') i puni efekti ('tda.fx') imaju svoje kljuceve.
const OPTS_KEY = 'tda.gfxOpts';
export const GFX_OPTIONS = ['shadows', 'bloom', 'grade', 'aa', 'grass', 'motes', 'mist', 'snow'];

// CISTO: iz bilo cega (zapamcen tekst, objekat ili null) napravi { opcija: true|false } za sve opcije.
export function parseGfxOptions(v) {
  let o = v;
  if (typeof v === 'string') {
    try {
      o = JSON.parse(v);
    } catch {
      o = null;
    }
  }
  const out = {};
  for (const k of GFX_OPTIONS) out[k] = !(o && typeof o === 'object' && o[k] === false);
  return out;
}

// Opcije koje renderer sada koristi: dok su graficki izbori sakriveni (render/choices.js), sve je ukljuceno.
export function readGfxOptions() {
  return PLAYER_CHOICES.graphics ? readSavedGfxOptions() : parseGfxOptions(null);
}
// Zapamcene kvacice igraca (cita ih igra samo kad su vidljive).
export function readSavedGfxOptions() {
  try {
    return parseGfxOptions(globalThis.localStorage?.getItem(OPTS_KEY) ?? null);
  } catch {
    return parseGfxOptions(null);
  }
}

export function saveGfxOptions(o) {
  const clean = parseGfxOptions(o);
  try {
    globalThis.localStorage?.setItem(OPTS_KEY, JSON.stringify(clean));
  } catch {
    /* privatni rezim: vazi samo za ovu sesiju */
  }
  return clean;
}
