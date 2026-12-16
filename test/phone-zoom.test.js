// Zum igre u prikazu B (phone/zoom.js): granice, korak, pamcenje; dva prsta zumiraju samo van palica, magija, torbe i
// mini-mape; snimci domacina pokrivaju ceo vidljivi deo na svakom zumu i staju u propusni opseg sobe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPinch, pinchZone, zoomLimits, clampZoom, stepZoom, viewScale, PINCH_MS } from '../public/phone/zoom.js';
import { abilityArc, stickAnchors, inventoryGrid } from '../public/phone/layout.js';
import { radiusFor as stickRadius } from '../public/engine/input/sticks.js';
import { STICK_SIZES, loadZoom, saveZoom } from '../public/phone/prefs.js';
import { BUDGET, HZ, ZOOM_MAX, ZOOM_MIN, VIEW_DEFAULT, radiusFor, budgetFor } from '../public/engine/net/snapshot.js';
import { parsePhoneMsg } from '../public/engine/net/protocol.js';
import { createSnapshotter } from '../public/siege/snapshots.js';
import { createCamera, updateCamera, pickGround } from '../public/engine/render/camera.js';

const PHONES = [
  [844, 390],
  [667, 375],
  [740, 360],
  [915, 412],
];

test('podrazumevano je dalje nego nekad (19 polja), u kulama jos dalje; opseg ide pretezno ka odaljavanju', () => {
  const siege = zoomLimits(false);
  assert.ok(viewScale(1) >= 1.25 && viewScale(1) <= 1.35, 'opsada: 25-35% siri vidik');
  assert.ok(viewScale(1, true) > viewScale(1) * 1.15, 'kule: jos dalje, da se vidi lavirint');
  assert.equal(viewScale(1), VIEW_DEFAULT, 'domacin bez poruke pokriva podrazumevani pogled');
  assert.equal(siege.max, 2.2);
  assert.ok(siege.max - 1 > 2 * (1 - siege.min), 'odaljavanje ima vise mesta od priblizavanja');
  const nearest = viewScale(siege.min);
  assert.ok(nearest < 1 && nearest > 0.85, `najblize je samo malo blize od nekadasnjeg pogleda: ${nearest}`);
  for (const td of [false, true])
    for (const z of [siege.min, siege.max]) {
      const w = Math.round(viewScale(z, td) * 10) / 10;
      assert.ok(w >= ZOOM_MIN && w <= ZOOM_MAX, `domacin prihvata sirinu ${w}`);
    }
});

test('granice: korak staje na granici i lepi se za 1', () => {
  const siege = zoomLimits(false);
  let z = 1;
  for (let i = 0; i < 20; i++) z = stepZoom(z, 1, siege);
  assert.equal(z, siege.max);
  for (let i = 0; i < 30; i++) z = stepZoom(z, -1, siege);
  assert.equal(z, siege.min);
  assert.equal(stepZoom(1.1, -1, siege), 1, 'prelaz preko 1 staje na 1');
  assert.equal(clampZoom(NaN, siege), 1);
  assert.equal(clampZoom(2.6, siege), siege.max, 'zapis van opsega se samo ogranici');
});

test('pamti se po uredjaju; los zapis je 1', () => {
  const m = new Map(),
    store = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  assert.equal(loadZoom(store), 1);
  saveZoom(1.4567, store);
  assert.equal(loadZoom(store), 1.46);
  for (const bad of ['abc', '-3', '1e9', '']) (m.set('tda.zoom', bad), assert.equal(loadZoom(store), 1, bad));
});

test('zona za dva prsta ne dodiruje magije, torbu, mini-mapu ni nepokretne palice', () => {
  for (const [w, h] of PHONES)
    for (const swap of [false, true]) {
      const z = pinchZone(w, h, { swap }),
        hits = (x, y, r) => x + r > z.x0 && x - r < z.x1 && y + r > z.y0 && y - r < z.y1;
      const at = `${w}x${h}${swap ? ' levak' : ''}`;
      assert.ok(z.x1 - z.x0 > 180 && z.y1 - z.y0 > 110, `${at}: ima mesta za dva prsta`);
      for (const b of abilityArc(w, h, { swap }).btns) assert.ok(!hits(b.x, b.y, b.r), `${at}: magija`);
      for (const s of inventoryGrid(w, h, { swap }).slots)
        assert.ok(!hits(s.x + s.s / 2, s.y + s.s / 2, s.s / 2), `${at}: torba`);
      const R = stickRadius(w, h) * STICK_SIZES.m,
        a = stickAnchors(w, h, R, { swap });
      for (const k of ['left', 'right']) assert.ok(!hits(a[k][0], a[k][1], 12), `${at}: centar palice ${k}`);
      assert.ok(z.y1 <= h * 0.56, `${at}: donja polovina pripada palcevima`);
    }
});

