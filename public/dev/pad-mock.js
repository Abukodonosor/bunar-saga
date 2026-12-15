// Lazni `view` za proveru telefona bez domacina (public/dev/pad.html) i za testove. CISTO.
// Oblik je onaj koji ocekuje parseView (public/engine/net/protocol.js); integrator mapira viewFor(sim) na njega.
// mockWorld pravi lazne snimke (prikaz B) oko bunara, da se 3D na telefonu vidi bez domacina.
import { gateText } from '../logic/sides.js';
import kule from '../content/td/kule.js';
import { kip } from '../content/td/sinergije.js';
import { encodeSnap, createStringTable, FLAG } from '../engine/net/snapshot.js';
import contentIndex from '../content/index.js';
import { createRegistry } from '../engine/content/registry.js';
import { pickView, abilityIcon } from '../siege/pick-view.js';
import { createHero } from '../engine/sim/heroes.js';
import { initTalents, take, talentsView, treeView } from '../engine/sim/talents.js';
export const MOCK_STATES = [
  'pick',
  'picked',
  'play',
  'shop',
  'full',
  'vote',
  'dead',
  'won',
  'empty',
  'tower',
  'choice',
  'auto',
  'first',
  'talents',
  'td',
  'tdGrana',
  'tdKula',
  'boss',
  'kombo',
  'komboFin',
];

// Pravo stablo Tesle na zadatom nivou sa uzetim cvorovima (isti kod kao u partiji)
function teslaTalents(level, nodes) {
  const content = createRegistry(contentIndex);
  const s = { content, mode: content.mode('opsada'), team: {}, hooks: {}, events: [], nextId: 1 };
  const h = createHero(s, { id: 'p' }, content.hero('tesla'), 0, 0);
  h.level = level;
  h.bonus = [];
  initTalents(s, h);
  for (const id of nodes) take(s, h, id);
  const t = talentsView(h);
  return {
    open: h.tal.open,
    tal: { p: t.points, got: t.got, can: t.can, need: t.need, first: t.first, left: t.left },
    tree: treeView(h).map(n => (n.type === 'unlock' ? { ...n, ...abilityIcon(h.def.abilities[n.slot]) } : n)),
  };
}

// Dopune v2 (docs/ENGINE.md 7.1-7.4, 7.10; polja koja pravi GAMEPLAY): kula-prodavnica u dometu, brzi napici,
// povratak, izbor poboljsanja, kapija i kula zamka. UI mora da radi i kad ih nema (stari domacin).
function v2(v, { choice = false } = {}) {
  v.shops = [
    {
      id: 'kula-1',
      kind: 'napici',
      name: 'Kula napitaka',
      near: true,
      items: [
        ...SHOP.slice(0, 3).map((it, i) => ({
          ...it,
          rarity: ['obican', 'redak', 'obican'][i],
          canAfford: v.hero.gold >= it.cost,
        })),
        {
          id: 'mac-munje',
          name: 'Mač munje',
          desc: 'Svaki treći udarac baca munju.',
          stats: { dmg: 30, agi: 5 },
          cost: 120,
          rarity: 'epski',
          recipe: [
            { id: 'mac', name: 'Mač' },
            { id: 'cizme', name: 'Čizme' },
          ],
          canAfford: true,
        },
        { id: 'kruna', name: 'Kruna Dušana', desc: 'Legendarna.', stats: { hp: 400 }, cost: 900, rarity: 'legendarni' },
      ],
    },
  ];
  v.inv = [{ ...ITEMS.napitak, n: 3 }, ITEMS.mac, { ...ITEMS.krilo, n: 1 }, null, null, null];
  v.recall = { state: 'ready', t: 0, max: 24, can: true };
  v.gates = [{ id: 'kapija-sever', hp: 320, maxHp: 800, near: true, cost: 40 }];
  v.towers = [{ id: 'kula-zid-1', hp: 400, maxHp: 400, level: 2, near: true, upgradeCost: 180, repairCost: 30 }];
  if (choice)
    v.choice = {
      level: 4,
      options: [
        { id: 'jaci-udarac', name: 'Jači udarac', desc: '+15% štete osnovnim napadom.' },
        { id: 'brza-munja', name: 'Brža munja', desc: 'Lančana munja se hladi 2 s brže.' },
        { id: 'debela-koza', name: 'Debela koža', desc: '+120 života i +3 oklopa.' },
      ],
    };
  return v;
}

