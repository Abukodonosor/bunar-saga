// Tekstovi velikog ekrana: sr i en imaju iste kljuceve, srpski je podrazumevan, promena jezika javlja slusaocima i
// svaka faza/cilj/dogadjaj iz moda i svaka uloga junaka ima prevod.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TEXT, LANGS, tx, getLang, setLang, nextLang, onLang } from '../public/siege/lang.js';
import contentIndex from '../public/content/index.js';
import { createRegistry } from '../public/engine/content/registry.js';

const content = createRegistry(contentIndex);

test('sr i en imaju iste kljuceve i nijedan prazan tekst', () => {
  assert.deepEqual(LANGS, ['sr', 'en']);
  assert.deepEqual(Object.keys(TEXT.en).sort(), Object.keys(TEXT.sr).sort());
  for (const d of Object.values(TEXT))
    for (const [k, v] of Object.entries(d)) assert.ok(typeof v === 'string' && v.length, k);
  // srpski je latinica sa dijakritikom (ne "sisan" tekst)
  assert.match(TEXT.sr['obj.siege'], /ž/);
});

test('srpski je podrazumevan; promena jezika, parametri i rezerva na kljuc', () => {
  assert.equal(getLang(), 'sr');
  assert.equal(tx('respawn', { s: 5 }), 'ustaje za 5s');
  assert.equal(tx('nema.ovog.kljuca'), 'nema.ovog.kljuca');
  const seen = [];
  const off = onLang(l => seen.push(l));
  assert.equal(nextLang(), 'en');
  assert.equal(tx('respawn', { s: 5 }), 'back in 5s');
  assert.equal(setLang('xx'), 'en', 'nepoznat jezik se ignorise');
  setLang('sr');
  off();
  setLang('en');
  setLang('sr');
  assert.deepEqual(seen, ['en', 'sr']);
});

test('svaka faza, cilj i dogadjaj moda i svaka uloga junaka ima tekst u oba jezika', () => {
  const mode = content.mode('opsada');
  const keys = new Set([mode.objective]);
  for (const ph of mode.phases ?? []) (keys.add(ph.text), keys.add(ph.objective));
  for (const ev of mode.events ?? []) keys.add(ev.text);
  for (const h of content.heroes) keys.add(`role.${h.role}`);
  for (const k of keys) if (k) for (const l of LANGS) assert.ok(TEXT[l][k], `${l}: ${k}`);
});
