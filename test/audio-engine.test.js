// Audio motor nad laznim AudioContext-om: svaka tema i svaki instrument prave ispravan graf (konacni brojevi,
// izvori se zaustavljaju posle pocetka, nema eksponencijalnog klizanja do nule), podesavanja se pamte, magije
// stisaju muziku. Pravi zvuk se proverava renderom (tools/render-music.cjs), ovde samo ugovor sa WebAudio API-jem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PREFS } from '../public/audio/prefs.js';
import { createAudio } from '../public/audio/audio.js';
import { THEME_IDS } from '../public/audio/themes.js';
import { createInstruments, INSTRUMENT_NAMES } from '../public/audio/instruments.js';
import { duckFor } from '../public/audio/layers.js';

const finite = (...xs) => xs.forEach(x => assert.ok(Number.isFinite(x), `nije broj: ${x}`));

function fakeContext(rate = 22050) {
  const ctx = { sampleRate: rate, currentTime: 0, state: 'running', stats: { nodes: 0, sources: 0, conn: 0 } };
  const param = (v = 0) => ({
    value: v,
    log: [],
    setValueAtTime(x, t) {
      finite(x, t);
      this.log.push(['set', x, t]);
    },
    linearRampToValueAtTime(x, t) {
      finite(x, t);
      this.log.push(['lin', x, t]);
    },
    exponentialRampToValueAtTime(x, t) {
      finite(x, t);
      assert.ok(x > 0, 'eksponencijalna rampa do nule/negativnog');
      this.log.push(['exp', x, t]);
    },
    setTargetAtTime(x, t, tau) {
      finite(x, t, tau);
      assert.ok(tau > 0);
      this.log.push(['tgt', x, t]);
    },
    cancelScheduledValues(t) {
      finite(t);
    },
  });
  const node = (extra = {}) => {
    ctx.stats.nodes++;
    return {
      connect(n) {
        assert.ok(n, 'connect(undefined)');
        ctx.stats.conn++;
        return n;
      },
      disconnect() {},
      ...extra,
    };
  };
  const source = extra => {
    const s = node({
      started: null,
      stopped: null,
      start(t = 0, off = 0) {
        finite(t, off);
        assert.equal(this.started, null, 'start dvaput');
        this.started = t;
        ctx.stats.sources++;
      },
      stop(t = 0) {
        finite(t);
        assert.ok(this.started !== null && t >= this.started, 'stop pre start-a');
        this.stopped = t;
      },
      ...extra,
    });
    return s;
  };
  Object.assign(ctx, {
    destination: node(),
    createGain: () => node({ gain: param(1) }),
    createOscillator: () => source({ type: 'sine', frequency: param(440) }),
    createBufferSource: () => source({ buffer: null, loop: false }),
    createBiquadFilter: () => node({ type: 'lowpass', frequency: param(350), Q: param(1), gain: param(0) }),
    createWaveShaper: () => node({ curve: null, oversample: 'none' }),
    createDelay: () => node({ delayTime: param(0) }),
    createConvolver: () => node({ buffer: null, normalize: true }),
    createDynamicsCompressor: () =>
      node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
    createBuffer: (ch, len) => {
      const data = Array.from({ length: ch }, () => new Float32Array(len));
      return { numberOfChannels: ch, length: len, getChannelData: c => data[c] };
    },
  });
  return ctx;
}

const memStorage = () => {
  const m = new Map();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m };
};

test('motor: svaka tema na niskoj i visokoj jacini zakazuje note bez gresaka; jaca borba = vise glasova', () => {
  for (const id of THEME_IDS) {
    const counts = [];
    for (const i of [0, 1]) {
      const ctx = fakeContext(),
        a = createAudio({ context: ctx, storage: null, seed: 3 });
      a.unlock();
      a.setIntensity(i, true);
      a.music(id);
      assert.equal(a.theme, id);
      a.pump(40);
      counts.push(ctx.stats.sources);
    }
    assert.ok(counts[0] > 20, `${id}: tiho svira ${counts[0]} izvora`);
    if (id !== 'pobeda' && id !== 'poraz') assert.ok(counts[1] > counts[0], `${id}: ${counts}`);
  }
});

test('motor: refren pesme (section) i potpisi faza', () => {
  const ctx = fakeContext(),
    a = createAudio({ context: ctx, storage: null, seed: 1 });
  a.unlock();
  a.music('napad', { section: 'C' });
  a.pump(5);
  const before = ctx.stats.sources;
  assert.ok(a.stinger('phase', 2));
  assert.ok(ctx.stats.sources > before);
  a.event({ e: 'phase', phase: 'kule' });
  assert.equal(a.stinger('nepoznato', 1), false);
  a.music(null);
  assert.equal(a.theme, null);
  assert.equal(a.stinger('phase', 3), false);
});