const HEROES = [
  { id: 'marko', name: 'Marko Kraljević', role: 'tenk', color: '#e0533d' },
  { id: 'biberce', name: 'Biberče', role: 'lukavac', color: '#8bd45c' },
  { id: 'perun', name: 'Perun', role: 'grom', color: '#ffd23f' },
  { id: 'vesna', name: 'Vesna', role: 'podrška', color: '#ff8ad8' },
  { id: 'tesla', name: 'Nikola Tesla', role: 'munje', color: '#5ac8ff' },
  { id: 'mravojed', name: 'Čovek mravojed', role: 'hvatač', color: '#c08cf0' },
];

const ITEMS = {
  cizme: { id: 'cizme', name: 'Čizme', desc: 'Lake čizme za brzo trčanje po stazama.', stats: { speed: 15 }, sell: 40 },
  mac: { id: 'mac', name: 'Mač', desc: 'Oštar mač kovača iz Prilepa.', stats: { dmg: 12 }, sell: 75 },
  oklop: { id: 'oklop', name: 'Oklop', desc: 'Pancir koji odbija udarce.', stats: { armor: 6, hp: 80 }, sell: 90 },
  srce: { id: 'srce', name: 'Srce', desc: 'Kuca jače: više života i obnova.', stats: { hp: 200, regen: 2 }, sell: 110 },
  prsten: { id: 'prsten', name: 'Prsten brzine', desc: 'Ruka brža od oka.', stats: { atkSpd: 20 }, sell: 60 },
  napitak: {
    id: 'napitak',
    name: 'Napitak',
    desc: 'Vraća 300 života odmah.',
    stats: { heal: 300 },
    use: true,
    sell: 10,
  },
  krilo: {
    id: 'krilo-rode',
    name: 'Krilo Rode',
    desc: 'Retko pero: skok do bunara.',
    stats: { speed: 10, wis: 8 },
    use: true,
    sell: 400,
  },
};

const SHOP = [
  { ...ITEMS.napitak, cost: 50 },
  { ...ITEMS.cizme, cost: 80 },
  { ...ITEMS.mac, cost: 150 },
  { ...ITEMS.oklop, cost: 180 },
  { ...ITEMS.srce, cost: 220 },
  { ...ITEMS.prsten, cost: 120 },
  { id: 'knjiga-snage', name: 'Knjiga snage', desc: 'Trajno: jači napad.', stats: { str: 5 }, cost: 100, book: true },
  {
    id: 'knjiga-vitalnosti',
    name: 'Knjiga vitalnosti',
    desc: 'Trajno: više života.',
    stats: { vit: 5 },
    cost: 110,
    book: true,
  },
  {
    id: 'knjiga-mudrosti',
    name: 'Knjiga mudrosti',
    desc: 'Trajno: jače magije.',
    stats: { wis: 5 },
    cost: 121,
    book: true,
  },
  { id: 'knjiga-brzine', name: 'Knjiga brzine', desc: 'Trajno: brži napad.', stats: { agi: 5 }, cost: 300, book: true },
];

// pseudo-slucajne tacke (bez Math.random, da screenshot uvek bude isti)
function cluster(cx, cz, n, spread, seed) {
  const out = [];
  let s = seed;
  for (let i = 0; i < n; i++) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const a = (s / 2147483648) * Math.PI * 2;
    s = (s * 1103515245 + 12345) % 2147483648;
    const r = (s / 2147483648) * spread;
    out.push(Math.round(cx + Math.cos(a) * r), Math.round(cz + Math.sin(a) * r));
  }
  return out.map(v => Math.max(0, Math.min(255, v)));
}

