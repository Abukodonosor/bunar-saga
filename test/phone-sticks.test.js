// Podesavanja palica (telefon, oba prikaza): nepokretna / plutajuca, velicina, zamena strana, bez palice za nisan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSticks, defaultAnchors } from '../public/engine/input/sticks.js';
import { loadStickPrefs, saveStickPrefs, STICK_SIZES } from '../public/phone/prefs.js';

const anchors = { left: [100, 300], right: [700, 300] };

test('plutajuca palica: centar je gde palac sleti', () => {
  const st = createSticks({ width: 800, radius: 50 });
  st.down(1, 200, 150);
  assert.deepEqual([st.snapshot().left.ox, st.snapshot().left.oy], [200, 150]);
  st.move(1, 250, 150);
  assert.equal(st.output().mx, 1);
});

test('nepokretna palica: centar je uvek isti, palac van kruga daje pun otklon, centar ne klizi', () => {
  const st = createSticks({ width: 800, radius: 50, mode: 'fixed', anchors });
  assert.equal(st.snapshot().left.idle, true, 'vidi se i kad miruje');
  st.down(1, 130, 300); // dodir desno od centra
  const s = st.snapshot().left;
  assert.deepEqual([s.ox, s.oy], [100, 300]);
  assert.ok(st.output().mx > 0.5, 'vec dodir daje smer');
  st.move(1, 400, 300);
  assert.equal(st.output().mx, 1);
  assert.deepEqual([st.snapshot().left.ox, st.snapshot().left.oy], [100, 300], 'centar ostaje');
  st.up(1);
  // promena usred igre: nazad na plutajucu
  st.setOptions({ mode: 'floating' });
  st.down(2, 300, 200);
  assert.deepEqual([st.snapshot().left.ox, st.snapshot().left.oy], [300, 200]);
});

test('velicina: veci poluprecnik trazi vise pomeraja za isti otklon', () => {
  const st = createSticks({ width: 800, radius: 40, dead: 0 });
  st.down(1, 100, 100);
  st.move(1, 120, 100);
  const small = st.output().mx;
  st.setOptions({ radius: 80 });
  st.move(1, 121, 100);
  st.move(1, 120, 100);
  assert.ok(st.output().mx < small);
  assert.equal(st.radius, 80);
});

test('zamena strana (levoruki): desna polovina hoda, leva nisani', () => {
  const st = createSticks({ width: 800, radius: 50, swap: true });
  assert.equal(st.down(1, 700, 200), 'left', 'desna polovina = hodanje');
  assert.equal(st.down(2, 100, 200), 'right', 'leva polovina = nisan');
  st.move(1, 760, 200);
  st.move(2, 100, 140);
  const o = st.output();
  assert.equal(o.mx, 1);
  assert.deepEqual([o.ax, o.ay], [0, -1]);
  // nepokretne palice prate zamenu
  const a = defaultAnchors(800, 400, 50, true);
  assert.ok(a.left[0] > 400 && a.right[0] < 400);
  // promena usred igre pusta palice (uloge su se zamenile)
  st.setOptions({ swap: false });
  assert.deepEqual(st.output(), { mx: 0, my: 0 });
  assert.equal(st.down(3, 700, 200), 'right');
});

test('bez palice za nisan: nikad ax/ay, ceo ekran je hodanje', () => {
  const st = createSticks({ width: 800, radius: 50, aim: false });
  assert.equal(st.down(1, 700, 200), 'left');
  st.move(1, 700, 140);
  const o = st.output();
  assert.equal(o.ay, undefined);
  assert.equal(o.ax, undefined);
  assert.equal(o.my, -1);
  assert.equal(st.down(2, 100, 200), null, 'drugi prst nema sta da uzme');
  assert.equal(st.aim(), null);
  // iskljucivanje usred nisanjenja pusta desnu palicu
  const st2 = createSticks({ width: 800, radius: 50 });
  st2.down(1, 600, 200);
  st2.move(1, 600, 100);
  assert.ok(st2.output().ay < 0);
  st2.setOptions({ aim: false });
  assert.equal(st2.output().ay, undefined);
  assert.equal(st2.snapshot().right.idle, undefined);
});

test('podesavanja palica: cuvaju se kao JSON, los zapis daje podrazumevano', () => {
  const mem = new Map();
  const store = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  assert.deepEqual(loadStickPrefs(store), { mode: 'floating', size: 'm', swap: false, aim: true });
  saveStickPrefs({ mode: 'fixed', size: 'l', swap: true, aim: false, junk: 1 }, store);
  assert.deepEqual(JSON.parse(mem.get('tda.sticks')), { mode: 'fixed', size: 'l', swap: true, aim: false });
  assert.deepEqual(loadStickPrefs(store), { mode: 'fixed', size: 'l', swap: true, aim: false });
  mem.set('tda.sticks', '{"mode":"x","size":"xxl","swap":"da"}');
  assert.deepEqual(loadStickPrefs(store), { mode: 'floating', size: 'm', swap: false, aim: true });
  mem.set('tda.sticks', 'nije json');
  assert.equal(loadStickPrefs(store).mode, 'floating');
  assert.ok(STICK_SIZES.s < STICK_SIZES.m && STICK_SIZES.m < STICK_SIZES.l);
});
