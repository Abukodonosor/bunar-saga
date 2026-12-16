// Parry, izmicanje i kombo (docs/KOMBO.md, engine/sim/kombo.js): prozor i tolerancija kasnjenja, omama i kontra,
// neranjivost izmicanja, samo najavljeni udarci, hladjenje, brojac (punjenje, opadanje, jace magije), zavrsni udarac
// po vrsti, tezak udarac elitnih, determinizam, protokol i botovi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siegeCommand, siegeInput, viewFor, siegeTick, STEP, takeEvents } from '../public/engine/sim/siege.js';
import { run as runEffect } from '../public/engine/sim/effects.js';
import { addStatus, hasStatus } from '../public/engine/sim/units.js';
import { finisherOf, komboPower, threats } from '../public/engine/sim/kombo.js';
import { realSec } from '../public/engine/sim/tempo.js';
import { parsePhoneMsg, parseView } from '../public/engine/net/protocol.js';
import { route, takesControl } from '../public/siege/route.js';
import { toPhoneView } from '../public/siege/phone-view.js';
import { makeSiege, run, place, dummy, spawn, content } from './helpers/world.js';
import { createBots, botsThink } from './helpers/bot.js';

const K = content.mode('opsada').kombo;
const guard = s => siegeCommand(s, 'p1', { kind: 'guard' });
const evs = (list, e) => list.filter(x => x.e === e);

// Junak na (30, 20) i neprijatelj koji stoji tik uz njega (ne napada sam, da merimo samo najavljen udarac).
// attack: false = ni junak ne udara (brojac se puni samo od parry-ja i izmicanja).
function setup(hero = 'marko', { at = 1.4, attack = false } = {}) {
  const s = makeSiege({ heroes: [hero], quiet: true, kombo: true });
  const h = place(s.players.p1, 30, 20);
  const e = dummy(s, 30 + at, 20);
  h.hp = h.maxHp;
  if (!attack) h.atkT = 1e9;
  run(s, 1 / 30); // hes zna nove jedinice
  takeEvents(s);
  return { s, h, e };
}

// Najavljen udarac neprijatelja e na junaka: krug upozorenja, steta posle t s igre (kao magija bosa).
function strike(s, e, h, { t = 0.8, amount = 200, stun = false } = {}) {
  const fx = [{ type: 'damage', amount }];
  if (stun) fx.push({ type: 'status', status: 'stun', dur: 1 });
  runEffect(
    s,
    {
      caster: e,
      side: 1,
      level: 1,
      power: 1,
      mult: 1,
      rmult: 1,
      tags: [],
      ability: 'test-udar',
      origin: { x: e.x, z: e.z },
      point: { x: h.x, z: h.z },
      dir: { x: -1, z: 0 },
      target: h,
      area: 'main',
    },
    { type: 'delay', t, radius: 1.5, effects: fx },
  );
}

test('podaci: prozor 0,3-0,4 prave s, tolerancija pokriva ~100 ms kasnjenja mreze', () => {
  assert.ok(realSec(K.window) >= 0.3 && realSec(K.window) <= 0.4, `${realSec(K.window)}`);
  assert.ok(realSec(K.late) >= 0.1 && realSec(K.late) <= 0.15, `${realSec(K.late)}`);
  assert.ok(K.cdOk < K.cd);
  assert.equal(content.mode('td').kombo, undefined, 'Odbrana kulama nema kombo');
});

test('ukljuceno samo kad domacin izabere: mod bez kombo podataka (TD) ga nema ni tada', () => {
  assert.notEqual(makeSiege({ heroes: ['marko'], quiet: true, kombo: true }).kombo, null);
  assert.equal(makeSiege({ heroes: ['marko'], quiet: true }).kombo, null, 'podrazumevano iskljuceno');
  const noData = { ...content.mode('opsada'), kombo: undefined };
  assert.equal(makeSiege({ heroes: ['marko'], quiet: true, kombo: true, mode: noData }).kombo, null);
});

