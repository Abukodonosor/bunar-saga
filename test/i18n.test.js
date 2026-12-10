// Prevod: oba jezika imaju iste kljuceve, parametri se popunjavaju, svaka kula/cuvar/razlog ima tekst.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DICTS, t, detectLang, setLang, getLang } from '../public/logic/i18n.js';
import { TOWER_IDS } from '../public/logic/towers.js';
import { CHARS } from '../public/logic/chars.js';

test('sr i en imaju iste kljuceve i nijedan prazan tekst', () => {
  assert.deepEqual(Object.keys(DICTS.en).sort(), Object.keys(DICTS.sr).sort());
  for (const d of Object.values(DICTS)) assert.ok(Object.values(d).every(v => typeof v === 'string' && v.length));
});

test('t: parametri, rezerva na kljuc, promena jezika', () => {
  assert.equal(getLang(), 'sr');
  assert.equal(t('hud.wave', { n: 2, total: 10 }), 'Talas 2/10');
  assert.equal(t('nepostoji.kljuc'), 'nepostoji.kljuc');
  setLang('en');
  assert.equal(t('hud.wave', { n: 2, total: 10 }), 'Wave 2/10');
  setLang('xx');
  assert.equal(getLang(), 'en');
  setLang('sr');
});

test('detectLang i pokrivenost sadrzaja', () => {
  assert.equal(detectLang('sr-Latn-RS'), 'sr');
  assert.equal(detectLang('hr'), 'sr');
  assert.equal(detectLang('de-DE'), 'en');
  assert.equal(detectLang(undefined), 'en');
  for (const id of TOWER_IDS) assert.ok(DICTS.sr[`tower.${id}`] && DICTS.en[`tower.${id}`], id);
  for (const c of CHARS) assert.ok(DICTS.sr[`char.${c.id}`], c.id);
  for (const r of ['blocks', 'wishes', 'mob', 'reserved', 'occupied', 'empty', 'phase'])
    assert.ok(DICTS.sr[`reason.${r}`]);
});
