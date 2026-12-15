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

### Klasa: melee ili ranged

Svaki gotov junak ima `class` i ona se mora slagati sa `attack.kind`. Validator proverava granice klase
(`public/engine/sim/classes.js`, `CLASS_RULES`):

| Klasa    | Život      | Oklop | Domet napada | Napad                                                                         |
| -------- | ---------- | ----- | ------------ | ----------------------------------------------------------------------------- |
| `melee`  | `hp ≥ 550` | `≥ 3` | `≤ 2,6`      | zamah u luku: `cleave: { arc, r, pct }` pogađa SVE neprijatelje u luku        |
| `ranged` | `hp ≤ 560` | `≤ 3` | `≥ 4,5`      | projektil: `projectile` (izgled), `speed` (j/s), opciono `splash: { r, pct }` |

- `cleave.arc` je ugao luka u stepenima (90 = uski ubodi, 150 = širok zamah buzdovanom), `r` domet zamaha od
  junaka, `pct` deo štete koji dobijaju ostali u luku (glavna meta uvek pun udarac). Bez `cleave` melee junak sa
  klasom dobija podrazumevani zamah (120°, domet + 0,8, 60%); `cleave: false` ga gasi. Stari zapis `cleave: 1.2`
  (krug oko mete, 50%) i dalje radi za nacrte.
- Ranged junaci treba da se razlikuju po osećaju: brza munja (`speed: 30`) koja prska, česta varnica (22), spora
  latica (12)...
- Na izboru junaka se prikazuje oznaka klase (`def.class`; simulacija je kopira i u `hero.cls`).

### Pun primer: Zmaj Ognjeni Vuk