test('motor: svaki instrument sam po sebi (cele i kratke note, prigusene, bubnjevi)', () => {
  const ctx = fakeContext(),
    ins = createInstruments(ctx),
    dest = ctx.createGain();
  for (const name of INSTRUMENT_NAMES)
    for (const o of [
      { t: 1, f: 220, dur: 1.2, vel: 1 },
      { t: 2, f: 880, dur: 0.05, vel: 0.5, orn: true, kind: 'mute', vowel: 'o' },
    ])
      assert.ok(ins.play(name, dest, o), name);
  for (const kind of ['kick', 'snare', 'hat', 'ride', 'crash', 'tomH', 'tomM', 'tomL', 'rim', 'dum', 'tek'])
    ins.play(kind === 'dum' || kind === 'tek' ? 'tapan' : 'kit', dest, { t: 3, vel: 1, kind });
  assert.equal(ins.play('nepostoji', dest, { t: 0 }), false);
  const d = ins.drone(dest, 0, 82);
  d.set(98, 4);
  d.stop(8);
});

test('audio: jacine muzike i efekata se pamte u tda.audio, onChange javlja, nemo gasi efekte', () => {
  const st = memStorage();
  const a = createAudio({ storage: st, context: fakeContext() });
  const seen = [];
  const off = a.onChange(s => seen.push(s));
  assert.equal(a.musicVolume(0.25), 0.25);
  assert.equal(a.sfxVolume(3), 1);
  assert.equal(a.musicVolume('x'), 0.25);
  a.setMuted(true);
  assert.equal(seen.length, 3);
  off();
  a.volume(0.5);
  assert.equal(seen.length, 3);
  assert.deepEqual(JSON.parse(st.m.get('tda.audio')), {
    music: 0.25,
    sfx: 1,
    volume: 0.5,
    muted: true,
    musicOn: true,
    sfxOn: true,
  });
  const b = createAudio({ storage: st, context: fakeContext() });
  assert.deepEqual(b.settings, { music: 0.25, sfx: 1, volume: 0.5, muted: true, musicOn: true, sfxOn: true });
  b.unlock();
  assert.equal(b.sfx('ult', 1), false, 'nemo');
  b.setMuted(false);
  assert.equal(b.sfx('ult', 1), true);
  // pokvaren storage ne rusi nista
  const bad = {
    getItem: () => '{',
    setItem: () => {
      throw new Error('pun');
    },
  };
  const c = createAudio({ storage: bad });
  assert.equal(c.musicVolume(0.3), 0.3);
});

test('audio: muzika i efekti se gase posebno (dugmad), izbor se pamti posle osvezavanja', () => {
  const st = memStorage();
  const a = createAudio({ storage: st, context: fakeContext() });
  a.unlock();
  a.setMusicOn(false);
  assert.equal(a.musicOn, false);
  assert.equal(a.sfx('ult', 1), true, 'efekti i dalje sviraju kad je muzika iskljucena');
  assert.equal(a.musicVolume(), DEFAULT_PREFS.music, 'jacina muzike ostaje zapamcena');
  // "osvezavanje": nov audio iz istog storage-a
  const b = createAudio({ storage: st, context: fakeContext() });
  assert.equal(b.musicOn, false);
  assert.equal(b.sfxOn, true);
  b.unlock();
  b.setSfxOn(false);
  assert.equal(b.sfx('ult', 1), false, 'efekti iskljuceni');
  b.setMusicOn(true);
  const c = createAudio({ storage: st, context: fakeContext() });
  assert.deepEqual([c.musicOn, c.sfxOn], [true, false]);
});

test('audio: velike magije stisaju muziku, sitni efekti ne', () => {
  const ctx = fakeContext(),
    gains = [],
    orig = ctx.createGain;
  ctx.createGain = () => {
    const g = orig();
    gains.push(g);
    return g;
  };
  const a = createAudio({ context: ctx, storage: null, seed: 1 });
  a.unlock();
  a.music('napad');
  // stisavanje je jedini 'setTargetAtTime' u trenutku efekta (anvelope efekata koriste set/lin rampe)
  const targetsAt = t => gains.flatMap(g => g.gain.log.filter(([k, , at]) => k === 'tgt' && at === t).map(e => e[1]));
  assert.ok(a.sfx('sling', 1));
  assert.deepEqual(targetsAt(1), []);
  assert.ok(a.sfx('ult', 2));
  assert.ok(targetsAt(2).includes(duckFor('ult').depth), JSON.stringify(targetsAt(2)));
  assert.equal(a.sfx('nepostoji', 2), false);
});