test('parry na vreme: udarac blokiran, napadac omamljen, kontra, +3 na brojac, kratko hladjenje', () => {
  const { s, h, e } = setup('marko');
  strike(s, e, h, { stun: true });
  run(s, 0.5); // udarac pada za 0,3 s: u prozoru
  const hp = h.hp;
  assert.deepEqual(guard(s), { ok: true, mode: 'parry' });
  const out = run(s, 0.5);
  assert.equal(h.hp, hp, 'bez stete');
  assert.ok(!hasStatus(h, 'stun'), 'ni omame iz udarca');
  assert.ok(hasStatus(e, 'stun'), 'napadac je omamljen');
  assert.ok(e.hp < e.maxHp, 'kontra');
  const ok = evs(out, 'guard').find(x => x.ok);
  assert.ok(ok && ok.mode === 'parry' && ok.counter > 0 && !ok.late);
  assert.equal(h.kombo.n, K.guardGain);
  assert.ok(h.kombo.cd <= K.cdOk + 1e-9 && h.kombo.cd > 0);
});

test('prozor: prerano pritisnut parry istekne i udarac prolazi; pun hladjenje', () => {
  const { s, h, e } = setup('marko');
  strike(s, e, h, { t: 1.2 });
  assert.equal(guard(s).ok, true); // 1,2 s pre udarca, prozor je 0,45
  assert.equal(h.kombo.cd, K.cd);
  const out = run(s, 1.4);
  assert.ok(h.hp < h.maxHp, 'udarac je prosao');
  assert.ok(!evs(out, 'guard').some(x => x.ok));
  assert.equal(h.kombo.n, 0);
  assert.ok(!hasStatus(e, 'stun'));
});

test('tolerancija kasnjenja: pritisak 0,1 s igre posle udarca vraca stetu; 0,3 s kasnije vise ne', () => {
  for (const [after, back] of [
    [0.1, true],
    [0.3, false],
  ]) {
    const { s, h, e } = setup('marko');
    strike(s, e, h, { t: 0.8 });
    run(s, 0.8 + 1 / 30);
    assert.ok(h.hp < h.maxHp, 'udarac je pao');
    const hit = h.hp;
    run(s, after);
    assert.equal(guard(s).ok, true);
    run(s, 0.1);
    if (back) {
      assert.equal(Math.round(h.hp), Math.round(h.maxHp), `${after}: steta vracena`);
      assert.equal(h.kombo.n, K.guardGain, `${after}: uspeh`);
      assert.ok(hasStatus(e, 'stun'), 'i kasni parry omamljuje');
    } else {
      assert.ok(h.hp <= hit + 1, `${after}: nista se ne vraca`);
      assert.equal(h.kombo.n, 0);
    }
  }
});

test('izmicanje (ranged): skok od udarca, bez stete, uspeh i brojac', () => {
  const { s, h, e } = setup('perun', { at: 5 });
  strike(s, e, h);
  run(s, 0.5);
  const x0 = h.x,
    z0 = h.z;
  siegeInput(s, 'p1', { mx: 0, my: 1 });
  assert.deepEqual(guard(s), { ok: true, mode: 'dodge' });
  assert.ok(Math.hypot(h.x - x0, h.z - z0) > 1.5, 'skok');
  siegeInput(s, 'p1', { mx: 0, my: 0 });
  const out = run(s, 0.5);
  assert.equal(Math.round(h.hp), Math.round(h.maxHp));
  assert.ok(evs(out, 'guard').some(x => x.ok && x.mode === 'dodge'));
  assert.equal(h.kombo.n, K.guardGain);
});

test('izmicanje: kratka neranjivost na najavljen udarac i kad junak ne moze da skoci (vezan)', () => {
  const { s, h, e } = setup('perun', { at: 5 });
  addStatus(s, h, 'root', 3, 0, e);
  strike(s, e, h);
  run(s, 0.6);
  const x0 = h.x;
  assert.equal(guard(s).mode, 'dodge');
  assert.equal(h.x, x0, 'vezan ne skace');
  run(s, 0.4);
  assert.equal(Math.round(h.hp), Math.round(h.maxHp), 'neranjiv u prozoru');
});

