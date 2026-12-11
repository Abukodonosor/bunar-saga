// Muzika bez WebAudio: teme, kompozitor (forma, determinizam, bez ponavljanja), slojevi po jacini, ublazavanje,
// stisavanje, odjek, WAV, podesavanja i korisnikovi fajlovi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SCALES, inScale, noteToMidi } from '../public/audio/notes.js';
import {
  LAYERS,
  THEMES,
  THEME_IDS,
  THEME_ALIASES,
  resolveTheme,
  stepsPerBar,
  stepSeconds,
  formOf,
} from '../public/audio/themes.js';
import { createComposer, stingerEvents, STINGERS } from '../public/audio/compose.js';
import { layerLevels, themeIntensity, smoothIntensity, duckFor, LAYER_MIX } from '../public/audio/layers.js';
import { INSTRUMENT_NAMES } from '../public/audio/instruments.js';
import { impulseResponse } from '../public/audio/reverb.js';
import { encodeWav, levelStats } from '../public/audio/wav.js';
import { parsePrefs, serializePrefs, DEFAULT_PREFS } from '../public/audio/prefs.js';
import { createRng, mixSeed } from '../public/audio/rng.js';
import {
  parseManifest,
  safeFileName,
  slotForTheme,
  createUserMusic,
  candidates,
  THEME_SLOTS,
} from '../public/audio/usermusic.js';

const barsFor = (id, minutes) => Math.ceil((minutes * 60) / (stepsPerBar(THEMES[id]) * stepSeconds(THEMES[id])));
const sigOf = events => events.map(e => `${e.voice}${e.step}.${e.dur}.${e.midi ?? e.kind}.${e.vel}`).join('|');

test('rng: seme daje isti niz, razlicito seme drugi; mixSeed je stabilan', () => {
  const a = createRng(5),
    b = createRng(5),
    c = createRng(6);
  const xs = Array.from({ length: 20 }, () => a.next());
  assert.deepEqual(
    xs,
    Array.from({ length: 20 }, () => b.next()),
  );
  assert.notDeepEqual(
    xs,
    Array.from({ length: 20 }, () => c.next()),
  );
  assert.ok(xs.every(x => x >= 0 && x < 1));
  assert.equal(mixSeed('napad', 3), mixSeed('napad', 3));
  assert.notEqual(mixSeed('napad', 3), mixSeed('napad', 4));
  const w = createRng(1);
  const counts = { a: 0, b: 0 };
  for (let i = 0; i < 2000; i++) counts[w.weighted({ a: 3, b: 1 })]++;
  assert.ok(counts.a > counts.b * 2 && counts.b > 300, JSON.stringify(counts));
});

test('teme: svaka je ispravna (modus, takt, akordi, instrumenti, pragovi, forma)', () => {
  for (const id of ['lobby', 'staze', 'napad', 'boss', 'pobeda', 'poraz']) assert.ok(THEMES[id], id);
  for (const id of THEME_IDS) {
    const d = THEMES[id];
    assert.ok(SCALES[d.scale], `${id}: modus`);
    assert.ok(
      d.meter.every(g => g === 2 || g === 3),
      `${id}: takt`,
    );
    if (d.metal) assert.deepEqual(d.meter, [2, 2, 2, 2], `${id}: metal je u 4/4`);
    assert.ok(d.bpm >= 40 && d.bpm <= 200, id);
    const [lo, hi] = d.intensity;
    assert.ok(lo >= 0 && hi <= 1 && lo <= hi, `${id}: opseg jacine`);
    for (const [layer, inst] of Object.entries(d.inst)) {
      assert.ok(LAYERS.includes(layer), `${id}: sloj ${layer}`);
      assert.ok(INSTRUMENT_NAMES.includes(inst) || (layer === 'drone' && inst === 'drone'), `${id}: ${inst}`);
      assert.ok(d.at[layer] >= 0 && d.at[layer] <= 1, `${id}: prag ${layer}`);
    }
    for (const [label, sec] of Object.entries(d.sections)) {
      assert.ok(sec.bars >= 2 && sec.bars % 2 === 0, `${id}.${label}: taktovi`);
      assert.ok(sec.chords.length && sec.chords.every(c => Number.isInteger(c) && c >= 0 && c < 7), `${id}.${label}`);
      if (sec.leadInst) assert.ok(INSTRUMENT_NAMES.includes(sec.leadInst), `${id}.${label}: ${sec.leadInst}`);
    }
    const labels = d.song || Object.keys(formOf(d));
    for (const l of labels) assert.ok(d.sections[l], `${id}: sekcija ${l} ne postoji`);
  }
  for (const [old, to] of Object.entries(THEME_ALIASES)) assert.equal(resolveTheme(old).theme, to, old);
  assert.equal(resolveTheme('nesto'), null);
  assert.equal(resolveTheme(null), null);
});

