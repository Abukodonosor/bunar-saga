# Kako dodati sadržaj (junak, čudovište, boss, predmet, mod)

Status: v1 (2026-12-10). Ugovor između engine-a i sadržaja je u [ENGINE.md](ENGINE.md).

## Pravilo broj jedan

Engine (`public/engine/sim`, `public/engine/content`) **ne zna ni za jednog junaka, čudovište, bosa, predmet, mapu ni
mod po imenu**. Sve je podatak u `public/content/`. Novi sadržaj = **novi fajl + jedan red u `index.js` tog foldera**.
Test `test/content.test.js` proverava i to: ako se id sadržaja pojavi kao string u engine-u, test pada.

Kad nešto ne može da se izrazi podacima, engine dobija novi **opšti** mehanizam (npr. novi tip efekta), nikad poseban
slučaj za jedan sadržaj.

Posle svake izmene: `npm run check` (lint, prettier, testovi; validacija celog sadržaja je deo testova).

## Junak

1. Napravi `public/content/heroes/<id>.js` (id: mala slova, cifre i crtice).
2. Dodaj ga u `public/content/heroes/index.js` (uvoz + red u nizu).
3. Model sa istim id-em pravi deo za modele (`public/content/models/heroes/<id>.js`); preobraženi izgled je
   `<id>-t`. Validator proverava samo da je `model` string.
4. `npm run check`.

### Pun primer: Zmaj Ognjeni Vuk

```js
// Zmaj Ognjeni Vuk: borac iz blizine sa vatrom. Pali hordu, skace na metu, a na 10. nivou postaje vuk-zmaj.
export default {
  id: 'ognjeni-vuk',
  name: 'Zmaj Ognjeni Vuk',
  group: 'predanja', // predanja | bogovi | vizionari | cudni
  role: 'borac',
  model: 'ognjeni-vuk',
  desc: 'Despot sa zmajevskom krvlju. Skače na neprijatelje i ostavlja vatru za sobom.',
  base: { hp: 650, dmg: 40, armor: 3, speed: 4.3, range: 1.7, atkCd: 0.95, regen: 2 },
  grow: { hp: 70, dmg: 5, armor: 0.3, regen: 0.3 }, // po nivou (nivo 1 = base)
  attack: { kind: 'melee', cleave: 1.2 }, // ili { kind: 'ranged', projectile: 'strela', speed: 15 }
  abilities: [
    {
      id: 'ognjeni-vuk-skok',
      name: 'Vučji skok',
      desc: 'Skoči iza mete i ugrize je; meta je obeležena.',
      cd: 7,
      target: 'enemy', // treba neprijatelj u dometu, inače se magija ne baca i hlađenje se ne troši
      range: 8,
      tags: ['trick'],
      effects: [
        { type: 'blink', behind: true, dist: 8 },
        { type: 'damage', shape: 'target', amount: { base: 70, perLevel: 18 }, atk: 1.2 },
        { type: 'status', status: 'marked', shape: 'target', dur: 3 },
      ],
    },
    {
      id: 'ognjeni-vuk-plamen',
      name: 'Zmajev plamen',
      desc: 'Plamen u kupi ispred njega pali neprijatelje.',
      cd: 9,
      target: 'aim', // smer desne palice, inače ka meti / najbližem
      range: 4,
      tags: ['fire', 'aoe'],
      effects: [
        { type: 'damage', shape: 'cone', radius: 4, angle: 80, amount: { base: 90, perLevel: 20 } },
        {
          type: 'status',
          status: 'burning',
          shape: 'cone',
          radius: 4,
          angle: 80,
          dur: 3,
          value: { base: 20, perLevel: 5 },
        },
      ],
    },
    {
      id: 'ognjeni-vuk-krzno',
      name: 'Vučje krzno',
      desc: 'Štit i brži napadi nekoliko sekundi.',
      cd: 15,
      target: 'self',
      effects: [
        { type: 'shield', shape: 'self', amount: { base: 150, perLevel: 35 }, dur: 6 },
        { type: 'buff', shape: 'self', stat: 'atkSpeed', value: 0.35, dur: 6 },
      ],
    },
    {
      id: 'ognjeni-vuk-pozar',
      name: 'Požar',
      desc: 'Vatreni krug koji ga prati 6 sekundi.',
      cd: 55,
      target: 'self',
      tags: ['fire', 'aoe'],
      effects: [
        {
          type: 'zone',
          at: 'self',
          follow: true,
          radius: 3.5,
          dur: 6,
          tick: 0.5,
          model: 'pozar',
          effects: [{ type: 'damage', amount: { base: 45, perLevel: 10 } }], // bez oblika = ceo krug zone
        },
      ],
    },
  ],
  transform: {
    level: 10,
    name: 'Vuk-zmaj',
    model: 'ognjeni-vuk-t',
    mult: { hp: 1.3, dmg: 1.3, armor: 2, speed: 1.1 }, // hp/dmg/speed/power množe, armor/atkSpeed se dodaju
    upgrades: {
      'ognjeni-vuk-plamen': { mult: 1.4, radius: 1.3 }, // jači i veći
      'ognjeni-vuk-skok': { cd: 0.6 }, // kraće hlađenje
    },
  },
  // nova kombinacija koju junak donosi sa sobom (važi za sve u partiji)
  combos: [{ status: 'wet', tag: 'fire', bonus: { mult: 0.7 } }],
};
```

