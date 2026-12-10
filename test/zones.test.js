// Zone, bosovi i moci cuvara.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ZONES, CAMPAIGN } from '../public/logic/zones.js';
import { loadMap } from '../public/logic/maps.js';
import { validateGrid, cellsOf, FREE } from '../public/logic/grid.js';
import { MOB_TYPES, spawnMob, hurt } from '../public/logic/mobs.js';
import { BOSSES } from '../public/logic/bosses.js';
import { POWERS } from '../public/logic/powers.js';
import { CHARS } from '../public/logic/chars.js';
import { createGame, command, tick, takeEvents, cursorInfo } from '../public/logic/game.js';
import { createTower, updateTowers } from '../public/logic/towers.js';

test('zone: ispravne mape (2-4 kapije, bar pola slobodno), poznata cudovista, boss u poslednjem talasu', () => {
  for (const z of Object.values(ZONES)) {
    const g = loadMap(z.map).grid;
    assert.deepEqual(validateGrid(g), [], z.id);
    const gates = cellsOf(g, 4).length;
    assert.ok(gates >= 2 && gates <= 4, `${z.id}: ${gates} kapija`);
    assert.ok(cellsOf(g, FREE).length / (g.w * g.h) >= 0.5, `${z.id}: premalo mesta za gradnju`);
    for (const w of z.waves) for (const grp of w) assert.ok(MOB_TYPES[grp.type], `${z.id}: ${grp.type}`);
    if (z.boss) {
      assert.ok(MOB_TYPES[z.boss].boss && BOSSES[z.boss]);
      assert.ok(
        z.waves.at(-1).some(grp => grp.type === z.boss),
        `${z.id}: boss u poslednjem talasu`,
      );
      assert.ok(
        z.waves.slice(0, -1).every(w => w.every(grp => !MOB_TYPES[grp.type].boss)),
        'boss samo na kraju',
      );
    }
  }
  assert.deepEqual(CAMPAIGN, ['mocvara', 'suma', 'planina']);
  assert.throws(() => createGame({ zone: 'mesec' }), /Nepoznata zona/);
});

// Partija u zoni sa bosom odmah na terenu (preskacemo do poslednjeg talasa).
const bossGame = zone => {
  const s = createGame({ zone, players: [{ id: 'a' }] });
  s.wave = s.waves - 1;
  command(s, 'a', { k: 'go' });
  for (let k = 0; k < 10 && !s.mobs.some(m => m.boss); k++) tick(s, 1 / 60);
  return { s, boss: s.mobs.find(m => m.boss) };
};

test('boss izlazi u poslednjem talasu i javlja se dogadjajem', () => {
  const { s, boss } = bossGame('mocvara');
  assert.equal(boss.type, 'queen');
  assert.ok(takeEvents(s).some(e => e.e === 'boss' && e.type === 'queen'));
});

test('Kraljica radja blatnjake na svom polju', () => {
  const { s, boss } = bossGame('mocvara');
  s.mobs = [boss];
  s.queue = [];
  for (let k = 0; k < (BOSSES.queen.first + 0.1) * 60; k++) tick(s, 1 / 60);
  const minions = s.mobs.filter(m => m.type === 'mud');
  assert.equal(minions.length, BOSSES.queen.spawn);
  assert.ok(takeEvents(s).some(e => e.e === 'bossSkill' && e.boss === 'queen'));
});

test('Stari Panj ukorenjuje kule u dometu: ne pucaju dok traje', () => {
  const { s, boss } = bossGame('suma');
  s.mobs = [boss];
  s.queue = [];
  boss.hp = 1e9;
  boss.maxHp = 1e9;
  const near = createTower('sling', Math.floor(boss.x), Math.floor(boss.z) + 1, 900);
  s.towers.push(near);
  boss.skillAt = s.time; // odmah
  tick(s, 1 / 60);
  assert.ok(near.rootedUntil > s.time);
  near.cd = 0;
  const shots = s.shots.length;
  updateTowers(s, 1 / 60);
  assert.equal(s.shots.length, shots, 'ukorenjena kula ne puca');
});