```js
// Zmaj Ognjeni Vuk: melee borac sa vatrom. Skoci na gomilu, jurne kroz hordu, vatreni zid, pasiva pali mete.
export default {
  id: 'ognjeni-vuk',
  name: 'Zmaj Ognjeni Vuk',
  group: 'predanja', // predanja | bogovi | vizionari | cudni
  class: 'melee', // melee | ranged (mora da se slaze sa attack.kind)
  role: 'borac',
  model: 'ognjeni-vuk',
  desc: 'Despot sa zmajevskom krvlju. Skače na neprijatelje i ostavlja vatru za sobom.',
  base: { hp: 650, dmg: 40, armor: 3, speed: 4.3, range: 1.7, atkCd: 0.95, regen: 2 },
  grow: { hp: 70, dmg: 5, armor: 0.3, regen: 0.3 }, // po nivou (nivo 1 = base)
  attack: { kind: 'melee', cleave: { arc: 120, r: 2.3, pct: 0.5 } }, // ranged: { kind, projectile, speed, splash? }
  // pasiva: peti, nevidljivi slot; okida se sama
  passive: {
    id: 'ognjeni-vuk-zar',
    name: 'Zmajev žar',
    desc: 'Svaki treći udarac zapali metu.',
    on: 'hit', // hit | kill | tick | damaged
    every: 3, // hit: svaki treći; tick: svake 3 s
    tags: ['fire'],
    effects: [{ type: 'status', status: 'burning', shape: 'target', dur: 3, value: { base: 15, perLevel: 4 } }],
    ranks: [{ level: 7, every: 2 }],
  },
  abilities: [
    {
      id: 'ognjeni-vuk-skok',
      name: 'Vučji skok',
      desc: 'Skoči na izabrano mesto: šteta i omama oko doskoka.',
      cd: 9,
      target: 'point', // tačka: nišan bira smer, bez nišana najgušća gomila u dometu
      range: 7,
      aim: { shape: 'circle', r: 2.5 }, // indikator na tlu (range = range magije)
      tags: ['heavy', 'aoe'],
      effects: [
        {
          type: 'leap',
          dist: 7,
          air: 0.5,
          radius: 2.5,
          effects: [
            { type: 'damage', amount: { base: 80, perLevel: 20 }, atk: 1 }, // bez oblika = krug doskoka
            { type: 'status', key: 'omama', status: 'stun', dur: 0.7 },
          ],
        },
      ],
      ranks: [
        { level: 4, radius: 1.15 }, // veći krug (i indikator)
        { level: 7, cd: 7, patch: { omama: { dur: 1 } } }, // kraće hlađenje, duža omama
        { level: 10, mult: 1.2 }, // jači (uz preobražaj)
      ],
    },
    {
      id: 'ognjeni-vuk-juris',
      name: 'Plameni juriš',
      desc: 'Jurne u pravcu nišana i pali sve na putu.',
      cd: 8,
      target: 'aim', // smer: nišan, inače ka zaključanoj meti / najbližem
      range: 6,
      aim: { shape: 'line', width: 1.6 },
      tags: ['fire'],
      effects: [
        {
          type: 'dash',
          key: 'juris',
          dist: 6,
          width: 1.6,
          effects: [
            { type: 'damage', amount: { base: 60, perLevel: 15 } }, // bez oblika = pređeni put
            { type: 'status', status: 'burning', dur: 2, value: { base: 15, perLevel: 4 } },
          ],
        },
      ],
      ranks: [
        { level: 4, patch: { juris: { dist: 7 } }, range: 7 },
        { level: 7, cd: 6 },
        { level: 10, mult: 1.2 },
      ],
    },
    {
      id: 'ognjeni-vuk-zid',
      name: 'Vatreni zid',
      desc: 'Zid plamena poprečno na nišan: neprijatelji ne prolaze, a ko ga dodirne gori.',
      cd: 14,
      target: 'point',
      range: 7,
      aim: { shape: 'wall', length: 6, width: 0.9 },
      tags: ['fire'],
      effects: [
        {
          type: 'wall',
          key: 'zid',
          length: 6,
          width: 0.9,
          dur: 4,
          tick: 0.5,
          model: 'vatreni-zid',
          effects: [{ type: 'damage', amount: { base: 15, perLevel: 4 } }], // bez oblika = uz zid
        },
      ],
      ranks: [
        { level: 4, patch: { zid: { dur: 5 } } },
        { level: 7, radius: 1.3 },
        { level: 10, cd: 10 },
      ],
    },
    {
      id: 'ognjeni-vuk-gnev',
      name: 'Zmajev gnev',
      desc: 'Šest sekundi plamena aura peče sve oko njega, a junaci pored njega udaraju jače.',
      cd: 60,
      target: 'self',
      aim: { shape: 'self', r: 4 },
      tags: ['fire', 'aoe'],
      effects: [
        {
          type: 'aura',
          key: 'aura',
          radius: 4,
          dur: 6,
          tick: 0.5,
          model: 'zmajev-gnev',
          effects: [
            { type: 'damage', amount: { base: 35, perLevel: 8 } }, // neprijatelji u krugu
            { type: 'buff', stat: 'dmg', value: 0.2, dur: 0.7 }, // saveznici u krugu
          ],
        },
      ],
      ranks: [
        { level: 4, cd: 55 },
        { level: 7, patch: { aura: { dur: 8 } } },
        { level: 10, add: [{ type: 'shield', shape: 'self', amount: { base: 200, perLevel: 40 }, dur: 8 }] },
      ],
    },
  ],
  transform: {
    level: 10,
    name: 'Vuk-zmaj',
    model: 'ognjeni-vuk-t',
    mult: { hp: 1.3, dmg: 1.3, armor: 2, speed: 1.1 }, // hp/dmg/speed/power množe, armor/atkSpeed se dodaju
    upgrades: { 'ognjeni-vuk-juris': { cd: 0.7 } }, // mult, radius, cd (množilac), effects (dodaju se)
  },
  // nova kombinacija koju junak donosi sa sobom (važi za sve u partiji)
  combos: [{ status: 'wet', tag: 'fire', bonus: { mult: 0.7 } }],
};
```

Nacrt (`draft: true`) sme da ima manje od 4 magije, bez klase, pasive, nišana i preobražaja; gotov junak mora imati
klasu, pasivu, tačno 4 magije (Q, W, E, R = ultimate) i `aim` na svakoj magiji sa `target: 'point' | 'aim'`.
Dobar junak meša vrste (skok, juriš, skillshot, zid, aura, prizivanje, privlačenje...), a ultimate menja tok
borbe (oluja koja ga prati, vraćanje palih, mravinjak koji skuplja celu hordu), ne samo „veći krug štete".

### Magija

