// Veles: melee bog podzemlja (Navi), stoke, voda i magije. Zmijski stap kvasi mete (kombinacija sa Perunovom i
// Teslinom munjom: stari Perunov neprijatelj se krije u vodi), juris rogovima, mocvara (mokro + zemlja = blato koje
// vezuje), zmija koja klizi kroz hordu i vezuje je, i ultimate iz Navi: tlo se otvori i uvuce hordu, a pali junaci
// se vracaju iz podzemlja.
export default {
  id: 'veles',
  name: 'Veles',
  group: 'bogovi',
  class: 'melee',
  role: 'borac',
  model: 'veles',
  desc: 'Bog podzemlja, stoke i voda. Juriša rogovima, pretvara bojište u močvaru i vraća pale junake iz Navi.',
  base: { hp: 690, dmg: 38, armor: 4, speed: 4.0, range: 2.0, atkCd: 1.05, regen: 2 },
  grow: { hp: 72, dmg: 4.8, armor: 0.4, regen: 0.3 },
  // zmijski stap: dug zamah, sirok luk
  attack: { kind: 'melee', cleave: { arc: 130, r: 2.6, pct: 0.45 } },
  passive: {
    id: 'veles-vode',
    name: 'Gospodar voda',
    desc: 'Svaki treći udarac štapom pokvasi metu 3 s i uspori je (mokre mete jače prima munja; od 7. nivoa svaki drugi).',
    on: 'hit',
    every: 3,
    tags: ['water'],
    effects: [
      { type: 'status', status: 'wet', shape: 'target', dur: 3 },
      { type: 'status', status: 'slow', shape: 'target', dur: 1.5 },
    ],
    ranks: [{ level: 7, every: 2 }],
  },
  abilities: [
    {
      id: 'veles-rogovi',
      name: 'Juriš rogovima',
      desc: 'Veles spusti rogove i jurne 6 m u pravcu nišana: šteta i odbacivanje 1,5 m svima na putu.',
      cd: 9,
      target: 'aim',
      range: 6,
      aim: { shape: 'line', width: 1.8 },
      tags: ['heavy'],
      effects: [
        {
          type: 'dash',
          key: 'juris',
          dist: 6,
          width: 1.8,
          effects: [
            { type: 'damage', amount: { base: 65, perLevel: 17 }, atk: 0.7 },
            { type: 'knock', key: 'odbaci', dist: 1.5 },
          ],
        },
      ],
      ranks: [
        { level: 4, range: 7, patch: { juris: { dist: 7 } } },
        { level: 7, cd: 7.5, patch: { odbaci: { dist: 2.2 } } },
        // preobrazaj: rogovi i omamljuju
        { level: 10, add: [{ type: 'status', shape: 'circle', at: 'self', radius: 2, status: 'stun', dur: 0.8 }] },
      ],
    },
    {
      id: 'veles-mocvara',
      name: 'Močvara',
      desc: 'Iz podzemnih voda izbije močvara (krug 3,5 m, 5 s): neprijatelji u njoj su mokri, usporeni 40% i ranjeni, a junake u njoj podzemne vode leče; kameni i zemljani udarci ih zaglave u blatu.',
      cd: 13,
      target: 'point',
      range: 8,
      aim: { shape: 'circle', r: 3.5 },
      tags: ['water', 'aoe'],
      effects: [
        {
          type: 'zone',
          key: 'mocvara',
          radius: 3.5,
          dur: 5,
          tick: 0.5,
          model: 'mocvara',
          effects: [
            { type: 'status', status: 'wet', dur: 1.5 },
            { type: 'status', key: 'blato', status: 'slow', dur: 0.7, value: 0.4, scale: false },
            { type: 'damage', amount: { base: 12, perLevel: 3 } },
            // podzemne vode lece junake koji stoje u mocvari
            { type: 'heal', key: 'izvor', amount: { base: 8, perLevel: 2.5 } },
          ],
        },
      ],
      ranks: [
        { level: 4, radius: 1.15 },
        { level: 7, patch: { mocvara: { dur: 7 }, blato: { value: 0.5 } } },
        { level: 10, cd: 10 },
      ],
    },
    {
      id: 'veles-zmija',
      name: 'Zmija iz štapa',
      desc: 'Štap se pretvori u zmiju koja klizi 9 m u pravcu nišana kroz celu hordu: svakog ujede, pokvasi i veže 0,8 s.',
      cd: 10,
      target: 'aim',
      range: 9,
      aim: { shape: 'line', width: 1.2 },
      tags: ['nature'],
      effects: [
        {
          type: 'missile',
          key: 'zmija',
          speed: 14,
          range: 9,
          width: 1.2,
          pierce: true,
          model: 'zmija',
          effects: [
            { type: 'damage', amount: { base: 60, perLevel: 15 }, atk: 0.4 },
            { type: 'status', status: 'wet', dur: 3 },
            { type: 'status', key: 'vezan', status: 'root', dur: 0.8 },
          ],
        },
      ],
      ranks: [
        { level: 4, cd: 8.5 },
        { level: 7, patch: { vezan: { dur: 1.2 } } },
        { level: 10, range: 11, patch: { zmija: { range: 11, width: 1.6 } } },
      ],
    },
    {
      id: 'veles-nav',
      name: 'Vrata Navi',
      desc: 'Veles otvori vrata podzemlja: pali junaci se vraćaju iz Navi sa 40% života, a posle 1,2 s tlo na izabranom mestu (krug 4 m) se otvori, uvuče hordu ka sredini, omami je 1,2 s i nanese veliku štetu.',
      cd: 70,
      target: 'point',
      range: 8,
      aim: { shape: 'circle', r: 4 },
      tags: ['aoe'],
      effects: [
        { type: 'revive', key: 'povratak', pct: 0.4 },
        {
          type: 'delay',
          key: 'vrata',
          t: 1.2,
          radius: 4,
          model: 'vrata-navi',
          effects: [
            { type: 'pull', to: 'point', dist: 3, status: 'gathered', dur: 2 },
            { type: 'damage', amount: { base: 240, perLevel: 45 }, atk: 1.5 },
            { type: 'status', key: 'omama', status: 'stun', dur: 1.2 },
            { type: 'status', status: 'wet', dur: 4 },
          ],
        },
      ],
      ranks: [
        { level: 4, cd: 62 },
        { level: 7, patch: { povratak: { pct: 0.55 }, omama: { dur: 1.6 } } },
        { level: 10, radius: 1.15, mult: 1.2 },
      ],
    },
  ],
  transform: {
    level: 10,
    name: 'Veles, gospodar Navi',
    // nema posebnog modela preobrazaja: isti model, veci
    model: 'veles',
    scale: 1.15,
    mult: { hp: 1.3, dmg: 1.3, armor: 2, speed: 1.05 },
    upgrades: {
      'veles-rogovi': { cd: 0.7 },
    },
  },
};