test('kompozitor: 3 minute svake teme su ispravne note u modusu, u opsegu i u taktu', () => {
  for (const id of THEME_IDS) {
    const d = THEMES[id],
      c = createComposer(id, 11),
      n = barsFor(id, 3);
    let notes = 0;
    for (let b = 0; b < n; b++) {
      const bar = c.bar(b);
      assert.equal(bar.steps, stepsPerBar(d));
      for (const e of bar.events) {
        assert.ok(LAYERS.includes(e.voice), `${id}: glas ${e.voice}`);
        assert.ok(e.step >= 0 && e.step < bar.steps && e.dur > 0, `${id} takt ${b}: korak ${e.step}`);
        assert.ok(e.vel > 0 && e.vel <= 1, `${id}: vel ${e.vel}`);
        if (e.minI !== undefined) assert.ok(e.minI >= 0 && e.minI <= 1);
        if (e.inst) assert.ok(INSTRUMENT_NAMES.includes(e.inst), e.inst);
        if (e.midi === undefined) continue;
        notes++;
        assert.ok(e.midi > 20 && e.midi < 108, `${id}: ${e.voice} midi ${e.midi}`);
        assert.ok(inScale(e.midi, d.root, d.scale), `${id} takt ${b}: ${e.voice} ${e.midi} van modusa`);
      }
    }
    assert.ok(notes > n * 4, `${id}: previse tiho (${notes} nota u ${n} taktova)`);
  }
});

test('kompozitor: isto seme = isti komad, drugo seme = drugi komad', () => {
  for (const id of THEME_IDS) {
    const a = createComposer(id, 3),
      b = createComposer(id, 3),
      c = createComposer(id, 4);
    const run = comp => Array.from({ length: 40 }, (_, i) => sigOf(comp.bar(i).events)).join('#');
    const ra = run(a);
    assert.equal(ra, run(b), id);
    assert.notEqual(ra, run(c), id);
  }
});

test('kompozitor: 5 minuta bez neposrednog ponavljanja (dva takta, sekcije) i vecina fraza je nova', () => {
  for (const id of THEME_IDS) {
    const c = createComposer(id, 21),
      n = barsFor(id, 5),
      sig = [];
    for (let b = 0; b < n; b++) sig.push(sigOf(c.bar(b).events));
    const win = k => sig.slice(k, k + 2).join('#');
    for (let k = 2; k + 2 <= n; k += 2)
      assert.notEqual(win(k), win(k - 2), `${id}: taktovi ${k}-${k + 1} = prethodna dva`);
    const four = [];
    for (let k = 0; k + 4 <= n; k += 4) four.push(sig.slice(k, k + 4).join('#'));
    const uniq = new Set(four).size / four.length;
    assert.ok(uniq > 0.85, `${id}: samo ${(uniq * 100).toFixed(0)}% razlicitih fraza od 4 takta`);
    // melodija iste sekcije se pri ponavljanju menja
    const leads = new Map();
    for (let b = 0; b < n; b++) {
      const sec = c.sectionAt(b);
      if (b !== sec.start) continue;
      const s = sec.lead.map(x => `${x.bar}.${x.step}.${x.deg}`).join(' ');
      if (leads.has(sec.label)) assert.notEqual(s, leads.get(sec.label), `${id}: ${sec.label}${sec.inst} = prethodni`);
      leads.set(sec.label, s);
    }
  }
});