test('melee kome je napadac daleko izmice umesto parry-ja; pun brojac bez pretnje = zavrsni', () => {
  const { s, h, e } = setup('marko', { at: 6 });
  strike(s, e, h);
  run(s, 0.5);
  assert.equal(viewFor(s, 'p1').hero.kombo.mode, 'dodge');
  assert.equal(viewFor(s, 'p1').hero.kombo.threat, true);
  assert.equal(guard(s).mode, 'dodge');
  run(s, 1);
  assert.equal(viewFor(s, 'p1').hero.kombo.threat, false);
  h.kombo.n = K.max;
  h.kombo.cd = 0;
  assert.equal(viewFor(s, 'p1').hero.kombo.mode, 'fin');
});

test('samo najavljeni udarci: obican napad prolazi i kroz aktivan prozor', () => {
  const { s, h, e } = setup('marko');
  e.dmg = 50;
  e.atkCd = 0.2;
  guard(s);
  run(s, 0.3);
  assert.ok(h.hp < h.maxHp, 'obican udarac nije blokiran');
  assert.ok(!hasStatus(e, 'stun'), 'nema parry-ja bez najavljenog udarca');
  assert.equal(h.kombo.n, 0);
});

test('najavljen udarac koji ne pogadja junaka ne racuna se', () => {
  const { s, h, e } = setup('marko');
  strike(s, e, { x: 40, z: 20 }); // udarac daleko od junaka
  assert.equal(threats(s, h).length, 0);
  run(s, 0.5);
  guard(s);
  const out = run(s, 0.5);
  assert.ok(!evs(out, 'guard').some(x => x.ok));
  assert.equal(h.kombo.cd > K.cdOk, true, 'promasaj: dugo hladjenje');
});

test('hladjenje: dugme se ne moze pritisnuti dok se hladi, posle moze', () => {
  const { s, h } = setup('marko');
  assert.equal(guard(s).ok, true);
  assert.deepEqual(guard(s), { ok: false, reason: 'cooldown' });
  run(s, K.cd - 0.2);
  assert.equal(guard(s).reason, 'cooldown');
  run(s, 0.3);
  assert.equal(guard(s).ok, true);
  void h;
});

test('brojac: osnovni napadi ga pune, bez borbe opada, smrt ga prazni', () => {
  const { s, h, e } = setup('marko', { attack: true });
  run(s, 4);
  const n = h.kombo.n;
  assert.ok(n >= 3, `melee pogoci: ${n}`);
  assert.ok(n <= K.max);
  e.hp = 0;
  e.dead = true;
  run(s, K.decayAfter - 0.5);
  assert.equal(h.kombo.n, n, 'jos ne opada');
  run(s, 0.5 + K.decayEvery * 2 + 0.05);
  assert.equal(h.kombo.n, Math.max(0, n - 2), 'opada po jedan');
  h.kombo.n = 5;
  h.hp = 1;
  dummy(s, 31, 20, 1e6).dmg = 999;
  run(s, 1);
  assert.equal(h.kombo.n, 0, 'smrt prazni brojac');
});

test('brojac: ranged pogodak projektilom puni brojac', () => {
  const { s, h } = setup('perun', { at: 4, attack: true });
  run(s, 3);
  assert.ok(h.kombo.n >= 2, `${h.kombo.n}`);
});

