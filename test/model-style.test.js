// Stil modela (docs/STILOVI-MODELA.md): zapamcen izbor, dugme i F4 koji rade i u partiji.
import { test } from 'node:test';
// Zapamcen stil i dugme: kod ostaje i kad je izbor sakriven igracima (render/choices.js, test/hidden-choices.test.js).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MODEL_STYLES,
  parseModelStyle,
  readSavedModelStyle as readModelStyle,
  saveModelStyle,
  nextModelStyle,
} from '../public/render/model-style.js';
import { createModelStyleButton, MODEL_STYLE_KEY_CODE } from '../public/siege/model-style-button.js';

const memStorage = () => {
  const m = new Map();
  return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};

test('stil: podrazumevano pixel, uklonjen realisticni (i staro "hyper") postaje pixel, pokvareno skladiste ne rusi igru', () => {
  assert.equal(parseModelStyle(null), 'pixel');
  assert.equal(parseModelStyle('hyper'), 'pixel');
  assert.equal(parseModelStyle('realistic'), 'pixel');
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
  assert.equal(saveModelStyle('wc3', broken), 'wc3');
});

test('stil: pamti se na uredjaju (isti kljuc tda.models) i ide u krug kroz sve stilove', () => {
  const st = memStorage();
  st.setItem('tda.models', 'realistic');
  assert.equal(readModelStyle(st), 'pixel', 'zapamcen realisticni stil vise ne postoji');
  st.setItem('tda.models', 'wc3');
  assert.equal(readModelStyle(st), 'wc3');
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
  let style = 'wc3';
  const btn = createModelStyleButton(doc, doc.box, {
    get: () => style,
    cycle: () => (style = nextModelStyle(style)),
    label: s => `Stil: ${s}`,
  });
  const b = doc.box.children[0];
  assert.equal(b.dataset.style, 'wc3');
  assert.match(b.title, /F4/);
  b.click();
  assert.equal(style, nextModelStyle('wc3'));
  assert.equal(b.dataset.style, style, 'dugme pokazuje novi stil');
  const before = style;
  assert.equal(btn.key(MODEL_STYLE_KEY_CODE), true);
  assert.equal(style, nextModelStyle(before));
  assert.equal(btn.key('KeyV'), false, 'V ostaje predmet u torbi');
});

