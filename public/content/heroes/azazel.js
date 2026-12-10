// Azazel: melee pali. Sve jace magije trose njegov zivot (drain) i pretvaraju ga u razornu stetu; pasiva mu vraca
// zivot udarcima. Krvava zrtva u liniji, crna krila (skok), okovi koji vuku metu do njega i ultimate pakleni pakt:
// aura koja svakog trena trosi njegov zivot i spaljuje sve oko njega.
export default {
  id: 'azazel',
  name: 'Azazel',
  group: 'cudni',
  class: 'melee',
  role: 'borac',
  model: 'azazel',
  desc: 'Pali, troši sopstveni život za razornu štetu. Što više krvari, to jače udara; udarci mu vraćaju život.',
  base: { hp: 720, dmg: 40, armor: 3, speed: 4.2, range: 1.6, atkCd: 1.0, regen: 2 },
  grow: { hp: 74, dmg: 4.8, armor: 0.3, regen: 0.3 },
  // crni mac: sirok, brz luk
  attack: { kind: 'melee', cleave: { arc: 130, r: 2.3, pct: 0.6 } },
  passive: {
    id: 'azazel-krv',
    name: 'Krv za krv',
    desc: 'Svaki udarac mu vrati 8 (+2 po nivou) života; od 7. nivoa i 1% najvećeg života.',
    on: 'hit',
    effects: [{ type: 'heal', key: 'krv', shape: 'self', amount: { base: 8, perLevel: 2 } }],
    ranks: [{ level: 7, patch: { krv: { pct: 0.01 } } }],
  },
  abilities: [
    {
      id: 'azazel-zrtva',
      name: 'Krvava žrtva',
      desc: 'Azazel prospe 12% trenutnog života u liniju od 7 m: svaki neprijatelj prima 3,5 puta potrošen život kao štetu i biva obeležen 3 s.',
      cd: 8,
      target: 'aim',
      range: 7,
      aim: { shape: 'line', width: 1.8 },
      tags: ['dark'],
      effects: [
        {
          type: 'drain',
          key: 'zrtva',
          shape: 'line',
          length: 7,
          width: 1.8,
          cost: 0.12,
          ratio: 3.5,
          amount: { base: 20, perLevel: 6 },
        },
        { type: 'status', shape: 'line', length: 7, width: 1.8, status: 'marked', dur: 3 },
      ],
      ranks: [
        { level: 4, range: 8, radius: 1.12 },
        { level: 7, cd: 6.5, patch: { zrtva: { ratio: 4.2 } } },
        { level: 10, mult: 1.2 },
      ],
    },
    {
      id: 'azazel-krila',
      name: 'Crna krila',
      desc: 'Raširi crna krila i sleti do 7 m dalje: šteta oko doskoka (krug 2,5 m), neprijatelji ućute 1,5 s (ne bacaju magije) i odbačeni su 1 m.',
      cd: 10,
      target: 'point',
      range: 7,
      aim: { shape: 'circle', r: 2.5 },
      tags: ['dark', 'aoe'],
      effects: [
        {
          type: 'leap',
          dist: 7,
          air: 0.6,
          radius: 2.5,
          model: 'crna-krila',
          effects: [
            { type: 'damage', amount: { base: 70, perLevel: 18 }, atk: 0.8 },
            { type: 'status', key: 'tisina', status: 'silence', dur: 1.5 },
            { type: 'knock', dist: 1 },
          ],
        },
      ],
      ranks: [
        { level: 4, cd: 8.5 },
        { level: 7, radius: 1.15, patch: { tisina: { dur: 2.2 } } },
        // preobrazaj: doskok trosi i malo zivota za vise stete
        { level: 10, add: [{ type: 'drain', shape: 'circle', radius: 2.5, cost: 0.05, ratio: 3 }] },
      ],
    },
    {
      id: 'azazel-okovi',
      name: 'Okovi',
      desc: 'Baci užarene okove u pravcu nišana (8 m): prvi pogođeni je dovučen pred Azazela, vezan 1 s i ranjen.',
      cd: 9,
      target: 'aim',
      range: 8,
      aim: { shape: 'line', width: 1.1 },
      tags: ['dark'],
      effects: [
        {
          type: 'missile',
          key: 'okovi',
          speed: 24,
          range: 8,
          width: 1.1,
          model: 'okovi',
          effects: [
            { type: 'damage', amount: { base: 60, perLevel: 15 } },
            { type: 'pull', dist: 8 },
            { type: 'status', key: 'vezan', status: 'root', dur: 1 },
          ],
        },
      ],
      ranks: [
        { level: 4, patch: { okovi: { pierce: 1 } } },
        { level: 7, cd: 7.5, patch: { vezan: { dur: 1.5 } } },
        { level: 10, range: 10, patch: { okovi: { range: 10, pierce: 2 } } },
      ],
    },
    {
      id: 'azazel-pakt',
      name: 'Pakleni pakt',
      desc: 'Azazel sklopi pakt na 8 s: udara 40% jače, a svakih 0,5 s pakao uzme 3% njegovog trenutnog života i spali sve u krugu od 4 m za četvorostruko više.',
      cd: 60,
      target: 'self',
      aim: { shape: 'self', r: 4 },
      tags: ['dark', 'aoe'],
      effects: [
        { type: 'buff', shape: 'self', key: 'bes', stat: 'dmg', value: 0.4, dur: 8 },
        { type: 'buff', shape: 'self', stat: 'speed', value: 0.15, dur: 8 },
        {
          type: 'aura',
          key: 'aura',
          radius: 4,
          dur: 8,
          tick: 0.5,
          model: 'pakleni-pakt',
          effects: [{ type: 'drain', key: 'pakt', cost: 0.03, ratio: 4, amount: { base: 10, perLevel: 3 } }],
        },
      ],
      ranks: [
        { level: 4, cd: 55 },
        { level: 7, radius: 1.15, patch: { pakt: { ratio: 5 } } },
        // preobrazaj: pakt mu na pocetku vrati deo zivota da bi imao sta da trosi
        { level: 10, add: [{ type: 'heal', shape: 'self', pct: 0.2 }] },
      ],
    },
  ],
  transform: {
    level: 10,
    name: 'Azazel neokovani',
    // nema posebnog modela preobrazaja: isti model, veci
    model: 'azazel',
    scale: 1.15,
    mult: { hp: 1.3, dmg: 1.3, armor: 2, speed: 1.05 },
    upgrades: {
      'azazel-zrtva': { cd: 0.75 },
    },
  },
};
