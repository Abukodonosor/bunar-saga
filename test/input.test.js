// Unos: prigusivanje `in` poruka, dve palice (multi-touch nizovi), tastatura + mis. Sve cisto, bez DOM-a.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createInputSender, makeIn } from '../public/engine/input/sender.js';
import { createSticks, radiusFor } from '../public/engine/input/sticks.js';
import { createDesktop } from '../public/engine/input/desktop.js';
import { parsePhoneMsg } from '../public/engine/net/protocol.js';

const collect = () => {
  const out = [];
  return { out, send: m => out.push(m) };
};

test('makeIn: kvantizuje i izostavlja nisan kad ga nema', () => {
  assert.deepEqual(makeIn({ mx: 0.33, my: 0 }), { mx: 0.35, my: 0 });
  assert.deepEqual(makeIn({ mx: 0, my: 0, ax: 0.6, ay: 0.8 }), { mx: 0, my: 0, ax: 0.6, ay: 0.8 });
  assert.deepEqual(makeIn(null), { mx: 0, my: 0 });
});

test('sender: samo pri promeni, najvise 20/s, zadrzano se salje u flush, seq raste', () => {
  const c = collect();
  const s = createInputSender({ send: c.send });
  assert.equal(s.update({ mx: 0.5, my: 0 }, 0), null);
  assert.equal(c.out.length, 1);
  assert.equal(s.update({ mx: 0.51, my: 0 }, 5), null, 'ista kvantizovana vrednost: nista');
  assert.equal(c.out.length, 1);
  assert.equal(s.update({ mx: 0.8, my: 0 }, 10), 50, 'prebrzo: zadrzi do 50 ms');
  assert.equal(s.update({ mx: 0.9, my: 0 }, 20), 50, 'novije zadrzano zamenjuje starije');
  assert.equal(c.out.length, 1);
  assert.equal(s.flush(30), 50);
  assert.equal(s.flush(50), null);
  assert.equal(c.out.length, 2);
  assert.deepEqual(c.out[1], { k: 'in', mx: 0.9, my: 0, seq: 2 });
  // vracanje na poslato pre isteka pauze ponistava zadrzano
  s.update({ mx: 0.1, my: 0 }, 60);
  s.update({ mx: 0.9, my: 0 }, 70);
  assert.equal(s.flush(200), null);
  assert.equal(c.out.length, 2);
  // 1 s neprekidnog mrdanja = najvise ~20 poruka
  for (let t = 1000; t < 2000; t += 4) {
    s.update({ mx: Math.sin(t / 30), my: Math.cos(t / 30) }, t);
    s.flush(t);
  }
  const inSecond = c.out.length - 2;
  assert.ok(inSecond <= 21 && inSecond >= 15, `${inSecond} poruka`);
  assert.ok(
    c.out.every(m => parsePhoneMsg(m) !== null),
    'sve poruke prolaze parser',
  );
  const seqs = c.out.map(m => m.seq);
  assert.deepEqual(
    seqs,
    seqs.map((_, i) => i + 1),
  );
  s.resend(3000);
  assert.equal(c.out.at(-1).seq, seqs.length + 1);
});

test('palice: leva i desna istovremeno, nezavisni pointerId-jevi', () => {
  const st = createSticks({ width: 800, height: 400, radius: 50, dead: 0.2 });
  assert.equal(st.down(1, 100, 300), 'left');
  assert.equal(st.down(2, 600, 300), 'right');
  assert.equal(st.down(3, 120, 200), null, 'treci prst na levoj polovini se ignorise');
  st.move(1, 150, 300); // puno desno
  st.move(2, 600, 260); // nisan gore
  let o = st.output();
  assert.equal(o.mx, 1);
  assert.equal(o.my, 0);
  assert.deepEqual([o.ax, o.ay], [0, -1]);
  // pusti levu: desna i dalje nisani
  st.up(1);
  o = st.output();
  assert.deepEqual([o.mx, o.my], [0, 0]);
  assert.deepEqual([o.ax, o.ay], [0, -1]);
  // pusti desnu: nisan nestaje (auto napad)
  st.up(2);
  o = st.output();
  assert.equal(o.ax, undefined);
  assert.equal('ax' in o, false);
  // oslobodjena polovina prima novi prst
  assert.equal(st.down(3, 120, 200), 'left');
});