test('magije su jace sa punim brojacem (najvise +15%)', () => {
  assert.equal(komboPower({ kombo: K }, { kombo: { n: 0 } }), 1);
  assert.ok(Math.abs(komboPower({ kombo: K }, { kombo: { n: K.max } }) - 1.15) < 1e-9);
  const dealt = n => {
    const { s, h, e } = setup('perun', { at: 4 });
    h.kombo.n = n;
    h.kombo.idle = -1e9; // bez opadanja tokom merenja
    s.dir.waveT = 1e9;
    h.atkT = 1e9; // samo magija
    assert.equal(siegeCommand(s, 'p1', { kind: 'cast', slot: 0 }).ok, true);
    run(s, 1.5);
    return e.maxHp - e.hp;
  };
  const a = dealt(0),
    b = dealt(K.max);
  assert.ok(a > 0);
  assert.ok(b > a * 1.05 && b <= a * 1.151, `${a} -> ${b}`);
});

test('zavrsni udarac po vrsti junaka: area, chain, aura; brojac se prazni', () => {
  assert.equal(finisherOf(K, { role: 'borac' }), 'area');
  assert.equal(finisherOf(K, { role: 'čarobnjak' }), 'chain');
  assert.equal(finisherOf(K, { role: 'tenk' }), 'aura');
  assert.equal(finisherOf(K, { role: 'tenk', kombo: 'chain' }), 'chain', 'junak moze da izabere sam');
  assert.equal(finisherOf(K, { role: 'nepoznata' }), 'area');

  // area (Azazel, borac): steta i omama oko junaka
  {
    const { s, h, e } = setup('azazel');
    const e2 = dummy(s, 30, 22);
    run(s, 1 / 30);
    h.kombo.n = K.max;
    const r = guard(s);
    assert.deepEqual(r, { ok: true, mode: 'fin', kind: 'area' });
    const out = takeEvents(s);
    assert.ok(evs(out, 'finisher').some(x => x.kind === 'area'));
    for (const t of [e, e2]) assert.ok(t.hp < t.maxHp && hasStatus(t, 'stun'));
    assert.equal(h.kombo.n, 0);
    assert.equal(h.kombo.cd, K.cd);
  }
  // chain (Perun, carobnjak): munja skace po metama
  {
    const { s, h, e } = setup('perun', { at: 3 });
    const others = [dummy(s, 35, 20), dummy(s, 38, 21)];
    run(s, 1 / 30);
    h.kombo.n = K.max;
    assert.equal(guard(s).kind, 'chain');
    assert.ok(evs(takeEvents(s), 'chain').length > 0);
    for (const t of [e, ...others]) assert.ok(t.hp < t.maxHp, 'lanac pogadja vise meta');
  }
  // aura (Marko, tenk): saveznik izlecen i jaci
  {
    const s = makeSiege({ heroes: ['marko', 'perun'], quiet: true, kombo: true });
    const h = place(s.players.p1, 30, 20),
      ally = place(s.players.p2, 32, 20);
    run(s, 1 / 30);
    ally.hp = ally.maxHp * 0.5;
    h.kombo.n = K.max;
    assert.equal(guard(s).kind, 'aura');
    assert.ok(ally.hp > ally.maxHp * 0.5, 'izlecen');
    assert.ok(
      ally.buffs.some(b => b.stat === 'dmg' && b.v > 0),
      'jaci',
    );
  }
});

test('tezak udarac elitnih: svaki N-ti napad je najavljen (zamah, upozorenje), obican neprijatelj nikad', () => {
  for (const elite of [true, false]) {
    const s = makeSiege({ heroes: ['marko'], quiet: true, kombo: true });
    const h = place(s.players.p1, 30, 20);
    h.hp = h.maxHp = 1e6;
    h.dmg = 0;
    const e = spawn(s, 'bauk', 31.2, 20, { elite });
    e.speed = 0;
    const out = run(s, e.atkCd * (K.heavy.every * 2 + 1));
    const tg = evs(out, 'telegraph').filter(x => x.src === e.id);
    if (elite) assert.ok(tg.length >= 1, 'elitni najavi tezak udarac');
    else assert.equal(tg.length, 0);
  }
  // super-creep stize kao elitni; bos ima svoje najavljene magije, tezak udarac ne
  const s = makeSiege({ heroes: ['marko'], quiet: true, kombo: true });
  const h = place(s.players.p1, 30, 20);
  const e = spawn(s, 'bauk', 31.2, 20, { elite: true });
  e.heavyN = K.heavy.every - 1; // sledeci napad je tezak
  const before = s.zones.length;
  e.atkT = 0;
  run(s, 0.1);
  assert.ok(s.zones.length > before, 'zona upozorenja');
  assert.ok(e.holdT > 0, 'zamah: stoji dok udarac ne padne');
  assert.equal(threats(s, h).length, 1, 'udarac pada na junaka');
});

