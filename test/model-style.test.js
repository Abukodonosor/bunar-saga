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

test('registar: pixel je uvek originalni voxel, realistic bira 3D lik, instancu ili zagladjen voxel', async () => {
  const { planFor, STYLE_PLANS } = await import('../public/render/model-style.js');
  const has = { rig: id => id === 'marko', inst: id => id === 'vukodlak' };
  const md = (id, group) => ({ id, meta: { group } });
  for (const m of [md('marko', 'heroes'), md('vukodlak', 'monsters'), md('bauk', 'monsters'), md('kuca', 'props')])
    assert.equal(planFor('pixel', m, has), 'voxel', m.id);
  assert.equal(planFor('realistic', md('marko', 'heroes'), has), 'rig');
  assert.equal(planFor('hyper', md('marko', 'heroes'), has), 'rig', 'stara vrednost');
  assert.equal(planFor('realistic', md('vukodlak', 'monsters'), has), 'inst');
  assert.equal(planFor('realistic', md('bauk', 'monsters'), has), 'smooth');
  assert.equal(planFor('realistic', md('td-luk-1', 'props'), has), 'smooth');
  assert.equal(planFor('realistic', md('kuca', 'props'), has), 'voxel');
  assert.deepEqual(Object.keys(STYLE_PLANS).sort(), [...MODEL_STYLES].sort(), 'svaki stil ima plan');
});

test('svi ekrani prate stil: prikaz B, portreti, naslovna scena i dev alati; tekstovi na oba jezika', async () => {
  const src = f => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');
  for (const f of ['phone/game3d.js', 'lobby/scene.js', 'dev/models.js', 'dev/horde.js', 'dev/map-editor.js'])
    assert.match(src(f), /followModelStyle\(vox\)/, f);
  assert.match(src('phone/portrait.js'), /keyOf\(model\)/, 'portret u kesu po stilu');
  assert.match(src('phone/ui.js'), /'set\.models'/, 'izbor i na telefonu');
  const { TEXT } = await import('../public/siege/lang.js');
  const { extraSr, extraEn } = await import('../public/phone/lang-extra.js');
  for (const st of MODEL_STYLES) {
    for (const l of ['sr', 'en']) assert.ok(TEXT[l][`style.${st}`], `${l} style.${st}`);
    assert.ok(extraSr[`set.style.${st}`] && extraEn[`set.style.${st}`], `telefon set.style.${st}`);
  }
  assert.match(src('siege/index.html'), /id="set-models" role="radiogroup"/);
});
