// Nadimak na uredjaju: pamti se samo ono sto je igrac otkucao; polje koje browser sam popuni vraca se na staro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadNick, saveNick, nickField, isAutofill } from '../public/net/nick.js';

const store = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k), m };
};

test('podrazumevano je prazno; pamti se ispravan nadimak', () => {
  const s = store();
  assert.equal(loadNick(s), '');
  assert.equal(saveNick('x', s), '');
  assert.equal(s.m.size, 0, 'neispravan se ne upisuje');
  assert.equal(saveNick(' Vila  Ravijojla ', s), 'Vila Ravijojla');
  assert.equal(loadNick(s), 'Vila Ravijojla');
});

test('tekst koji je browser ranije sam upisao („nova-igra") brise se i ne nudi vise', () => {
  const s = store({ 'tda.nick': 'nova-igra' });
  assert.equal(loadNick(s), '');
  assert.equal(s.m.has('tda.nick'), false);
});

test('automatsko popunjavanje se ponistava, kucanje i lepljenje ostaju', () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: store(), configurable: true });
  try {
    let on;
    const el = {
      value: 'x',
      attrs: {},
      setAttribute: (k, v) => (el.attrs[k] = v),
      addEventListener: (_, f) => (on = f),
    };
    nickField(el);
    assert.deepEqual([el.value, el.attrs.autocomplete], ['', 'off']);
    const fire = (value, e) => {
      let stopped = false;
      el.value = value;
      on({ isTrusted: true, stopImmediatePropagation: () => (stopped = true), ...e });
      return [el.value, stopped];
    };
    assert.deepEqual(fire('nova-igra', {}), ['', true]);
    assert.deepEqual(fire('Ana', { inputType: 'insertText' }), ['Ana', false]);
    assert.deepEqual(fire('nova-igra', { inputType: '' }), ['Ana', true]);
    assert.deepEqual(fire('Vila', { inputType: 'insertFromPaste' }), ['Vila', false]);
    assert.equal(isAutofill({ isTrusted: false }), false, 'skripte za proveru smeju da popune polje');
  } finally {
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else delete globalThis.localStorage;
  }
});

test('nijedno polje ne trazi od browsera da samo upise nadimak', () => {
  for (const f of ['phone/ui.js', 'lobby/lobby.js', 'siege/index.html', 'siege/hud.js'])
    assert.ok(!/["']nickname["']/.test(readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8')), f);
});

test('telefon pre partije koristi slike sa pocetne strane, bez novih fajlova', () => {
  const css = readFileSync(new URL('../public/phone/phone.css', import.meta.url), 'utf8');
  const urls = [...css.matchAll(/url\((\/[^)]+)\)/g)].map(m => m[1]);
  assert.deepEqual([...new Set(urls)].sort(), ['/lobby/img/naslovna-tel.webp', '/lobby/img/naslovna.webp']);
});
