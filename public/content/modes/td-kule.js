// Kule TD rezima (mod 'td'): pet vrsta iz slovenskih predanja. Sve brojke su ovde; engine (sim/td.js) zna samo
// za opste efekte: `slow` (status pri pogotku), `burn` (gorenje + mali rasprsak), `chain` (munja skace),
// `splash` (udar u krugu, samo po zemlji). Nivoi: [0] je gradnja (cost), [1..] unapredjenja (cost = doplata).
// Model nivoa L je `${model}-${L}` (content/models/props/td-kule.js). Ideje i odnosi su sa stare 2D TD grane
// (public/logic/towers.js na `main`), brojke su podesene za heroje i lavirint na mapi td-hodnici.
export default [
  {
    id: 'strelara',
    name: 'Strelara',
    desc: 'Brza drvena kula sa strelcima. Jeftina, gađa i leteće.',
    model: 'td-strelara',
    projectile: 'strela',
    air: true,
    effect: { type: 'single' },
    levels: [
      { cost: 50, dmg: 33, range: 6, atkCd: 0.7 },
      { cost: 60, dmg: 60, range: 6.5, atkCd: 0.6 },
      { cost: 110, dmg: 105, range: 7, atkCd: 0.5 },
    ],
  },
  {
    id: 'moranin-kamen',
    name: 'Moranin kamen',
    desc: 'Ledeni kamen boginje zime: slaba šteta, ali usporava čudovišta.',
    model: 'td-moranin-kamen',
    projectile: 'led',
    air: true,
    effect: { type: 'slow', status: 'chill', dur: 2 },
    levels: [
      { cost: 70, dmg: 15, range: 5.5, atkCd: 1, slow: 0.3 },
      { cost: 70, dmg: 27, range: 6, atkCd: 0.9, slow: 0.4 },
      { cost: 120, dmg: 45, range: 6.5, atkCd: 0.8, slow: 0.5 },
    ],
  },
  {
    id: 'svarogova-vatra',
    name: 'Svarogova vatra',
    desc: 'Kovačka vatra: pali metu i one oko nje, plamen peče još 3 sekunde.',
    model: 'td-svarogova-vatra',
    projectile: 'baklja',
    air: true,
    effect: { type: 'burn', status: 'burning', dur: 3, radius: 1.2 },
    levels: [
      { cost: 90, dmg: 22, range: 5.5, atkCd: 1.1, dps: 18 },
      { cost: 90, dmg: 38, range: 6, atkCd: 1, dps: 33 },
      { cost: 150, dmg: 60, range: 6.5, atkCd: 0.9, dps: 55 },
    ],
  },
  {
    id: 'perunov-hrast',
    name: 'Perunov hrast',
    desc: 'Gromom pogođen hrast: munja preskače s čudovišta na čudovište.',
    model: 'td-perunov-hrast',
    projectile: 'munja',
    air: true,
    effect: { type: 'chain', falloff: 0.75, reach: 3.5, tags: ['lightning'] },
    levels: [
      { cost: 110, dmg: 45, range: 6, atkCd: 1.3, jumps: 3 },
      { cost: 120, dmg: 80, range: 6.5, atkCd: 1.2, jumps: 4 },
      { cost: 200, dmg: 140, range: 7, atkCd: 1.1, jumps: 5 },
    ],
  },
  {
    id: 'kamenomet',
    name: 'Kamenomet',
    desc: 'Teška sprava od hrastovine: spor kamen koji lomi gomilu. Ne gađa leteće.',
    model: 'td-kamenomet',
    projectile: 'stena',
    air: false,
    effect: { type: 'splash' },
    levels: [
      { cost: 120, dmg: 70, range: 7, atkCd: 2.2, radius: 1.8 },
      { cost: 130, dmg: 120, range: 7.5, atkCd: 2, radius: 2 },
      { cost: 210, dmg: 200, range: 8, atkCd: 1.8, radius: 2.3 },
    ],
  },
];
