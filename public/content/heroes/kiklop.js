// Kiklop: ranged div sa jednim okom. Napad je spora, teska stena koja prska; magije: stena kao skillshot koji
// omamljuje oko pogotka, zrak iz oka koji zaslepljuje (kombinacija sa Bibercetovim lukavstvom), topot koji ga oslobodi
// od gomile i ultimate lavina stena sa vrha planine koja se zavrsi jednom ogromnom stenom.
export default {
  id: 'kiklop',
  name: 'Kiklop',
  group: 'predanja',
  class: 'ranged',
  role: 'strelac',
  model: 'kiklop',
  desc: 'Div sa jednim okom koji baca stene. Spor, ali svaki njegov hitac pogađa celu gomilu.',
  base: { hp: 540, dmg: 44, armor: 3, speed: 3.8, range: 5.5, atkCd: 1.25, regen: 1.8 },
  grow: { hp: 54, dmg: 5.3, armor: 0.25, regen: 0.2 },
  // stena: spor, tezak projektil koji prska oko mete
  attack: { kind: 'ranged', projectile: 'stena', speed: 12, splash: { r: 1.6, pct: 0.6 } },
  passive: {
    id: 'kiklop-snaga',
    name: 'Divovska ruka',
    desc: 'Svaka četvrta bačena stena omami metu 0,6 s i nanese dodatnu štetu oko nje (krug 1,6 m; od 7. nivoa svaka treća).',
    on: 'hit',
    every: 4,
    tags: ['heavy'],
    effects: [
      { type: 'damage', shape: 'circle', radius: 1.6, amount: { base: 22, perLevel: 6 }, atk: 0.3 },
      { type: 'status', status: 'stun', shape: 'target', dur: 0.6 },
    ],
    ranks: [{ level: 7, every: 3 }],
  },
  abilities: [
    {
      id: 'kiklop-stena',
      name: 'Bačena stena',
      desc: 'Kiklop baci veliku stenu u pravcu nišana (11 m): pogađa prvog, a udar oko njega (krug 2,2 m) nanosi štetu i omamljuje 0,8 s.',
      cd: 8,
      target: 'aim',
      range: 11,
      aim: { shape: 'line', width: 1.6 },
      tags: ['heavy', 'aoe'],
      effects: [
        {
          type: 'missile',
          key: 'stena',
          speed: 15,
          range: 11,
          width: 1.6,
          model: 'stena',
          effects: [
            {
              type: 'damage',
              key: 'udar',
              shape: 'circle',
              radius: 2.2,
              amount: { base: 105, perLevel: 24 },
              atk: 0.8,
            },
            { type: 'status', key: 'omama', shape: 'circle', radius: 2.2, status: 'stun', dur: 0.8 },
          ],
        },
      ],
      ranks: [
        { level: 4, cd: 6.5 },
        { level: 7, radius: 1.2, patch: { omama: { dur: 1.1 } } },
        // preobrazaj: stena se raspadne i otkotrlja kroz jos jednog
        { level: 10, mult: 1.2, patch: { stena: { pierce: 1 } } },
      ],
    },
    {
      id: 'kiklop-oko',
      name: 'Zrak iz oka',
      desc: 'Jedino oko sevne pravo napred (9 m): šteta svima u liniji i zaslepljenje 2 s (promašuju polovinu udaraca).',
      cd: 8,
      target: 'aim',
      range: 9,
      aim: { shape: 'line', width: 1.4 },
      tags: ['light'],
      effects: [
        { type: 'damage', shape: 'line', length: 9, width: 1.4, amount: { base: 85, perLevel: 20 }, atk: 0.5 },
        { type: 'status', key: 'slepilo', shape: 'line', length: 9, width: 1.4, status: 'blind', dur: 2 },
      ],
      ranks: [
        { level: 4, range: 10, radius: 1.1 },
        { level: 7, cd: 6.5, patch: { slepilo: { dur: 3 } } },
        // preobrazaj: zrak i obelezava
        { level: 10, add: [{ type: 'status', status: 'marked', shape: 'line', length: 9, width: 1.4, dur: 3 }] },
      ],
    },
    {
      id: 'kiklop-topot',
      name: 'Topot',
      desc: 'Kiklop lupi nogom: neprijatelji u krugu od 3,2 m odbačeni su 3,5 m od njega i usporeni 2 s, a on se 2 s kreće 30% brže i dobije kameni štit.',
      cd: 12,
      target: 'self',
      aim: { shape: 'self', r: 3.2 },
      tags: ['heavy'],
      effects: [
        { type: 'damage', shape: 'circle', at: 'self', radius: 3.2, amount: { base: 50, perLevel: 12 } },
        { type: 'knock', key: 'odbaci', shape: 'circle', at: 'self', radius: 3.2, dist: 3.5 },
        { type: 'status', shape: 'circle', at: 'self', radius: 5.5, status: 'slow', dur: 2 },
        { type: 'buff', shape: 'self', key: 'beg', stat: 'speed', value: 0.3, dur: 2 },
        { type: 'shield', shape: 'self', amount: { base: 90, perLevel: 22 }, dur: 3 },
      ],
      ranks: [
        { level: 4, cd: 10 },
        { level: 7, patch: { odbaci: { dist: 4.5 }, beg: { dur: 3 } } },
        { level: 10, add: [{ type: 'status', status: 'stun', shape: 'circle', at: 'self', radius: 3.2, dur: 0.7 }] },
      ],
    },
    {
      id: 'kiklop-lavina',
      name: 'Lavina stena',
      desc: 'Kiklop otkine vrh planine: 10 stena za 2,5 s pada na izabrano mesto (krug 4 m), svaka šteti i omamljuje; posle 3 s pada i ogromna stena (krug 3 m) sa velikom štetom.',
      cd: 65,
      target: 'point',
      range: 11,
      aim: { shape: 'circle', r: 4 },
      tags: ['heavy', 'aoe'],
      effects: [
        {
          type: 'barrage',
          key: 'lavina',
          count: 10,
          interval: 0.25,
          spread: 4,
          radius: 1.6,
          model: 'stena',
          effects: [
            { type: 'damage', amount: { base: 60, perLevel: 13 }, atk: 0.5 },
            { type: 'status', status: 'stun', dur: 0.4 },
          ],
        },
        {
          type: 'delay',
          key: 'vrh',
          t: 3,
          radius: 3,
          model: 'vrh-planine',
          effects: [
            { type: 'damage', amount: { base: 220, perLevel: 40 }, atk: 1.5 },
            { type: 'knock', to: 'point', dist: 2 },
          ],
        },
      ],
      ranks: [
        { level: 4, cd: 58 },
        { level: 7, patch: { lavina: { count: 14 } } },
        { level: 10, radius: 1.15, mult: 1.15 },
      ],
    },
  ],
  transform: {
    level: 10,
    name: 'Kiklop sa planine',
    // nema posebnog modela preobrazaja: isti model, veci
    model: 'kiklop',
    scale: 1.2,
    mult: { hp: 1.25, dmg: 1.3, armor: 1, speed: 1.05 },
    upgrades: {
      'kiklop-stena': { cd: 0.75 },
    },
  },
};