| Polje     | Značenje                                                                                     |
| --------- | -------------------------------------------------------------------------------------------- |
| `id`      | jedinstven u junaku; ključ za `transform.upgrades`                                           |
| `cd`      | hlađenje u sekundama                                                                         |
| `target`  | `self` (oko junaka), `aim` (smer), `point` (tačka), `enemy` (meta; bez mete se ne baca)      |
| `range`   | domet traženja mete i tačke (i indikatora)                                                   |
| `aim`     | indikator na tlu, vidi ispod                                                                 |
| `ranks`   | unapređenja po nivou junaka, vidi ispod                                                      |
| `tags`    | oznake za kombinacije (`lightning`, `thunder`, `heavy`, `aoe`, `trick`, `fire`, `nature`...) |
| `effects` | niz efekata, izvršavaju se redom (posle `dash`/`blink` sledeći efekti kreću od nove tačke)   |

Brojke su broj ili `{ base, perLevel }` (vrednost na nivou L = `base + perLevel * (L - 1)`). Šteta, lečenje, štit i
`value` statusa se množe **Mudrošću** (snaga magija junaka, iz knjige mudrosti, predmeta i želja); `atk: 1.5` dodaje
1,5 × napad junaka.

**Nišan (`aim`)**: `{ shape, r?, width?, length?, arc? }`, `shape` je `circle` (krug poluprečnika `r` na tački),
`line` (od junaka, širine `width`), `cone` (`arc` stepeni), `point` (marker mete), `self` (krug `r` oko junaka),
`wall` (duž `length` × `width` poprečno na smer, na tački). `range` se ne piše: to je `range` magije (i ranga).
Kako se bira tačka/smer (isto za magiju i indikator; render zove `aimPreview(s, hero, slot)` iz
`engine/sim/heroes.js` i dobija `{ shape, range, r, width, length, x, z, tx, tz, dx, dz, ok }`):

- desna palica / miš (nišan): smer je smer nišana; magija na tačku se lepi za najgušću gomilu u kupi od ±25° u tom
  smeru, inače pada na pun domet; `enemy` uzima najbližeg u kupi;
- bez nišana: zaključana meta, inače najgušća gomila u dometu za tačku (krug `aim.r`), najbliži neprijatelj za smer.

**Rangovi (`ranks`)**: `[{ level, ...izmene }]`, rastući nivoi; na nivou L važe svi rangovi sa `level ≤ L`, redom
(rang 1 = magija kako je napisana). Polja ranga:

| Polje                                           | Značenje                                                                                    |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `cd`, `range`, `name`, `desc`, `tags`, `target` | prepisuju se (`cd` je novo hlađenje u sekundama)                                            |
| `mult`, `radius`                                | množe štetu/lečenje/štit i sve poluprečnike, dužine i indikator (sabiraju se množenjem)     |
| `patch: { kljuc: { polja } }`                   | menja polja efekta sa `key: 'kljuc'` (traži se i u pod-efektima) ili po indeksu `0`, `1`... |
| `add: [efekti]`                                 | dodaje efekte na kraj                                                                       |
| `effects: [efekti]`                             | zamenjuje sve efekte                                                                        |
| `aim: { ... }`                                  | menja polja indikatora                                                                      |
| `every`, `chance`, `below`                      | samo za pasivu                                                                              |

Preporuka: rangovi na nivoima 4, 7 i 10 (10 = preobražaj), uglavnom korisne izmene (domet, trajanje, hlađenje,
broj skokova/prizvanih, omama), a štetu nosi `perLevel`. Preobražaj (`transform.upgrades[id]`) se primenjuje posle
rangova; tamo je `cd` **množilac**.

**Pasiva (`passive`)**: `{ id, name, desc, on, effects, every?, cd?, chance?, below?, range?, tags?, ranks? }`.

| `on`      | Kada                                                   | Meta efekata (`shape: 'target'`) / tačka |
| --------- | ------------------------------------------------------ | ---------------------------------------- |
| `hit`     | osnovni napad pogodi (`every: 4` = svaki četvrti)      | pogođeni                                 |
| `kill`    | junak ili njegov prizvani ubije neprijatelja           | — / mesto ubijenog                       |
| `tick`    | svakih `every` s; sa `range` samo kad je neko u dometu | najbliži u `range`                       |
| `damaged` | junak primi štetu (podrazumevano `cd: 1`)              | napadač                                  |

`cd` je unutrašnje hlađenje, `chance` verovatnoća (0-1), `below` samo ispod tog dela života. Pasiva ne okida samu
sebe (šteta pasive koja ubije ne zove `kill` ponovo).

### Efekti