Nacrt (`draft: true`) sme da ima manje od 4 magije i bez preobražaja; gotov junak mora imati tačno 4 (Q, W, E, R).

### Magija

| Polje     | Značenje                                                                                     |
| --------- | -------------------------------------------------------------------------------------------- |
| `id`      | jedinstven u junaku; ključ za `transform.upgrades`                                           |
| `cd`      | hlađenje u sekundama                                                                         |
| `target`  | `self` (oko junaka), `aim` (smer), `point` (tačka: meta ili ispred junaka), `enemy` (meta)   |
| `range`   | domet traženja mete i tačke                                                                  |
| `tags`    | oznake za kombinacije (`lightning`, `thunder`, `heavy`, `aoe`, `trick`, `fire`, `nature`...) |
| `effects` | niz efekata, izvršavaju se redom (posle `dash`/`blink` sledeći efekti kreću od nove tačke)   |

Brojke su broj ili `{ base, perLevel }` (vrednost na nivou L = `base + perLevel * (L - 1)`). Šteta, lečenje, štit i
`value` statusa se množe **Mudrošću** (snaga magija junaka, iz knjige mudrosti, predmeta i želja); `atk: 1.5` dodaje
1,5 × napad junaka.

### Efekti

| `type`    | Šta radi                                                                      | Polja                                                               |
| --------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `damage`  | šteta neprijateljima u obliku                                                 | `amount`, `atk`, oblik                                              |
| `status`  | status neprijateljima (ili saveznicima sa `ally: true`)                       | `status`, `dur`, `value` (npr. jačina usporenja, šteta/s gorenja)   |
| `heal`    | leči saveznike u obliku (podrazumevano sebe); `well: 1.5` leči i bunar ×1,5   | `amount`, `pct` (deo najvećeg života), `well`                       |
| `shield`  | štit koji upija štetu                                                         | `amount`, `dur`                                                     |
| `buff`    | privremeno pojačanje                                                          | `stat` (`dmg`, `atkSpeed`, `speed`, `armor`), `value`, `dur`        |
| `dash`    | juriš u smeru (sa sudarima)                                                   | `dist`                                                              |
| `blink`   | skok na tačku ili `behind: true` iza mete                                     | `dist`, `behind`                                                    |
| `pull`    | privlači do bacača (`to: 'point'` do tačke); bosovi i zgrade se ne pomeraju   | `dist`, `status`, `dur`                                             |
| `knock`   | odbacuje od bacača                                                            | `dist`, `status`, `dur`                                             |
| `chain`   | munja skače s mete na najbliže neprijatelje                                   | `amount`, `jumps`, `range`, `falloff`, `status`, `dur`              |
| `summon`  | prizvani saveznik (`unit: { model, hp, dmg, range, atkCd, speed, dur, ... }`) | `count`, `at: 'point'`; `taunt`, `attack: 'ranged'`, `onHit`        |
|           | ili čudovište za zlu stranu (`monster: 'drekavac'`)                           |                                                                     |
| `zone`    | trajna zona; pod-efekti se ponavljaju na `tick` s                             | `radius`, `dur`, `tick`, `at: 'self'`, `follow`, `model`, `effects` |
| `barrage` | kiša udara: `count` udara na nasumičnim tačkama u krugu `spread`              | `count`, `interval`, `spread`, `radius`, `effects`                  |
| `execute` | ubija slabu metu (ne bosa, ne zgradu) ispod praga, inače nanosi `amount`      | `threshold`, `pct`, `amount`                                        |
| `drain`   | troši deo sopstvenog života (`cost`) i pretvara ga u štetu (`ratio`)          | `cost`, `ratio`, `amount`                                           |