test('determinizam: isti pritisci daju isto stanje', () => {
  const once = () => {
    const { s, h, e } = setup('marko');
    const log = [];
    for (let i = 0; i < 6; i++) {
      strike(s, e, h, { t: 0.7 });
      run(s, 0.4 + i * 0.03);
      log.push(guard(s));
      run(s, 1.2);
    }
    h.kombo.n = K.max;
    h.kombo.cd = 0;
    log.push(guard(s));
    run(s, 1);
    return JSON.stringify({ log, h: [h.x, h.z, h.hp, h.kombo], e: [e.x, e.z, e.hp, e.statuses] });
  };
  assert.equal(once(), once());
});

test('protokol: { k: guard } bez polja, ruta do komande, pogled kroz parseView', () => {
  assert.deepEqual(parsePhoneMsg({ k: 'guard', evil: 1, x: 5 }), { k: 'guard' });
  const rt = route(parsePhoneMsg({ k: 'guard' }));
  assert.deepEqual(rt, { cmd: { kind: 'guard' } });
  assert.equal(takesControl(rt), true, 'pritisak preuzima junaka od Auto-a');
  // pogled: domacin -> telefon -> parser
  const { s, h, e } = setup('marko');
  strike(s, e, h);
  h.kombo.n = 4;
  const raw = toPhoneView(viewFor(s, 'p1'), { content, phase: 'play' });
  const v = parseView(JSON.parse(JSON.stringify(raw)));
  assert.equal(v.kombo.mode, 'parry');
  assert.equal(v.kombo.n, 4);
  assert.equal(v.kombo.max, K.max);
  assert.equal(v.kombo.threat, true);
  assert.equal(v.kombo.fin, 'aura');
  // los ulaz se steze, nepoznato se odbacuje
  const bad = parseView({ k: 'view', kombo: { mode: '<b>', n: 99, max: 10, cd: -4, cdMax: 3, threat: 'da', ok: -1 } });
  assert.deepEqual(bad.kombo, {
    mode: 'dodge',
    n: 10,
    max: 10,
    cd: 0,
    cdMax: 3,
    threat: false,
    fin: 'area',
    ok: 0,
    last: '',
  });
  assert.equal(parseView({ k: 'view' }).kombo, null, 'stari domacin: nema dugmeta');
});

test('botovi: pritisnu na vreme kad najavljen udarac pada na njih, i za zavrsni', () => {
  for (const hero of ['marko', 'perun']) {
    const { s, h, e } = setup(hero, { at: hero === 'marko' ? 1.4 : 5 });
    const bots = createBots(s, ['p1']);
    let ok = 0;
    for (let n = 0; n < 4; n++) {
      strike(s, e, h, { t: 0.9 });
      for (let i = 0; i < 2 * 30; i++) {
        if (i % 6 === 0) botsThink(s, bots);
        siegeTick(s, STEP);
        ok += evs(takeEvents(s), 'guard').filter(x => x.ok).length;
      }
    }
    assert.ok(ok >= 3, `${hero}: uspeha ${ok} od 4`);
  }
  const { s, h } = setup('azazel');
  const bots = createBots(s, ['p1']);
  h.kombo.n = K.max;
  let fin = 0;
  for (let i = 0; i < 30; i++) {
    if (i % 6 === 0) botsThink(s, bots);
    siegeTick(s, STEP);
    fin += evs(takeEvents(s), 'finisher').length;
  }
  assert.equal(fin, 1, 'bot baci zavrsni kad je brojac pun');
});