| `type`    | Šta radi                                                                                                                                                                                                      | Polja                                                                                                            |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `damage`  | šteta neprijateljima u obliku                                                                                                                                                                                 | `amount`, `atk`, oblik                                                                                           |
| `status`  | status neprijateljima (ili saveznicima sa `ally: true`)                                                                                                                                                       | `status`, `dur`, `value` (npr. jačina usporenja, šteta/s gorenja)                                                |
| `heal`    | leči saveznike u obliku (podrazumevano sebe); `well: 1.5` leči i bunar ×1,5                                                                                                                                   | `amount`, `pct` (deo najvećeg života), `well`                                                                    |
| `shield`  | štit koji upija štetu                                                                                                                                                                                         | `amount`, `dur`                                                                                                  |
| `buff`    | privremeno pojačanje                                                                                                                                                                                          | `stat` (`dmg`, `atkSpeed`, `speed`, `armor`), `value`, `dur`                                                     |
| `dash`    | juriš u smeru (sa sudarima); `effects` pogađaju sve na pređenom putu                                                                                                                                          | `dist`, `width`, `effects`                                                                                       |
| `blink`   | skok na tačku ili `behind: true` iza mete                                                                                                                                                                     | `dist`, `behind`                                                                                                 |
| `leap`    | skok u luku na tačku (`air` s u vazduhu, ne hoda i ne napada); pri doskoku `effects` u krugu `radius`                                                                                                         | `dist`, `air`, `radius`, `effects`                                                                               |
| `pull`    | privlači do bacača (`to: 'point'` do tačke); bosovi i zgrade se ne pomeraju                                                                                                                                   | `dist`, `status`, `dur`                                                                                          |
| `knock`   | odbacuje od bacača (`to: 'point'` od tačke)                                                                                                                                                                   | `dist`, `status`, `dur`                                                                                          |
| `chain`   | munja skače s mete na najbliže neprijatelje                                                                                                                                                                   | `amount`, `jumps`, `range`, `falloff`, `status`, `dur`                                                           |
| `missile` | skillshot: leti u smeru (`speed` j/s, do `range`), pogađa prvog (+`pierce` više, `true` = sve); `effects` deluju na pogođenog, `pull` vuče ka bacaču                                                          | `speed`, `range`, `width`, `pierce`, `model`, `effects`                                                          |
| `wall`    | privremeni zid (duž `length` × `width`, poprečno na smer; `orient: 'along'` u smeru) koji protivnička strana ne može da pređe (letači prelaze); `effects` na neprijatelje uz zid svakih `tick` s              | `length`, `width`, `dur`, `tick`, `model`, `effects`                                                             |
| `aura`    | krug oko bacača koji ga prati `dur` s; `effects` svakih `tick` s (lečenje/buff/štit → saveznici u krugu, šteta/status → neprijatelji); ponovno bacanje obnavlja, ne sabira                                    | `radius`, `dur`, `tick`, `model`, `effects`                                                                      |
| `delay`   | odložen udar: upozorenje na tlu odmah, `effects` posle `t` s; `shape` kupa/linija kreće od tačke bacanja u smeru magije, pod-efekti bez oblika dobijaju taj oblik; `hold` = čudovište stoji dok udar ne padne | `t`, `radius`, `at: 'self'`, `shape: circle\|cone\|line`, `angle`, `length`, `width`, `hold`, `model`, `effects` |
| `summon`  | prizvani saveznik (`unit: { model, hp, dmg, range, atkCd, speed, dur, ... }`)                                                                                                                                 | `count`, `at: 'point'`; `taunt`, `attack: 'ranged'`, `onHit`                                                     |
|           | ili čudovište za zlu stranu (`monster: 'drekavac'`)                                                                                                                                                           |                                                                                                                  |
| `zone`    | trajna zona; pod-efekti se ponavljaju na `tick` s                                                                                                                                                             | `radius`, `dur`, `tick`, `at: 'self'`, `follow`, `model`, `effects`                                              |
| `barrage` | kiša udara: `count` udara na nasumičnim tačkama u krugu `spread` (`follow` = ide za bacačem)                                                                                                                  | `count`, `interval`, `spread`, `radius`, `effects`                                                               |
| `execute` | ubija slabu metu (ne bosa, ne zgradu) ispod praga, inače nanosi `amount`                                                                                                                                      | `threshold`, `pct`, `amount`                                                                                     |
| `drain`   | troši deo sopstvenog života (`cost`) i pretvara ga u štetu (`ratio`)                                                                                                                                          | `cost`, `ratio`, `amount`                                                                                        |
| `revive`  | vraća pale junake pored bacača sa `pct` života (`radius` = samo oni u blizini)                                                                                                                                | `pct`, `radius`                                                                                                  |

