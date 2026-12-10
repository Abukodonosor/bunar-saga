// Marko Kraljevic: melee tenk. Buzdovan (sirok zamah, svaki cetvrti udarac tezak), konj Sarac (juris kroz hordu),
// junacko vino (aura koja jaca druzinu) i buzdovan bacen u nebo koji pada na gomilu (ultimate).
export default {
  id: 'marko',
  name: 'Marko Kraljević',
  group: 'predanja',
  class: 'melee',
  role: 'tenk',
  model: 'marko',
  desc: 'Junak sa buzdovanom i konjem Šarcem. Izdržljiv, ruši gomile teškim udarcima i drži stazu sam.',
  base: { hp: 760, dmg: 42, armor: 5, speed: 3.9, range: 1.7, atkCd: 1.15, regen: 2.2 },
  grow: { hp: 80, dmg: 5.2, armor: 0.45, regen: 0.3 },
  // buzdovan opise sirok luk: pogadja sve ispred Marka
  attack: { kind: 'melee', cleave: { arc: 140, r: 2.5, pct: 0.45 } },
  passive: {
    id: 'marko-snaga',
    name: 'Junačka snaga',
    desc: 'Svaki peti udarac buzdovanom je težak: dodatna šteta i kratka omama oko mete (od 7. nivoa svaki četvrti).',
    on: 'hit',
    every: 5,
    tags: ['heavy'],
    effects: [
      { type: 'damage', shape: 'circle', radius: 1.8, amount: { base: 20, perLevel: 6 }, atk: 0.5 },
      { type: 'status', status: 'stun', shape: 'circle', radius: 1.8, dur: 0.5 },
    ],
    ranks: [{ level: 7, every: 4 }],
  },
  abilities: [
    {
      id: 'marko-sarac',
      name: 'Šarčev juriš',
      desc: 'Marko jurne na Šarcu u pravcu nišana: gazi i omamljuje sve na putu. Zid ili stena skraćuju juriš.',
      cd: 9,
      target: 'aim',
      range: 7,
      aim: { shape: 'line', width: 1.8 },
      tags: ['heavy'],
      effects: [
        {
          type: 'dash',
          key: 'konj',
          dist: 6,
          width: 1.8,
          effects: [
            { type: 'damage', amount: { base: 70, perLevel: 18 }, atk: 0.8 },
            { type: 'status', key: 'omama', status: 'stun', dur: 0.6 },
          ],
        },
      ],
      ranks: [
        { level: 4, range: 8, patch: { konj: { dist: 7 } } },
        { level: 7, cd: 7.5, patch: { omama: { dur: 0.9 } } },
        // preobrazaj: Sarac posle jurisa nosi Marka jos par sekundi
        { level: 10, add: [{ type: 'buff', shape: 'self', stat: 'speed', value: 0.4, dur: 3 }] },
      ],
    },
    {
      id: 'marko-skok',
      name: 'Skok sa buzdovanom',
      desc: 'Marko skoči na izabrano mesto i udari buzdovanom o zemlju: šteta, omama i odbacivanje oko doskoka.',
      cd: 10,
      target: 'point',
      range: 7,
      aim: { shape: 'circle', r: 2.5 },
      tags: ['heavy', 'aoe'],
      effects: [
        {
          type: 'leap',
          dist: 7,
          air: 0.5,
          radius: 2.5,
          model: 'buzdovan-udar',
          effects: [
            { type: 'damage', amount: { base: 80, perLevel: 20 }, atk: 1 },
            { type: 'status', key: 'omama', status: 'stun', dur: 0.7 },
            { type: 'knock', dist: 1.2 },
          ],
        },
      ],
      ranks: [
        { level: 4, radius: 1.15 },
        { level: 7, cd: 8, patch: { omama: { dur: 1 } } },
        { level: 10, radius: 1.15 },
      ],
    },
    {
      id: 'marko-vino',
      name: 'Junačko vino',
      desc: 'Marko otpije iz tikvice i nazdravi družini: leči se, a junaci oko njega udaraju jače i brže dok aura traje.',
      cd: 16,
      target: 'self',
      aim: { shape: 'self', r: 5 },
      effects: [
        { type: 'heal', shape: 'self', amount: { base: 100, perLevel: 25 }, pct: 0.05 },
        {
          type: 'aura',
          key: 'aura',
          radius: 5,
          dur: 5,
          tick: 1,
          model: 'vino',
          effects: [
            { type: 'buff', key: 'snaga', stat: 'dmg', value: 0.15, dur: 1.2 },
            { type: 'buff', stat: 'atkSpeed', value: 0.15, dur: 1.2 },
            { type: 'heal', amount: { base: 12, perLevel: 3 } },
          ],
        },
      ],
      ranks: [
        { level: 4, patch: { aura: { dur: 6 } } },
        { level: 7, patch: { snaga: { value: 0.25 } } },
        { level: 10, add: [{ type: 'shield', shape: 'self', amount: { base: 150, perLevel: 30 }, dur: 6 }] },
      ],
    },
    {
      id: 'marko-buzdovan',
      name: 'Buzdovan iz oblaka',
      desc: 'Marko baci buzdovan u nebo i dobije štit; posle trenutka buzdovan pada na gomilu: ogromna šteta, duga omama i odbacivanje.',
      cd: 60,
      target: 'point',
      range: 10,
      aim: { shape: 'circle', r: 4 },
      tags: ['heavy', 'aoe'],
      effects: [
        { type: 'shield', shape: 'self', amount: { base: 250, perLevel: 45 }, dur: 8 },
        { type: 'buff', shape: 'self', stat: 'armor', value: 8, dur: 8 },
        {
          type: 'delay',
          key: 'pad',
          t: 1,
          radius: 4,
          model: 'buzdovan-pad',
          effects: [
            { type: 'damage', amount: { base: 300, perLevel: 55 }, atk: 2 },
            { type: 'status', key: 'omama', status: 'stun', dur: 1.6 },
            { type: 'knock', to: 'point', dist: 2.5 },
          ],
        },
      ],
      ranks: [
        { level: 4, cd: 55 },
        { level: 7, radius: 1.15, patch: { omama: { dur: 2 } } },
        // preobrazaj: buzdovan odskoci i padne jos jednom
        {
          level: 10,
          mult: 1.2,
          add: [
            {
              type: 'delay',
              t: 2,
              radius: 3,
              model: 'buzdovan-pad',
              effects: [
                { type: 'damage', amount: { base: 150, perLevel: 30 }, atk: 1 },
                { type: 'status', status: 'stun', dur: 1 },
              ],
            },
          ],
        },
      ],
    },
  ],
  transform: {
    level: 10,
    name: 'Kraljević Marko na Šarcu',
    model: 'marko-t',
    mult: { hp: 1.3, dmg: 1.3, armor: 3, speed: 1.1 },
    upgrades: {
      'marko-sarac': { cd: 0.7 },
    },
  },
};
