// Biberce: melee lukavac. Sicusan i brz: skace iza mete, zaslepljuje biberom, pravi mamce koji privlace hordu.
// Zaslepljen neprijatelj (blind) prima vise od lukavih udaraca (tag trick) — kombinacija iz rules.js.
export default {
  id: 'biberce',
  name: 'Biberče',
  group: 'predanja',
  class: 'melee',
  role: 'lukavac',
  model: 'biberce',
  desc: 'Sićušan i brz kao zrno bibera. Napada brzo, vara neprijatelje mamcima i biberom.',
  base: { hp: 580, dmg: 32, armor: 3, speed: 5.0, range: 1.4, atkCd: 0.6, regen: 1.6 },
  grow: { hp: 58, dmg: 4.4, armor: 0.3, atkSpeed: 0.02, regen: 0.2 },
  // brzi uski ubodi: mali luk, ali cesto
  attack: { kind: 'melee', cleave: { arc: 90, r: 1.9, pct: 0.35 } },
  passive: {
    id: 'biberce-kijavica',
    name: 'Neuhvatljiv',
    desc: 'Kad ga udare, Biberče kine oblačić bibera: neprijatelji oko njega su zaslepljeni, a on na tren ubrza.',
    on: 'damaged',
    cd: 8,
    tags: ['trick'],
    effects: [
      { type: 'status', status: 'blind', shape: 'circle', at: 'self', radius: 2.2, dur: 1.5 },
      { type: 'buff', shape: 'self', stat: 'speed', value: 0.5, dur: 1.5 },
    ],
    ranks: [{ level: 7, cd: 6 }],
  },
  abilities: [
    {
      id: 'biberce-iza',
      name: 'Iza leđa',
      desc: 'Biberče se stvori iza mete i ubode je; meta je obeležena i prima više štete.',
      cd: 6,
      target: 'enemy',
      range: 8,
      aim: { shape: 'point' },
      tags: ['trick'],
      effects: [
        { type: 'blink', behind: true, dist: 8 },
        { type: 'damage', shape: 'target', amount: { base: 60, perLevel: 16 }, atk: 1.5 },
        { type: 'status', status: 'marked', shape: 'target', dur: 3 },
      ],
      ranks: [
        { level: 4, patch: { 2: { dur: 4 } } },
        { level: 7, cd: 4.5 },
        { level: 10, add: [{ type: 'status', status: 'blind', shape: 'target', dur: 1.5 }] },
      ],
    },
    {
      id: 'biberce-biber',
      name: 'Oblak bibera',
      desc: 'Baci šaku bibera: oblak zaslepljuje neprijatelje (promašuju) i peče ih dok traje.',
      cd: 11,
      target: 'point',
      range: 7,
      aim: { shape: 'circle', r: 2.6 },
      tags: ['aoe'],
      effects: [
        { type: 'status', status: 'blind', shape: 'circle', radius: 2.6, dur: 2 },
        {
          type: 'zone',
          key: 'oblak',
          radius: 2.6,
          dur: 4,
          tick: 0.5,
          model: 'biber-oblak',
          effects: [
            { type: 'status', status: 'blind', dur: 1.2 },
            { type: 'damage', amount: { base: 12, perLevel: 4 } },
          ],
        },
      ],
      ranks: [
        { level: 4, patch: { oblak: { dur: 5 } } },
        { level: 7, radius: 1.25 },
        { level: 10, cd: 8 },
      ],
    },
    {
      id: 'biberce-klonovi',
      name: 'Lažni Biberčići',
      desc: 'Stvori mamce koji liče na njega; neprijatelji jure mamce dok Biberče beži ili napada s leđa.',
      cd: 16,
      target: 'self',
      tags: ['trick'],
      effects: [
        {
          type: 'summon',
          key: 'klonovi',
          count: 2,
          unit: {
            model: 'biberce',
            hp: { base: 150, perLevel: 30 },
            dmg: { base: 10, perLevel: 3 },
            range: 1.2,
            atkCd: 0.7,
            speed: 5,
            dur: 7,
            taunt: true,
          },
        },
        { type: 'buff', shape: 'self', stat: 'speed', value: 0.3, dur: 3 },
      ],
      ranks: [
        { level: 4, patch: { klonovi: { count: 3 } } },
        { level: 7, cd: 13 },
        { level: 10, patch: { klonovi: { count: 4 } } },
      ],
    },
    {
      id: 'biberce-vihor',
      name: 'Paprena vrteška',
      desc: 'Biberče se vrti kao čigra: seče i zaslepljuje sve oko sebe dok trči kroz hordu; zaslepljeni primaju više od njegovih lukavih udaraca.',
      cd: 55,
      target: 'self',
      aim: { shape: 'self', r: 3 },
      tags: ['aoe', 'trick'],
      effects: [
        {
          type: 'aura',
          key: 'vihor',
          radius: 3,
          dur: 5,
          tick: 0.25,
          model: 'biber-vihor',
          effects: [
            { type: 'damage', amount: { base: 18, perLevel: 4 }, atk: 0.25 },
            { type: 'status', status: 'blind', dur: 0.6 },
          ],
        },
        { type: 'buff', shape: 'self', stat: 'speed', value: 0.4, dur: 5 },
      ],
      ranks: [
        { level: 4, cd: 48 },
        { level: 7, patch: { vihor: { dur: 6 } }, radius: 1.2 },
        // preobrazaj: iz vihora iskoce jos dva mamca
        {
          level: 10,
          mult: 1.2,
          add: [
            {
              type: 'summon',
              count: 2,
              unit: {
                model: 'biberce',
                hp: { base: 150, perLevel: 30 },
                dmg: { base: 10, perLevel: 3 },
                dur: 6,
                taunt: true,
              },
            },
          ],
        },
      ],
    },
  ],
  transform: {
    level: 10,
    name: 'Biberče Mudrić',
    model: 'biberce-t',
    mult: { hp: 1.2, dmg: 1.35, atkSpeed: 0.3, speed: 1.1 },
    upgrades: {
      'biberce-iza': { cd: 0.8 },
    },
  },
};
