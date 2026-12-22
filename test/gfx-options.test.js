// Graficke opcije igraca (odeljak Grafika): pamcenje na uredjaju, uticaj na nivo grafike i kvacice u lobiju.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GFX_OPTIONS,
  parseGfxOptions,
  readSavedGfxOptions as readGfxOptions,
  saveGfxOptions,
} from '../public/render/common.js';
// zapamcene kvacice: kod ostaje i kad je izbor sakriven igracima (render/choices.js, test/hidden-choices.test.js)
import { LEVELS, applyOptions } from '../public/render/three/look.js';
import { bindGfxSettings } from '../public/siege/gfx-settings.js';

const allOn = Object.fromEntries(GFX_OPTIONS.map(k => [k, true]));

function fakeStorage() {
  const store = new Map();
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  return store;
}

test('opcije: sve je ukljuceno dok igrac nesto ne iskljuci, a pokvaren zapis ne rusi igru', () => {
  assert.deepEqual(parseGfxOptions(null), allOn);
  assert.deepEqual(parseGfxOptions('nije json'), allOn);
  assert.deepEqual(parseGfxOptions('[1,2]'), allOn);
  assert.deepEqual(parseGfxOptions({ shadows: false, nepoznata: false, bloom: 'ne' }), { ...allOn, shadows: false });
});

test('opcije: pamte se izmedju pokretanja (localStorage) i citaju se iste', () => {
  const store = fakeStorage();
  try {
    assert.deepEqual(readGfxOptions(), allOn);
    saveGfxOptions({ ...allOn, grass: false, snow: false });
    assert.deepEqual(JSON.parse(store.get('tda.gfxOpts')), { ...allOn, grass: false, snow: false });
    // "novo pokretanje": samo ponovno citanje iz istog skladista
    assert.deepEqual(readGfxOptions(), { ...allOn, grass: false, snow: false });
  } finally {
    delete globalThis.localStorage;
  }
});

test('opcije: bez localStorage-a (privatni rezim) vazi podrazumevano i nista ne puca', () => {
  globalThis.localStorage = {
    getItem() {
      throw new Error('zabranjeno');
    },
    setItem() {
      throw new Error('zabranjeno');
    },
  };
  try {
    assert.deepEqual(readGfxOptions(), allOn);
    assert.deepEqual(saveGfxOptions({ bloom: false }), { ...allOn, bloom: false });
  } finally {
    delete globalThis.localStorage;
  }
});

test('opcije: gase samo svoj deo slike i nikad ne pale ono sto nivo nema', () => {
  const hi = LEVELS.high;
  assert.deepEqual(applyOptions(hi, allOn), { ...hi, grass: hi.dress, motes: hi.dress, mist: hi.dress });
  const off = applyOptions(hi, { shadows: false, bloom: false, grade: false, aa: false });
  assert.equal(off.shadow, 0);
  assert.equal(off.bloom, false);
  assert.equal(off.grade, false);
  assert.equal(off.msaa, 0);
  assert.equal(off.lights, hi.lights, 'svetla baklji ostaju');
  const meadow = applyOptions(hi, { grass: false, mist: false });
  assert.deepEqual([meadow.grass, meadow.motes, meadow.mist], [0, hi.dress, 0]);
  // nizak nivo (auto kvalitet na slabom uredjaju) ostaje nizak i kad je sve ukljuceno
  const low = applyOptions(LEVELS.low, allOn);
  assert.deepEqual([low.shadow, low.bloom, low.grade, low.msaa, low.grass], [0, false, false, 0, 0]);
});

// Lazni DOM za kvacice: samo ono sto gfx-settings.js koristi.
function fakeDoc() {
  const els = new Map();
  let onClick = null;
  const button = k => {
    const b = { k, b: { textContent: '' }, attrs: {}, on: false, dataset: { gfx: k } };
    b.setAttribute = (n, v) => (b.attrs[n] = v);
    b.classList = { toggle: (_, v) => (b.on = v) };
    b.querySelector = () => b.b;
    b.closest = () => b;
    return b;
  };
  for (const k of GFX_OPTIONS) els.set(`gfx-${k}`, button(k));
  els.set('gfx-opts', { addEventListener: (_, fn) => (onClick = fn) });
  return { getElementById: id => els.get(id) ?? null, click: k => onClick({ target: els.get(`gfx-${k}`) }), els };
}
function fakeRenderer() {
  let o = readGfxOptions();
  return {
    get options() {
      return { ...o };
    },
    setOptions(p) {
      o = saveGfxOptions({ ...o, ...p });
    },
  };
}

test('kvacice: pokazuju zapamceno stanje, klik menja opciju, a izbor ostaje posle ponovnog ucitavanja', () => {
  const store = fakeStorage();
  try {
    saveGfxOptions({ ...allOn, mist: false });
    const doc = fakeDoc();
    bindGfxSettings({ r: fakeRenderer(), doc });
    const mist = doc.els.get('gfx-mist'),
      shadows = doc.els.get('gfx-shadows');
    assert.equal(mist.b.textContent, '☐');
    assert.equal(mist.attrs['aria-checked'], 'false');
    assert.equal(shadows.b.textContent, '☑');
    assert.equal(shadows.on, true);

    doc.click('shadows');
    doc.click('mist');
    assert.equal(shadows.b.textContent, '☐');
    assert.equal(shadows.attrs['aria-checked'], 'false');
    assert.equal(mist.b.textContent, '☑');
    assert.deepEqual(JSON.parse(store.get('tda.gfxOpts')), { ...allOn, shadows: false });

    // nova stranica (isti uredjaj): ista stanja kvacica
    const doc2 = fakeDoc();
    bindGfxSettings({ r: fakeRenderer(), doc: doc2 });
    assert.equal(doc2.els.get('gfx-shadows').b.textContent, '☐');
    assert.equal(doc2.els.get('gfx-mist').b.textContent, '☑');
  } finally {
    delete globalThis.localStorage;
  }
});

test('kvacice: svaka opcija ima dugme u lobiju i natpis na oba jezika', async () => {
  const fs = await import('node:fs');
  const html = fs.readFileSync(new URL('../public/siege/index.html', import.meta.url), 'utf8');
  const { TEXT } = await import('../public/siege/lang.js');
  for (const k of GFX_OPTIONS) {
    assert.match(html, new RegExp(`id="gfx-${k}"[^>]*role="checkbox"[^>]*data-gfx="${k}"`), k);
    for (const l of ['sr', 'en']) assert.ok(TEXT[l][`gfx.${k}`], `${l} gfx.${k}`);
  }
  assert.ok(TEXT.sr.graphics && TEXT.en.graphics);
  assert.doesNotMatch(html, /set-render|newGraphics/, 'nema vise izbora starog engine-a');
});

test('jedan engine: stari renderer i izbor engine-a (?r=, tda.renderer) ne postoje', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = new URL('../public/', import.meta.url).pathname;
  for (const f of [
    'render/gl.js',
    'render/post.js',
    'render/shaders.js',
    'render/backend.js',
    'engine/voxel/render.js',
  ])
    assert.equal(fs.existsSync(path.join(root, f)), false, f);
  const files = fs
    .readdirSync(root, { recursive: true })
    .filter(f => /\.(js|html)$/.test(f) && !f.startsWith('vendor'));
  for (const f of files) {
    const src = fs.readFileSync(path.join(root, f), 'utf8');
    assert.doesNotMatch(src, /tda\.renderer|['"][^'"\n]*\/(gl|post|shaders|backend)\.js['"]|voxel\/render\.js['"]/, f);
  }
});