test('pesma: napad ide uvod-strofa-refren-...-solo-refren (3-4 min), pa se vraca na strofu; predvorje deli refren', () => {
  const c = createComposer('napad', 5),
    d = THEMES.napad,
    labels = [];
  let bar = 0;
  while (labels.length < d.song.length + 2) {
    const s = c.sectionAt(bar);
    labels.push(s.label);
    bar = s.start + s.bars;
  }
  assert.deepEqual(labels.slice(0, d.song.length), d.song);
  assert.deepEqual(labels.slice(d.song.length), d.song.slice(d.loopFrom, d.loopFrom + 2));
  const songBars = d.song.reduce((a, l) => a + d.sections[l].bars, 0),
    secs = songBars * stepsPerBar(d) * stepSeconds(d);
  assert.ok(secs >= 180 && secs <= 240, `pesma traje ${secs.toFixed(0)} s`);
  // refren: isti motiv u napadu i u mirnoj varijanti predvorja (ista porodica, isto seme)
  const chorus = id => {
    const k = createComposer(id, 99);
    for (let b = 0; b < 400; b++) {
      const s = k.sectionAt(b);
      // prvih sest taktova (refren u napadu je duzi, pa se kadenca razlikuje)
      if (s.label === 'C' && s.inst === 0)
        return s.lead
          .filter(x => x.bar < 6)
          .map(x => `${x.bar}.${x.step}.${x.deg}`)
          .join(' ');
    }
  };
  assert.equal(chorus('lobby'), chorus('napad'));
  // metal: dupli pedal samo iznad praga jacine, mirna varijanta ga nema
  const kicks = (id, label) => {
    const k = createComposer(id, 1);
    for (let b = 0; b < 400; b++)
      if (k.sectionAt(b).label === label) return k.bar(b + 1).events.filter(e => e.kind === 'kick');
  };
  const dbl = kicks('napad', 'C');
  assert.ok(dbl.filter(e => e.minI > 0).length >= 8, 'refren ima dupli pedal');
  assert.ok(
    dbl.some(e => !e.minI),
    'osnovni udarci sviraju uvek',
  );
  assert.ok(kicks('lobby', 'C').length <= 2, 'predvorje bez duplog pedala');
  assert.ok(
    createComposer('napad', 1)
      .bar(30)
      .events.some(e => e.voice === 'riff'),
    'ritam gitara',
  );
});

test('slojevi: rastu monotono sa jacinom, jaca borba nikad nema manje slojeva', () => {
  for (const id of THEME_IDS) {
    const d = THEMES[id];
    let prev = null,
      prevCount = 0;
    for (let i = 0; i <= 100; i++) {
      const lv = layerLevels(d, themeIntensity(d, i / 100));
      const count = LAYERS.filter(l => lv[l] > 0.02).length;
      for (const l of LAYERS) {
        assert.ok(lv[l] >= 0 && lv[l] <= 1);
        if (prev) assert.ok(lv[l] >= prev[l] - 1e-9, `${id}.${l} pada na ${i}%`);
        if (!d.inst[l]) assert.equal(lv[l], 0, `${id}.${l} nema instrument`);
      }
      assert.ok(count >= prevCount, `${id}: manje slojeva na ${i}%`);
      prev = lv;
      prevCount = count;
    }
    const [lo, hi] = d.intensity;
    if (hi - lo > 0.2) {
      const n = e => LAYERS.filter(l => layerLevels(d, e)[l] > 0.5).length;
      assert.ok(n(hi) > n(lo), `${id}: jaca borba mora da doda slojeve`);
    }
    assert.ok(Object.keys(LAYER_MIX).every(l => LAYERS.includes(l)));
  }
  // napad: tiho = ritam gitara i bas; zestoko = i hor i limeni udari
  const lv0 = layerLevels(THEMES.napad, themeIntensity(THEMES.napad, 0)),
    lv1 = layerLevels(THEMES.napad, themeIntensity(THEMES.napad, 1));
  assert.ok(lv0.riff === 1 && lv0.choir < 0.05 && lv0.hits === 0);
  assert.ok(lv1.choir === 1 && lv1.hits === 1 && lv1.lead === 1);
});