const rig = () => {
  const s = { z: 1 };
  const p = createPinch({
    zone: () => pinchZone(844, 390),
    get: () => s.z,
    set: v => (s.z = v),
    limits: () => zoomLimits(false),
  });
  return { s, p };
};

test('dva prsta u slobodnom delu: sire se = blize, skupljaju = dalje; pustanje zavrsava zum', () => {
  const { s, p } = rig();
  assert.equal(p.down(1, 300, 150, 0), null, 'jedan prst nije zum');
  assert.deepEqual(p.down(2, 500, 150, 100), { drop: 1 }, 'prvi prst pusta palicu');
  assert.ok(p.move(2, 600, 150));
  assert.ok(Math.abs(s.z - 200 / 300) < 0.05 || s.z === ZOOM_MIN, `${s.z}`);
  p.move(2, 420, 150);
  assert.ok(s.z > 1.6, `${s.z}`);
  p.move(2, 310, 150);
  assert.equal(s.z, zoomLimits(false).max, 'granica');
  assert.deepEqual(p.down(3, 400, 150, 200), { drop: null }, 'treci prst ne radi nista');
  assert.ok(p.up(1) && !p.active);
  assert.equal(p.move(2, 700, 150), false, 'posle pustanja prst vise ne zumira');
});

test('palcevi na palicama nikad ne zumiraju', () => {
  const { s, p } = rig();
  // dva palca dole, kao u borbi
  assert.equal(p.down(1, 110, 300, 0), null);
  assert.equal(p.down(2, 560, 310, 30), null);
  assert.equal(p.move(1, 60, 250), false);
  // palac na palici i jedan prst u zoni
  assert.equal(p.down(3, 400, 120, 60), null);
  assert.ok(!p.active && s.z === 1);
  // prst koji je vec povukao palicu iz zone, pa drugi prst
  const q = rig();
  q.p.down(1, 300, 150, 0);
  q.p.move(1, 340, 150);
  assert.equal(q.p.down(2, 500, 150, 100), null, 'prvi se pomerio: to je hodanje');
  // drugi prst kasni
  const k = rig();
  k.p.down(1, 300, 150, 0);
  assert.equal(k.p.down(2, 500, 150, PINCH_MS + 1), null);
  assert.equal(k.s.z, 1);
});

test('snimci pokrivaju sve sto se vidi, na svakom zumu i odnosu ekrana', () => {
  for (const td of [false, true])
    for (const [w, h] of PHONES)
      for (let u = zoomLimits(td).min; u <= zoomLimits(td).max + 1e-9; u += 0.05) {
        const z = viewScale(u, td);
        const cam = createCamera({ minView: [19 * z, 9 * z], maxView: [19 * z, 9 * z], margin: 1 });
        updateCamera(cam, { points: [{ x: 100, z: 100 }], aspect: w / h, dt: 1 });
        const far = Math.max(
          ...[
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ].map(([x, y]) => {
            const g = pickGround(cam, x, y, () => 0);
            return Math.hypot(g.x - 100, g.z - 100);
          }),
        );
        assert.ok(radiusFor(Math.round(z * 10) / 10) >= far, `${w}x${h} zum ${z.toFixed(1)}: ${far.toFixed(1)} polja`);
      }
  assert.ok(radiusFor(undefined) === radiusFor(VIEW_DEFAULT), 'bez poruke: podrazumevani pogled');
  assert.ok(budgetFor(VIEW_DEFAULT) <= BUDGET * 1.1, 'podrazumevani pogled skoro ne kosta vise');
  assert.ok(8 * HZ * budgetFor(ZOOM_MAX) + 8 * 10 * 4000 < 1.5e6, 'osam telefona na najdaljem zumu staje u opseg sobe');
});

test('poruka i domacin: zum u granicama siri snimak, los se odbija', () => {
  assert.deepEqual(parsePhoneMsg({ k: 'zoom', v: 1.94, x: 1 }), { k: 'zoom', v: 1.9 });
  for (const v of [0.1, 9, '2', null, NaN]) assert.equal(parsePhoneMsg({ k: 'zoom', v }), null, `${v}`);
  const me = {
    id: 1,
    pid: 'p0',
    model: 'marko',
    x: 50,
    z: 50,
    hp: 1,
    maxHp: 1,
    area: 'main',
    anim: 'idle',
    color: '#fff',
  };
  const enemies = Array.from({ length: 30 }, (_, i) => ({
    id: 10 + i,
    kind: 'bauk',
    side: 1,
    x: 50 + i * 1.5,
    z: 50,
    hp: 5,
    maxHp: 5,
    anim: 'walk',
    area: 'main',
  }));
  const s = { t: 1, area: 'main', map: { id: 'm' }, heroes: [me], players: { p0: me }, enemies };
  const sn = createSnapshotter();
  const count = (t, z) => sn.forPlayer(s, 'p0', t, z).e.length;
  const near = count(1000);
  assert.equal(count(2000, VIEW_DEFAULT), near);
  assert.ok(count(3000, ZOOM_MAX) > near * 1.5, 'dalje = vise');
});