function base() {
  return {
    k: 'view',
    phase: 'play',
    slot: 2,
    color: '#5ac8ff',
    heroes: HEROES,
    pick: 'tesla',
    ready: false,
    count: 1,
    total: 3,
    stage: 'Staze',
    hero: {
      id: 'tesla',
      name: 'Nikola Tesla',
      lvl: 7,
      xp: 340,
      xpMax: 500,
      hp: 610,
      maxHp: 900,
      gold: 260,
      dead: false,
      respawn: 0,
      transformed: false,
    },
    abil: [
      { name: 'Lančana munja', cd: 0, cdMax: 6, lvl: 3 },
      { name: 'Teslin kalem', cd: 7.5, cdMax: 12, lvl: 2 },
      { name: 'Polje', cd: 2, cdMax: 9, lvl: 1 },
      { name: 'Oluja struje', cd: 0, cdMax: 60, lvl: 1 },
    ],
    inv: [ITEMS.napitak && { ...ITEMS.napitak, n: 3 }, ITEMS.mac, ITEMS.cizme, null, null, null],
    potion: 0,
    shop: { near: false, items: SHOP },
    map: {
      w: 96,
      h: 96,
      me: [140, 120],
      al: [128, 128, 60, 190, 200, 70],
      en: [...cluster(40, 40, 30, 22, 1), ...cluster(215, 60, 18, 18, 2), ...cluster(160, 210, 24, 20, 3)],
      bo: [20, 20, 235, 235],
      well: [128, 128],
      shop: [118, 140],
      tg: null,
    },
    target: null,
    vote: null,
    // kontekstno dugme (docs/KOMBO.md): Tesla je ranged, pa izmice
    kombo: { mode: 'dodge', n: 4, max: 10, cd: 0, cdMax: 3, threat: false, fin: 'chain', ok: 0, last: '' },
    well: { hp: 820, maxHp: 1000 },
    msg: '',
  };
}