test('jacina: ublazavanje bez preskakanja, borba se pali brze nego sto se smiruje', () => {
  let x = 0;
  for (let i = 0; i < 100; i++) {
    const n = smoothIntensity(x, 1, 0.03);
    assert.ok(n >= x && n <= 1);
    x = n;
  }
  const up = smoothIntensity(0, 1, 1),
    down = 1 - smoothIntensity(1, 0, 1);
  assert.ok(up > down * 2, `${up} vs ${down}`);
  assert.equal(smoothIntensity(0.4, 0.4, 5), 0.4);
  assert.equal(smoothIntensity(0.4, 1, -1), 0.4);
});

test('stisavanje: velike magije stisaju muziku, sitni efekti ne', () => {
  assert.ok(duckFor('ult').depth < duckFor('wave').depth);
  assert.ok(duckFor('skill_queen') && duckFor('power_meda'));
  for (const n of ['sling', 'hit', 'pop', 'step', undefined]) assert.equal(duckFor(n), null, n);
  for (const n of ['ult', 'transform', 'boss', 'won', 'lost', 'thunder']) {
    const d = duckFor(n);
    assert.ok(d.depth > 0.2 && d.depth < 1 && d.hold > 0 && d.hold < 2, n);
  }
});

test('potpisi faza: postoje za svaku temu, u modusu teme, sa poznatim instrumentima', () => {
  for (const id of THEME_IDS)
    for (const kind of STINGERS) {
      const ev = stingerEvents(THEMES[id], kind);
      assert.ok(ev.length > 2, `${id}.${kind}`);
      for (const e of ev) {
        assert.ok(INSTRUMENT_NAMES.includes(e.inst), e.inst);
        if (e.midi !== undefined) assert.ok(inScale(e.midi, THEMES[id].root, THEMES[id].scale), `${id}.${kind}`);
      }
    }
  assert.deepEqual(stingerEvents(THEMES.napad, 'nesto'), []);
});

test('odjek: impulsni odziv je deterministican, normalizovan i gasne', () => {
  const a = impulseResponse({ rate: 8000, seconds: 1.5, channels: 2, seed: 3 }),
    b = impulseResponse({ rate: 8000, seconds: 1.5, channels: 2, seed: 3 });
  assert.equal(a.length, 2);
  assert.equal(a[0].length, 12000);
  assert.deepEqual(a[0], b[0]);
  assert.notDeepEqual(a[0], a[1]); // levo i desno se razlikuju (sirina)
  let peak = 0;
  for (const d of a) for (const x of d) peak = Math.max(peak, Math.abs(x));
  assert.ok(Math.abs(peak - 1) < 1e-6);
  const energy = (d, from, to) => d.slice(from, to).reduce((s, x) => s + x * x, 0);
  const n = a[0].length;
  assert.ok(energy(a[0], 0, n / 10) > 50 * energy(a[0], n - n / 10, n), 'rep mora da se ugasi');
});