test('regresija: veliki ekran obradjuje F4 pre grane samo-za-lobi, a F4 nije taster igre', () => {
  const main = readFileSync(new URL('../public/siege/main.js', import.meta.url), 'utf8');
  const handler = main.slice(main.indexOf("addEventListener('keydown', e => {\n  audio.unlock();"));
  const f4 = handler.indexOf('styleBtn?.key(e.code)'),
    lobbyOnly = handler.indexOf("if (mode === 'lobby')");
  assert.ok(f4 > 0 && lobbyOnly > 0 && f4 < lobbyOnly, 'F4 mora da radi i van lobija');
  assert.match(main, /createModelStyleButton\(document, soundBtns\.box/);
  assert.match(main, /vox\.setModelStyle\(hud\.models\)/, 'izbor se primenjuje svaki frejm, i u partiji');
  for (const f of ['../public/engine/input/desktop.js', '../public/siege/hud.js', '../public/siege/camera-director.js'])
    assert.ok(!readFileSync(new URL(f, import.meta.url), 'utf8').includes(`'${MODEL_STYLE_KEY_CODE}'`), f);
});

test('registar: samo pixel i WC3; pixel je uvek originalni voxel, realisticnog stila i njegovih modela nema', async () => {
  const fs = await import('node:fs');
  const { planFor, STYLE_PLANS } = await import('../public/render/model-style.js');
  const md = (id, group) => ({ id, meta: { group } });
  for (const m of [md('marko', 'heroes'), md('vukodlak', 'monsters'), md('kuca', 'props')])
    assert.equal(planFor('pixel', m), 'voxel', m.id);
  assert.equal(planFor('realistic', md('marko', 'heroes')), 'voxel', 'uklonjen stil crta pixel');
  assert.deepEqual(Object.keys(STYLE_PLANS).sort(), [...MODEL_STYLES].sort(), 'svaki stil ima plan');
  assert.deepEqual([...MODEL_STYLES].sort(), ['pixel', 'wc3']);
  assert.equal(
    fs.existsSync(new URL('../public/render/three/hero', import.meta.url)),
    false,
    'realisticni modeli su obrisani',
  );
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

test('WC3: junaci, cudovista i bosovi su low-poly, predmeti voxel; proporcije su vece glave i ramena', async () => {
  const { planFor, WC3_SHAPE } = await import('../public/render/model-style.js');
  for (const g of ['heroes', 'monsters', 'bosses'])
    assert.equal(planFor('wc3', { id: 'x', meta: { group: g } }), 'wc3');
  assert.equal(planFor('wc3', { id: 'kuca', meta: { group: 'props' } }), 'voxel', 'predmeti ostaju voxel');
  assert.ok(
    WC3_SHAPE.head.every(v => v > 1.2),
    'velika glava',
  );
  assert.ok(WC3_SHAPE.armL[0] > 1.2 && WC3_SHAPE.armR[0] > 1.2, 'debele ruke');
  assert.equal(WC3_SHAPE.legL, undefined, 'noge ostaju iste: junak stoji na istom tlu');
});

test('WC3 mreza: manje trouglova od voxela, unutar dela, fasetirana (normala po trouglu), zasicene boje', async () => {
  const { lowPolyPart, coarsen, paint } = await import('../public/render/three/lowpoly.js');
  const { meshPart } = await import('../public/engine/voxel/mesh.js');
  const { default: marko } = await import('../public/content/models/heroes/marko.js');
  const tris = (f, parts) => parts.reduce((n, p) => n + f(p), 0),
    lpTris = p => lowPolyPart(p, marko.palette, { glow: marko.glow }).tris,
    vxTris = p => meshPart(p, marko.palette, { glow: marko.glow }).index.length / 3;
  // ukrupnjen deo (trup) i ceo junak imaju manje trouglova; glava ostaje u punoj rezoluciji (lice)
  const torso = marko.parts.find(p => p.name === 'torso');
  assert.ok(lpTris(torso) < vxTris(torso), `trup ${lpTris(torso)} < ${vxTris(torso)}`);
  assert.ok(tris(lpTris, marko.parts) < tris(vxTris, marko.parts), 'ceo junak');
  const head = marko.parts.find(p => p.name === 'head');
  const lp = lowPolyPart(head, marko.palette, { glow: marko.glow });
  assert.ok(lp.tris > 0);
  const [w, h, d] = head.size;
  for (let i = 0; i < lp.verts.length; i += 10) {
    const [x, y, z] = lp.verts.subarray(i, i + 3);
    assert.ok(x >= -0.01 && y >= -0.01 && z >= -0.01 && x <= w + 0.01 && y <= h + 0.01 && z <= d + 0.01, 'u delu');
    assert.ok(Math.abs(Math.hypot(...lp.verts.subarray(i + 3, i + 6)) - 1) < 1e-4, 'jedinicna normala');
  }
  // sva tri temena trougla imaju istu normalu i boju (ravno bojeno, vidljive fasete)
  for (let t = 0; t < lp.tris; t += 7) {
    const a = lp.verts.subarray(t * 30 + 3, t * 30 + 9),
      b = lp.verts.subarray(t * 30 + 23, t * 30 + 29);
    assert.deepEqual([...a], [...b]);
  }
  assert.deepEqual(lowPolyPart(head, marko.palette), lowPolyPart(head, marko.palette), 'deterministicno');
  // tanak deo (ruka) se ne ukrupnjava, pa ne nestaje
  const arm = marko.parts.find(p => p.name === 'armR');
  assert.ok(lowPolyPart(arm, marko.palette).tris > 0);
  const c = coarsen({ size: [4, 2, 2], data: Uint8Array.from([1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 2, 1, 0, 0, 2]) });
  assert.deepEqual(c.size, [2, 1, 1]);
  assert.deepEqual([...c.data], [1, 2]);
  const [r, g] = paint(0.6, 0.4, 0.4);
  assert.ok(r - g > 0.2, 'zasicenije od ulaza (0.2)');
});
