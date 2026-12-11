// Gledalac: kamera (auto = svi junaci, prati jednog, slobodna sa WASD/prevlacenjem/zumom) i Auto play partija
// (botovi biraju junake i igraju do kraja, premotano bez crtanja, isto kao dugme u lobiju).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDirector } from '../public/siege/camera-director.js';
import { pointsInView } from '../public/engine/render/camera.js';
import { pickBotHeroes, playMatch } from '../public/engine/sim/bot.js';
import { makeSiege, content } from './helpers/world.js';

const map = { size: [96, 96], play: [0, 0, 96, 96], well: { x: 48, z: 48 } };
const hero = (pid, x, z) => ({ id: pid.length, pid, x, z, dead: false, area: 'main' });
const game = heroes => ({ area: 'main', heroes, enemies: [], well: { x: 48, z: 48, hp: 100 } });
const run = (d, s, sec, aspect = 16 / 9) => {
  for (let i = 0; i < sec * 60; i++) d.game(s, 1 / 60, aspect);
};

test('kamera: prati jednog junaka (drugi sme da ispadne iz kadra), Space/auto vraca sve u kadar', () => {
  const d = createDirector({ map, listen: false });
  const s = game([hero('a', 10, 10), hero('bb', 85, 85)]);
  d.setMode('follow', 'bb');
  run(d, s, 4);
  assert.equal(d.mode, 'follow');
  assert.ok(Math.hypot(d.cam.cx - 85, d.cam.cz - 85) < 12, `centar ${d.cam.cx.toFixed(1)},${d.cam.cz.toFixed(1)}`);
  assert.ok(!pointsInView(d.cam, [[10, 10]], 1), 'drugi junak nije u kadru');
  d.setMode('auto');
  run(d, s, 4);
  assert.equal(d.followId, null);
  assert.ok(
    pointsInView(
      d.cam,
      [
        [10, 10],
        [85, 85],
      ],
      0.95,
    ),
  );
  d.setMode('follow', null);
  assert.equal(d.mode, 'auto', 'pracenje bez junaka = auto');
});

test('kamera: slobodna se pomera WASD-om i prevlacenjem, zumira u granicama, ne bezi sa mape', () => {
  const d = createDirector({ map, listen: false });
  const s = game([hero('a', 48, 48)]);
  run(d, s, 2);
  const x0 = d.cam.cx;
  d.pan(1, 0, 1); // desno, 1 s
  assert.equal(d.mode, 'free');
  run(d, s, 3);
  assert.ok(d.cam.cx > x0 + 5, `${x0.toFixed(1)} -> ${d.cam.cx.toFixed(1)}`);
  const w0 = d.cam.viewW;
  d.zoomBy(1);
  run(d, s, 4);
  assert.ok(d.cam.viewW > w0 * 1.3, 'tocak/minus: dalje');
  for (let i = 0; i < 20; i++) d.zoomBy(1);
  run(d, s, 6);
  const wMax = d.cam.viewW;
  d.zoomBy(1);
  run(d, s, 2);
  assert.ok(d.cam.viewW <= wMax + 1e-6, 'zum ima granicu');
  for (let i = 0; i < 20; i++) d.zoomBy(-1); // blize (ceo pogled na mapu se ne pomera, centriran je)
  for (let i = 0; i < 200; i++) d.pan(-1, -1, 1);
  run(d, s, 6);
  assert.ok(d.cam.cx > -20 && d.cam.cz > -20, 'kamera ostaje uz mapu');
  const z0 = d.cam.cz;
  d.drag(0, -200, 1000); // mis povucen nagore: tlo ide gore, kamera dole (+z)
  run(d, s, 3);
  assert.ok(d.cam.cz > z0, 'prevlacenje pomera kameru');
  // junaci ne vuku slobodnu kameru
  s.heroes[0].x = 90;
  const cx = d.cam.cx;
  run(d, s, 2);
  assert.ok(Math.abs(d.cam.cx - cx) < 0.5);
});

test('Auto play: botovi biraju razlicite junake i igraju partiju do kraja (premotano)', () => {
  const ids = content.heroes.filter(h => !h.draft).map(h => h.id);
  let seed = 11;
  const rand = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32;
  const heroes = pickBotHeroes(ids, new Set(), 4, rand);
  assert.equal(new Set(heroes).size, 4);
  const s = makeSiege({ heroes, seed: 7 });
  const r = playMatch(s, { maxMin: 40, recall: true, push: true });
  console.log(`Auto play (${heroes.join(', ')}): ${r.over} posle ${(r.t / 60).toFixed(1)} min`);
  assert.ok(r.over === 'won' || r.over === 'lost', `partija se zavrsila (${r.over})`);
  assert.ok(
    r.timeline.some(x => x.e === 'phase'),
    'faze su se smenjivale',
  );
});
