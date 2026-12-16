// Hero Siege: glavni mod. Staze -> ledene kule -> finalni talas -> arene bosova (Bas Celik na kraju).
// Sve brojke koje odredjuju trajanje partije (20-30 pravih min na tezini 1) su ovde; bot test (test/sim-bot*.test.js) ih proverava.
import { statuses, combos } from './rules.js';
import { BUILDING_KINDS, VILLAGE, SEEK, OUTPOST_XP } from './zgrade.js';

export default {
  id: 'opsada',
  name: 'Hero Siege',
  objective: 'obj.siege',
  desc: 'Branite Bunar dobrih želja, srušite kasarne i ledene kule, pa pobedite bosove u arenama.',
  statuses,
  combos,
  well: { hp: 12000, armor: 10, r: 1.6, regen: 8, dmg: 60, range: 7, atkCd: 0.4, bossMult: 1.5 }, // bunar gadja sam, steta ne raste
  // Staze po broju igraca (mapa dolina-osam): sam igrac 1 staza, inace jedna staza na dva junaka (jedan brani
  // kapiju, drugi napada kasarnu). Kasarna je ~200 polja od bunara, pa sam junak ne moze da cuva dve kapije.
  lanes: { min: 1, max: 8, perPlayer: 0.5 },
  economy: {
    startGold: 200,
    goldShare: 0.25, // ostali junaci dobijaju 25% zlata od tudjeg ubistva
    xpShare: 0.7, // vise junaka u blizini: svako dobija 70% iskustva
    xpRadius: 10,
    maxLevel: 30,
    xp: { base: 80, perLevel: 45, square: 2 },
    respawn: { base: 3, perLevel: 0.5 },
  },
  shop: {
    items: [
      'napitak',
      'voda-iz-bunara',
      'knjiga-snage',
      'knjiga-vitalnosti',
      'knjiga-mudrosti',
      'knjiga-brzine',
      'cizme',
      'mac',
      'oklop',
      'srce',
      'prsten-brzine',
      'amajlija',
      'zub-vampira',
      'eliksir-oporavka',
      'napitak-snage',
      'junacki-mac',
      'celicni-oklop',
      'krvavi-zub',
    ],
    name: 'Prodavnica', // stara mapa sa jednom prodavnicom; kule-prodavnice imaju ime iz content/shops
    sell: 0.5,
    inArena: true, // u areni se kupuje bilo gde (nema puta do bunara)
  },
  // parry, izmicanje i kombo (docs/KOMBO.md, engine/sim/kombo.js). Vremena su u sekundama igre (tempo 1,25: 0,45 s
  // igre = 0,36 pravih). Samo najavljeni udarci (delay neprijatelja): bosovi i tezak udarac elitnih (`heavy`).
  // Brojke vaze samo kad domacin ukljuci „Parry i kombo“ u lobiju (createSiege({ kombo: true })); podrazumevano ne.
  kombo: {
    window: 0.45, // prozor posle pritiska
    late: 0.15, // tolerancija kasnjenja mreze: pritisak do ovoliko posle udarca vraca stetu
    cd: 3.75, // hladjenje posle promasaja (i zavrsnog)
    cdOk: 1, // hladjenje posle uspeha (dva udarca zaredom se mogu odbiti)
    max: 10,
    decayAfter: 5, // bez novog poena ovoliko, pa -1 svakih decayEvery
    decayEvery: 1.25,
    hitGain: 1, // osnovni napad koji pogodi
    guardGain: 3, // uspesan parry ili izmicanje
    powerPerStack: 0.015, // magije: +1,5% snage po poenu (najvise +15%)
    finisherRange: 8,
    parry: { range: 2.5, stun: 1.5, counter: 2.5 }, // counter: puta steta napada junaka
    dodge: { dist: 2.5, iframes: 0.5 },
    heavy: { every: 6, t: 0.8, mult: 1.3, radius: 1.3 }, // elitna cudovista i super-creep (skromno: solo na tezini 3)
    roles: { tenk: 'aura', podrška: 'aura', borac: 'area', lukavac: 'area', strelac: 'chain', čarobnjak: 'chain' },
    finishers: {
      area: [
        { type: 'damage', shape: 'circle', at: 'self', radius: 3, amount: { base: 60, perLevel: 15 }, atk: 1.5 },
        { type: 'status', status: 'stun', shape: 'circle', at: 'self', radius: 3, dur: 0.6 },
      ],
      chain: [{ type: 'chain', jumps: 4, range: 5, falloff: 0.85, amount: { base: 50, perLevel: 14 }, atk: 1.2 }],
      aura: [
        { type: 'heal', shape: 'allies', radius: 7, pct: 0.12 },
        { type: 'buff', shape: 'allies', radius: 7, stat: 'dmg', value: 0.2, dur: 5 },
      ],
    },
  },
  // povratak do bunara (ENGINE 7.3): kanalisanje, hladjenje, poluprecnik kamene ploce
  recall: { channel: 3, cd: 30, padR: 1.5 },
  // talent stablo (docs/TALENTI.md): nivo daje poen; bez izbora se prva magija otkljuca sama posle `first` s
  talents: { first: 20 },
  // izbor poboljsanja na ovim nivoima (ENGINE 7.4); bez izbora `auto` s = prvo ponudjeno
  upgrades: { levels: [2, 4, 6, 8, 11, 14, 17, 20, 24, 28], offer: 3, auto: 20 },
  // farme (ENGINE 7.6): logori po tier-u sa mape; brojke rastu sa talasima, `mult` je bonus za rizik
  farms: {
    first: 20,
    leash: 8,
    tiers: [
      { tier: 1, respawn: 40, aggro: 5, units: [['drekavac', 4]], mult: { gold: 1.4, xp: 1.4 } },
      {
        tier: 2,
        respawn: 60,
        aggro: 5,
        units: [
          ['vukodlak', 3],
          ['psoglav', 1],
        ],
        mult: { hp: 1.3, gold: 1.7, xp: 1.7 },
      },
      {
        tier: 3,
        respawn: 90,
        aggro: 6,
        units: [
          ['oklopni-div', 1],
          ['vampir', 2],
        ],
        mult: { hp: 1.5, dmg: 1.2, gold: 2.2, xp: 2.2 },
      },
    ],
  },
  // zamak (ENGINE 7.10): kapije i nase kule; mnozioci tezine `gateHp` i `repairCost`
  castle: {
    reach: 3.5,
    // kapije i kule drze zamak dok junaci napadaju kasarne (bez toga bunar padne cim junak ode)
    gate: { hp: 18000, armor: 10, model: 'kapija' },
    tower: {
      model: 'kula-odbrana',
      projectile: 'strela',
      levels: [
        { hp: 2500, armor: 6, dmg: 110, range: 7, atkCd: 1 },
        { hp: 3500, armor: 8, dmg: 210, range: 8, atkCd: 0.85, cost: 400 },
        { hp: 5000, armor: 10, dmg: 350, range: 9, atkCd: 0.7, cost: 900 },
      ],
    },
    repair: { cost: 120, dur: 4, pct: 0.6 },
    rebuild: { cost: 300, dur: 6, pct: 0.5, safeR: 7 },
  },
  // zgrade uz staze (ENGINE 7.12): predstraze i sela sa mape; cudovista ih ruse, junaci podizu zlatom
  buildings: { kinds: BUILDING_KINDS, village: VILLAGE, seek: SEEK, xpShare: OUTPOST_XP },
  playerScale: { bossHp: 0.8, structureHp: 0.05, laneShare: 1.5 },
  bossGrowth: 0.8, // bosovi rastu nesto sporije od talasa
  phases: [
    {
      id: 'staze',
      kind: 'lanes',
      text: 'phase.lanes',
      objective: 'obj.barracks',
      waves: {
        first: 10,
        interval: 20,
        spread: 1.5,
        growth: { hp: 0.08, dmg: 0.05, count: 0.035, gold: 0.03, xp: 0.04 },
        superEvery: 4,
        super: 'oklopni-div',
        tiers: [
          {
            from: 0,
            units: [
              ['drekavac', 4],
              ['vukodlak', 1],
            ],
          },
          {
            from: 3,
            units: [
              ['drekavac', 4],
              ['vukodlak', 2],
              ['psoglav', 1],
            ],
          },
          {
            from: 6,
            units: [
              ['drekavac', 4],
              ['vukodlak', 2],
              ['psoglav', 1],
              ['bauk', 1],
              ['rusalka', 1],
            ],
          },
          {
            from: 10,
            units: [
              ['drekavac', 4],
              ['vukodlak', 2],
              ['psoglav', 2],
              ['bauk', 1],
              ['ala', 2],
              ['rusalka', 1],
              ['vampir', 1],
            ],
          },
          {
            from: 16,
            units: [
              ['drekavac', 5],
              ['vukodlak', 2],
              ['psoglav', 2],
              ['bauk', 2],
              ['ala', 2],
              ['rusalka', 1],
              ['vampir', 2],
              ['todorac', 2],
            ],
          },
        ],
      },
      // jak junak (nivo 20) sam sruši kasarnu za ~1 min; partija na pravoj mapi traje 20-30 min (test/sim-bot-*)
      barracks: { hp: 30000, armor: 12, radius: 1.2, reward: { gold: 600, xp: 1500 } },
    },
    {
      id: 'kule',
      kind: 'towers',
      text: 'phase.towers',
      objective: 'obj.towers',
      tower: {
        hp: 27000,
        armor: 12,
        radius: 1,
        dmg: 120,
        range: 7,
        atkCd: 1.2,
        status: { status: 'chill', dur: 1.5, value: 0.35 },
        reward: { gold: 300, xp: 500 },
      },
    },
    {
      id: 'finale',
      kind: 'final',
      text: 'phase.final',
      objective: 'obj.final',
      batches: 3,
      every: 20,
      units: [
        ['vukodlak', 3],
        ['bauk', 2],
        ['psoglav', 2],
        ['ala', 1],
        ['vampir', 2],
      ],
      boss: 'musa',
    },
    {
      id: 'arene',
      kind: 'arenas',
      text: 'phase.arenas',
      objective: 'obj.bosses',
      pause: 15,
      bosses: ['humbaba', 'babaroga', 'bascelik'],
    },
  ],
  eventPhases: ['lanes', 'towers'],
  eventGap: 90, // s glavnog bojista izmedju dva dogadjaja
  events: [
    {
      id: 'farma-1',
      kind: 'farm',
      at: 300,
      dur: 60,
      every: 1.2,
      batch: 3,
      units: ['drekavac', 'vukodlak'],
      mult: { gold: 1.5, xp: 1.5 },
      goal: 60, // ubistava tima za nagradu
      reward: { gold: 150 },
      text: 'event.farm',
      objective: 'obj.farm',
    },
    {
      id: 'nepobedivi',
      kind: 'survive',
      at: 480,
      dur: 120,
      boss: 'morana',
      reward: { alive: 500, dead: 150 },
      text: 'event.survive',
      objective: 'obj.survive',
    },
    {
      id: 'retki-1',
      kind: 'guardian',
      kills: 500,
      boss: 'zmaj',
      reward: { item: 'krilo-rode', gold: 250 },
      text: 'event.rare',
      objective: 'obj.rare',
    },
    {
      // drugi cuvar je Ala oluje (zivot kao zmaj x1,5, da partija traje kao i ranije)
      id: 'retki-2',
      kind: 'guardian',
      kills: 750,
      boss: 'ala-oluja',
      hp: 1.5,
      reward: { item: 'medeno-srce', gold: 350 },
      text: 'event.rare',
      objective: 'obj.rare',
    },
    {
      id: 'farma-2',
      kind: 'farm',
      at: 900,
      dur: 60,
      every: 1,
      batch: 4,
      units: ['vukodlak', 'bauk', 'drekavac'],
      mult: { gold: 1.5, xp: 1.5 },
      goal: 80,
      reward: { gold: 250 },
      text: 'event.farm',
      objective: 'obj.farm',
    },
    {
      id: 'lov',
      kind: 'hunt',
      at: 660,
      dur: 40,
      unit: 'zlatna-ptica',
      count: 3,
      reward: { gold: 200, item: 'napitak-snage' }, // zlato svima ako su sve uhvacene; napitak onom ko uhvati poslednju
      text: 'event.hunt',
      objective: 'obj.hunt',
    },
  ],
  arenaWipe: { wellDamage: 0.25, retry: 15 },
  wishes: {
    first: 120,
    every: 180,
    vote: 15,
    offer: 3,
    pool: [
      { id: 'zelja-snaga', name: 'Snaga junaka', desc: 'Svi junaci trajno udaraju 15% jače.', stats: { dmg: 0.15 } },
      { id: 'zelja-zivot', name: 'Dug život', desc: 'Svi junaci trajno imaju 15% više života.', stats: { hp: 0.15 } },
      { id: 'zelja-brzina', name: 'Brze ruke', desc: 'Svi junaci trajno napadaju 20% brže.', stats: { atkSpeed: 0.2 } },
      {
        id: 'zelja-mudrost',
        name: 'Mudrost predaka',
        desc: 'Magije svih junaka su trajno 20% jače.',
        stats: { power: 0.2 },
      },
      { id: 'zelja-zlato', name: 'Pun ćup', desc: 'Tim trajno dobija 20% više zlata.', stats: { gold: 0.2 } },
      {
        id: 'zelja-bunar',
        name: 'Dubok bunar',
        desc: 'Bunar dobija 2000 najvećeg života i odmah se puni.',
        well: { maxHp: 2000, heal: 2000 },
      },
      { id: 'zelja-hlad', name: 'Hladna glava', desc: 'Magije svih junaka se hlade 10% brže.', stats: { cdr: 0.1 } },
    ],
  },
  // pojacani talasi za tezine od 2 navise (sim/surge.js; koliko su veliki kaze content/levels): cete se smenjuju po
  // talasima i stazama, pa nijedan junak ne moze sve sam
  surge: {
    solo: 0.5, // sam igrac: pola dodatnih grupa i elitnih
    cap: 350, // ziva cudovista preko kojih ne dolaze dodatne grupe (performanse)
    champion: { hp: 2.5, dmg: 1.4, gold: 2.5, xp: 2.5 },
    squads: [
      {
        id: 'brzi',
        units: [
          ['vukodlak', 2],
          ['drekavac', 3],
        ],
      },
      {
        id: 'strelci',
        from: 2,
        units: [
          ['psoglav', 3],
          ['rusalka', 1],
        ],
      },
      { id: 'letaci', from: 4, units: [['ala', 3]] },
      {
        id: 'tenkovi',
        from: 5,
        units: [
          ['bauk', 2],
          ['rusalka', 1],
        ],
      },
      { id: 'jurisnici', from: 8, units: [['todorac', 3]] },
      {
        id: 'krvopije',
        from: 10,
        units: [
          ['vampir', 3],
          ['rusalka', 1],
        ],
      },
    ],
  },
  modifiers: [
    { id: 'brze-horde', name: 'Brze horde', desc: 'Čudovišta su 30% brža.', mult: { speed: 1.3 } },
    { id: 'bez-lecenja', name: 'Bez lečenja', desc: 'Nikakvo lečenje ne radi.', mult: { heal: 0 } },
    { id: 'bunar-od-stakla', name: 'Bunar od stakla', desc: 'Bunar ima 60% manje života.', mult: { well: 0.4 } },
    { id: 'dupli-bosovi', name: 'Dupli bosovi', desc: 'Svaki boss dolazi u paru.', mult: { bossCount: 2 } },
    {
      id: 'guste-horde',
      name: 'Guste horde',
      desc: 'U talasima je 50% više čudovišta, ali daju manje zlata.',
      mult: { count: 1.5, gold: 0.8 },
    },
  ],
};
