// Vidljiva dugmad za zvuk na velikom ekranu: muzika i efekti se gase posebno, izbor ostaje posle osvezavanja.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSoundButtons, SOUND_KEYS } from '../public/siege/sound-buttons.js';
import { createAudio } from '../public/audio/audio.js';

function fakeDoc() {
  const el = tag => {
    const cls = new Set(),
      attrs = {},
      ls = {};
    const e = {
      tag,
      children: [],
      textContent: '',
      title: '',
      set className(v) {
        cls.clear();
        v.split(' ').forEach(c => c && cls.add(c));
      },
      classList: { toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) },
      setAttribute: (k, v) => (attrs[k] = v),
      getAttribute: k => attrs[k],
      addEventListener: (t, f) => (ls[t] = f),
      appendChild: c => e.children.push(c),
      blur() {},
      click: () => ls.click?.({ stopPropagation() {} }),
    };
    return e;
  };
  return { body: el('body'), createElement: el };
}
const memStorage = () => {
  const m = new Map();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};

test('dugmad: dva vidljiva dugmeta, klik gasi samo muziku ili samo efekte, stanje se vidi', () => {
  const doc = fakeDoc(),
    audio = createAudio({ storage: memStorage() });
  createSoundButtons(doc, audio);
  const box = doc.body.children[0];
  const [music, sfx] = box.children;
  assert.ok(music.classList.contains('music') && sfx.classList.contains('sfx'));
  assert.equal(music.getAttribute('aria-pressed'), 'true');
  music.click();
  assert.equal(audio.musicOn, false);
  assert.equal(audio.sfxOn, true, 'efekti ostaju');
  assert.ok(music.classList.contains('off'));
  assert.match(music.title, /isključena/);
  sfx.click();
  assert.equal(audio.sfxOn, false);
  music.click();
  assert.deepEqual([audio.musicOn, audio.sfxOn], [true, false]);
});

test('dugmad: izbor se pamti posle osvezavanja i tasteri J / K rade isto', () => {
  const st = memStorage();
  const a = createAudio({ storage: st });
  const b1 = createSoundButtons(fakeDoc(), a);
  assert.equal(b1.key(SOUND_KEYS.music), true);
  assert.equal(b1.key('KeyZ'), false, 'tasteri igre se ne diraju');
  const doc = fakeDoc(),
    again = createAudio({ storage: st });
  createSoundButtons(doc, again);
  assert.equal(again.musicOn, false);
  assert.ok(doc.body.children[0].children[0].classList.contains('off'), 'posle osvezavanja dugme pokazuje iskljuceno');
});

test('veliki ekran: dugmad se prave pri ucitavanju, J/K nisu tasteri igre', () => {
  const main = readFileSync(new URL('../public/siege/main.js', import.meta.url), 'utf8');
  assert.match(main, /createSoundButtons\(document, audio\)/);
  assert.match(main, /soundBtns\.key\(e\.code\)/);
  const desk = readFileSync(new URL('../public/engine/input/desktop.js', import.meta.url), 'utf8');
  for (const k of Object.values(SOUND_KEYS)) assert.ok(!desk.includes(`'${k}'`), `${k} zauzet u desktop.js`);
});
