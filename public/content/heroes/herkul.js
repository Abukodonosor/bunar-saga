// Herkules: melee tenk sa toljagom i kozom nemejskog lava. Skok sa toljagom na gomilu, stena bacena pravo kroz
// hordu (skillshot koji odbacuje), aura snage za druzinu i ultimate „Dvanaest podviga": dvanaest udaraca koji ga
// prate dok je pod stitom lavlje koze.
export default {
  id: 'herkul',
  name: 'Herkules',
  group: 'predanja',
  class: 'melee',
  role: 'tenk',
  model: 'herkul',
  desc: 'Junak dvanaest podviga. Koža nemejskog lava ga štiti, a toljaga i bačene stene rasturaju hordu.',
  base: { hp: 760, dmg: 40, armor: 5, speed: 3.9, range: 1.7, atkCd: 1.15, regen: 2 },
  grow: { hp: 76, dmg: 4.9, armor: 0.4, regen: 0.3 },
  // toljaga: najsiri luk, sporo
  attack: { kind: 'melee', cleave: { arc: 150, r: 2.5, pct: 0.5 } },
  passive: {
    id: 'herkul-koza',
    name: 'Koža nemejskog lava',
    desc: 'Kad primi štetu, lavlja koža ga zaštiti štitom od 60 (+15 po nivou) na 3 s; jednom u 6 s (od 7. nivoa u 4 s).',
    on: 'damaged',
    cd: 6,
    effects: [{ type: 'shield', shape: 'self', amount: { base: 60, perLevel: 15 }, dur: 3 }],
    ranks: [{ level: 7, cd: 4 }],
  },
  abilities: [
    {
      id: 'herkul-skok',
      name: 'Skok sa toljagom',
      desc: 'Herkules skoči do 7 m i udari toljagom o zemlju: šteta, omama 0,6 s i odbacivanje oko doskoka (krug 2,6 m).',
      cd: 10,
      target: 'point',
      range: 7,
      aim: { shape: 'circle', r: 2.6 },
      tags: ['heavy', 'aoe'],
      effects: [
        {
          type: 'leap',
          dist: 7,
          air: 0.55,
          radius: 2.6,
          model: 'toljaga-udar',
          effects: [
            { type: 'damage', amount: { base: 80, perLevel: 20 }, atk: 1 },
            { type: 'status', key: 'omama', status: 'stun', dur: 0.6 },
            { type: 'knock', dist: 1.3 },
          ],
        },
      ],
      ranks: [
        { level: 4, radius: 1.15 },
        { level: 7, cd: 8, patch: { omama: { dur: 0.9 } } },
        { level: 10, mult: 1.2 },
      ],
    },
    {
      id: 'herkul-stena',
      name: 'Bačena stena',
      desc: 'Baci stenu pravo u pravcu nišana (10 m): prolazi kroz prva dva neprijatelja, nanosi štetu i odbacuje ih 2 m.',
      cd: 8,
      target: 'aim',
      range: 10,
      aim: { shape: 'line', width: 1.4 },
      tags: ['heavy'],
      effects: [
        {
          type: 'missile',
          key: 'stena',
          speed: 22,
          range: 10,
          width: 1.4,
          pierce: 1,
          model: 'stena',
          effects: [
            { type: 'damage', amount: { base: 75, perLevel: 18 }, atk: 0.8 },
            { type: 'knock', key: 'odbaci', dist: 2 },
            { type: 'status', status: 'slow', dur: 1.5 },
          ],
        },
      ],
      ranks: [
        { level: 4, patch: { stena: { pierce: 2 } } },
        { level: 7, cd: 6.5, patch: { odbaci: { dist: 2.6 } } },
        // preobrazaj: stena leti kroz sve
        { level: 10, range: 12, patch: { stena: { pierce: true, range: 12 } } },
      ],
    },
    {
      id: 'herkul-snaga',
      name: 'Herkulova snaga',
      desc: 'Herkules podigne toljagu: 6 s aura od 4,5 m daje junacima +15% štete i +2 oklopa, a on sam udara 30% brže.',
      cd: 16,
      target: 'self',
      aim: { shape: 'self', r: 4.5 },
      effects: [
        { type: 'buff', shape: 'self', key: 'brzina', stat: 'atkSpeed', value: 0.3, dur: 6 },
        {
          type: 'aura',
          key: 'aura',
          radius: 4.5,
          dur: 6,
          tick: 1,
          model: 'herkulova-snaga',
          effects: [
            { type: 'buff', key: 'snaga', stat: 'dmg', value: 0.15, dur: 1.2 },
            { type: 'buff', stat: 'armor', value: 2, dur: 1.2 },
          ],
        },
      ],
      ranks: [
        { level: 4, patch: { aura: { dur: 8 }, brzina: { dur: 8 } } },
        { level: 7, patch: { snaga: { value: 0.25 } } },
        { level: 10, cd: 12 },
      ],
    },
    {
      id: 'herkul-podvizi',
      name: 'Dvanaest podviga',
      desc: 'Herkules krene u podvige: 12 udaraca toljagom (po 0,4 s) pada oko njega dok hoda, svaki šteti i kratko omamljuje; lavlja koža daje štit i +6 oklopa 6 s.',
      cd: 65,
      target: 'self',
      aim: { shape: 'self', r: 4 },
      tags: ['heavy', 'aoe'],
      effects: [
        { type: 'shield', shape: 'self', key: 'stit', amount: { base: 220, perLevel: 40 }, dur: 6 },
        { type: 'buff', shape: 'self', stat: 'armor', value: 6, dur: 6 },
        {
          type: 'barrage',
          key: 'podvizi',
          at: 'self',
          follow: true,
          count: 12,
          interval: 0.4,
          spread: 4,
          radius: 1.8,
          model: 'toljaga-udar',
          effects: [
            { type: 'damage', amount: { base: 70, perLevel: 14 }, atk: 0.6 },
            { type: 'status', status: 'stun', dur: 0.35 },
          ],
        },
      ],
      ranks: [
        { level: 4, cd: 58 },
        { level: 7, radius: 1.15 },
        // preobrazaj: lavlja koza stiti i druzinu oko njega
        {
          level: 10,
          mult: 1.2,
          add: [{ type: 'shield', shape: 'allies', radius: 6, amount: { base: 100, perLevel: 20 }, dur: 6 }],
        },
      ],
    },
  ],
  transform: {
    level: 10,
    name: 'Herkules besmrtni',
    // nema posebnog modela preobrazaja: isti model, veci
    model: 'herkul',
    scale: 1.15,
    mult: { hp: 1.3, dmg: 1.3, armor: 3, speed: 1.05 },
    upgrades: {
      'herkul-skok': { cd: 0.75 },
    },
  },
};
