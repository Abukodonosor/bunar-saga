// Otkljucavanje tezina i oznaka uz ime (public/siege/progress.js): pamti se po modu, losi zapisi ne ruse nista.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgress } from '../public/siege/progress.js';

const memory = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};

test('na pocetku samo tezina 1; pobeda otkljucava sledecu, samo za taj mod, i pamti se', () => {
  const store = memory();
  const p = createProgress({ store });
  assert.deepEqual([p.top('opsada'), p.isOpen('opsada', 1), p.isOpen('opsada', 2)], [1, true, false]);
  assert.equal(p.win('opsada', 1, ['Ana']), 2);
  assert.equal(p.win('opsada', 1, ['Ana']), null, 'ista pobeda ne otkljucava ponovo');
  const q = createProgress({ store });
  assert.deepEqual([q.top('opsada'), q.top('td')], [2, 1]);
  assert.equal(q.win('opsada', 10), null, 'posle poslednje nema sta');
  assert.equal(q.top('opsada'), 10);
});

test('otkljucaj sve je za probu: iskljucenje vraca osvojeno', () => {
  const p = createProgress({ store: memory() });
  p.win('td', 2);
  p.setAll(true);
  assert.equal(p.top('td'), 10);
  p.setAll(false);
  assert.equal(p.top('td'), 3);
});

test('oznaka uz ime: najveca pobeda, velika i mala slova i razmaci ne smetaju', () => {
  const p = createProgress({ store: memory() });
  p.win('opsada', 4, ['Ana ', '']);
  p.win('opsada', 2, ['ana']);
  assert.deepEqual([p.badge('ANA'), p.badge('Bora'), p.badge('')], [4, 0, 0]);
});

test('los ili zabranjen localStorage: krece se od tezine 1', () => {
  const broken = { getItem: () => '{nije json', setItem: () => {} };
  const denied = {
    getItem() {
      throw new Error('zabranjeno');
    },
    setItem() {
      throw new Error('zabranjeno');
    },
  };
  for (const store of [broken, denied, memory({ 'tda.levels': '{"won":{"opsada":"9"},"names":[1]}' })]) {
    const p = createProgress({ store });
    assert.equal(p.top('opsada'), 1);
    p.win('opsada', 1, ['x']);
    assert.equal(p.top('opsada'), 2);
  }
});