export function mockView(state = 'play') {
  const v = base();
  switch (state) {
    case 'pick':
    case 'picked': {
      // pravi junaci iz sadrzaja (svih 20, sa tekstovima, ikonicama magija i vrednostima za trake), kao sto ih
      // salje domacin; Marka i Peruna su vec uzeli drugi igraci. 'pick' = jos nista nisam izabrao,
      // 'picked' = izabrao sam Teslu i spreman sam
      const mine = state === 'picked' ? 'tesla' : null;
      v.phase = 'pick';
      v.hero = {};
      const players = new Map([
        [1, { hero: 'marko', name: 'Ana' }],
        [2, { hero: 'perun', name: 'Mile' }],
        [3, { hero: mine, name: 'Ja' }],
      ]);
      Object.assign(v, pickView(createRegistry(contentIndex), players, 3, { full: true }));
      v.slot = 3;
      v.pick = mine;
      v.ready = !!mine;
      v.count = mine ? 2 : 1;
      break;
    }
    case 'shop':
      v.shop.near = true;
      v.target = { id: 17, name: 'Vukodlak', hp: 140, maxHp: 400 };
      v.map.tg = [v.map.en[30], v.map.en[31]];
      break;
    case 'full':
      v.shop.near = true;
      v.hero.gold = 1450;
      v.hero.lvl = 12;
      v.hero.transformed = true;
      v.abil = v.abil.map(a => ({ ...a, lvl: a.lvl + 2 }));
      v.inv = [{ ...ITEMS.napitak, n: 5 }, ITEMS.mac, ITEMS.oklop, ITEMS.srce, ITEMS.prsten, ITEMS.krilo];
      break;
    case 'vote':
      v.vote = {
        opts: [
          { id: 'brze-noge', name: 'Brze noge', desc: 'Ceo tim trči 15% brže.' },
          { id: 'zlatna-kisa', name: 'Zlatna kiša', desc: '+30% zlata od svakog ubistva.' },
          { id: 'cist-bunar', name: 'Čist bunar', desc: 'Bunar odmah dobija 300 čistoće.' },
        ],
        left: 9,
        dur: 12,
        mine: null,
        counts: [1, 0, 0],
        by: [['Bora'], [], []],
        voted: 1,
        of: 3,
      };
      break;
    case 'kombo':
      // najavljen udarac pada na junaka: dugme svetli crveno
      v.kombo = { ...v.kombo, n: 7, threat: true };
      break;
    case 'komboFin':
      v.kombo = { ...v.kombo, mode: 'fin', n: 10 };
      break;
    case 'dead':
      v.hero.dead = true;
      v.hero.hp = 0;
      v.hero.respawn = 6.5;
      break;
    case 'tower':
      return v2(v);
    case 'choice':
      return v2(v, { choice: true });
    case 'first':
    case 'talents': {
      const first = state === 'first';
      const nodes = ['magija-1', 'magija-2', 'magija-1-rang-1', 'magija-1-moc', 'visoki-napon'];
      const { open, tal, tree } = teslaTalents(first ? 1 : 7, first ? [] : nodes);
      v.hero.lvl = first ? 1 : 7;
      v.abil = v.abil.map((a, i) => ({ ...a, cd: 0, lvl: 0, on: open[i], lock: !open[i] }));
      return Object.assign(v2(v), { tal, tree });
    }
    case 'td':
    case 'tdGrana':
    case 'tdKula': {
      const defs = [...kule, kip];
      // ulazi na mini-mapi (sever, istok i jug otvoreni, zapad se otvara sledeci) i najava u traci
      v.kombo = null; // Odbrana kulama nema kombo
      v.map.in = [128, 6, 0, 250, 128, 2, 128, 250, 4, 6, 128, 6 + 8];
      v.stage = gateText('sr', 8, [6], 12);
      const here = {
        id: 'td-1',
        name: state === 'td' ? 'Oluja' : 'Strelara',
        level: state === 'td' ? 4 : 2,
        max: 5,
        up: state === 'td' ? 770 : null,
        sell: 340,
        repair: state === 'td' ? 60 : null,
        broken: false,
        power: 165,
        branches:
          state === 'td' ? null : kule[0].branches.map(b => ({ name: b.name, desc: b.desc, cost: b.levels[0].cost })),
      };
      return Object.assign(v2(v), {
        gates: [],
        towers: [],
        td: {
          state: state === 'tdKula' ? 'build' : 'wave',
          t: state === 'tdKula' ? 12 : 0,
          wave: 7,
          next: state === 'tdKula' ? { n: 8, t: 12, sides: [6] } : null,
          of: 20,
          size: 2,
          towers: 9,
          cap: 34,
          walls: 41,
          wallCap: 88,
          path:
            state === 'td'
              ? { on: true, len: 133, grow: 44, closed: 0, lanes: [{ open: true, line: [20, 10, 20, 30] }] }
              : {
                  on: false,
                  len: 0,
                  grow: 0,
                  closed: 1,
                  lanes: [{ open: false, target: { name: 'Zid', x: 20, z: 20 }, line: [] }],
                },
          spot: {
            cx: 20,
            cz: 20,
            ok: true,
            reason: null,
            range: 7,
            cover: 14,
            grow: state === 'td' ? 6 : 0,
            closes: state !== 'td',
          },
          types: defs.map(d => ({
            id: d.id,
            name: d.name,
            cat: d.cat,
            cost: d.levels[0].cost,
            can: d.levels[0].cost < 140,
          })),
          here,
          // tdKula: kliknuta kula sa panelom uz nju (unapredjenje i prodaja)
          sel:
            state === 'tdKula'
              ? {
                  ...here,
                  name: 'Perunov hrast',
                  level: 2,
                  up: 160,
                  branches: null,
                  sell: 189,
                  repair: 45,
                  hp: 610,
                  maxHp: 900,
                  power: 125,
                  range: 6.5,
                  x: 52,
                  z: 50,
                  wall: false,
                  near: true,
                  reach: 4.5,
                  upWhy: null,
                  sellWhy: null,
                  sellConfirm: false,
                  gain: { dmg: 14, range: 0.5, hp: 450 },
                }
              : null,
        },
      });
    }
    // boss u areni sa najavom mehanike (plave oci) i objasnjenjem cake
    case 'boss':
      return Object.assign(v2(v), {
        boss: [
          {
            id: 90,
            name: 'Baba Roga',
            hp: 0.46,
            ph: 2,
            of: 4,
            pn: 'Plave oči',
            im: false,
            al: 'orb-blue',
            at: 3.2,
            hi: 'Plave oči: uzmi plavu kuglu sa poda, ili stani uz onog ko je ima!',
          },
        ],
      });
    case 'auto':
      return Object.assign(v2(v), { auto: true });
    case 'won':
      v.phase = 'won';
      break;
    case 'empty':
      return { k: 'view', phase: 'play' }; // domacin bez opcionih polja: UI ne sme da pukne
  }
  return v;
}

