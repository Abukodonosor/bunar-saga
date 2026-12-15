// Odbrana kulama (docs/TD-REDIZAJN.md): junaci se bore kao u Hero Siege-u, a od kula i zidova tim pravi lavirint. Svi igraju na
// istoj mapi, Bunar je u sredini, a cudovista sa svih strana idu najkracim putem; zatvoren put probijaju kroz kule. Pobeda posle poslednjeg
// talasa, poraz kad bunar padne. Sve brojke trajanja i ekonomije su ovde, kule i veze sa junacima u content/td/.
import { statuses, combos } from './rules.js';
import opsada from './opsada.js';
import towers from '../td/kule.js';
import { favorites, kip } from '../td/sinergije.js';

export default {
  id: 'td',
  name: 'Odbrana kulama',
  map: 'td-centar',
  objective: 'obj.td',
  desc: 'Napravite lavirint od zidova i kula, i borite se junacima dok 20 talasa traži put do Bunara.',
  // usporenja raznih kula se nadovezuju (led, blato, tezina, smola), najvise do `slowCap`
  statuses: [...statuses, { id: 'lepak', name: 'U blatu', slow: 0.3 }, { id: 'tezina', name: 'Otežan', slow: 0.2 }],
  slowCap: 0.75,
  combos,
  // bunar se brani malo; cudoviste koje stigne do njega ga udari jednom (`td.leak`) i nestaje
  well: { hp: 4000, armor: 0, r: 1.6, regen: 2, dmg: 40, range: 6, atkCd: 0.6, bossMult: 1 },
  lanes: { min: 2, max: 8 },
  economy: {
    startGold: 400,
    goldShare: 0.35, // ubistvo placa ceo tim: ko leci ili drzi bosa ne zaostaje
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
  // iste zelje i glasanje kao u opsadi
  wishes: { ...opsada.wishes, first: 200, every: 240 },
  // kapije i kule zamka ne postoje u ovom rezimu (odbrana su kule igraca)
  castle: { gates: false, towers: false },
  playerScale: { bossHp: 0.3 },
  bossGrowth: 0.5,
  phases: [{ id: 'kule', kind: 'maze', text: 'phase.td', objective: 'obj.td' }],
  td: {
    // gradnja: kula je `size` x `size` polja, junak gradi do `reach` polja od sebe; prodaja vraca `refund` ulozenog,
    // potpuna popravka (i obnova rusevine) kosta `repair` ulozenog; zivot raste po `hp`; cudovista udaraju kule `siege`
    // puta svoje stete, a bosovi jos `smash` puta jace i sa zahvatom
    build: {
      size: 2,
      reach: 3.5, // od junaka do sredine kule
      refund: 0.7,
      repair: 0.35,
      calm: 2,
      siege: 0.6,
      smash: 1.3,
      hp: [1, 1.5, 2.3, 3.4, 5],
      max: { base: 10, perPlayer: 6 }, // zajednicko ogranicenje tima
      walls: { base: 24, perPlayer: 16 }, // zidovi se broje posebno
    },
    // veze junaka i kula: snaga kule je 1 + zbir (td-towers.js)
    bonds: {
      near: { r: 8, power: 0.25 },
      fav: { power: 0.15, cost: 0.1 },
      charge: { r: 12, t: 6, power: 0.4 },
    },
    favorites,
    // dvostruki stit bosa i super-cudovista: koliko stete prima od jednih kad drugi nisu udarili u poslednjih `t` s
    guard: { t: 4, tower: 0.4, hero: 0.6 },
    // otvorene staze od talasa `wave`, za 1..8 igraca
    lanes: {
      open: [
        { wave: 1, n: [1, 2, 2, 3, 3, 3, 4, 4] },
        { wave: 7, n: [1, 2, 3, 4, 4, 5, 5, 6] },
        { wave: 13, n: [2, 3, 4, 5, 6, 6, 7, 8] },
      ],
    },
    // cudoviste koje stigne do bunara: steta bunaru (puta `boss` / `elite`) i nestaje bez zlata
    leak: { dmg: 50, elite: 3, super: 8, boss: 16 },
    waves: {
      count: 20,
      first: 55, // s gradnje pre prvog talasa
      pause: 30, // s gradnje kad je talas ociscen
      gap: 60, // najduze s od kraja izlaska talasa do sledeceg (i kad stari nije ociscen)
      every: 1.2, // s izmedju dva cudovista na istoj stazi
      solo: 1.6, // sam igrac: vise zlata od cudovista, jer mu niko ne deli zaradu ni kule
      // zivot cudovista po igracu preko prvog, na 10. talasu (raste od nule): tim vredi vise od zbira igraca, ali tek
      // kad ojaca, pa pocetak partije nije tezi
      team: 0.14,
      // hp: 1 + hp*w + hp2*w^2: pocetak blag, kraj jak
      growth: { hp: 0.1, hp2: 0.0085, dmg: 0.07, count: 0.06, gold: 0.02, xp: 0.04 },
      gold: 1.2, // zlato od cudovista u ovom rezimu (kule traze vise zlata nego knjige)
      bonus: { gold: 60, perWave: 10 }, // zlato svakom junaku kad je talas ociscen
      tiers: [
        { from: 0, units: [['drekavac', 16]] },
        {
          from: 2,
          units: [
            ['drekavac', 12],
            ['vukodlak', 6],
          ],
        },
        {
          from: 4,
          units: [
            ['vukodlak', 8],
            ['psoglav', 6],
            ['drekavac', 8],
          ],
        },
        {
          from: 6,
          units: [
            ['bauk', 6],
            ['vukodlak', 8],
            ['rusalka', 4],
          ],
        },
        {
          from: 8,
          units: [
            ['ala', 9],
            ['vukodlak', 8],
            ['psoglav', 4],
          ],
        },
        {
          from: 10,
          units: [
            ['vampir', 8],
            ['bauk', 6],
            ['psoglav', 6],
          ],
        },
        {
          from: 13,
          units: [
            ['todorac', 9],
            ['vampir', 8],
            ['ala', 6],
          ],
        },
        {
          from: 16,
          units: [
            ['oklopni-div', 4],
            ['todorac', 9],
            ['bauk', 7],
            ['ala', 6],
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
    towers: [...towers, kip],
  },
  // pojacani talasi za tezine od 2 navise (sim/surge.js): na svaku granu staze ide druga ceta
  surge: {
    size: 2, // ceta se deli na grane staze
    ramp: 26, // prvih talasa cete su manje (jos nema kula)
    late: 0.1, // kasni talasi su zilaviji: kule inace rastu brze od njih
    cap: 350,
    super: 'oklopni-div',
    superHp: 0.5, // uz dvostruki stit: upola manje zivota nego u opsadi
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
