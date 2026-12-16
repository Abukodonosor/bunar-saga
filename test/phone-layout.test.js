// Jednostavan raspored telefona: luk magija oko desnog palca i centri nepokretnih palica se ne preklapaju ni na
// jednoj velicini ekrana (uspravno i polozeno), ni za leve ruke, ni sa najvecom palicom.
import test from 'node:test';
import assert from 'node:assert/strict';
import { abilityArc, stickAnchors, inventoryGrid, topBarH, komboBtn, zoomBox } from '../public/phone/layout.js';
import { radiusFor } from '../public/engine/input/sticks.js';
import { STICK_SIZES } from '../public/phone/prefs.js';

const SCREENS = [
  [844, 390],
  [390, 844],
  [667, 375],
  [375, 667],
  [915, 412],
  [412, 915],
  [1024, 600],
  [360, 640],
  [740, 360],
  [360, 780],
];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('luk magija: cetiri dugmeta u uglu, ultimate najveci, sve na ekranu i bez preklapanja', () => {
  for (const [w, h] of SCREENS)
    for (const swap of [false, true])
      for (const big of [false, true]) {
        const { btns } = abilityArc(w, h, { swap, big });
        assert.equal(btns.length, 4);
        assert.ok(btns[3].r > btns[0].r, 'ultimate je veci');
        assert.ok(
          btns.every(b => b.r >= 25),
          'magije su veliki cilj za palac',
        );
        for (const b of btns) {
          assert.ok(b.x - b.r >= 0 && b.x + b.r <= w && b.y + b.r <= h, `${w}x${h} na ekranu`);
          assert.ok(b.y - b.r > topBarH(w, h), `${w}x${h} ispod trake`);
        }
        for (let i = 0; i < 4; i++)
          for (let j = i + 1; j < 4; j++)
            assert.ok(dist([btns[i].x, btns[i].y], [btns[j].x, btns[j].y]) >= btns[i].r + btns[j].r, 'bez preklapanja');
        // desnjak: luk desno; levak: levo
        const cx = btns[3].x;
        assert.ok(swap ? cx < w / 2 : cx > w / 2);
      }
});

test('nepokretne palice: nisan ne dira magije ni hodanje, obe na ekranu ispod trake', () => {
  for (const [w, h] of SCREENS)
    for (const size of Object.values(STICK_SIZES))
      for (const swap of [false, true])
        for (const big of [false, true]) {
          const R = Math.round(radiusFor(w, h) * size);
          const a = stickAnchors(w, h, R, { swap, big });
          const { btns } = abilityArc(w, h, { swap, big });
          const tag = `${w}x${h} R${R} swap=${swap} big=${big}`;
          for (const p of [a.left, a.right]) {
            assert.ok(p[0] - R >= 0 && p[0] + R <= w, `${tag} vodoravno`);
            assert.ok(p[1] - R >= topBarH(w, h) && p[1] + R <= h, `${tag} uspravno`);
          }
          for (const b of btns) assert.ok(dist(a.right, [b.x, b.y]) >= R + b.r, `${tag} nisan preko magije`);
          assert.ok(dist(a.left, a.right) >= 2 * R, `${tag} palice se preklapaju`);
          // hodanje je na strani suprotnoj od luka
          assert.ok(swap ? a.left[0] > w / 2 : a.left[0] < w / 2, tag);
        }
});

test('torba: 6 mesta tik iznad magija, dovoljno velika, ne dira magije, obe palice ni gornju traku', () => {
  for (const [w, h] of SCREENS)
    for (const swap of [false, true])
      for (const big of [false, true]) {
        const tag = `${w}x${h} swap=${swap} big=${big}`;
        const g = inventoryGrid(w, h, { swap, big }),
          arc = abilityArc(w, h, { swap, big });
        assert.equal(g.slots.length, 6);
        for (const q of g.slots) {
          assert.ok(q.s >= 36, `${tag} mesto ${q.s}px`);
          assert.ok(q.x >= 0 && q.x + q.s <= w, `${tag} na ekranu`);
          assert.ok(q.y >= topBarH(w, h) && q.y + q.s <= arc.top, `${tag} izmedju trake i magija`);
        }
        assert.ok(arc.top - (g.top + (h > w ? 1 : 2) * g.slots[0].s) < 20, `${tag} tik iznad magija`);
        for (const size of Object.values(STICK_SIZES)) {
          const R = Math.round(radiusFor(w, h) * size),
            a = stickAnchors(w, h, R, { swap, big });
          for (const [name, [x, y]] of Object.entries(a))
            for (const q of g.slots) {
              const dx = Math.max(q.x - x, 0, x - q.x - q.s),
                dy = Math.max(q.y - y, 0, y - q.y - q.s);
              assert.ok(Math.hypot(dx, dy) >= R, `${tag} R${R} torba preko palice ${name}`);
            }
        }
      }
});

test('kontekstno dugme (kombo): uz desni palac, ne dira magije, torbu, palice, traku ni dugmad zuma', () => {
  const near = (b, q) => {
    const nx = Math.max(q.x, Math.min(b.x, q.x + q.w)),
      ny = Math.max(q.y, Math.min(b.y, q.y + q.h));
    return Math.hypot(b.x - nx, b.y - ny) < b.r;
  };
  for (const [w, h] of SCREENS)
    for (const swap of [false, true])
      for (const big of [false, true]) {
        const tag = `${w}x${h} swap=${swap} big=${big}`;
        const b = komboBtn(w, h, { swap, big }),
          arc = abilityArc(w, h, { swap, big }),
          bag = inventoryGrid(w, h, { swap, big });
        assert.ok(b.r >= 25, `${tag} dovoljno veliko za palac (${b.r})`);
        assert.ok(b.x - b.r >= 0 && b.x + b.r <= w && b.y + b.r <= h, `${tag} na ekranu`);
        assert.ok(b.y - b.r > topBarH(w, h), `${tag} ispod trake`);
        assert.ok(swap ? b.x <= w / 2 : b.x >= w / 2, `${tag} na strani desnog palca`);
        for (const m of arc.btns) assert.ok(dist([b.x, b.y], [m.x, m.y]) >= b.r + m.r, `${tag} preko magije`);
        for (const q of bag.slots) assert.ok(!near(b, { x: q.x, y: q.y, w: q.s, h: q.s }), `${tag} preko torbe`);
        assert.ok(!near(b, zoomBox(w, h, { swap })), `${tag} preko dugmadi zuma`);
        for (const size of Object.values(STICK_SIZES)) {
          const R = Math.round(radiusFor(w, h) * size);
          const a = stickAnchors(w, h, R, { swap, big });
          for (const p of [a.left, a.right]) assert.ok(dist([b.x, b.y], p) >= b.r + R, `${tag} R${R} preko palice`);
        }
      }
  // polozeno 844x390: blizu luka magija (desni palac), ne na sredini ekrana
  const b = komboBtn(844, 390),
    ult = abilityArc(844, 390).btns[3];
  assert.ok(dist([b.x, b.y], [ult.x, ult.y]) < 200, JSON.stringify(b));
});
