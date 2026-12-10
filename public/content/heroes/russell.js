// Walter Russell: ranged vizionar svetlosti i talasa (stvarna licnost, prikazan sa postovanjem, bez izmisljenih
// citata). Sve kod njega je talas i ritam: talasi svetlosti se sire u kupi jedan za drugim, prizma lomi zrak na
// vise neprijatelja, zid svetlosti zaustavlja hordu, a pasiva je harmonija koja ubrzava druzinu oko njega.
// Ultimate: veliki talas svetlosti prelazi preko celog bojista.
export default {
  id: 'russell',
  name: 'Walter Russell',
  group: 'vizionari',
  class: 'ranged',
  role: 'čarobnjak',
  model: 'russell',
  desc: 'Vizionar svetlosti i talasa. Talasi se šire od njega u ritmu, prizma lomi svetlost, a zid svetlosti čuva stazu.',
  base: { hp: 460, dmg: 34, armor: 2, speed: 4.0, range: 6.5, atkCd: 1.05, regen: 1.5 },
  grow: { hp: 46, dmg: 4.1, armor: 0.25, regen: 0.2 },
  // kugla svetlosti: spora, ali se pri udaru rasprsne kao talas
  attack: { kind: 'ranged', projectile: 'svetlost', speed: 14, splash: { r: 1.4, pct: 0.35 } },
  passive: {
    id: 'russell-harmonija',
    name: 'Harmonija',
    desc: 'Svake 2 s talas harmonije: junaci u krugu od 6 napadaju 12% brže, a neprijatelji u krugu od 3,5 dobiju 16 štete (+5 po nivou). Od 7. nivoa krug je 8.',
    on: 'tick',
    every: 2,
    tags: ['light'],
    effects: [
      { type: 'buff', key: 'ritam', shape: 'allies', radius: 6, stat: 'atkSpeed', value: 0.12, dur: 2.2 },
      { type: 'damage', shape: 'circle', at: 'self', radius: 3.5, amount: { base: 16, perLevel: 5 } },
    ],
    ranks: [{ level: 7, patch: { ritam: { radius: 8 } } }],
  },
  abilities: [
    {
      id: 'russell-talasi',
      name: 'Talasi svetlosti',
      desc: 'Talas svetlosti u kupi (6 polja): 95 štete (+24 po nivou) i odbacivanje; pola sekunde kasnije drugi, duži talas (8 polja): još 60 štete (+15 po nivou).',
      cd: 7,
      target: 'aim',
      range: 6,
      aim: { shape: 'cone', arc: 70 },
      tags: ['light', 'aoe'],
      effects: [
        { type: 'damage', shape: 'cone', radius: 6, angle: 70, amount: { base: 95, perLevel: 24 } },
        { type: 'knock', shape: 'cone', radius: 6, angle: 70, dist: 1 },
        {
          type: 'delay',
          key: 'drugi',
          t: 0.5,
          at: 'self',
          radius: 8,
          model: 'talas-svetlosti',
          effects: [{ type: 'damage', shape: 'cone', radius: 8, angle: 50, amount: { base: 60, perLevel: 15 } }],
        },
      ],
      ranks: [
        { level: 4, radius: 1.15 },
        { level: 7, cd: 5.5 },
        // preobrazaj: i treci talas
        {
          level: 10,
          add: [
            {
              type: 'delay',
              t: 1,
              at: 'self',
              radius: 9,
              model: 'talas-svetlosti',
              effects: [{ type: 'damage', shape: 'cone', radius: 9, angle: 40, amount: { base: 60, perLevel: 15 } }],
            },
          ],
        },
      ],
    },
    {
      id: 'russell-prizma',
      name: 'Prizma',
      desc: 'Postavi kristalnu prizmu na 5 s: svakih 0,6 s prizma prelomi zrak koji pogodi najbližeg neprijatelja i preskoči na još dva (34 štete, +10 po nivou, svakom).',
      cd: 12,
      target: 'point',
      range: 8,
      aim: { shape: 'circle', r: 4 },
      tags: ['light'],
      effects: [
        {
          type: 'zone',
          key: 'prizma',
          radius: 4,
          dur: 5,
          tick: 0.6,
          model: 'prizma',
          effects: [
            {
              type: 'chain',
              key: 'zraci',
              amount: { base: 34, perLevel: 10 },
              jumps: 2,
              range: 4,
              falloff: 1,
            },
          ],
        },
      ],
      ranks: [
        { level: 4, patch: { prizma: { dur: 6 } } },
        { level: 7, patch: { zraci: { jumps: 3 } } },
        { level: 10, patch: { zraci: { jumps: 4 } }, cd: 10 },
      ],
    },
    {
      id: 'russell-zid',
      name: 'Zid svetlosti',
      desc: 'Zid svetlosti (dug 6) poprečno na nišan, 4 s: neprijatelji ne prolaze, a ko ga dodirne biva zaslepljen i opečen (12 štete, +3 po nivou, na pola sekunde).',
      cd: 13,
      target: 'point',
      range: 8,
      aim: { shape: 'wall', length: 6, width: 0.8 },
      tags: ['light'],
      effects: [
        {
          type: 'wall',
          key: 'zid',
          length: 6,
          width: 0.8,
          dur: 4,
          tick: 0.5,
          model: 'zid-svetlosti',
          effects: [
            { type: 'status', status: 'blind', dur: 0.8 },
            { type: 'damage', amount: { base: 12, perLevel: 3 } },
          ],
        },
      ],
      ranks: [
        { level: 4, patch: { zid: { dur: 5 } } },
        { level: 7, radius: 1.3 },
        { level: 10, cd: 10, patch: { zid: { dur: 6 } } },
      ],
    },
    {
      id: 'russell-veliki-talas',
      name: 'Veliki talas svetlosti',
      desc: 'Russell pusti veliki talas svetlosti (širok 5) koji prelazi preko bojišta do 30 polja: 180 štete (+40 po nivou), odbacivanje i zaslepljenje 2 s svakom neprijatelju na putu; junaci oko njega dobiju 80 života (+18 po nivou).',
      cd: 60,
      target: 'aim',
      range: 30,
      aim: { shape: 'line', width: 5 },
      tags: ['light', 'aoe'],
      effects: [
        { type: 'heal', shape: 'allies', radius: 8, amount: { base: 80, perLevel: 18 } },
        {
          type: 'missile',
          key: 'talas',
          speed: 14,
          range: 30,
          width: 5,
          pierce: true,
          model: 'veliki-talas',
          effects: [
            { type: 'damage', amount: { base: 180, perLevel: 40 } },
            { type: 'knock', dist: 2 },
            { type: 'status', status: 'blind', dur: 2 },
          ],
        },
      ],
      ranks: [
        { level: 4, cd: 55 },
        { level: 7, aim: { width: 6 }, patch: { talas: { width: 6 } } },
        // preobrazaj: talas odlazi brze i jace pogadja
        { level: 10, mult: 1.2, patch: { talas: { speed: 18 } } },
      ],
    },
  ],
  transform: {
    level: 10,
    name: 'Vizionar svetlosti',
    model: 'russell',
    scale: 1.1,
    mult: { hp: 1.2, dmg: 1.3, power: 1.3 },
    upgrades: {
      'russell-prizma': { mult: 1.2 },
    },
  },
};