Svaki efekat sme da ima `key` (ime za `patch` u rangovima). Pod-efekti bez oblika dobijaju oblik roditelja: krug
zone/aure/doskoka/odloženog udara, pređeni put juriša, traka uz zid, pogođena meta projektila.

Oblici (`shape`): `circle` (`radius`; centar je tačka magije, `at: 'self'` = oko junaka), `line` (`length`, `width`,
od junaka u smeru), `cone` (`radius`, `angle` u stepenima), `self`, `allies` (`radius`, savezničke jedinice),
`target` (samo izabrana meta).

### Događaji za efekte (VFX)

Simulacija emituje (`takeEvents`), uz postojeće `hit`, `kill`, `combo`, `pulse`, `chain`, `boom`:

| `e`         | Polja                                                                                                                                                          |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cast`      | `id, hero, ability, slot, ult, rank, shape, x, z, tx, tz, dx, dz, r?`                                                                                          |
| `swing`     | `id, x, z, dx, dz, arc, r, n` — melee zamah (n = pogođenih)                                                                                                    |
| `leap`      | `phase: 'start'` (`id, x, z, tx, tz, t, r`), `'land'` (`id, x, z, r`), `'cancel'` (`id, x, z`); u letu `hero.air` 0..1                                         |
| `wall`      | `phase: 'up'` (`id, kind, side, x, z, ax, az, bx, bz, w, t`), `'down'` (`id`); živi zidovi su u `s.walls`                                                      |
| `aura`      | `phase: 'start'` (`id, hero, kind, x, z, r, t`), `'pulse'` (`id, hero, x, z`), `'end'` (`id, hero`)                                                            |
| `missile`   | `phase: 'fire'` (`id, src, kind, x, z, dx, dz, speed, range, w`), `'hit'` (`id, x, z, target`), `'end'` (`id, x, z`); u letu je u `s.zones` sa `missile: true` |
| `telegraph` | `id, hero, src, boss, kind, x, z, r, t, shape, dx, dz` (+ `angle` kupa, `len, w` linija) — upozorenje odloženog udara                                          |
| `passive`   | `id, passive, on, x, z, target`                                                                                                                                |
| `respawn`   | `revive: true, by` kad je junaka vratila magija                                                                                                                |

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
- `title: 'Čuvar Kedrove šume'` — drugi red najave (ime + titula preko ekrana kad se pojavi);
- `phases: [{ below: 0.5, name: 'Gnev šume', title?, mult: { dmg: 1.3, speed: 1.2, atkCd: 0.8 }, armor?, cast: 0 }]`
  — faza počinje ispod dela života (`below`) ili posle `after` s od pojave (nepobediva Morana); `name` se vidi na
  natpisu, traci bosa i telefonu; `cast` je indeks (ili niz indeksa) magija koje baci odmah;
- magija bosa sme da ima `from` / `until` (indeks faze, 0 = početna): radi samo od faze `from` do pre faze `until`
  (npr. odsečena glava zmaja: `until: 1`; nova magija u gnevu: `from: 2`);
- svaki veliki udarac ide kroz `delay` (upozorenje na tlu, `t` najmanje 0,8 s, `hold: true` za zamah iz mesta);
  `test/bosses.test.js` to proverava za svakog bosa;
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
Prodaja vraća pola cene (`mode.shop.sell`), retki predmet vraća `value`. Da bi se prodavao, dodaj id u ponudu
kule (`content/shops/<vrsta>.js`, `items`) i, za staru mapu sa jednom prodavnicom, u `mode.shop.items`.

Svaki predmet ima i (validator i `test/items.test.js` to proveravaju):

- `rarity`: `'obican' | 'redak' | 'epski' | 'legendarni'` — boja okvira (sivo, plavo, ljubičasto, zlatno);
- `icon`: id pixel ikonice iz `content/icons/` (obično isti kao id predmeta);
- `desc` sa tačnim brojkama ("+18 štete napada"), jer se čita sa kauca i na telefonu.

Recept treba da daje bar zbir statova delova i da bude dostižan: delovi se prodaju (ili padaju sa bosa), a sam
recept je u ponudi neke kule (ili ima `cost: 0` pa se spaja sam). Galerija svih predmeta: `public/dev/items.html`.

### Pixel ikonica

`public/content/icons/<id>.js` + red u `icons/index.js`:

```js
export default {
  id: 'mac',
  rows: [/* tačno 16 redova po 16 znakova; '.' = providno */],
  palette: { w: '#dfe3e8', s: '#9aa1ad', d: '#535a66' /* jedan znak -> boja */ },
};
```

- Crta se unutar 14x14 (red/kolona 1-14): renderer dodaje tamnu konturu od 1 piksela oko silueta.
- Svetlo odozgo-levo: svetla ivica gore-levo, tamna dole-desno; tri tona po materijalu. Prigušene, mat boje
  (dark fantasy), ali silueta mora da se prepozna na 32 px (proveri u galeriji).
- Crtanje: `engine/ui/icons.js` — `iconPixels(icon)` (čisto, RGBA), `iconUrl(icon, scale)` i `iconHtml(icon, px)`
  (kesiran canvas -> dataURL, za HUD i telefon). Prikaz predmeta: `engine/ui/items.js` (`itemCard`, `recipeTree`,
  `usedIn`, `soldAt`).

## Mod

`public/content/modes/<id>.js` + red u `modes/index.js`. Glavni mod je `opsada.js`; sve brojke koje određuju trajanje
partije su tamo.

| Polje                                                               | Značenje                                                                                              |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `objective`, `phases[].text`, `phases[].objective`, `events[].text` | ključevi teksta za telefon i ekran (prevod je posao UI-ja)                                            |
| `statuses`, `combos`                                                | statusi i kombinacije (obično iz `rules.js`)                                                          |
| `well`                                                              | `hp`, `armor`, `regen`, `r`, sopstveni napad `dmg`/`range`/`atkCd`, `bossMult` (boss jače udara)      |
| `lanes`                                                             | `min`, `max` otvorenih staza (otvara se po broju igrača, redom po `order` iz mape)                    |
| `economy`                                                           | `startGold`, `goldShare` (ostali dobijaju 25%), `xpShare`, `xpRadius`, `maxLevel`, `xp`, `respawn`    |
| `shop`                                                              | `items` (šta se prodaje), `sell`, `inArena`                                                           |
| `playerScale`                                                       | `bossHp`, `structureHp` po igraču; `laneShare` (manji talasi kad je junaka manje nego staza)          |
| `bossGrowth`                                                        | koliki deo rasta talasa dobijaju bosovi                                                               |
| `phases`                                                            | niz faza, vrste ispod                                                                                 |
| `events`, `eventPhases`, `eventGap`                                 | događaji, u kojim fazama smeju da počnu, razmak između njih                                           |
| `wishes`                                                            | `first`, `every`, `vote` (s), `offer`, `pool: [{ id, name, desc, stats ili well }]`                   |
| `surge`                                                             | pojačani talasi za težine od 2 naviše: `squads` (čete), `champion`, `cap`, `solo`... (odeljak Težina) |
| `modifiers`                                                         | `[{ id, name, desc, mult }]` — isti množioci, biraju se pre partije                                   |
| `arenaWipe`                                                         | kad tim padne u areni bosa: `wellDamage` (deo bunara), `retry` (s do novog pokušaja)                  |

Vrste faza: `lanes` (`waves`: `first`, `interval`, `growth`, `tiers`, `superEvery`, `super`; `barracks`),
`towers` (`tower`: život, napad, `status` pri pogotku), `final` (`units`, `batches`, `every`, `boss`),
`arenas` (`bosses` redom, `pause`, opciono `arenas` id-jevi arena iz mape). Poslednji boss = pobeda; bunar na 0 = poraz.

Vrste događaja: `farm` (`at`, `dur`, `units`, `every`, `batch`, `mult`, `goal` + `reward.gold` = nagrada svima kad tim
dostigne cilj ubistava), `survive` (`at`, `dur`, `boss`, `reward: { alive, dead }`; pali junaci ne ustaju do kraja),
`guardian` (`kills`, `boss`, `hp`, `reward: { item, gold }`), `hunt` (`unit`, `count`, `dur`, `reward: { gold, item }`).
Svaki ima `text` i `objective` (ključevi teksta). Događaj ide u sobu iz `map.rooms` iste vrste (`kind`), inače u arenu. Događaj se okida po vremenu (`at`, s) ili broju ubistava tima (`kills`), čeka miran
trenutak i teleportuje tim u arenu; glavno bojište tada miruje.

## Težina

Težine su podaci u `public/content/levels/index.js`, redom `n: 1, 2, 3...`. Težina 1 je referenca (validator traži da
bude prazna). Svaka sledeća mora da bude teža u svakoj brojci; to proverava `test/levels.test.js`.

```js
{
  n: 5,
  name: 'Kletva',
  mods: { hp: 1.25, dmg: 1.23, bossHp: 1.24, gold: 0.9, respawn: 1.2, vote: 0.86 }, // isti množioci kao modifiers
  surge: {
    squad: 1.1, // veličina dodatne čete u svakom talasu
    champion: 0.08, // deo čudovišta koja su elitna
    superEvery: 3, superHp: 1.4, // super-creep
    flankEvery: 4, flankLanes: 2, flank: 1.1, // horda sa zatvorenih staza, pravo na kapije
    playerHp: 0.025, // dodatni život čudovišta po igraču posle prvog
  },
  boss: { cd: 0.88, abilities: [poziv, senka] }, // dodatne magije svih bosova (levels/boss-magije.js)
  loot: 2, // koliko još junaka dobija predmet bosa
}
```

Od čega se talasi sastoje kaže mod: `surge: { squads: [{ id, from?, units: [[id, n]] }], champion: { hp, dmg, gold, xp },
cap, solo, size, ramp, late, super }`. `squads` se smenjuju po talasu i stazi (u TD modu po grani staze), `cap` je broj
živih čudovišta preko kog dodatne grupe ne dolaze, `solo` deo koji dobija sam igrač, `ramp` i `late` su za TD (manje
čete na početku, žilaviji kasni talasi). Mehanizam je u `engine/sim/surge.js`.

Merenje botovima: `node tools/bot-balance.mjs --mode=opsada --levels=1,3,5 --players=1,4 --seeds=7,3`.

## Talent stablo

Svaki gotov junak mora da ima stablo: `public/content/talents/<id>.js` + red u `talents/index.js`. `stablo()` sam pravi
čvorove od `abilities[].ranks`, `passive.ranks` i `transform`, zajedno sa opisima, pa pišeš samo ono što je njegovo:

```js
import hero from '../heroes/marko.js';
import { stablo } from './kit.js';