test('wav: zaglavlje, 16 bit mono, merenje nivoa i odsecanja', () => {
  const rate = 8000,
    s = new Float32Array(rate).map((_, i) => 0.5 * Math.sin((2 * Math.PI * 440 * i) / rate));
  const w = encodeWav(s, rate),
    v = new DataView(w.buffer);
  assert.equal(String.fromCharCode(...w.slice(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...w.slice(8, 12)), 'WAVE');
  assert.equal(v.getUint16(22, true), 1);
  assert.equal(v.getUint32(24, true), rate);
  assert.equal(v.getUint16(34, true), 16);
  assert.equal(w.length, 44 + rate * 2);
  const st = levelStats(s, rate);
  assert.ok(Math.abs(st.peakDb - -6) < 0.2, st.peakDb);
  assert.ok(Math.abs(st.rmsDb - -9) < 0.2, st.rmsDb);
  assert.equal(st.clipped, 0);
  assert.equal(levelStats(new Float32Array([1, -1, 0.2]), rate).clipped, 2);
});

test('podesavanja: spoljni zapis se proverava i ogranicava', () => {
  assert.deepEqual(parsePrefs(null), DEFAULT_PREFS);
  assert.deepEqual(parsePrefs('{los json'), DEFAULT_PREFS);
  assert.deepEqual(parsePrefs('[1,2]').music, DEFAULT_PREFS.music);
  const p = parsePrefs('{"music":2,"sfx":-1,"volume":"glasno","muted":true,"x":1}');
  assert.deepEqual(p, { music: 1, sfx: 0, volume: DEFAULT_PREFS.volume, muted: true, musicOn: true, sfxOn: true });
  assert.deepEqual(parsePrefs(serializePrefs({ music: 0.25, sfx: 0.5, volume: 0.3, muted: false })), {
    music: 0.25,
    sfx: 0.5,
    volume: 0.3,
    muted: false,
    musicOn: true,
    sfxOn: true,
  });
  assert.equal(parsePrefs('{"musicOn":false,"sfxOn":"ne"}').musicOn, false);
  assert.equal(parsePrefs('{"musicOn":false,"sfxOn":"ne"}').sfxOn, true, 'samo pravi boolean');
});

test('korisnikova muzika: manifest, bezbedna imena, slotovi i tihi pad na sintezu', async () => {
  assert.equal(slotForTheme('napad'), 'borba');
  assert.equal(slotForTheme('lobby'), 'lobby');
  assert.equal(slotForTheme('gusleNapad'), null);
  for (const t of ['lobby', 'staze', 'napad', 'boss', 'pobeda', 'poraz']) assert.ok(THEME_SLOTS[t], t);
  for (const ok of ['borba.ogg', 'Moja tema 2.mp3', 'a.opus']) assert.ok(safeFileName(ok), ok);
  for (const bad of ['../x.ogg', '/etc/passwd', 'http://x/y.mp3', 'a/b.ogg', 'x.exe', '.ogg', '', null, 5])
    assert.ok(!safeFileName(bad), String(bad));
  assert.deepEqual(parseManifest('{"lobby":"a.ogg","borba":"../b.mp3","zmaj":"c.ogg"}'), { lobby: 'a.ogg' });
  assert.deepEqual(parseManifest('nije json'), {});
  assert.deepEqual(parseManifest('[]'), {});
  assert.deepEqual(candidates('boss'), ['boss.ogg', 'boss.mp3']);

  const base = 'http://igra/music/';
  const fake = files => {
    const calls = [];
    return {
      calls,
      fetchFn: async (url, opts = {}) => {
        calls.push(`${opts.method || 'GET'} ${url}`);
        const name = url.slice(base.length);
        if (!(name in files)) return { ok: false, status: 404 };
        return { ok: true, text: async () => files[name] };
      },
    };
  };
  // manifest postoji: vazi samo on
  let f = fake({ 'music.json': '{"borba":"bitka.mp3"}', 'boss.ogg': '' });
  let um = createUserMusic({ base, fetchFn: f.fetchFn });
  assert.equal(await um.lookup('borba'), `${base}bitka.mp3`);
  assert.equal(await um.lookup('boss'), null);
  assert.equal(f.calls.filter(c => c.includes('music.json')).length, 1, 'manifest se cita jednom');
  // bez manifesta: poznata imena, prvo .ogg
  f = fake({ 'boss.mp3': '' });
  um = createUserMusic({ base, fetchFn: f.fetchFn });
  assert.equal(await um.lookup('boss'), `${base}boss.mp3`);
  assert.equal(await um.lookup('lobby'), null);
  assert.equal(await um.lookup('boss'), `${base}boss.mp3`);
  // server pada ili nema fetch-a: tisina umesto greske
  um = createUserMusic({ base, fetchFn: async () => Promise.reject(new Error('mreza')) });
  assert.equal(await um.lookup('lobby'), null);
  assert.equal(await createUserMusic({ base, fetchFn: null }).lookup('lobby'), null);
  assert.equal(noteToMidi('E2'), 40);
});