test('palice: mrtva zona, glatko do 1, centar klizi za palcem', () => {
  const st = createSticks({ width: 800, height: 400, radius: 50, dead: 0.2 });
  st.down(1, 100, 200);
  st.move(1, 108, 200); // 0,16 < mrtva zona
  assert.deepEqual(st.output(), { mx: 0, my: 0 });
  st.move(1, 125, 200); // 0,5 -> (0,5-0,2)/0,8 = 0,375
  assert.ok(Math.abs(st.output().mx - 0.375) < 1e-9);
  st.move(1, 300, 200); // daleko: centar klizi na 250
  assert.equal(st.output().mx, 1);
  assert.deepEqual(st.snapshot().left, { on: true, ox: 250, oy: 200, kx: 300, ky: 200, aim: false });
  st.move(1, 230, 200); // malo nazad: odmah ide levo (ne mora prvo da se vrati do starog centra)
  assert.ok(st.output().mx < 0);
});

test('desna palica: sletanje bez pomeraja = nema nisana; mrtva zona zadrzava poslednji smer', () => {
  const st = createSticks({ width: 800, height: 400, radius: 50, dead: 0.2 });
  st.down(9, 700, 200);
  assert.equal(st.output().ax, undefined, 'tek spusten palac jos ne nisani');
  assert.equal(st.aim(), null);
  st.move(9, 700, 250);
  assert.deepEqual(st.aim(), { ax: 0, ay: 1 });
  st.move(9, 700, 202); // nazad u centar: smer ostaje
  assert.deepEqual([st.output().ax, st.output().ay], [0, 1]);
  st.cancelAll();
  assert.deepEqual(st.output(), { mx: 0, my: 0 });
});

test('palice + sender: niz dodira daje ispravne poruke', () => {
  const c = collect();
  const s = createInputSender({ send: c.send });
  const st = createSticks({ width: 844, height: 390, radius: 58 });
  let t = 0;
  const step = () => (s.update(st.output(), (t += 60)), s.flush(t));
  st.down(11, 150, 300);
  step();
  st.down(12, 650, 300);
  step();
  assert.equal(c.out.length, 0, 'samo spusteni prsti: nema promene');
  st.move(11, 150, 240);
  step();
  st.move(12, 700, 300);
  step();
  st.up(12);
  step();
  st.up(11);
  step();
  assert.deepEqual(
    c.out.map(({ k: _k, seq: _seq, ...m }) => m),
    [
      { mx: 0, my: -1 },
      { mx: 0, my: -1, ax: 1, ay: 0 },
      { mx: 0, my: -1 },
      { mx: 0, my: 0 },
    ],
  );
});

test('radiusFor: palac staje i na malom i na velikom ekranu', () => {
  assert.equal(radiusFor(844, 390), 59);
  assert.equal(radiusFor(200, 200), 40);
  assert.equal(radiusFor(3000, 2000), 80);
});

function desk(over = {}) {
  const c = collect();
  const panels = [];
  const d = createDesktop({
    send: c.send,
    heroScreen: () => ({ x: 400, y: 300 }),
    pick: (x, y) => (x > 600 && y < 100 ? 77 : null),
    canUse: i => i === 4 || i === 5,
    onPanel: p => panels.push(p),
    ...over,
  });
  return { d, out: c.out, panels };
}

test('racunar: WASD sa normalizovanom dijagonalom, pustanje tastera', () => {
  const { d, out } = desk();
  d.keyDown('KeyW', 0);
  d.keyDown('KeyD', 100);
  assert.deepEqual(out.at(-1), { k: 'in', mx: 0.7, my: -0.7, seq: 2 });
  d.keyUp('KeyW', 200);
  assert.deepEqual(out.at(-1), { k: 'in', mx: 1, my: 0, seq: 3 });
  d.keyDown('KeyA', 300); // levo + desno = nula
  assert.deepEqual(out.at(-1), { k: 'in', mx: 0, my: 0, seq: 4 });
  d.blur(400);
  d.keyDown('ArrowDown', 500);
  assert.deepEqual(out.at(-1), { k: 'in', mx: 0, my: 1, seq: 5 });
});

