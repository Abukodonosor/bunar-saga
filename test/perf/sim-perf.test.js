// Performanse: 400 neprijatelja + 8 junaka (svi bacaju magije), prosecno vreme koraka. Granica je izdasna;
// prava mera je broj koji se ispise.
import test from 'node:test';
import assert from 'node:assert/strict';
import { step } from '../../public/engine/sim/siege.js';
import { takeEvents } from '../../public/engine/sim/siege.js';
import { makeSiege, spawn } from '../helpers/world.js';
import { createBots, botsThink } from '../helpers/bot.js';

test('perf: 400 neprijatelja + 8 junaka, prosecan korak < 8 ms', () => {
  const s = makeSiege({
    heroes: ['marko', 'perun', 'vesna', 'tesla', 'biberce', 'mravojed', 'marko', 'perun'],
    seed: 9,
  });
  s.dir.waveT = 1e9;
  for (const st of s.structures) st.hp = st.maxHp = 1e9; // faza traje
  s.well.hp = s.well.maxHp = 1e9;
  const kinds = ['drekavac', 'vukodlak', 'bauk', 'psoglav', 'ala', 'rusalka', 'vampir', 'todorac'];
  const fill = () => {
    let alive = s.enemies.filter(e => !e.dead).length;
    for (let k = 0; alive < 400; k++, alive++) {
      const L = s.dir.lanes[k % s.dir.lanes.length].lane;
      const e = spawn(s, kinds[k % kinds.length], L.spawn.x + ((k * 7) % 5) - 2, L.spawn.z + ((k * 3) % 5) - 2);
      e.hp = e.maxHp = e.maxHp * 50; // zive dugo, da ih bude 400 sve vreme
    }
  };
  const bots = createBots(s, Object.keys(s.players));
  fill();
  for (let i = 0; i < 60; i++) step(s); // zagrevanje
  const N = 600;
  let total = 0,
    worst = 0,
    count = 0;
  for (let i = 0; i < N; i++) {
    if (i % 6 === 0) botsThink(s, bots);
    if (i % 30 === 0) fill();
    const t0 = performance.now();
    step(s);
    const dt = performance.now() - t0;
    total += dt;
    worst = Math.max(worst, dt);
    count += s.enemies.filter(e => !e.dead).length;
    takeEvents(s);
  }
  const avg = total / N;
  console.log(
    `perf: prosek ${avg.toFixed(3)} ms/korak, najgori ${worst.toFixed(2)} ms, ` +
      `prosecno ${Math.round(count / N)} neprijatelja, ${s.heroes.length} junaka`,
  );
  assert.ok(count / N >= 380);
  assert.ok(avg < 8, `prosek ${avg} ms`);
});
