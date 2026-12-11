// Odbrana kulama: TD rezim na mapi td-hodnici (docs/ENGINE.md, odeljak 8). Junaci trce po mapi, bore se, zaradjuju
// zlato i u zoni svoje staze grade kule od kojih prave lavirint; cudovista idu svojim rutama (racvanje po indeksu,
// sledeca grana kad je put zatvoren) do bunara. Pobeda posle poslednjeg talasa, poraz kad bunar padne.
// Sve brojke koje odredjuju trajanje partije (12-20 min sa tempom 1,25x) su ovde; test/td-mode.test.js ih proverava.
import { statuses, combos } from './rules.js';
import towers from './td-kule.js';

export default {
  id: 'td',
  name: 'Odbrana kulama',
  map: 'td-hodnici',
  objective: 'obj.td',
  desc: 'Gradite kule u svojoj sobi, napravite lavirint i ne pustite čudovišta do bunara.',
  statuses,
  combos,
  // bunar se brani malo; cudoviste koje stigne do njega ga udari jednom (`td.leak`) i nestaje
  well: { hp: 4000, armor: 0, r: 1.6, regen: 2, dmg: 40, range: 6, atkCd: 0.6, bossMult: 1 },
  lanes: { min: 2, max: 8 },
  economy: {
    startGold: 400,
    goldShare: 0.25,
    xpShare: 0.7,
    xpRadius: 10,
    maxLevel: 30,
    xp: { base: 80, perLevel: 45, square: 2 },
    respawn: { base: 3, perLevel: 0.4 },
  },
  shop: {
    items: [
      'napitak',
      'voda-iz-bunara',
      'knjiga-snage',
      'knjiga-vitalnosti',
      'knjiga-mudrosti',
      'knjiga-brzine',
      'cizme',
      'mac',
      'oklop',
      'srce',
      'prsten-brzine',
      'amajlija',
      'zub-vampira',
      'eliksir-oporavka',
      'napitak-snage',
    ],
    name: 'Prodavnica',
    sell: 0.5,
  },
  recall: { channel: 2, cd: 20, padR: 1.5 },
  // talent stablo (docs/TALENTI.md): nivo daje poen; bez izbora se prva magija otkljuca sama posle `first` s
  talents: { first: 20 },
  upgrades: { levels: [2, 4, 6, 8, 11, 14, 17, 20, 24, 28], offer: 3, auto: 20 },
  // kapije i kule zamka ne postoje u ovom rezimu (odbrana su kule igraca)
  castle: { gates: false, towers: false },
  playerScale: { bossHp: 0.3 },
  bossGrowth: 0.5,
  phases: [{ id: 'kule', kind: 'maze', text: 'phase.td', objective: 'obj.td' }],
  td: {
    // gradnja: kula je `size` x `size` polja, junak gradi do `reach` polja od sebe; prodaja vraca `refund` ulozenog
    build: { size: 2, reach: 3.5, refund: 0.7 },
    // staze: aktivne su staze slotova igraca; dok ih ima manje od `min`, dodaju se staze po `order` (zajednicke).
    // min 1: sam igrac ima jednu stazu (sa dve je bot gubio oko 10. talasa: dva lavirinta za jedno zlato)
    lanes: { min: 1, max: 8 },
    // cudoviste koje stigne do bunara: steta bunaru (puta `boss` / `elite`) i nestaje bez zlata
    leak: { dmg: 50, elite: 3, boss: 10 },
    waves: {
      count: 20,
      first: 40, // s gradnje pre prvog talasa
      pause: 8, // s gradnje kad je talas ociscen
      gap: 35, // najduze s od kraja izlaska talasa do sledeceg (i kad stari nije ociscen)
      every: 0.8, // s izmedju dva cudovista na istoj stazi
      growth: { hp: 0.09, dmg: 0.05, count: 0.03, gold: 0.05, xp: 0.05 },
      gold: 1.5, // zlato od cudovista u ovom rezimu (kule traze vise zlata nego knjige)
      bonus: { gold: 50, perWave: 8 }, // zlato svakom junaku kad je talas ociscen
      tiers: [
        { from: 0, units: [['drekavac', 8]] },
        {
          from: 2,
          units: [
            ['drekavac', 6],
            ['vukodlak', 3],
          ],
        },
        {
          from: 4,
          units: [
            ['vukodlak', 4],
            ['psoglav', 3],
            ['drekavac', 4],
          ],
        },
        {
          from: 6,
          units: [
            ['bauk', 3],
            ['vukodlak', 4],
            ['rusalka', 2],
          ],
        },
        {
          from: 8,
          units: [
            ['ala', 5],
            ['vukodlak', 4],
          ],
        },
        {
          from: 10,
          units: [
            ['vampir', 4],
            ['bauk', 3],
            ['psoglav', 3],
          ],
        },
        {
          from: 13,
          units: [
            ['todorac', 5],
            ['vampir', 4],
            ['ala', 3],
          ],
        },
        {
          from: 16,
          units: [
            ['oklopni-div', 2],
            ['todorac', 5],
            ['bauk', 4],
            ['ala', 3],
          ],
        },
      ],
      // svaki `bossEvery`-ti talas: boss na svakoj aktivnoj stazi (zivot `bossHp` od punog) + pola obicne pratnje
      bossEvery: 5,
      bosses: [
        { unit: 'musa', hp: 0.06 },
        { unit: 'humbaba', hp: 0.06 },
        { unit: 'babaroga', hp: 0.07 },
        { unit: 'zmaj', hp: 0.1 },
      ],
    },
    towers,
  },
  // pojacani talasi za tezine od 2 navise (sim/surge.js): na svaku granu staze ide druga ceta
  surge: {
    size: 2.5, // ceta se deli na grane staze
    ramp: 8, // prvih talasa cete su manje (jos nema kula)
    late: 0.1, // kasni talasi su zilaviji: kule inace rastu brze od njih
    cap: 350,
    super: 'oklopni-div',
    champion: { hp: 2.2, dmg: 1.4, gold: 2.2, xp: 2.2 },
    squads: [
      { id: 'brzi', units: [['drekavac', 4]] },
      { id: 'vukovi', from: 2, units: [['vukodlak', 3]] },
      {
        id: 'strelci',
        from: 4,
        units: [
          ['psoglav', 2],
          ['rusalka', 1],
        ],
      },
      {
        id: 'tenkovi',
        from: 6,
        units: [
          ['bauk', 2],
          ['rusalka', 1],
        ],
      },
      { id: 'letaci', from: 8, units: [['ala', 3]] },
      { id: 'krvopije', from: 10, units: [['vampir', 3]] },
      { id: 'jurisnici', from: 13, units: [['todorac', 3]] },
    ],
  },
};
