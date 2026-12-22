// Sakriveni izbori (odluka 2026-12-22, render/choices.js): igra uvek crta WC3 sa svim efektima, zapamceni izbori
// igraca se ne citaju, a nijedan izbor stila ni grafike se ne vidi; kod izbora ostaje.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLAYER_CHOICES, FIXED_MODEL_STYLE } from '../public/render/choices.js';
import { readModelStyle, followModelStyle, planFor } from '../public/render/model-style.js';
import { GFX_OPTIONS, readGfxOptions } from '../public/render/common.js';

const src = f => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');
const store = o => ({ getItem: k => o[k] ?? null, setItem() {} });

test('izbori su sakriveni, igra crta samo WC3 junake, cudovista i bosove', () => {
  assert.deepEqual({ ...PLAYER_CHOICES }, { modelStyle: false, graphics: false });
  assert.equal(FIXED_MODEL_STYLE, 'wc3');
  for (const g of ['heroes', 'monsters', 'bosses'])
    assert.equal(planFor(readModelStyle(), { id: 'x', meta: { group: g } }), 'wc3', g);
});

test('zapamcen stil (pixel, stari realisticni) i zapamcene kvacice se ne citaju: WC3 i sve ukljuceno', () => {
  for (const v of ['pixel', 'realistic', 'hyper']) assert.equal(readModelStyle(store({ 'tda.models': v })), 'wc3', v);
  const off = JSON.stringify(Object.fromEntries(GFX_OPTIONS.map(k => [k, false])));
  globalThis.localStorage = store({ 'tda.gfxOpts': off, 'tda.models': 'pixel' });
  try {
    assert.deepEqual(readGfxOptions(), Object.fromEntries(GFX_OPTIONS.map(k => [k, true])));
    let set = null;
    const listeners = [];
    followModelStyle({ setModelStyle: s => (set = s) }, { addEventListener: (...a) => listeners.push(a) });
    assert.equal(set, 'wc3');
    assert.equal(listeners.length, 0, 'promena u drugom tabu ne menja stil');
  } finally {
    delete globalThis.localStorage;
  }
});

test('nijedan izbor stila ni grafike nije vidljiv ni dostupan tasterom', () => {
  const main = src('siege/main.js'),
    hud = src('siege/hud.js'),
    ui = src('phone/ui.js');
  assert.match(main, /const styleBtn = !PLAYER_CHOICES\.modelStyle\s*\?\s*null/, 'bez dugmeta stila i F4');
  assert.match(main, /if \(PLAYER_CHOICES\.graphics\) bindGfxSettings/, 'kvacice se ne vezuju');
  assert.match(hud, /setHidden\(\$\('gfx-opts'\), !PLAYER_CHOICES\.modelStyle && !PLAYER_CHOICES\.graphics\)/);
  assert.match(hud, /setHidden\(\$\('set-fx'\), !PLAYER_CHOICES\.graphics\)/, 'dugme Efekti');
  assert.match(hud, /const setModels = st => \{\s*if \(!PLAYER_CHOICES\.modelStyle\) return;/, 'V u lobiju');
  assert.match(hud, /const toggleFx = \(\) => \{\s*if \(!PLAYER_CHOICES\.graphics\) return;/, 'F u lobiju');
  assert.match(src('siege/fx.js'), /if \(!PLAYER_CHOICES\.graphics\) return 'high'/, 'pun prikaz efekata');
  assert.match(src('siege/camera-director.js'), /if \(!PLAYER_CHOICES\.graphics\) return false/, 'drmanje ukljuceno');
  assert.match(ui, /gfxLevel = PLAYER_CHOICES\.graphics \? loadGfx\(\) : 'auto'/, 'telefon: automatski kvalitet');
  assert.match(ui, /\.\.\.\(PLAYER_CHOICES\.modelStyle\s*\?/, 'telefon: bez reda stila');
  for (const k of [/F efekti/, /V stil modela/, /F effects/, /V model style/])
    assert.doesNotMatch(src('siege/lang.js'), k, 'pomoc za tastere ne pominje sakrivene izbore');
});