// Lazni svet za prikaz B: moj junak (palica ga pomera), saveznik, horda koja kruzi, boss, kapija, zona, projektil.
// input({ mx, my }) kao `in` poruka; snap(now) vraca { k: 'snap' } kao domacin (12 Hz bira pozivalac).
// foes: broj cudovista oko junaka (merenje prikaza B sa velikom hordom: &foes=150)
export function mockWorld({
  heroModel = 'tesla',
  color = '#5ac8ff',
  map = 'dolina-osam',
  foes: nFoes = 40,
  x = 48,
  z = 54,
} = {}) {
  const table = createStringTable();
  let known = 0,
    seq = 0,
    last = null,
    target = null;
  const me = { id: 1, x, z, face: 0, mx: 0, my: 0, animT: 0 };
  const foes = Array.from({ length: nFoes }, (_, i) => ({
    id: 100 + i,
    model: ['drekavac', 'bauk', 'vukodlak', 'psoglav'][i % 4],
    a: (i / nFoes) * Math.PI * 2 * (1 + Math.floor(i / 40)),
    d: 6 + (i % 5) * 1.6 + Math.floor(i / 40) * 2.5,
  }));
  return {
    input(m) {
      me.mx = m.mx ?? 0;
      me.my = m.my ?? 0;
    },
    target(id) {
      target = id;
    },
    reset() {
      known = 0;
    },
    snap(now) {
      const dt = last === null ? 0 : Math.min(0.25, (now - last) / 1000);
      last = now;
      const moving = Math.hypot(me.mx, me.my) > 0.05;
      me.x = Math.max(2, Math.min(94, me.x + me.mx * 5 * dt));
      me.z = Math.max(2, Math.min(94, me.z + me.my * 5 * dt));
      if (moving) me.face = Math.atan2(me.my, me.mx);
      me.animT += dt;
      const t = now / 1000;
      const ents = [
        {
          id: me.id,
          type: 'hero',
          model: heroModel,
          x: me.x,
          z: me.z,
          face: me.face,
          anim: moving ? 'walk' : 'idle',
          animT: me.animT,
          hp: 0.68,
          flags: FLAG.me,
          ex: color,
        },
        { id: 2, type: 'hero', model: 'marko', x: 50, z: 50, face: t, anim: 'idle', animT: t, hp: 0.9, ex: '#e0533d' },
        { id: 50, type: 'zone', model: 'oluja', x: 44, z: 50, ex: 30, hp: 0.6 },
        { id: 60, type: 'structure', model: 'gate', x: 48, z: 41, face: 0, hp: 0.4, ex: 150 },
        { id: 61, type: 'projectile', model: 'munja', x: 48 + Math.cos(t * 3) * 3, z: 52, face: 0 },
        {
          id: 70,
          type: 'enemy',
          model: 'ala',
          x: 56,
          z: 44,
          face: Math.PI,
          anim: 'walk',
          animT: t,
          hp: 0.8,
          flags: FLAG.boss | FLAG.foe | (target === 70 ? FLAG.target : 0),
          ex: 90,
        },
        ...foes.map(f => {
          const a = f.a + t * 0.15;
          return {
            id: f.id,
            type: 'enemy',
            model: f.model,
            x: 48 + Math.cos(a) * f.d * 1.4,
            z: 48 + Math.sin(a) * f.d,
            face: a + Math.PI / 2,
            anim: 'walk',
            animT: t + f.id * 0.1,
            hp: (f.id % 7) / 7 + 0.15,
            flags: FLAG.foe | (target === f.id ? FLAG.target : 0),
            ex: 40,
          };
        }),
      ].sort((a, b) => (a.id === 1 ? -1 : b.id === 1 ? 1 : 0));
      const r = encodeSnap({ match: 1, t: now, seq: ++seq, me: 1, map, ents, table, known });
      known = r.known;
      return r.msg;
    },
  };
}