Oblici (`shape`): `circle` (`radius`; centar je tačka magije, `at: 'self'` = oko junaka), `line` (`length`, `width`,
od junaka u smeru), `cone` (`radius`, `angle` u stepenima), `self`, `allies` (`radius`, savezničke jedinice),
`target` (samo izabrana meta).

### Statusi i kombinacije

Statusi su u `public/content/modes/rules.js` (mod ih uvozi): `stun`, `root`, `slow`, `chill`, `charged`, `wet`,
`burning`, `blind`, `marked`, `gathered`, `silence`. Status je skup opštih zastavica: `stun`, `root`, `silence`,
`slow` (deo brzine), `dot` (šteta/s iz `value`), `miss` (verovatnoća promašaja), `vuln` (prima više štete), `armor`.

Kombinacija je pravilo `{ status, tag, bonus }`: kad magija sa oznakom `tag` pogodi metu koja ima `status`, dobija
`bonus.mult` (šteta), `bonus.jumps` i `bonus.range` (za lanac), `bonus.effect` (dodatni efekat na toj meti) i
`bonus.consume` (status se troši). Primeri iz igre: munja na naelektrisanom (Tesla → Perun) skače dalje i jača je;
Vesnino korenje + Perunov grom = dupli pogodak i omama; mravojedov jezik (`gathered`) + magija po površini.

## Čudovište

`public/content/monsters/<id>.js` + red u `monsters/index.js`.

```js
export default {
  id: 'karakondzula',
  name: 'Karakondžula',
  model: 'karakondzula',
  role: 'jurišnik',
  desc: 'Skače na leđa junacima i usporava ih.',
  hp: 200,
  dmg: 15,
  armor: 2,
  speed: 3.6,
  range: 1,
  atkCd: 1, // osnovno, talasi ih jačaju po pravilu moda
  gold: 16,
  xp: 15,
  tags: ['fast'],
  onHit: { status: 'slow', dur: 1.5 }, // svaki udarac usporava
  // opciono: fly: true (leti pravo), projectile: 'kost' (napad izdaleka), lifesteal: 0.5, aggro: 6,
  // radius: 0.5, heavy: true (ne može se privući), behavior: 'flee' (beži od junaka)
  // abilities: [{ id, cd, target, range, when: 'always', effects: [{ type: 'damage', shape: 'target', atk: 1.5 }] }]
};
```

Magije čudovišta koriste iste efekte; brojke najčešće preko `atk` (množilac napada), pa rastu zajedno sa talasima.
Da bi se pojavljivalo, dodaj ga u talase moda (`phases[].waves.tiers[].units`).

## Boss

