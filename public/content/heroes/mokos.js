// Mokos: ranged podrska, majka boginja zemlje, predenja i sudbine. Niti vezuju i privlace (kombinacija sa teskim
// udarcima), vreteno upreda gomilu u jedno mesto, tkanica stiti druzinu, a pasiva obelezava sudbinu meta.
// Ultimate Nit sudbine: pali junaci ustaju, a svi neprijatelji oko nje su vezani i obelezeni.
export default {
  id: 'mokos',
  name: 'Mokoš',
  group: 'bogovi',
  class: 'ranged',
  role: 'podrška',
  model: 'mokos',
  desc: 'Boginja zemlje, predenja i sudbine. Vezuje neprijatelje nitima, obeležava im sudbinu i štiti družinu tkanjem.',
  base: { hp: 480, dmg: 28, armor: 2, speed: 4.0, range: 6, atkCd: 1.0, regen: 1.5 },
  grow: { hp: 48, dmg: 3.4, armor: 0.25, regen: 0.25 },
  // klupko predje: sporo, sigurno nadje metu
  attack: { kind: 'ranged', projectile: 'nit', speed: 13 },
  passive: {
    id: 'mokos-predja',
    name: 'Pređa sudbine',
    desc: 'Svaki četvrti udarac upreda metu u sudbinu: obeležena je 3 s (prima 25% više štete) i usporena 1 s (od 7. nivoa svaki treći).',
    on: 'hit',
    every: 4,
    tags: ['thread'],
    effects: [
      { type: 'status', status: 'marked', shape: 'target', dur: 3 },
      { type: 'status', status: 'slow', shape: 'target', dur: 1 },
    ],
    ranks: [{ level: 7, every: 3 }],
  },
  abilities: [
    {
      id: 'mokos-niti',
      name: 'Niti',
      desc: 'Nit poleti u pravcu nišana (9 polja) i pogađa do dva neprijatelja: 55 štete (+13 po nivou), privuče ih 3 polja ka Mokoši i veže 1,2 s.',
      cd: 8,
      target: 'aim',
      range: 9,
      aim: { shape: 'line', width: 1.2 },
      tags: ['thread'],
      effects: [
        {
          type: 'missile',
          key: 'nit',
          speed: 22,
          range: 9,
          width: 1.2,
          pierce: 1,
          model: 'nit',
          effects: [
            { type: 'damage', amount: { base: 55, perLevel: 13 } },
            { type: 'pull', dist: 3 },
            { type: 'status', key: 'veza', status: 'root', dur: 1.2 },
          ],
        },
      ],
      ranks: [
        { level: 4, patch: { nit: { pierce: 2 } } },
        { level: 7, cd: 6.5, patch: { veza: { dur: 1.6 } } },
        { level: 10, patch: { nit: { pierce: true } } },
      ],
    },
    {
      id: 'mokos-vreteno',
      name: 'Vreteno',
      desc: 'Vreteno se zavrti nad tačkom 5 s: upreda neprijatelje iz kruga od 3,2 ka sredini, usporava ih i seče (12 štete, +3 po nivou, na pola sekunde).',
      cd: 12,
      target: 'point',
      range: 8,
      aim: { shape: 'circle', r: 3.2 },
      tags: ['thread', 'aoe'],
      effects: [
        {
          type: 'zone',
          key: 'vreteno',
          radius: 3.2,
          dur: 5,
          tick: 0.5,
          model: 'vreteno',
          effects: [
            { type: 'pull', to: 'point', dist: 0.6 },
            { type: 'status', status: 'slow', dur: 1 },
            { type: 'damage', amount: { base: 12, perLevel: 3 } },
          ],
        },
      ],
      ranks: [
        { level: 4, patch: { vreteno: { dur: 6 } } },
        { level: 7, radius: 1.2 },
        // preobrazaj: na kraju predenja niti se zategnu i vezu sve u krugu
        {
          level: 10,
          add: [
            {
              type: 'delay',
              t: 4,
              radius: 3.2,
              model: 'vreteno-zatezanje',
              effects: [
                { type: 'status', status: 'root', dur: 1.5 },
                { type: 'damage', amount: { base: 60, perLevel: 14 } },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'mokos-tkanica',
      name: 'Tkanica',
      desc: 'Mokoš ogrne družinu tkanjem: junaci u krugu od 7 dobiju štit 100 (+24 po nivou) na 5 s, a 6 s tkanica oko nje daje +3 oklopa i leči 10 (+3 po nivou) svake sekunde.',
      cd: 14,
      target: 'self',
      aim: { shape: 'self', r: 7 },
      tags: ['thread'],
      effects: [
        { type: 'shield', shape: 'allies', radius: 7, amount: { base: 100, perLevel: 24 }, dur: 5 },
        {
          type: 'aura',
          key: 'tkanica',
          radius: 6,
          dur: 6,
          tick: 1,
          model: 'tkanica',
          effects: [
            { type: 'buff', key: 'oklop', stat: 'armor', value: 3, dur: 1.2 },
            { type: 'heal', amount: { base: 10, perLevel: 3 } },
          ],
        },
      ],
      ranks: [
        { level: 4, radius: 1.15 },
        { level: 7, patch: { tkanica: { dur: 8 }, oklop: { value: 5 } } },
        { level: 10, cd: 11 },
      ],
    },
    {
      id: 'mokos-sudbina',
      name: 'Nit sudbine',
      desc: 'Mokoš uzme u ruke niti sudbine: pali junaci ustaju pored nje (40% života), a svi neprijatelji u krugu od 8 dobiju 80 štete (+18 po nivou), vezani su 2 s i obeleženi 5 s.',
      cd: 60,
      target: 'self',
      aim: { shape: 'self', r: 8 },
      tags: ['thread', 'aoe'],
      effects: [
        { type: 'revive', key: 'ustani', pct: 0.4 },
        { type: 'damage', shape: 'circle', at: 'self', radius: 8, amount: { base: 80, perLevel: 18 } },
        { type: 'status', key: 'veza', status: 'root', shape: 'circle', at: 'self', radius: 8, dur: 2 },
        { type: 'status', status: 'marked', shape: 'circle', at: 'self', radius: 8, dur: 5 },
      ],
      ranks: [
        { level: 4, cd: 55 },
        { level: 7, patch: { ustani: { pct: 0.6 }, veza: { dur: 2.5 } } },
        { level: 10, radius: 1.25, patch: { ustani: { pct: 0.8 } } },
      ],
    },
  ],
  transform: {
    level: 10,
    name: 'Mokoš, predilja sveta',
    model: 'mokos',
    scale: 1.1,
    mult: { hp: 1.25, dmg: 1.2, power: 1.3 },
    upgrades: {
      'mokos-niti': { cd: 0.75 },
    },
  },
};
