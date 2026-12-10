// Pixel ikonice: podatak je ispravan (16x16, poznati kljucevi palete), crtac pravi tacne RGBA piksele i konturu,
// i siluete su razlicite (dve ikonice istog oblika se razlikuju bar bojom).
import test from 'node:test';
import assert from 'node:assert/strict';
import index from '../public/content/index.js';
import { createRegistry } from '../public/engine/content/registry.js';
import { validate } from '../public/engine/content/schema.js';
import { iconPixels, validateIcon, parseColor, ICON_SIZE, OUTLINE, iconHtml } from '../public/engine/ui/icons.js';

const reg = createRegistry(index);

test('ikonice: sve su ispravne i svaka pripada nekom predmetu', () => {
  assert.ok(reg.icons.length >= 25);
  for (const ic of reg.icons) {
    assert.deepEqual(validateIcon(ic), [], ic.id);
    assert.ok(
      reg.items.some(it => it.icon === ic.id),
      `ikonica ${ic.id} nije ni na jednom predmetu`,
    );
  }
});

test('ikonice: nijedne dve nisu iste (piksel po piksel)', () => {
  const seen = new Map();
  for (const ic of reg.icons) {
    const key = Buffer.from(iconPixels(ic).data).toString('base64');
    assert.ok(!seen.has(key), `${ic.id} je ista kao ${seen.get(key)}`);
    seen.set(key, ic.id);
  }
});

test('crtac: boje, providnost i kontura oko siluete', () => {
  assert.deepEqual(parseColor('#ff0080'), [255, 0, 128, 255]);
  assert.deepEqual(parseColor('#abc'), [170, 187, 204, 255]);
  assert.deepEqual(parseColor('#00000080'), [0, 0, 0, 128]);
  assert.equal(parseColor('crveno'), null);
  const rows = Array.from({ length: ICON_SIZE }, (_, y) => (y === 8 ? '.......aa.......' : '................'));
  rows[7] = '.......bb.......';
  const ic = { id: 't', rows, palette: { a: '#ff0000', b: '#00ff00' } };
  const { w, h, data } = iconPixels(ic);
  assert.equal(w, 16);
  assert.equal(h, 16);
  const at = (x, y) => [...data.subarray((y * w + x) * 4, (y * w + x) * 4 + 4)];
  assert.deepEqual(at(7, 8), [255, 0, 0, 255]);
  assert.deepEqual(at(8, 7), [0, 255, 0, 255]);
  assert.deepEqual(at(6, 8), [...parseColor(OUTLINE)]); // kontura levo
  assert.deepEqual(at(7, 9), [...parseColor(OUTLINE)]); // kontura ispod
  assert.deepEqual(at(0, 0), [0, 0, 0, 0]); // daleko = providno
  assert.deepEqual(at(6, 9), [0, 0, 0, 0]); // dijagonala nije kontura
  const plain = iconPixels(ic, { outline: false });
  assert.equal(plain.data[(8 * 16 + 6) * 4 + 3], 0);
  // validator: premala, nepoznat znak, losa boja
  assert.ok(validateIcon({ rows: ['ab'], palette: { a: '#fff' } }).some(e => /16x16/.test(e)));
  assert.ok(validateIcon({ ...ic, palette: { a: '#ff0000' } }).some(e => /nije u paleti/.test(e)));
  assert.ok(validateIcon({ ...ic, palette: { ...ic.palette, c: 'plavo' } }).some(e => /losa boja/.test(e)));
  // bez DOM-a: prazno mesto iste velicine (HUD ne puca u node-u)
  assert.match(iconHtml(ic, 40), /width:40px/);
});

test('validator sadrzaja hvata losu ikonicu', () => {
  const bad = { ...index, icons: [...index.icons, { id: 'losa', rows: ['x'], palette: {} }] };
  assert.ok(validate(bad).some(e => e.startsWith('icons/losa:')));
});