`public/content/bosses/<id>.js` + red u `bosses/index.js`. Isto kao čudovište, plus:

- `boss: true` (otpornost na omamu i vezivanje, deli zlato i iskustvo celom timu, oznaka na mini-mapi);
- `phases: [{ below: 0.5, mult: { dmg: 1.3, speed: 1.2, atkCd: 0.8 }, cast: 0 }]` — besni ispod dela života i
  odmah baca magiju sa tim indeksom;
- `minions: [{ unit: 'ptica', count: 1, at: 'random' }]` — pratioci koji dolaze sa njim;
- `invulnerableWhile: { alive: 'ptica' }` — neranjiv dok je ta jedinica živa (Baš Čelik i ptica);
- `invulnerable: true` — nikad ne prima štetu (Morana u događaju preživljavanja);
- `drops: ['musin-buzdovan']` — retki predmet za junaka koji je naneo najviše štete.

Boss se koristi iz moda: finalni talas (`final.boss`), arene (`arenas.bosses`) ili događaj (`events[].boss`).

## Predmet

`public/content/items/<id>.js` + red u `items/index.js`. Opis (`desc`) je obavezan i čita se na telefonu.

| `kind`       | Primer                                                                                    |
| ------------ | ----------------------------------------------------------------------------------------- |
| `item`       | `{ cost: 450, stats: { dmg: 18 } }` — zauzima mesto u torbi (6 mesta)                     |
| `consumable` | `{ cost: 60, stack: 5, use: { cd: 2, consume: true, effects: [...] } }` — slaže se        |
| `book`       | `{ permanent: true, cost: 200, costGrowth: 0.1, stats: { dmg: 15 } }` — trajno, bez mesta |
| `rare`       | `{ value: 700, stats: {...} }` — sa bosa ili iz događaja; ne prodaje se u prodavnici      |

Statovi: `hp`, `dmg`, `armor`, `speed`, `atkSpeed`, `power` (Mudrost), `regen`, `range`, `cdr`, `lifesteal`.
Prodaja vraća pola cene (`mode.shop.sell`), retki predmet vraća `value`. Da bi se prodavao, dodaj id u
`mode.shop.items`.

## Mod

`public/content/modes/<id>.js` + red u `modes/index.js`. Glavni mod je `opsada.js`; sve brojke koje određuju trajanje
partije su tamo.

| Polje                                                               | Značenje                                                                                           |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `objective`, `phases[].text`, `phases[].objective`, `events[].text` | ključevi teksta za telefon i ekran (prevod je posao UI-ja)                                         |
| `statuses`, `combos`                                                | statusi i kombinacije (obično iz `rules.js`)                                                       |
| `well`                                                              | `hp`, `armor`, `regen`, `r`, sopstveni napad `dmg`/`range`/`atkCd`, `bossMult` (boss jače udara)   |
| `lanes`                                                             | `min`, `max` otvorenih staza (otvara se po broju igrača, redom po `order` iz mape)                 |
| `economy`                                                           | `startGold`, `goldShare` (ostali dobijaju 25%), `xpShare`, `xpRadius`, `maxLevel`, `xp`, `respawn` |
| `shop`                                                              | `items` (šta se prodaje), `sell`, `inArena`                                                        |
| `playerScale`                                                       | `bossHp`, `structureHp` po igraču; `laneShare` (manji talasi kad je junaka manje nego staza)       |
| `bossGrowth`                                                        | koliki deo rasta talasa dobijaju bosovi                                                            |
| `phases`                                                            | niz faza, vrste ispod                                                                              |
| `events`, `eventPhases`, `eventGap`                                 | događaji, u kojim fazama smeju da počnu, razmak između njih                                        |
| `wishes`                                                            | `first`, `every`, `vote` (s), `offer`, `pool: [{ id, name, desc, stats ili well }]`                |
| `difficulty`                                                        | `easy`, `normal`, `hard`, `extreme`: množioci (`hp`, `dmg`, `speed`, `count`, `gold`, `well`...)   |
| `modifiers`                                                         | `[{ id, name, desc, mult }]` — isti množioci, biraju se pre partije                                |
| `arenaWipe`                                                         | kad tim padne u areni bosa: `wellDamage` (deo bunara), `retry` (s do novog pokušaja)               |

