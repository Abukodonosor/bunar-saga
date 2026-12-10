// Lazni `view` za proveru telefona bez domacina (public/dev/pad.html) i za testove. CISTO.
// Oblik je onaj koji ocekuje parseView (public/engine/net/protocol.js); integrator mapira viewFor(sim) na njega.
export const MOCK_STATES = ['pick', 'play', 'shop', 'full', 'vote', 'dead', 'won', 'empty'];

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
    well: { hp: 820, maxHp: 1000 },
    msg: '',
  };
}

export function mockView(state = 'play') {
  const v = base();
  switch (state) {
    case 'pick':
      v.phase = 'pick';
      v.hero = {};
      break;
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
        mine: 1,
        counts: [1, 2, 0],
      };
      break;
    case 'dead':
      v.hero.dead = true;
      v.hero.hp = 0;
      v.hero.respawn = 6.5;
      break;
    case 'won':
      v.phase = 'won';
      break;
    case 'empty':
      return { k: 'view', phase: 'play' }; // domacin bez opcionih polja: UI ne sme da pukne
  }
  return v;
}