test('Gromoorao pod olujom ne prima stetu; posle oluje prima', () => {
  const m = spawnMob({ w: 1, h: 1, cells: new Uint8Array(1) }, 'eagle', 0, { well: { x: 0, z: 0 } });
  m.shieldUntil = 5;
  assert.equal(hurt(m, 50, 4), 0);
  assert.equal(m.hp, m.maxHp);
  assert.equal(hurt(m, 50, 6), 50);
  assert.equal(m.hp, m.maxHp - 50);
});

test('moci: svaka postoji za svakog cuvara i radi; hladjenje', () => {
  for (const c of CHARS) assert.ok(POWERS[c.id], c.id);
  const mk = ch => createGame({ players: [{ id: 'a', ch }] });
  // Lija: zelje
  let s = mk(CHARS.findIndex(c => c.id === 'lija'));
  const w0 = s.wishes;
  assert.equal(command(s, 'a', { k: 'power' }).ok, true);
  assert.equal(s.wishes, w0 + POWERS.lija.wishes);
  assert.equal(command(s, 'a', { k: 'power' }).reason, 'cooldown');
  assert.equal(cursorInfo(s, 'a').power.ready, false);
  for (let k = 0; k < POWERS.lija.cd * 60 + 2; k++) tick(s, 1 / 60);
  assert.equal(cursorInfo(s, 'a').power.ready, true);
  // Roda: cistoca, ne preko maksimuma
  s = mk(CHARS.findIndex(c => c.id === 'roda'));
  s.clean = 95;
  command(s, 'a', { k: 'power' });
  assert.equal(s.clean, s.cleanMax);
  // Jeza: steta oko kursora; Meda: zemaljski stoje, letaci ne
  for (const id of ['jez', 'meda']) {
    s = mk(CHARS.findIndex(c => c.id === id));
    const p = s.players.get('a');
    const g = s.grid,
      at = p.y * g.w + p.x;
    const ground = spawnMob(g, 'armor', at, { id: 1, well: s.well }),
      air = spawnMob(g, 'soot', at, { id: 2, well: s.well }),
      far = spawnMob(g, 'armor', 0, { id: 3, well: s.well });
    s.mobs.push(ground, air, far);
    command(s, 'a', { k: 'power' });
    if (id === 'jez') {
      assert.ok(ground.hp < ground.maxHp && air.hp < air.maxHp);
      assert.equal(far.hp, far.maxHp);
    } else {
      assert.ok(ground.stunUntil > s.time);
      assert.equal(air.stunUntil ?? 0, 0);
    }
    assert.ok(takeEvents(s).some(e => e.e === 'power' && e.id === id));
  }
});

// Balans (T26): test-bot (gradi uz stazu i linije letaca, bez moci) pobedjuje svaku zonu sa 1, 2 i 4 igraca,
// a bez kula se gubi. Ako ovo padne posle izmene brojki, igra je postala nepobediva ili trivijalna.
test('balans: svaka zona pobediva za 1, 2 i 4 igraca; bez kula poraz', async () => {
  const { playOut } = await import('./bot.js');
  for (const zone of Object.keys(ZONES)) {
    for (const n of [1, 2, 4]) {
      const players = Array.from({ length: n }, (_, i) => ({ id: i ? `p${i}` : 'a' }));
      const s = playOut(createGame({ zone, players }));
      assert.equal(s.phase, 'won', `${zone}, ${n} igraca: izgubljeno u talasu ${s.wave}`);
    }
    assert.equal(playOut(createGame({ zone, players: [{ id: 'a' }] }), { bot: false }).phase, 'lost', zone);
  }
});

test('rika + ledeni izvor: cudoviste se opet krece posle omamljenosti (regresija)', () => {
  const s = createGame({ players: [{ id: 'a', ch: CHARS.findIndex(c => c.id === 'meda') }] });
  const p = s.players.get('a'),
    g = s.grid;
  const m = spawnMob(g, 'armor', p.y * g.w + p.x, { id: 1, well: s.well });
  m.hp = m.maxHp = 1e9;
  s.mobs.push(m);
  s.towers.push(createTower('frost', p.x + 1, p.y, 99));
  command(s, 'a', { k: 'power' });
  s.phase = 'wave';
  s.queue = [];
  const x0 = m.x,
    z0 = m.z;
  for (let k = 0; k < 60 * 6; k++) tick(s, 1 / 60);
  assert.ok(Math.hypot(m.x - x0, m.z - z0) > 0.5, 'posle 6 s mora da se pomeri');
});