export default stablo(hero, {
  first: 0, // magija (0-2) koju dobija ko ne izabere sam
  order: [0, 1, 2], // redosled kojim ih uzimaju botovi
  stats: [
    { id: 'tvrdoglavost', name: 'Marko se ne savija', desc: '+70 života i +1 oklopa.', stats: { hp: 70, armor: 1 } },
    {
      id: 'teska-ruka',
      name: 'Teška ruka',
      desc: '+5 štete napada i +4% brzine napada.',
      stats: { dmg: 5, atkSpeed: 0.04 },
    },
  ], // po 3 puta (max), statovi kao kod predmeta
});
```

Drugačije stablo se piše i ručno, kao običan spisak čvorova (šema u `docs/TALENTI.md`); validator proverava da svaka
magija ima otključavanje, da rangovi postoje i da `needs` pokazuje na raniji čvor. Nivoi u `ranks` junaka važe samo kad
mod nema `talents`; u stablu su I / II / III od 3. / 6. / 10. nivoa.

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
oblike, vrste faza i događaja, brojke u granicama, 4 magije za svakog junaka koji nije nacrt, opis za svaki predmet;
za gotove junake i klasu (i njene granice), pasivu, `aim` na nišanjenim magijama, rangove (rastući nivoi, poznata
polja, `patch` na postojeći `key`, ispravni efekti posle svakog ranga).
Modeli se proveravaju samo kao string (prave ih drugi). `test/content.test.js` validira ceo sadržaj.

Balans: `test/sim-bot-1.test.js`, `-4`, `-8` igraju celu partiju botovima i proveravaju da traje 20-30 minuta i da
junaci bez akcije izgube. Posle izmene brojki u modu, ovi testovi kažu da li je trajanje i dalje dobro.

## Mapa

Mapa (`public/content/maps/<id>.js`), teren i navigacija su opisani u [MAPA.md](MAPA.md) (piše ih deo tima za mapu).
Simulacija od mape koristi samo: `size`, `well`, `shop` ili `shops`, `teleports`, `farms`, `castle`, `towers`, `rooms`,
`lanes` (`spawn`, `barracks`, `iceTower`, `order`) i `arenas` (`rect`, `entry`, `bossSpawn`, `pillars`, `perches`), i
nav funkcije iz [ENGINE.md](ENGINE.md), odeljak 3 (plus opciono `setBlock`/`clearBlock` iz 7.10).

### TD mapa u editoru

TD mod igra na zajedničkoj mapi `td-centar` ([MAPA.md](MAPA.md) odeljak 11), koja se menja u generatoru; u editoru se
gleda i proverava (`?map=td-centar`). Nova kula: [ENGINE.md](ENGINE.md) 8.1. Ostatak ovog odeljka važi za mape sa zonama.

Mapa sa zonama (npr. `td-hodnici`, odeljak 10) ima staze sa vlasnikom (slot igrača),
zonom gradnje, početnom tačkom i grafom puteva koji se racva i spaja. Sve se menja u editoru:

1. `npm start`, pa `http://localhost:8080/dev/map-editor.html?map=td-hodnici` (ili izaberi mapu u listi). Levo su
   alati, u sredini plan odozgo, desno 3D. Kod TD mape se pojavi panel **„TD: staza, zona, putevi“**.
