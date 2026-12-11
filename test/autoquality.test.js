// Automatski kvalitet: spusta nivo kad frejmovi kasne, dize ga tek posle dugog mirnog rada, ne vraca se na nivo
// koji uredjaj dvaput nije izdrzao, i ne meri zagrevanje.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAutoQuality, createFrameStats } from '../public/engine/render/autoquality.js';

const run = (q, ms, sec) => {
  const out = [];
  for (let t = 0; t < sec * 1000; t += ms) {
    const r = q.feed(ms);
    if (r) out.push(r);
  }
  return out;
};

test('auto kvalitet: spori frejmovi spuste high -> medium -> low; brzi ostave high', () => {
  const fast = createAutoQuality({ fps: 60 });
  assert.deepEqual(run(fast, 10, 30), []);
  assert.equal(fast.level, 'high');
  const slow = createAutoQuality({ fps: 60 });
  assert.deepEqual(run(slow, 33, 10), ['medium', 'low']);
  assert.equal(slow.level, 'low');
  assert.deepEqual(run(slow, 33, 10), [], 'ispod low nema');
});

test('auto kvalitet: zagrevanje (ucitavanje) se ne racuna; jedan spor frejm ne menja nivo', () => {
  const q = createAutoQuality({ fps: 60, warmup: 3 });
  assert.deepEqual(run(q, 100, 2.9), [], 'prve 3 s su ucitavanje');
  const r = [];
  for (let k = 0; k < 600; k++) {
    const x = q.feed(k % 100 === 0 ? 80 : 12); // povremen zastoj (npr. nova mreza)
    if (x) r.push(x);
  }
  assert.deepEqual(r, []);
});

test('auto kvalitet: dize nivo tek posle mirnog rada, i ne vraca se na nivo koji je dvaput pao', () => {
  const q = createAutoQuality({ fps: 30, upAfter: 10 });
  assert.deepEqual(run(q, 50, 8), ['medium', 'low']); // 3 s zagrevanje + dva prozora od 2 s
  assert.deepEqual(run(q, 10, 5), [], 'jos nije dovoljno dugo mirno');
  assert.deepEqual(run(q, 10, 8), ['medium']);
  assert.deepEqual(run(q, 50, 3), ['low'], 'medium pao drugi put');
  assert.deepEqual(run(q, 10, 60), [], 'medium se vise ne proba');
});

test('brojac frejmova: fps i percentili', () => {
  const st = createFrameStats(100);
  for (let k = 0; k < 100; k++) st.add(k < 90 ? 10 : 40);
  const g = st.get();
  assert.equal(g.n, 100);
  assert.equal(g.p90, 40);
  assert.ok(g.fps > 70 && g.fps < 80, g.fps);
  st.add(5000); // spavanje taba se ne racuna
  assert.equal(st.get().n, 100);
});
