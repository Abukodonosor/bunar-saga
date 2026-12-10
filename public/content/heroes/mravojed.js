// Covek mravojed: melee borac. Jezik (skillshot) dovuce metu pred njega i skupi je (kombinacija sa magijama po
// povrsini), mravi grizu, gozba guta slabe, a mravinjak skuplja celu hordu na jedno mesto i radja mrave.
const ant = (dur, hp = { base: 90, perLevel: 18 }) => ({
  model: 'ant',
  hp,
  dmg: { base: 14, perLevel: 3.5 },
  range: 1,
  atkCd: 0.8,
  speed: 4.5,
  dur,
});

export default {
  id: 'mravojed',
  name: 'Čovek mravojed',
  group: 'cudni',
  class: 'melee',
  role: 'borac',
  model: 'mravojed',
  desc: 'Čudni junak dugog jezika. Privlači neprijatelje, guta slabe i priziva vojsku mrava.',
  base: { hp: 680, dmg: 38, armor: 4, speed: 4.1, range: 1.8, atkCd: 1.0, regen: 2 },
  grow: { hp: 70, dmg: 4.8, armor: 0.35, regen: 0.3 },
  // kandze i jezik: srednji luk
  attack: { kind: 'melee', cleave: { arc: 100, r: 2.3, pct: 0.4 } },
  passive: {
    id: 'mravojed-sit',
    name: 'Sit mravojed',
    desc: 'Svaki pojedeni neprijatelj ga malo izleči (od 7. nivoa ga i razbesni: kratko jači udarci).',
    on: 'kill',
    effects: [{ type: 'heal', shape: 'self', amount: { base: 8, perLevel: 2 }, pct: 0.015 }],
    ranks: [{ level: 7, add: [{ type: 'buff', shape: 'self', stat: 'dmg', value: 0.15, dur: 3 }] }],
  },
  abilities: [
    {
      id: 'mravojed-jezik',
      name: 'Dugi jezik',
      desc: 'Jezik poleti u pravcu nišana, zalepi se za prvog neprijatelja i dovuče ga pred mravojeda, omamljenog i „skupljenog".',
      cd: 8,
      target: 'aim',
      range: 8,
      aim: { shape: 'line', width: 1.2 },
      effects: [
        {
          type: 'missile',
          key: 'jezik',
          speed: 26,
          range: 8,
          width: 1.2,
          model: 'jezik',
          effects: [
            { type: 'damage', amount: { base: 50, perLevel: 12 } },
            { type: 'pull', dist: 8, status: 'gathered', dur: 2.5 },
            { type: 'status', status: 'stun', dur: 0.5 },
          ],
        },
      ],
      ranks: [
        { level: 4, cd: 7 },
        // jezik se lepi za vise njih odjednom
        { level: 7, patch: { jezik: { pierce: 2 } } },
        { level: 10, range: 10, patch: { jezik: { range: 10 } } },
      ],
    },
    {
      id: 'mravojed-mravi',
      name: 'Mravlja vojska',
      desc: 'Priziva mrave koji grizu neprijatelje oko mravojeda.',
      cd: 14,
      target: 'self',
      effects: [{ type: 'summon', key: 'mravi', count: 3, unit: ant(10) }],
      ranks: [
        { level: 4, patch: { mravi: { count: 4 } } },
        { level: 7, patch: { mravi: { count: 5 } } },
        { level: 10, patch: { mravi: { count: 6 } } },
      ],
    },
    {
      id: 'mravojed-gozba',
      name: 'Gozba',
      desc: 'Proguta slabog neprijatelja u celosti i izleči se; jakoj meti samo nanese štetu.',
      cd: 10,
      target: 'enemy',
      range: 3,
      aim: { shape: 'point' },
      effects: [
        {
          type: 'execute',
          key: 'gutljaj',
          threshold: { base: 200, perLevel: 45 },
          pct: 0.25,
          amount: { base: 80, perLevel: 18 },
        },
        { type: 'heal', shape: 'self', amount: { base: 60, perLevel: 15 } },
      ],
      ranks: [
        { level: 4, range: 3.5 },
        { level: 7, cd: 8, patch: { gutljaj: { pct: 0.3 } } },
        { level: 10, patch: { gutljaj: { pct: 0.35 } } },
      ],
    },
    {
      id: 'mravojed-mravinjak',
      name: 'Mravinjak',
      desc: 'Podigne ogroman mravinjak: neprijatelji u krugu su uvučeni ka sredini, usporeni i ujedani, a iz njega stalno izlaze mravi.',
      cd: 60,
      target: 'point',
      range: 7,
      aim: { shape: 'circle', r: 4.5 },
      tags: ['aoe'],
      effects: [
        {
          type: 'zone',
          key: 'mravinjak',
          radius: 4.5,
          dur: 9,
          tick: 1,
          model: 'mravinjak',
          effects: [
            { type: 'pull', to: 'point', dist: 1.2, status: 'gathered', dur: 1.2 },
            { type: 'damage', amount: { base: 45, perLevel: 10 } },
            { type: 'status', status: 'slow', dur: 1.2, value: 0.35, scale: false },
            { type: 'summon', key: 'mrav', at: 'point', unit: ant(6) },
          ],
        },
      ],
      ranks: [
        { level: 4, cd: 55 },
        { level: 7, radius: 1.15, patch: { mravinjak: { dur: 11 } } },
        { level: 10, patch: { mrav: { count: 2 } } },
      ],
    },
  ],
  transform: {
    level: 10,
    name: 'Kralj mravojeda',
    model: 'mravojed-t',
    mult: { hp: 1.3, dmg: 1.3, armor: 2 },
    upgrades: {
      'mravojed-mravinjak': { mult: 1.15 },
    },
  },
};
