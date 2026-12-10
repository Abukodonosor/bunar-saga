// Gilgames: melee borac, kralj Uruka. Zakrivljeni mac (srednji luk), kraljevski juris kroz hordu, polukruzni zamah
// koji odbacuje, zid od kedra iz Kedrove sume i ultimate: prizove Enkidua (mamac koji drzi hordu) i kraljevu auru.
// Enkidu: divlji covek, Gilgamesov brat po snazi; mamac (taunt) koji horda napada umesto junaka.
// Nema svoj model: koristi Gilgamesov (dvojnik po snazi, kako ga je boginja i stvorila).
const enkidu = dur => ({
  model: 'gilgames',
  hp: { base: 700, perLevel: 90 },
  dmg: { base: 35, perLevel: 6 },
  armor: 4,
  range: 1.6,
  atkCd: 0.9,
  speed: 4.2,
  dur,
  taunt: true,
  radius: 0.45,
});

export default {
  id: 'gilgames',
  name: 'Gilgameš',
  group: 'predanja',
  class: 'melee',
  role: 'borac',
  model: 'gilgames',
  desc: 'Kralj Uruka, dve trećine bog. Obeležava mete zakrivljenim mačem, a sa bratom Enkiduom drži celu stazu.',
  base: { hp: 680, dmg: 44, armor: 4, speed: 4.1, range: 1.7, atkCd: 1.05, regen: 1.8 },
  grow: { hp: 70, dmg: 5.3, armor: 0.4, regen: 0.3 },
  // zakrivljeni mac: srednji, brz luk
  attack: { kind: 'melee', cleave: { arc: 115, r: 2.4, pct: 0.5 } },
  passive: {
    id: 'gilgames-polubog',
    name: 'Dve trećine bog',
    desc: 'Svaki četvrti udarac mačem obeleži metu na 3 s (prima 25% više štete) i nanese dodatnu štetu, a Gilgameša izleči 14 (+3,5 po nivou); od 7. nivoa svaki treći.',
    on: 'hit',
    every: 4,
    tags: ['heavy'],
    effects: [
      { type: 'damage', shape: 'target', amount: { base: 18, perLevel: 5 }, atk: 0.4 },
      { type: 'status', status: 'marked', shape: 'target', dur: 3 },
      { type: 'heal', shape: 'self', amount: { base: 14, perLevel: 3.5 } },
    ],
    ranks: [{ level: 7, every: 3 }],
  },
  abilities: [
    {
      id: 'gilgames-juris',
      name: 'Kraljev juriš',
      desc: 'Gilgameš jurne 6 m u pravcu nišana: šteta i usporenje svima na putu (od 4. nivoa 7 m).',
      cd: 9,
      target: 'aim',
      range: 6,
      aim: { shape: 'line', width: 1.6 },
      tags: ['heavy'],
      effects: [
        {
          type: 'dash',
          key: 'juris',
          dist: 6,
          width: 1.6,
          effects: [
            { type: 'damage', amount: { base: 65, perLevel: 17 }, atk: 0.7 },
            { type: 'status', key: 'uspori', status: 'slow', dur: 1.5 },
          ],
        },
      ],
      ranks: [
        { level: 4, range: 7, patch: { juris: { dist: 7 } } },
        { level: 7, cd: 7.5, patch: { uspori: { dur: 2.2 } } },
        // preobrazaj: posle jurisa udara brze
        { level: 10, add: [{ type: 'buff', shape: 'self', stat: 'atkSpeed', value: 0.35, dur: 4 }] },
      ],
    },
    {
      id: 'gilgames-zamah',
      name: 'Polukružni zamah',
      desc: 'Širok zamah od 160° ispred sebe: šteta i odbacivanje 1 m (od 10. nivoa i obeležava pogođene).',
      cd: 6,
      target: 'aim',
      range: 3.2,
      aim: { shape: 'cone', arc: 160 },
      tags: ['heavy', 'aoe'],
      effects: [
        {
          type: 'damage',
          shape: 'cone',
          radius: 3.2,
          angle: 160,
          amount: { base: 70, perLevel: 18 },
          atk: 1,
        },
        { type: 'knock', key: 'odbaci', shape: 'cone', radius: 3.2, angle: 160, dist: 1 },
      ],
      ranks: [
        { level: 4, radius: 1.15 },
        { level: 7, cd: 5, patch: { odbaci: { dist: 1.5 } } },
        { level: 10, add: [{ type: 'status', status: 'marked', shape: 'cone', radius: 3.2, angle: 160, dur: 3 }] },
      ],
    },
    {
      id: 'gilgames-kedar',
      name: 'Kedrov zid',
      desc: 'Obori kedrove iz Humbabine šume poprečno na nišan: zid od 6 m koji horda ne može da pređe 4 s; ko ga dodirne biva usporen.',
      cd: 15,
      target: 'point',
      range: 7,
      aim: { shape: 'wall', length: 6, width: 1 },
      tags: ['nature'],
      effects: [
        {
          type: 'wall',
          key: 'zid',
          length: 6,
          width: 1,
          dur: 4,
          tick: 0.5,
          model: 'kedrov-zid',
          effects: [{ type: 'status', status: 'slow', dur: 1, value: 0.4, scale: false }],
        },
      ],
      ranks: [
        { level: 4, patch: { zid: { dur: 5 } } },
        { level: 7, radius: 1.3 },
        // preobrazaj: kedar pada na neprijatelje uz zid
        {
          level: 10,
          cd: 12,
          patch: {
            zid: {
              effects: [
                { type: 'status', status: 'slow', dur: 1, value: 0.4, scale: false },
                { type: 'damage', amount: { base: 12, perLevel: 3 } },
              ],
            },
          },
        },
      ],
    },
    {
      id: 'gilgames-enkidu',
      name: 'Enkidu',
      desc: 'Prizove brata Enkidua na izabrano mesto: doskok rani i omamljuje sve u krugu od 3 m, a divlji čovek privlači hordu na sebe 12 s, a Gilgamešova kraljevska aura (6 m, 10 s) daje junacima +20% štete i +3 oklopa.',
      cd: 70,
      target: 'point',
      range: 7,
      aim: { shape: 'circle', r: 3 },
      tags: ['heavy', 'aoe'],
      effects: [
        // Enkidu doskoci medju neprijatelje
        { type: 'damage', shape: 'circle', radius: 3, amount: { base: 160, perLevel: 32 }, atk: 1 },
        { type: 'status', key: 'omama', shape: 'circle', radius: 3, status: 'stun', dur: 1 },
        {
          type: 'summon',
          key: 'enkidu',
          at: 'point',
          unit: enkidu(12),
        },
        {
          type: 'aura',
          key: 'aura',
          radius: 6,
          dur: 10,
          tick: 1,
          model: 'kraljevska-aura',
          effects: [
            { type: 'buff', key: 'snaga', stat: 'dmg', value: 0.2, dur: 1.2 },
            { type: 'buff', stat: 'armor', value: 3, dur: 1.2 },
          ],
        },
      ],
      ranks: [
        { level: 4, cd: 62 },
        { level: 7, patch: { snaga: { value: 0.3 }, enkidu: { unit: enkidu(15) } } },
        // preobrazaj: kraljeva aura i leci
        { level: 10, patch: { aura: { dur: 13 } }, add: [{ type: 'heal', shape: 'allies', radius: 6, pct: 0.15 }] },
      ],
    },
  ],
  transform: {
    level: 10,
    name: 'Gilgameš, koji je video dubine',
    // nema posebnog modela preobrazaja: isti model, veci
    model: 'gilgames',
    scale: 1.15,
    mult: { hp: 1.3, dmg: 1.3, armor: 2, speed: 1.05 },
    upgrades: {
      'gilgames-juris': { cd: 0.7 },
    },
  },
};