Vrste faza: `lanes` (`waves`: `first`, `interval`, `growth`, `tiers`, `superEvery`, `super`; `barracks`),
`towers` (`tower`: život, napad, `status` pri pogotku), `final` (`units`, `batches`, `every`, `boss`),
`arenas` (`bosses` redom, `pause`, opciono `arenas` id-jevi arena iz mape). Poslednji boss = pobeda; bunar na 0 = poraz.

Vrste događaja: `farm` (`at`, `dur`, `units`, `every`, `batch`, `mult`, `goal` + `reward.gold` = nagrada svima kad tim
dostigne cilj ubistava), `survive` (`at`, `dur`, `boss`, `reward: { alive, dead }`; pali junaci ne ustaju do kraja),
`guardian` (`kills`, `boss`, `hp`, `reward: { item, gold }`), `hunt` (`unit`, `count`, `dur`, `reward: { gold, item }`).
Svaki ima `text` i `objective` (ključevi teksta). Događaj ide u sobu iz `map.rooms` iste vrste (`kind`), inače u arenu. Događaj se okida po vremenu (`at`, s) ili broju ubistava tima (`kills`), čeka miran
trenutak i teleportuje tim u arenu; glavno bojište tada miruje.

## Prodavnica (kula na mapi)

Vrsta prodavnice: `public/content/shops/<vrsta>.js` + red u `shops/index.js`; kula je na mapi u `map.shops`.

```js
export default {
  id: 'oruzje', // vrsta; mapa: shops: [{ id: 'prodavnica-oruzje', kind: 'oruzje', x, z, r: 3 }]
  name: 'Kovačnica',
  model: 'kula-oruzje', // props model kule
  desc: 'Mačevi, prstenje i zubi.',
  items: ['mac', 'prsten-brzine', 'junacki-mac'], // šta prodaje (retki predmeti sa bosa ne mogu)
  // far: true — daleka kula: ne radi iz arene ni za mrtve (skupi predmeti, vredi put)
};
```

Domaćin proverava da je junak u dometu (`r`) BAŠ te kule, da kula ima predmet i zlato. Mapa bez `shops` koristi stari
`map.shop` sa ponudom moda (`mode.shop.items`).

## Predmet sa receptom i napici

Recept: `recipe` (2-4 id-ja delova) + `cost` = doplata. Kupovina recepta troši delove iz torbe; recept sa `cost: 0`
se spoji sam čim su delovi u torbi. Prodaja vraća pola ukupne vrednosti (delovi + doplata).

```js
export default {
  id: 'junacki-mac',
  name: 'Junački mač',
  kind: 'item',
  recipe: ['mac', 'prsten-brzine'],
  cost: 350,
  stats: { dmg: 45, atkSpeed: 0.35 },
  desc: '+45 štete i +35% brzine napada. Spoji Mač i Prsten brzine uz doplatu.',
};
```

Napitak je `consumable` sa `use.consume`; pojavljuje se u brzim mestima (`view.quick`). Pored efekata, `use.refresh: 0.5`
skraćuje preostala hlađenja magija za pola (eliksir oporavka); privremena snaga je `buff` efekat.

## Poboljšanje na nivou

`public/content/upgrades/<id>.js` + red u `upgrades/index.js`. Mod kaže na kojim nivoima se nudi
(`upgrades: { levels: [2, 4, ...], offer: 3, auto: 20 }`); bez izbora `auto` s uzima se prvo.

