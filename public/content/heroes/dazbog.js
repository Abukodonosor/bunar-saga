// Dazbog: ranged bog sunca. Suncev zrak probija red neprijatelja i pali ih, blesak (odlozen) zaslepljuje gomilu,
// zega ostavlja uzarenu zemlju, a pasiva je suncev krug koji greje druzinu i pece neprijatelje oko njega.
// Ultimate Podne: sunce stane nad njim i osam sekundi pece sve oko njega, a druzinu leci.
export default {
  id: 'dazbog',
  name: 'Dažbog',
  group: 'bogovi',
  class: 'ranged',
  role: 'čarobnjak',
  model: 'dazbog',
  desc: 'Bog sunca. Zrakom pali redove neprijatelja, bleskom ih zaslepljuje, a oko njega je uvek toplo družini.',
  base: { hp: 470, dmg: 36, armor: 2, speed: 4.0, range: 6.5, atkCd: 1.1, regen: 1.5 },
  grow: { hp: 47, dmg: 4.3, armor: 0.25, regen: 0.2 },
  // suncev plamicak: srednje brz, mali rasprsak toplote oko mete
  attack: { kind: 'ranged', projectile: 'sunce', speed: 18, splash: { r: 1, pct: 0.2 } },
  passive: {
    id: 'dazbog-krug',
    name: 'Sunčev krug',
    desc: 'Svake 3 sekunde sunčev krug oko Dažboga leči junake u krugu od 5 (12 + 3 po nivou) i pali neprijatelje u krugu od 3,5 (gore 2 s).',
    on: 'tick',
    every: 3,
    tags: ['fire', 'sun'],
    effects: [
      { type: 'heal', shape: 'allies', radius: 5, amount: { base: 12, perLevel: 3 } },
      {
        type: 'status',
        status: 'burning',
        shape: 'circle',
        at: 'self',
        radius: 3.5,
        dur: 2,
        value: { base: 10, perLevel: 2.5 },
      },
    ],
    ranks: [{ level: 7, every: 2 }],
  },
  abilities: [
    {
      id: 'dazbog-zrak',
      name: 'Sunčev zrak',
      desc: 'Zrak sunca sevne u pravcu nišana (10 polja), probija sve na putu: 80 štete (+20 po nivou) i gorenje 3 s.',
      cd: 8,
      target: 'aim',
      range: 10,
      aim: { shape: 'line', width: 1.4 },
      tags: ['fire', 'sun'],
      effects: [
        {
          type: 'missile',
          key: 'zrak',
          speed: 45,
          range: 10,
          width: 1.4,
          pierce: true,
          model: 'suncev-zrak',
          effects: [
            { type: 'damage', amount: { base: 80, perLevel: 20 } },
            { type: 'status', status: 'burning', dur: 3, value: { base: 18, perLevel: 5 } },
          ],
        },
      ],
      ranks: [
        { level: 4, range: 12, patch: { zrak: { range: 12 } } },
        { level: 7, cd: 6.5 },
        { level: 10, aim: { width: 2 }, patch: { zrak: { width: 2 } } },
      ],
    },
    {
      id: 'dazbog-blesak',
      name: 'Blesak',
      desc: 'Nad tačkom zablista sunce i posle 0,4 s blesne: 50 štete (+12 po nivou) i zaslepljenje 2,5 s u krugu od 3 (promašuju pola udaraca).',
      cd: 11,
      target: 'point',
      range: 8,
      aim: { shape: 'circle', r: 3 },
      tags: ['fire', 'light', 'sun', 'aoe'],
      effects: [
        {
          type: 'delay',
          key: 'blesak',
          t: 0.4,
          radius: 3,
          model: 'blesak',
          effects: [
            { type: 'damage', amount: { base: 50, perLevel: 12 } },
            { type: 'status', key: 'slepilo', status: 'blind', dur: 2.5 },
          ],
        },
      ],
      ranks: [
        { level: 4, radius: 1.15 },
        { level: 7, patch: { slepilo: { dur: 3.5 } } },
        // preobrazaj: blesak i omamljuje
        {
          level: 10,
          patch: {
            blesak: {
              effects: [
                { type: 'damage', amount: { base: 50, perLevel: 12 } },
                { type: 'status', key: 'slepilo', status: 'blind', dur: 3.5 },
                { type: 'status', status: 'stun', dur: 0.6 },
              ],
            },
          },
        },
      ],
    },
    {
      id: 'dazbog-zega',
      name: 'Žega',
      desc: 'Zemlja u krugu od 3 se užari na 5 s: sve na njoj gori (25 štete u sekundi, +6 po nivou) i prima 10 štete na svakih pola sekunde.',
      cd: 13,
      target: 'point',
      range: 8,
      aim: { shape: 'circle', r: 3 },
      tags: ['fire', 'aoe'],
      effects: [
        {
          type: 'zone',
          key: 'zega',
          radius: 3,
          dur: 5,
          tick: 0.5,
          model: 'zega',
          effects: [
            { type: 'status', status: 'burning', dur: 1.5, value: { base: 25, perLevel: 6 } },
            { type: 'damage', amount: { base: 10, perLevel: 3 } },
          ],
        },
      ],
      ranks: [
        { level: 4, patch: { zega: { dur: 6 } } },
        { level: 7, radius: 1.2 },
        // preobrazaj: vazduh treperi od vreline i usporava
        {
          level: 10,
          patch: {
            zega: {
              effects: [
                { type: 'status', status: 'burning', dur: 1.5, value: { base: 25, perLevel: 6 } },
                { type: 'damage', amount: { base: 10, perLevel: 3 } },
                { type: 'status', status: 'slow', dur: 1, value: 0.3, scale: false },
              ],
            },
          },
        },
      ],
    },
    {
      id: 'dazbog-podne',
      name: 'Podne',
      desc: 'Sunce stane nad Dažbogom: sve u krugu od 8 je zaslepljeno 1,5 s, a 8 s aura oko njega peče neprijatelje (40 štete na pola sekunde, +9 po nivou) i leči junake (20, +5 po nivou).',
      cd: 60,
      target: 'self',
      aim: { shape: 'self', r: 8 },
      tags: ['fire', 'sun', 'aoe'],
      effects: [
        { type: 'status', status: 'blind', shape: 'circle', at: 'self', radius: 8, dur: 1.5 },
        {
          type: 'aura',
          key: 'podne',
          radius: 8,
          dur: 8,
          tick: 0.5,
          model: 'podne',
          effects: [
            { type: 'damage', amount: { base: 40, perLevel: 9 } },
            { type: 'status', status: 'burning', dur: 1, value: { base: 15, perLevel: 4 } },
            { type: 'heal', amount: { base: 20, perLevel: 5 } },
          ],
        },
      ],
      ranks: [
        { level: 4, cd: 55 },
        { level: 7, patch: { podne: { dur: 10 } } },
        {
          level: 10,
          radius: 1.2,
          add: [{ type: 'buff', shape: 'allies', radius: 10, stat: 'dmg', value: 0.2, dur: 8 }],
        },
      ],
    },
  ],
  transform: {
    level: 10,
    name: 'Sunce u zenitu',
    model: 'dazbog',
    scale: 1.15,
    mult: { hp: 1.2, dmg: 1.3, power: 1.3 },
    upgrades: {
      'dazbog-zrak': { cd: 0.75 },
      'dazbog-krug': { radius: 1.3 },
    },
  },
};
