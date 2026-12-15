// Zvuk: note i lestvice, mapa dogadjaj -> efekat i ogranicavac glasova (sve bez WebAudio). Muzika: audio-music.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { midiToFreq, noteToMidi, noteToFreq, scaleNote, inScale, SCALES } from '../public/audio/notes.js';
import { EVENT_SFX, SFX, SFX_NAMES, sfxForEvent } from '../public/audio/sfx.js';
import { createThrottle } from '../public/audio/throttle.js';
import { createAudio } from '../public/audio/audio.js';

const close = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('note: A4 = 440 Hz, oktava duplira, imena -> midi', () => {
  assert.equal(midiToFreq(69), 440);
  close(midiToFreq(81), 880);
  close(noteToFreq('C4'), 261.63);
  assert.equal(noteToMidi('A4'), 69);
  assert.equal(noteToMidi('C#5'), 73);
  assert.equal(noteToMidi('Bb3'), 58);
  assert.equal(noteToMidi(60), 60);
  assert.throws(() => noteToMidi('H2'));
});

test('lestvice: stepeni prelaze oktavu, pripadnost lestvici', () => {
  assert.equal(scaleNote('C4', 'major', 0), 60);
  assert.equal(scaleNote('C4', 'major', 2), 64);
  assert.equal(scaleNote('C4', 'major', 7), 72);
  assert.equal(scaleNote('C4', 'major', -1), 59);
  assert.equal(scaleNote('A3', 'minorPent', 5), noteToMidi('A4'));
  assert.ok(inScale(noteToMidi('F#5'), 'G3', 'major'));
  assert.ok(!inScale(noteToMidi('F5'), 'G3', 'major'));
  assert.ok(inScale(noteToMidi('A#2'), 'E4', 'lydian'));
  for (const [name, s] of Object.entries(SCALES)) {
    for (let d = -10; d < 20; d++) assert.ok(inScale(scaleNote('D4', name, d), 'D4', s), `${name} ${d}`);
  }
});

test('efekti: svaki dogadjaj igre ima zvuk, nepoznati se ignorisu', () => {
  const events = [
    { e: 'shot', kind: 'sling' },
    { e: 'shot', kind: 'catapult' },
    { e: 'pulse' },
    { e: 'boom' },
    { e: 'hit' },
    { e: 'kill', type: 'mud', fly: false },
    { e: 'kill', type: 'soot', fly: true },
    { e: 'kill', type: 'armor', fly: false },
    { e: 'leak' },
    { e: 'build', tower: 'frost' },
    { e: 'sell' },
    { e: 'wave', wave: 1 },
    { e: 'gate' }, // TD: otvara se nov ulaz
    { e: 'cleared' },
    { e: 'won' },
    { e: 'lost' },
    { e: 'boss' },
    ...['queen', 'stump', 'eagle'].map(boss => ({ e: 'bossSkill', boss })),
    ...['jez', 'roda', 'lija', 'meda'].map(id => ({ e: 'power', id })),
    { e: 'guard', ok: true, mode: 'parry' },
    { e: 'guard', ok: true, mode: 'dodge' },
    { e: 'finisher', kind: 'area' },
  ];
  for (const ev of events) assert.ok(SFX[sfxForEvent(ev)], JSON.stringify(ev));
  assert.equal(sfxForEvent({ e: 'shot', kind: 'catapult' }), 'catapult');
  assert.equal(sfxForEvent({ e: 'shot', kind: 'sling' }), 'sling');
  assert.notEqual(sfxForEvent({ e: 'kill', fly: true }), sfxForEvent({ e: 'kill', fly: false }));
  for (const e of Object.keys(EVENT_SFX))
    assert.ok(
      events.some(ev => ev.e === e),
      `nema testa za ${e}`,
    );
  assert.equal(sfxForEvent({ e: 'nesto' }), null);
  assert.equal(sfxForEvent({ e: 'guard', ok: false, mode: 'parry' }), null, 'promasaj parry-ja je tih');
  assert.equal(sfxForEvent({ e: 'power', id: 'zmaj' }), null);
  assert.equal(sfxForEvent(null), null);
  for (const n of ['step', 'select', 'join', 'countdown', 'power', 'boss', 'won', 'lost']) assert.ok(SFX[n], n);
});

// Lazni sint belezi pozive, pa proveravamo da recept svira nesto blago i u svom trajanju.
const recorder = () => {
  const calls = [];
  return { calls, tone: o => calls.push({ k: 'tone', ...o }), noise: o => calls.push({ k: 'noise', ...o }), vary: 1 };
};

test('efekti: svaki recept svira, frekvencije i jacine su razumne', () => {
  for (const name of SFX_NAMES) {
    const def = SFX[name],
      s = recorder();
    def.play(s);
    assert.ok(s.calls.length > 0, name);
    assert.ok(def.len > 0 && def.max >= 1, name);
    for (const c of s.calls) {
      for (const f of [c.f, c.to].filter(x => x !== undefined)) assert.ok(f > 20 && f < 12000, `${name}: f ${f}`);
      assert.ok(c.vol > 0 && c.vol <= 0.4, `${name}: vol ${c.vol}`);
      const end = (c.at || 0) + (c.a || 0) + (c.d || 0);
      assert.ok(end <= def.len + 0.05, `${name}: traje ${end}, len ${def.len}`);
    }
  }
});

test('throttle: najvise N istih u prozoru, globalna granica, prio prolazi', () => {
  const th = createThrottle({ window: 0.1, perName: 4, maxVoices: 6 });
  const ok = [0, 0.01, 0.02, 0.03, 0.04].map(t => th.allow('shot', t, { len: 0.05 }));
  assert.deepEqual(ok, [true, true, true, true, false]);
  assert.equal(th.allow('shot', 0.105, { len: 0.05 }), true); // prvi je izasao iz prozora
  assert.equal(th.allow('boom', 0.05, { max: 1, len: 1 }), true);
  assert.equal(th.allow('boom', 0.06, { max: 1, len: 1 }), false);

  const g = createThrottle({ window: 0.1, perName: 100, maxVoices: 3 });
  for (const n of ['a', 'b', 'c']) assert.equal(g.allow(n, 0, { len: 0.5 }), true);
  assert.equal(g.active(0.1), 3);
  assert.equal(g.allow('d', 0.1, { len: 0.5 }), false);
  assert.equal(g.allow('won', 0.1, { len: 0.5, prio: true }), true);
  assert.equal(g.allow('d', 0.7), true); // stari glasovi su zavrsili
  assert.equal(g.active(0.7), 1);
});

test('audio: bez AudioContext-a (node) sve je tihi no-op', () => {
  assert.equal(globalThis.AudioContext, undefined);
  const a = createAudio({ storage: null });
  a.unlock();
  a.music('suma');
  a.event({ e: 'shot', kind: 'sling' });
  assert.equal(a.sfx('boom'), false);
  assert.equal(a.muted, false);
  a.setMuted(true);
  assert.equal(a.muted, true);
  assert.equal(a.volume(2), 1);
  assert.equal(a.volume(-1), 0);
  assert.equal(a.volume(), 0);
  a.music(null);
});
