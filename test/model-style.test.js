// Stil modela (docs/STILOVI-MODELA.md): zapamcen izbor, dugme i F4 koji rade i u partiji.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MODEL_STYLES,
  parseModelStyle,
  readModelStyle,
  saveModelStyle,
  nextModelStyle,
} from '../public/render/model-style.js';
import { createModelStyleButton, MODEL_STYLE_KEY_CODE } from '../public/siege/model-style-button.js';

const memStorage = () => {
  const m = new Map();
  return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};

test('stil: podrazumevano pixel, staro "hyper" je realistic, nepoznato i pokvareno skladiste ne rusi igru', () => {
  assert.equal(parseModelStyle(null), 'pixel');
  assert.equal(parseModelStyle('hyper'), 'realistic');
  assert.equal(parseModelStyle('pixel'), 'pixel');
  assert.equal(parseModelStyle('nesto'), 'pixel');
  const broken = {
    getItem() {
      throw new Error('zabranjeno');
    },
    setItem() {
      throw new Error('zabranjeno');
    },
  };
  assert.equal(readModelStyle(broken), 'pixel');
  assert.equal(saveModelStyle('realistic', broken), 'realistic');
});

test('stil: pamti se na uredjaju (isti kljuc tda.models) i ide u krug kroz sve stilove', () => {
  const st = memStorage();
  st.setItem('tda.models', 'hyper');
  assert.equal(readModelStyle(st), 'realistic', 'izbor napravljen pre ove verzije ostaje');
  saveModelStyle('pixel', st);
  assert.equal(st.m.get('tda.models'), 'pixel');
  let s = 'pixel';
  const seen = [];
  for (let i = 0; i < MODEL_STYLES.length; i++) seen.push((s = nextModelStyle(s)));
  assert.deepEqual([...seen].sort(), [...MODEL_STYLES].sort());
  assert.equal(s, 'pixel', 'posle svih stilova opet pixel');
  assert.equal(nextModelStyle('pixel', -1), MODEL_STYLES.at(-1));
});

function fakeDoc() {
  const el = tag => {
    const attrs = {},
      ls = {};
    return {
      tag,
      children: [],
      dataset: {},
      textContent: '',
      title: '',
      className: '',
      setAttribute: (k, v) => (attrs[k] = v),
      getAttribute: k => attrs[k],
      addEventListener: (t, f) => (ls[t] = f),
      appendChild(c) {
        this.children.push(c);
      },
      blur() {},
      click: () => ls.click?.({ stopPropagation() {} }),
    };
  };
  return { createElement: el, box: el('div') };
}

test('regresija: stil se menja i usred partije, dugmetom i tasterom F4 (V je tamo predmet u torbi)', () => {
  const doc = fakeDoc();
  let style = 'realistic';
  const btn = createModelStyleButton(doc, doc.box, {
    get: () => style,
    cycle: () => (style = nextModelStyle(style)),
    label: s => `Stil: ${s}`,
  });
  const b = doc.box.children[0];
  assert.equal(b.dataset.style, 'realistic');
  assert.match(b.title, /F4/);
  b.click();
  assert.equal(style, nextModelStyle('realistic'));
  assert.equal(b.dataset.style, style, 'dugme pokazuje novi stil');
  const before = style;
  assert.equal(btn.key(MODEL_STYLE_KEY_CODE), true);
  assert.equal(style, nextModelStyle(before));
  assert.equal(btn.key('KeyV'), false, 'V ostaje predmet u torbi');
});

test('regresija: veliki ekran obradjuje F4 pre grane samo-za-lobi, a F4 nije taster igre', () => {
  const main = readFileSync(new URL('../public/siege/main.js', import.meta.url), 'utf8');
  const handler = main.slice(main.indexOf("addEventListener('keydown', e => {\n  audio.unlock();"));
  const f4 = handler.indexOf('styleBtn.key(e.code)'),
    lobbyOnly = handler.indexOf("if (mode === 'lobby')");
  assert.ok(f4 > 0 && lobbyOnly > 0 && f4 < lobbyOnly, 'F4 mora da radi i van lobija');
  assert.match(main, /createModelStyleButton\(document, soundBtns\.box/);
  assert.match(main, /vox\.setModelStyle\(hud\.models\)/, 'izbor se primenjuje svaki frejm, i u partiji');
  for (const f of ['../public/engine/input/desktop.js', '../public/siege/hud.js', '../public/siege/camera-director.js'])
    assert.ok(!readFileSync(new URL(f, import.meta.url), 'utf8').includes(`'${MODEL_STYLE_KEY_CODE}'`), f);
});