```js
// stat: trajno, kao predmet (max = koliko puta sme da se izabere)
{ id: 'ostrica', name: 'Oštrica', type: 'stat', max: 3, stats: { dmg: 20 }, desc: 'Trajno +20 štete napada.' }
// magija: jedno mesto (0-3) jače i brže; minLevel = ne nudi se pre tog nivoa
{ id: 'velika-moc', name: 'Velika moć', type: 'ability', slot: 3, minLevel: 6, power: 1.3, cd: 0.85, desc: '...' }
// pasiva: na ubistvo (`on: 'kill'`, opciono `gold`) ili na svakih `every` s (`on: 'tick'`), efekti kao kod magije
{ id: 'gnev-predaka', name: 'Gnev predaka', type: 'passive',
  passive: { on: 'tick', every: 3, effects: [{ type: 'damage', shape: 'circle', at: 'self', radius: 3, amount: 25 }] },
  desc: '...' }
```

## Farma (logor neutralnih čudovišta)

Mapa: `farms: [{ id, x, z, r, tier }]`. Mod: `farms: { first, leash, tiers: [{ tier, respawn, aggro, units, mult }] }`
(`mult`: `hp`, `dmg`, `gold`, `xp` — nagrada za rizik). Logor napada junake koji priđu, ne ide ka bunaru, vraća se
kući i leči kad ode dalje od `leash`; očišćen logor se obnavlja posle `respawn` s, a brojke rastu sa talasima.

## Zamak: kapije i naše kule

Mapa: `castle: { rect, gates: [{ id, x, z, w, rot, lane? }] }` i `towers: [{ id, x, z, kind: 'odbrana', wall? }]`.
Mod: `castle: { reach, gate: { hp, armor, model }, tower: { model, projectile, levels: [{ hp, armor, dmg, range,
atkCd, cost? }] }, repair: { cost, dur, pct }, rebuild: { cost, dur, pct, safeR } }`; težina množi `gateHp` i
`repairCost`. Model kule je `<tower.model>-<nivo>`.

## Bežeća jedinica (ptica, plen lova)

`perch: { scare, react, rest, speed, tired, points }` na jedinici: sedi na tački arene (`arenas[].perches`, ili pored
`pillars`, ili krug), beži kad junak priđe; ranjena je sporija. Oznaka `tags: ['key']` je stavlja na mini-mapu,
`share: 'team'` daje celu nagradu svakom junaku. Događaj `hunt`: `{ kind: 'hunt', at, dur, unit, count, reward }`.

## Validacija

`validate(registry)` iz `public/engine/content/schema.js` vraća niz poruka (`'heroes/marko: ...'`); prazan niz znači da
je sve u redu. Proverava: jedinstvene id-jeve (čudovišta i bosovi dele imena), da svaka referenca postoji (statusi,
jedinice u talasima, pratioci, predmeti u prodavnici i nagradama, magije u `upgrades`), poznate tipove efekata,
oblike, vrste faza i događaja, brojke u granicama, 4 magije za svakog junaka koji nije nacrt, opis za svaki predmet.
Modeli se proveravaju samo kao string (prave ih drugi). `test/content.test.js` validira ceo sadržaj.

Balans: `test/sim-bot-1.test.js`, `-4`, `-8` igraju celu partiju botovima i proveravaju da traje 20-30 minuta i da
junaci bez akcije izgube. Posle izmene brojki u modu, ovi testovi kažu da li je trajanje i dalje dobro.

## Mapa

Mapa (`public/content/maps/<id>.js`), teren i navigacija su opisani u [MAPA.md](MAPA.md) (piše ih deo tima za mapu).
Simulacija od mape koristi samo: `size`, `well`, `shop` ili `shops`, `teleports`, `farms`, `castle`, `towers`, `rooms`,
`lanes` (`spawn`, `barracks`, `iceTower`, `order`) i `arenas` (`rect`, `entry`, `bossSpawn`, `pillars`, `perches`), i
nav funkcije iz [ENGINE.md](ENGINE.md), odeljak 3 (plus opciono `setBlock`/`clearBlock` iz 7.10).
