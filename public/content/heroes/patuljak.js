// Patuljak: melee borac, mali rudar i kovac. Kramp (uski, brzi luk) i kovacka vatra koja pali, tunel kroz zemlju
// (skok ispod tla), urusavanje okna sa upozorenjem, kovacnica kao aura koja jaca druzinu i ultimate: braca rudari
// izlaze iz okna, a tlo oko njih se ruši i usporava hordu.
const rudar = dur => ({
  model: 'patuljak',
  hp: { base: 220, perLevel: 35 },
  dmg: { base: 20, perLevel: 4.5 },
  armor: 3,
  range: 1.2,
  atkCd: 0.9,
  speed: 4,
  dur,
  onHit: { status: 'slow', dur: 1 },
  radius: 0.35,
});

export default {
  id: 'patuljak',
  name: 'Patuljak',
  group: 'predanja',
  class: 'melee',
  role: 'borac',
  model: 'patuljak',
  desc: 'Mali rudar i kovač sa velikim krampom. Kopa tunele, ruši okna na hordu i kuje snagu za celu družinu.',
  base: { hp: 650, dmg: 40, armor: 5, speed: 4.0, range: 1.4, atkCd: 0.95, regen: 2 },
  grow: { hp: 70, dmg: 5, armor: 0.5, regen: 0.3 },
  // kramp: uzak, brz luk
  attack: { kind: 'melee', cleave: { arc: 90, r: 2.1, pct: 0.5 } },
  passive: {
    id: 'patuljak-vatra',
    name: 'Kovačka vatra',
    desc: 'Svaki treći udarac krampom zapali metu: gori 3 s za 14 (+4 po nivou) štete u sekundi (od 7. nivoa svaki drugi).',
    on: 'hit',
    every: 3,
    tags: ['fire'],
    effects: [{ type: 'status', status: 'burning', shape: 'target', dur: 3, value: { base: 14, perLevel: 4 } }],
    ranks: [{ level: 7, every: 2 }],
  },
  abilities: [
    {
      id: 'patuljak-tunel',
      name: 'Tunel',
      desc: 'Patuljak zaroni pod zemlju i izroni do 8 m dalje: šteta, omama 0,7 s i odbacivanje oko izlaza (krug 2,2 m).',
      cd: 11,
      target: 'point',
      range: 8,
      aim: { shape: 'circle', r: 2.2 },
      tags: ['earth', 'aoe'],
      effects: [
        {
          type: 'leap',
          key: 'tunel',
          dist: 8,
          air: 0.7,
          radius: 2.2,
          model: 'tunel',
          effects: [
            { type: 'damage', amount: { base: 70, perLevel: 18 }, atk: 0.8 },
            { type: 'status', key: 'omama', status: 'stun', dur: 0.7 },
            { type: 'knock', dist: 1.2 },
          ],
        },
      ],
      ranks: [
        { level: 4, range: 9, patch: { tunel: { dist: 9 } } },
        { level: 7, cd: 9, patch: { omama: { dur: 1 } } },
        { level: 10, radius: 1.2 },
      ],
    },
    {
      id: 'patuljak-okno',
      name: 'Urušavanje okna',
      desc: 'Udari krampom u potporanj: posle 1 s tlo se uruši na izabranom mestu (krug 2,8 m), šteta i omama 1 s; prašina usporava još 3 s.',
      cd: 10,
      target: 'point',
      range: 8,
      aim: { shape: 'circle', r: 2.8 },
      tags: ['earth', 'aoe'],
      effects: [
        {
          type: 'delay',
          key: 'okno',
          t: 1,
          radius: 2.8,
          model: 'urusavanje',
          effects: [
            { type: 'damage', amount: { base: 95, perLevel: 22 }, atk: 0.6 },
            { type: 'status', key: 'omama', status: 'stun', dur: 1 },
            {
              type: 'zone',
              key: 'prasina',
              radius: 2.8,
              dur: 3,
              tick: 0.5,
              model: 'prasina',
              effects: [{ type: 'status', status: 'slow', dur: 0.7, value: 0.4, scale: false }],
            },
          ],
        },
      ],
      ranks: [
        { level: 4, radius: 1.15 },
        { level: 7, cd: 8, patch: { omama: { dur: 1.3 } } },
        { level: 10, mult: 1.25 },
      ],
    },
    {
      id: 'patuljak-kovacnica',
      name: 'Kovačnica',
      desc: 'Raspali prenosnu kovačnicu: 6 s aura od 4,5 m daje junacima +15% štete i +3 oklopa i malo ih leči, neprijatelje u njoj peče vrelina, a Patuljak dobije štit od 120 (+28 po nivou).',
      cd: 16,
      target: 'self',
      aim: { shape: 'self', r: 4.5 },
      tags: ['fire'],
      effects: [
        { type: 'shield', shape: 'self', amount: { base: 120, perLevel: 28 }, dur: 6 },
        {
          type: 'aura',
          key: 'aura',
          radius: 4.5,
          dur: 6,
          tick: 1,
          model: 'kovacnica',
          effects: [
            { type: 'buff', key: 'snaga', stat: 'dmg', value: 0.15, dur: 1.2 },
            { type: 'buff', key: 'oklop', stat: 'armor', value: 3, dur: 1.2 },
            { type: 'damage', amount: { base: 18, perLevel: 4.5 } },
            { type: 'heal', amount: { base: 6, perLevel: 1.5 } },
          ],
        },
      ],
      ranks: [
        { level: 4, patch: { aura: { dur: 8 } } },
        { level: 7, patch: { snaga: { value: 0.22 }, oklop: { value: 5 } } },
        // preobrazaj: kovacnica i ubrzava udarce
        { level: 10, add: [{ type: 'buff', shape: 'allies', radius: 4.5, stat: 'atkSpeed', value: 0.25, dur: 6 }] },
      ],
    },
    {
      id: 'patuljak-rudnik',
      name: 'Braća iz rudnika',
      desc: 'Patuljak otvori rudnik na izabranom mestu: izlaze 3 brata rudara (12 s, njihovi udarci usporavaju), a tlo oko okna (4 m) se ruši 8 s i usporava i ranjava hordu.',
      cd: 65,
      target: 'point',
      range: 7,
      aim: { shape: 'circle', r: 4 },
      tags: ['earth', 'aoe'],
      effects: [
        { type: 'summon', key: 'braca', count: 3, at: 'point', unit: rudar(12) },
        {
          type: 'zone',
          key: 'rudnik',
          radius: 4,
          dur: 8,
          tick: 1,
          model: 'rudnik',
          effects: [
            { type: 'damage', amount: { base: 40, perLevel: 9 } },
            { type: 'status', status: 'slow', dur: 1.2, value: 0.4, scale: false },
          ],
        },
      ],
      ranks: [
        { level: 4, cd: 58 },
        { level: 7, patch: { braca: { count: 4 }, rudnik: { dur: 10 } } },
        { level: 10, patch: { braca: { count: 5, unit: rudar(15) } } },
      ],
    },
  ],
  transform: {
    level: 10,
    name: 'Patuljački kralj pod planinom',
    // nema posebnog modela preobrazaja: isti model, veci
    model: 'patuljak',
    scale: 1.15,
    mult: { hp: 1.3, dmg: 1.3, armor: 2, speed: 1.05 },
    upgrades: {
      'patuljak-tunel': { cd: 0.7 },
    },
  },
};