test('racunar: nisan misem drzanjem desnog tastera (hold) ili stalno (always)', () => {
  const { d, out } = desk();
  d.mouseMove(500, 300, 0);
  assert.equal(out.length, 0, 'hold: samo pomeranje misa ne nisani');
  d.mouseDown(2, 500, 300, 100);
  assert.deepEqual(out.at(-1), { k: 'in', mx: 0, my: 0, ax: 1, ay: 0, seq: 1 });
  d.mouseUp(2, 200);
  assert.deepEqual(out.at(-1), { k: 'in', mx: 0, my: 0, seq: 2 });
  const a = desk({ aimMode: 'always' });
  a.d.mouseMove(400, 200, 0);
  assert.deepEqual(a.out.at(-1), { k: 'in', mx: 0, my: 0, ax: 0, ay: -1, seq: 1 });
  a.d.mouseMove(405, 295, 100); // preblizu junaku: auto napad
  assert.equal('ax' in a.out.at(-1), false);
  a.d.mouseMove(500, 300, 200);
  a.d.mouseLeave(300);
  assert.equal('ax' in a.out.at(-1), false);
});

test('racunar: magije, meta klikom, napitak, paneli, Esc', () => {
  const { d, out, panels } = desk();
  d.mouseMove(400, 500, 0);
  d.keyDown('Digit1', 10);
  assert.deepEqual(out.at(-1), { k: 'cast', slot: 0, ax: 0, ay: 1 }, 'magija ide ka misu');
  d.keyDown('Digit1', 20); // drzanje (autorepeat) ne baca ponovo
  assert.equal(out.filter(m => m.k === 'cast').length, 1);
  d.keyUp('Digit1', 30);
  d.keyDown('Digit4', 40);
  assert.equal(out.at(-1).slot, 3, '4 = ultimate');
  d.mouseDown(0, 700, 50, 50);
  assert.deepEqual(out.at(-1), { k: 'target', id: 77 });
  const n = out.length;
  d.mouseDown(0, 10, 10, 60); // prazno: nista
  assert.equal(out.length, n);
  d.keyDown('KeyB', 70);
  assert.deepEqual(out.at(-1), { k: 'item', slot: 4, act: 'use' }, 'B = peto mesto torbe');
  d.keyDown('KeyN', 71);
  assert.deepEqual(out.at(-1), { k: 'item', slot: 5, act: 'use' }, 'N = sesto mesto torbe');
  d.keyDown('KeyR', 72);
  assert.deepEqual(out.at(-1), { k: 'recall' }, 'R = povratak');
  assert.equal(d.keyDown('Tab', 80).handled, true);
  d.keyDown('KeyI', 90);
  d.keyDown('Escape', 100);
  assert.deepEqual(out.at(-1), { k: 'target', id: null });
  assert.deepEqual(panels, ['shop', 'inv', null]);
  assert.equal(d.keyDown('Space', 110).handled, true, 'Space = kontekstno dugme (parry, izmicanje, zavrsni)');
  assert.deepEqual(out.at(-1), { k: 'guard' });
  assert.equal(d.keyDown('Space', 111).handled, true, 'drzan Space ne salje ponovo');
  assert.deepEqual(out.at(-1), { k: 'guard' });
  assert.equal(out.filter(m => m.k === 'guard').length, 1);
  assert.ok(
    out.every(m => parsePhoneMsg(m, { bounds: { w: 96, h: 96 } }) !== null),
    'sve kao telefon',
  );
});

test('racunar: mesto bez upotrebljivog predmeta ne salje nista', () => {
  const { d, out } = desk({ canUse: () => false });
  d.keyDown('KeyB', 0);
  assert.equal(out.length, 0);
});