2. **Izaberi stazu** (lista „Staza“). Njena zona je na planu jače obojena bojom vlasnika, tačke njenih puteva su
   žuti kvadratići, izabrani put je beo. Ispod panela piše koliko ruta staza ima i kako se 120 čudovišta deli po
   granama (`routeFor`).
3. **Vlasnik:** „Vlasnik (slot)“ menja slot staze; boja se uzima iz `PLAYER_COLORS`. Ako je slot već imala druga
   staza, njih dve zamene vlasnike (i početne tačke idu sa slotom).
4. **Zona gradnje:** alat „zona +“ i prevlačenje po planu doda pravougaonik u `build` izabrane staze; „zona −“ i klik
   na pravougaonik ga briše. Zona sme samo na prohodna polja (ostrva i zidovi ostaju van nje) i ne sme preko tuđe zone.
5. **Početna tačka:** alat „start igrača“ i klik stavlja (ili pomera) X vlasnika izabrane staze; mora biti u zoni.
6. **Putevi:** izaberi put (lista „Put“).
   - „tačka (pomeri)“ + prevlačenje pomera najbližu tačku; ista tačka u susednim delovima (racvanje, spajanje) ide
     zajedno, pa graf ostaje spojen.
   - „tačka +“ umeće tačku u najbliži odsečak izabranog puta, „tačka −“ briše unutrašnju tačku.
   - **Racvanje:** „+ grana“ pravi novu granu pored izabrane (isti početak i kraj, unutrašnje tačke 4 polja desno) i
     dodaje je u `next` svakog dela koji je vodio u izabranu; zatim je pomeraj „tačkom“ kroz svoj hodnik. „− put“
     briše deo i veze ka njemu.
   - **Podela:** polja `next` (id-evi odvojeni zarezom), `split` (`even` = ravnomerno, `weights` = po težinama) i
     `weights` (npr. `2, 1`), pa „Primeni“. Spajanje = više grana sa istim `next`.
7. **Pravilo gradnje:** alat „probna kula“ i klik stavlja probnu prepreku (samo u editoru, ne izvozi se) proverom
   `canBuild`: van zone kaže `zone`, a prepreka koja bi zatvorila poslednju otvorenu granu kaže `blocks`. Klik na
   probnu kulu je skida; „Skloni probne kule“ briše sve.
8. **Provera uživo:** lista „Provera“ prikazuje greške `validateMap` posle svake izmene (put preko zida, petlja,
   start van zone, zone se preklapaju, spawn ne stiže do bunara...). Mapa je dobra kad piše „Mapa je ispravna.“
9. **Izvoz:** „Napravi JS modul“ pa „Kopiraj“ i zalepi u `public/content/maps/<id>.js`. Generator pregazi ručne
   izmene ako se ponovo pokrene: trajne izmene `td-hodnici` idu u `gen/td-hodnici.gen.js`, pa
   `node public/content/maps/gen/build.mjs td-hodnici && npx prettier --write public/content/maps/td-hodnici.js`.
   Nova TD mapa se registruje u `public/content/maps/index.js`.

![Editor: TD alati, zona i putevi staze](img/map-td-editor.png)
