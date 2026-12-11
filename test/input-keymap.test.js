// Mapa tastera racunara (cist deo desktop.js): igrac (WASD, Z X C V, B N M, Tab, I), gledalac (WASD kamera,
// Tab/1-8 pracenje, Space auto, +/- zum) i tasteri partije (P, zarez/tacka, T, O) se ne preklapaju unutar
// istog konteksta; gledalac ne salje nista simulaciji.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KEYS,
  WATCH,
  GAME_KEYS,
  CAST_LABELS,
  QUICK_LABELS,
  createDesktop,
  createWatch,
  cycleFollow,
  stepSpeed,
  edgePan,
  gameKey,
  SPEEDS,
} from '../public/engine/input/desktop.js';

const playerCodes = () => [
  ...Object.keys(KEYS.MOVE),
  ...Object.keys(KEYS.CAST),
  ...Object.keys(KEYS.QUICK),
  ...Object.keys(KEYS.PANEL),
  KEYS.RECALL,
  KEYS.UNLOCK,
  'F2', // Auto (main.js)
  'Digit7',
  'Digit8',
  'Digit9', // izbor poboljsanja (ui-host.js)
];
const watchCodes = () => [
  ...Object.keys(WATCH.MOVE),
  ...Object.keys(WATCH.ZOOM),
  ...Object.keys(WATCH.SLOT),
  WATCH.NEXT,
  WATCH.AUTO,
];

test('mapa igraca: Z X C V magije (V ultimate), B N brza mesta, M povratak, Tab radnja, I torba, H gradnja, U talenti', () => {
  assert.deepEqual(
    ['KeyZ', 'KeyX', 'KeyC', 'KeyV'].map(c => KEYS.CAST[c]),
    [0, 1, 2, 3],
  );
  assert.deepEqual(CAST_LABELS, ['Z', 'X', 'C', 'V']);
  assert.deepEqual(QUICK_LABELS, ['B', 'N']);
  assert.deepEqual(KEYS.QUICK, { KeyB: 0, KeyN: 1 });
  assert.equal(KEYS.RECALL, 'KeyM');
  assert.deepEqual(KEYS.PANEL, { Tab: 'shop', KeyI: 'inv', KeyH: 'build', KeyU: 'talents' });
  for (const c of ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Space']) assert.ok(!playerCodes().includes(c), c);
});

test('bez preklapanja: igrac + partija, gledalac + partija', () => {
  const game = Object.keys(GAME_KEYS);
  for (const [name, codes] of [
    ['igrac', playerCodes()],
    ['gledalac', watchCodes()],
  ]) {
    const all = [...codes.filter(c => !(c in KEYS.CAST && c.startsWith('Key') && 'QERF'.includes(c[3]))), ...game];
    // Q E R F su zamena za Z X C V (ista radnja), ostalo mora biti jedinstveno
    const seen = new Set();
    for (const c of all) {
      assert.ok(!seen.has(c), `${name}: ${c} dvaput`);
      seen.add(c);
    }
    for (const c of game) assert.ok(!codes.includes(c), `${name}: ${c} je i taster partije`);
  }
  assert.equal(gameKey('KeyP'), 'pause');
  assert.equal(gameKey('KeyT'), 'toggleHost');
  assert.equal(gameKey('KeyO'), 'mute');
  assert.equal(gameKey('KeyM'), null, 'zvuk vise nije na M');
});

test('desktop koji ne igra (gledalac): tasteri i mis se ne obradjuju i nista se ne salje', () => {
  const out = [];
  let on = false;
  const d = createDesktop({ send: m => out.push(m), active: () => on, heroScreen: () => ({ x: 0, y: 0 }) });
  assert.deepEqual(d.keyDown('KeyW', 0), { handled: false, due: null });
  assert.equal(d.keyDown('KeyZ', 1).handled, false);
  assert.equal(d.mouseDown(0, 5, 5, 2), null);
  assert.equal(d.keyUp('KeyW', 3), null);
  assert.equal(out.length, 0);
  on = true;
  d.keyDown('KeyD', 100);
  assert.deepEqual(out.at(-1), { k: 'in', mx: 1, my: 0, seq: 1 }, 'posle prelaska na igru W nije "zaglavljen"');
});

test('gledalac: WASD slobodna kamera, Tab/Shift+Tab, 1-8 po mestu, Space auto, +/- zum', () => {
  const w = createWatch();
  assert.deepEqual(w.keyDown('KeyW'), { handled: true, act: { k: 'free' } });
  assert.deepEqual(w.keyDown('KeyW'), { handled: true, act: null }, 'drzanje ne ponavlja prelaz');
  w.keyDown('KeyD');
  const [x, y] = w.pan();
  assert.ok(Math.abs(x - Math.SQRT1_2) < 1e-9 && Math.abs(y + Math.SQRT1_2) < 1e-9, 'dijagonala jedinicna');
  w.keyUp('KeyW');
  w.keyUp('KeyD');
  assert.deepEqual(w.pan(), [0, 0]);
  w.keyDown('ArrowLeft');
  w.blur();
  assert.deepEqual(w.pan(), [0, 0], 'gubitak fokusa pusta tastere');
  assert.deepEqual(w.keyDown('Tab').act, { k: 'next', dir: 1 });
  w.keyUp('Tab');
  assert.deepEqual(w.keyDown('Tab', { shift: true }).act, { k: 'next', dir: -1 });
  assert.deepEqual(w.keyDown('Digit3').act, { k: 'slot', i: 2 });
  assert.deepEqual(w.keyDown('Numpad8').act, { k: 'slot', i: 7 });
  assert.equal(w.keyDown('Digit9').handled, false, 'najvise 8 junaka');
  assert.deepEqual(w.keyDown('Space').act, { k: 'auto' });
  assert.deepEqual(w.keyDown('Equal').act, { k: 'zoom', d: -1 });
  assert.deepEqual(w.keyDown('Minus').act, { k: 'zoom', d: 1 });
  assert.equal(w.keyDown('KeyZ').handled, false, 'magije ne postoje za gledaoca');
});

test('pracenje kruzno, brzine 1x/2x/4x, pomeranje ivicom ekrana', () => {
  const ids = ['host', 'p1', 'bot1'];
  assert.equal(cycleFollow(ids, null, 1), 'host');
  assert.equal(cycleFollow(ids, null, -1), 'bot1');
  assert.equal(cycleFollow(ids, 'bot1', 1), 'host');
  assert.equal(cycleFollow(ids, 'host', -1), 'bot1');
  assert.equal(cycleFollow([], 'x', 1), null);
  assert.deepEqual(SPEEDS, [1, 2, 4]);
  assert.equal(stepSpeed(1, 1), 2);
  assert.equal(stepSpeed(2, 1), 4);
  assert.equal(stepSpeed(4, 1), 4);
  assert.equal(stepSpeed(1, -1), 1);
  assert.equal(stepSpeed(3, -1), 1, 'nepoznata brzina = najsporija');
  assert.deepEqual(edgePan(5, 400, 1920, 891), [-1, 0]);
  assert.deepEqual(edgePan(1915, 880, 1920, 891), [1, 1]);
  assert.deepEqual(edgePan(900, 400, 1920, 891), [0, 0]);
  assert.deepEqual(edgePan(-3, 400, 1920, 891), [0, 0], 'mis van prozora ne vuce');
});
