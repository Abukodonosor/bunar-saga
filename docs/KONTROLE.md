# Kontrole i inventar (hero siege)

Status: v3 (2026-12-11): tastatura 1-4 / Z X C V B N, gledalac, Auto i botovi (odeljak 2); v2: prikazi A/B,
podešavanja palica, snimci (odeljci 7-8). Dopuna za [ENGINE.md](ENGINE.md), odeljak 6, i [PLAN-HERO-SIEGE.md](PLAN-HERO-SIEGE.md),
odeljak 11. Kod: `public/engine/input/`, `public/engine/net/protocol.js`, `public/phone/`, `public/dev/pad.html`.

## 1. Telefon kao kontroler (glavni način)

Telefon se drži **položeno (landscape)**, sa dva palca. Uspravno takođe radi (traka gore u dva reda, palice i luk
magija dole). Raspored je **jednostavan i isti u A i B**: na ekranu su samo dve palice, četiri velike magije oko desnog
palca i jedna traka gore (život, iskustvo, zlato + red malih ikonica, ≥ 36 px). Sve ostalo je iza ikonica.

![A položeno](img/phone-simple-a-landscape.png) ![A uspravno](img/phone-simple-a-portrait.png)
![B](img/phone-simple-b.png) (pre: `img/phone-simple-before-*.png`)

| Šta                | Kako                                                                                                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hodanje            | **leva palica**: palac spusti bilo gde na levoj polovini ekrana, tu je centar palice; vuci u smeru hoda                                                                           |
| Nišan              | **desna palica**: palac na desnoj polovini (levo od luka magija); junak puca u tom smeru dok držiš                                                                                |
| Automatski napad   | pusti desnu palicu: junak sam bira najbližeg neprijatelja (ili zaključanu metu)                                                                                                   |
| Magije             | 4 velika kruga u luku u donjem desnom uglu (ultimate u samom uglu); ako desna palica nišani, magija ide u taj smer                                                                |
| Parry / izmicanje  | okruglo **kontekstno dugme** uz desni palac (levo od torbe): melee pare, ostali izmiču, pun brojač = završni udarac; crveno kad najavljen udarac pada na junaka (`docs/KOMBO.md`) |
| Ikonice gore       | redom: **AUTO**, **Kući**, alat (samo kad ima šta da se popravi ili gradi),                                                                                                       |
|                    | **Prodavnica** (bleda; zlatna i trepće kad je kula u dometu), **Mapa** (traka = bunar), prikaz A/B, ⚙                                                                             |
| Zaključavanje mete | ikonica **Mapa** → dodir na mapu: domaćin zaključa najbližeg neprijatelja; u B i kratak dodir na neprijatelja u 3D                                                                |
| Meta               | mala kartica ispod trake, samo dok je meta zaključana; crveno ✕ je otključa                                                                                                       |
| Torba (6 mesta)    | uvek na ekranu, tik iznad magija (položeno 2×3, uspravno jedan red): dodir na napitak = popij, dodir na drugi predmet ili duže držanje napitka = kartica (opis, **Prodaj**)       |
| Mini-mapa          | uvek u uglu, providna; dodir je uveća (tu se bira meta)                                                                                                                           |
| Radnja             | ikonica **Prodavnica**: nikad se ne otvara sama; daleko od kule kaže „zatvorena”                                                                                                  |
| Želja tima, izbor  | i dalje iskaču sami (traže odgovor): 3 želje sa odbrojavanjem; 3 kartice poboljšanja na novom nivou                                                                               |
| Smrt               | natpis „Pao si! Ustaješ za N s"; torba i radnja i dalje rade                                                                                                                      |
| Jezik, prikaz      | u ⚙ (jezik, A/B, palice, grafika); uspravno se A/B menja samo tu (B traži položeno)                                                                                               |

Paneli (torba, radnja, mapa, alat) počinju ispod trake, pa ista ikonica i zatvara panel. Mesta magija i centri
nepokretnih palica dolaze iz istog čistog modula (`public/phone/layout.js`: `abilityArc`, `stickAnchors`,
test `test/phone-layout.test.js`), pa se nišan i magije ne preklapaju ni na jednom ekranu, ni za levake (sve se ogleda).
Pixel ikonice trake su u `public/phone/hud-icons.js` (isti oblik kao ikonice predmeta).

**Auto**: ikonica **AUTO** šalje `{ k: 'auto', v: true | false }`. Dok domaćin javlja `view.auto: true`, ikonica je
zelena sa zlatnim prstenom, a u statusu trepće **AUTO** (i u B, preko sveta). Dodir palice, magije ili akcije vraća
kontrolu igraču: domaćin sam gasi auto, telefon samo prikazuje pogled.

Palice: mrtva zona 18% poluprečnika; centar „klizi" za palcem kad ode dalje od poluprečnika (palac nikad ne ispadne
iz palice); svaka palica ima svoj `pointerId`, pa obe rade istovremeno; treći prst na istoj polovini se ignoriše.
Telefon kratko vibrira na magiju, kupovinu, zaključavanje, glas, smrt i novi nivo (gde uređaj to podržava).

## 2. Računar (tastatura + miš)

U lobiju računar bira **„Igram sa računara (WASD + miš)"** ili **„Samo gledam"** (dugmad levo dole, pamti se u
`localStorage 'tda.hostPlays'`; spisak igrača pokazuje „računar · igra" ili „Računar · samo gleda"). Izbor se menja
i usred partije (taster **O** ili dugme u traci partije desno gore). Isti fizički taster znači jedno u jednom
kontekstu: kad računar igra, WASD hoda junakom; kad gleda, WASD pomera kameru. Tasteri partije (P, zarez/tačka, O,
M) važe u oba konteksta i ne preklapaju se ni sa jednim od njih (test: `test/input-keymap.test.js`).

### 2.1 Igrač (računar igra)

**Kolona akcija** (`public/siege/action-col.js`): uska kolona uz levu ivicu ekrana, ikonice jedna ispod druge.

- **T** talenti, **G** gradnja (samo u Odbrani kulama), **E** prodavnica, **F** torba, **R** povratak. Klik je isto
  što i taster.
- Ikone su male (38 px) i poluprovidne dok miruju, a pune na hover. Slovo tastera je sitno u uglu, a brojači su mali:
  neiskorišćeni poeni, kule `9/16`, torba `2/6`, sekunde povratka.
- Kad nešto traži pažnju (poeni za talent, dovoljno zlata za kulu, ima šta da se kupi u blizini), ikona kratko
  zasija, a posle ostaje samo mala zlatna tačka.
- Strelica ispod skuplja kolonu i to se pamti (`localStorage 'tda.actcol'`).
- Ne preklapa karticu junaka, mini-mapu, traku gradnje (ona se otvara desno od kolone) ni panel kule. Talenti
  računara su tu, a ne na kartici.
- Telefon nema ovu kolonu: njegove ikonice su već u gornjem redu, a uz levu ivicu su mini-mapa, dugmad zuma i leva
  palica. U TD-u čekić u tom redu pokazuje broj kula i malu tačku kad ima zlata za neku kulu.

| Taster                      | Radnja                                                                                   |
| --------------------------- | ---------------------------------------------------------------------------------------- |
| W A S D / strelice          | hodanje (dijagonala iste brzine kao prava linija)                                        |
| desni taster miša (držanje) | nišan ka mišu; pušten = automatski napad (`aimMode: 'always'`: miš uvek)                 |
| levi klik na neprijatelja   | zaključava metu (klik na kulu prodavnice otvara baš nju)                                 |
| **1 2 3 4**                 | magije (**4 = ultimate**), uvek u smeru miša                                             |
| **Z X C V B N**             | upotrebi predmet sa mesta 1-6 u torbi (slovo piše na mestu)                              |
| **R**                       | povratak do bunara (kanalisanje)                                                         |
| **Space**                   | kontekstno dugme: parry / izmicanje / završni udarac (`docs/KOMBO.md`)                   |
| **E** (ili Tab)             | prodavnica                                                                               |
| **F** (ili I)               | torba sa prodajom                                                                        |
| **T**                       | talenti (prva magija: 7 8 9, pa Enter)                                                   |
| **G** (ili H)               | TD: panel gradnje (vrste kula, kula u blizini: unapredi / prodaj)                        |
| klik na tlo (panel gradnje) | TD: gradi izabranu kulu na tom mestu (2x2, do 3,5 polja od junaka)                       |
| klik na kulu ili zid        | TD (traka zatvorena): panel uz kulu; `X`/`Delete` prodaje, `U` unapređuje, `Esc` zatvara |
| 7 / 8 / 9                   | izbor poboljšanja na nivou                                                               |
| F2                          | **Auto**: bot vodi mog junaka dok ne pritisnem bilo koji taster igre                     |
| Esc                         | otključaj metu i zatvori panel                                                           |

Ista mapa važi i za računar koji je ušao u tuđu igru (`/phone/` sa tastaturom, odeljak 12). Kad računar samo gleda,
brojevi 1-8 i dalje prate junake.

### 2.2 Gledalac (računar samo gleda)

| Taster / miš                   | Radnja                                                                      |
| ------------------------------ | --------------------------------------------------------------------------- |
| W A S D / strelice             | **slobodna kamera** (prelazi u slobodnu i pomera je)                        |
| levi taster miša + prevlačenje | slobodna kamera (tlo prati miš); miš uz ivicu ekrana pomera slobodnu kameru |
| točak miša, + / −              | zum (slobodna: njen pogled; auto/prati: ručna korekcija kadra); 0 = vrati   |
| Tab / Shift+Tab                | **prati** sledećeg / prethodnog junaka (redom kartica)                      |
| 1 … 8                          | prati junaka na tom mestu (kartica 1-8)                                     |
| klik na karticu junaka         | prati tog junaka                                                            |
| **Space**                      | **automatska kamera**: svi junaci u kadru                                   |

Natpis u traci partije (desno gore) uvek kaže ko je računar („GLEDALAC" / „IGRAŠ") i koja je kamera
(„Kamera: svi junaci" / „prati Perun" / „slobodna"); praćena kartica je zlatno uokvirena.

### 2.3 Partija (oba konteksta)

| Taster       | Radnja                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------ |
| P            | pauza / dalje                                                                              |
| , / .        | brzina sporije / brže: 1x → 2x → 4x (i dugmad 1x 2x 4x) — samo kad u partiji nema telefona |
| O            | igram ↔ samo gledam                                                                        |
| M            | zvuk uključi / isključi (J samo muzika, K samo efekti)                                     |
| Enter (kraj) | nazad u lobi                                                                               |

### 2.4 Lobi

| Taster    | Radnja                                                                                |
| --------- | ------------------------------------------------------------------------------------- |
| Enter     | počni (sa „Popuni botovima": botovi dopune do izabranog broja junaka)                 |
| B         | **Auto play**: botovi sami biraju junake (svih 20, različiti) i igraju; računar gleda |
| [ / ]     | broj botova 1-8 (i dugmad − / +)                                                      |
| U         | „Popuni botovima" da / ne                                                             |
| O         | igram ↔ samo gledam                                                                   |
| WASD      | duh računara (kad igra) bira junaka stajanjem pored njega                             |
| L / G / F | jezik / težina / efekti                                                               |
| Y         | mod igre: „Hero Siege" ↔ „Odbrana kulama" (TD, mapa `td-centar`); pamti se            |
| M         | zvuk                                                                                  |

### 2.5 Botovi, Auto i ulazak usred partije

- Mozak bota je `public/engine/sim/bot.js` (čist, bez id-jeva sadržaja; isti u testovima balansa i u pregledaču).
  Kupuje po `botPlan(content)` (knjige = `kind: 'book'`, napitak = najjeftiniji potrošni koji leči, po jedan običan
  predmet do 600 zlata za `dmg, hp, atkSpeed, power, armor`). U pregledaču još: povratak kad je daleko a treba mu
  prodavnica (`recall`) i napad na kasarnu kroz hordu dok je zdrav (`push`).
- **Auto** (telefon: poruka `{ k: 'auto', v: true|false }`, računar: F2 ili dugme „Auto"): bot domaćina vodi junaka
  tog igrača (hod, magije, kupovina, povratak). Prvi pravi unos — `in` sa pomerenom palicom ili nišanom, magija,
  kupovina, predmet, meta, povratak — vraća kontrolu i gasi Auto (`route.takesControl`); glas, izbor poboljšanja i
  nulti `in` ga ne gase. Kartica junaka nosi oznaku **AUTO**, telefon dobija `view.auto: true`.
- **Samo gledam usred partije**: junaka računara preuzima bot (ne stoji AFK); **Igram** ga vraća. Ako računar nije
  imao junaka, ulazi kod bunara sa **prosečnim nivoom i zlatom tima**, bez predmeta; poboljšanja za pređene nivoe
  stižu kao ponude redom (`joinMidMatch`; kombinacije magija novog junaka se ne dodaju jer se prave na početku).
- Brzina 2x/4x radi samo bez telefona u partiji (telefonima bi igra pobegla); pauza radi uvek.

### 2.6 TD rezim („Odbrana kulama")

Traka za gradnju je ista na oba uređaja (`engine/ui/td-panel.js`): broj kula i zidova, dugme za put, kategorije (Lavirint,
Napad, Magija, Podrška), kule sa cenom, opis izabrane (domet, koliko polja puta pokriva, koliko ga produžava), pa kula u
blizini. Krug na tlu: zelen = može, žut = zatvorio bi put, crven = ne može (na dugmetu piše zašto).

- **Računar:** **H** ili **G** otvara traku. Dok je otvorena, **7 8 9 0** biraju kategoriju, a **1-6** kulu umesto magija;
  **levi klik na tlo** gradi pod mišem. Dok traje talas, traka se zatvori čim sagradiš kulu (ne i zid), da 1-4 opet budu
  magije. **Q** uvek uključuje i isključuje prikaz puta. Esc ili H zatvara. Ako je otvoren izbor želje, prve magije ili
  poboljšanja, 7 8 9 pripadaju njemu.
- **Telefon (oba prikaza):** čekić otvara traku gore; palice i magije ostaju slobodne. „Gradi“ gradi ispred junaka, „Put“
  crta put u prikazu B. Na položenom telefonu se vrste sklone dok biraš granu.
- Poruke: `{ k: 'build', type, cx?, cz? }` (polje samo uz granice mape; bez njega ispred junaka),
  `{ k: 'upgrade', tower: 'td-N', branch?: 0|1 }` (grana obavezno na prelazu na nivo 3), `{ k: 'repair', tower }`,
  `{ k: 'sell', tower }`, `{ k: 'tdPick', type | null }` (vrsta u ruci) i `{ k: 'tdPath', v }` (prikaz puta) ne gase Auto.

## 3. Samo telefon (plan, za integratora)

3D prikaz i dodirne kontrole na istom uređaju: iste dve palice (`bindSticks` preko platna igre), magije desno, a
**dodir na neprijatelja direktno u 3D prikazu** zaključava metu. Integrator to vezuje ovako:

1. `bindSticks(layer, { onInput: out => sim.input(me, out) })` preko celog platna (bez mreže, bez prigušivanja).
2. Kratak dodir (bez pomeranja, < 250 ms) koji ne postane palica: `pickGround(x, y)` iz `engine/render/camera.js`
   daje tačku na tlu, pa ista komanda kao `target { tap: { x, z } }` (domaćin bira najbližeg).
3. Torba, radnja i glasanje: isti paneli iz `public/phone/ui.js` preko 3D prikaza.

## 4. Poruke (tačni oblici)

Sve što stigne sa telefona prolazi `parsePhoneMsg(d, { bounds: { w, h } })`: vraća nov, očišćen objekat ili `null`.

| `k`       | Polja                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------- |
| `in`      | `mx, my` ∈ [-1, 1] u koracima 0,05 (dužina ≤ 1; `y` raste nadole kao na ekranu), opciono `ax, ay` (jedinični smer), `seq` |
| `target`  | `{ id }` (ceo broj ili kratak id), `{ id: null }` (otključaj) ili `{ tap: { x, z } }` u granicama mape                    |
| `cast`    | `slot` 0..3, opciono `ax, ay` (smer baš za tu magiju)                                                                     |
| `item`    | `slot` 0..5, `act: 'use' \| 'sell'`                                                                                       |
| `buy`     | `item` (id do 32 znaka `[A-Za-z0-9_.-]`, bez imena iz prototipa)                                                          |
| `talent`  | `node` (id čvora stabla)                                                                                                  |
| `vote`    | `option` (indeks 0..3 ili id)                                                                                             |
| `pick`    | `hero` (id junaka) — **novo**                                                                                             |
| `ready`   | `v: true \| false` — **novo**                                                                                             |
| `hello`   | `name` (očišćeno, do 12 znakova; može prazno)                                                                             |
| `buy`     | + opciono `shop` (id kule-prodavnice); bez njega domaćin bira kulu u dometu koja ima predmet — **gameplay v2**            |
| `recall`  | bez polja: povratak do bunara (kanalisanje; na kamenoj ploči odmah)                                                       |
| `guard`   | bez polja: kontekstno dugme (parry, izmicanje ili završni udarac; domaćin bira, `docs/KOMBO.md`)                          |
| `choose`  | `option` (indeks 0..3 ili id poboljšanja) — izbor poboljšanja na nivou                                                    |
| `repair`  | tačno jedno: `gate` ili `tower` (id) — popravka / podizanje srušene kapije ili kule                                       |
| `upgrade` | `tower` (id) — unapređenje naše kule (zamak: nivo 1-3; TD: kula igrača `td-N`)                                            |
| `build`   | TD: `type` (vrsta kule) + opciono `cx, cz` (celi brojevi u granicama mape); bez polja gradi se ispred junaka              |
| `sell`    | TD: `tower` (id `td-N`) — prodaja svoje kule u dometu (vraća deo uloženog)                                                |
| `auto`    | `v: true \| false` (samo pravi boolean) — bot domaćina vodi mog junaka dok ne dodirnem kontrole (2.5); `view.auto`        |

`in` se šalje samo pri promeni posle kvantizacije, najviše 20×/s; `seq` raste. Domaćin odbacuje staro sa
`newerSeq(seq, last)` (veliki skok nazad = osvežen telefon, prihvata se). Posle `hello` telefon ponovo pošalje trenutni
`in`.

## 5. `view` (domaćin → telefon)

`parseView(d)` uvek vraća pun oblik (podrazumevane vrednosti), pa telefon ne puca kad polje nedostaje. Primer je
`public/dev/pad-mock.js`. Polja:

```js
{ k: 'view',
  phase: 'wait'|'pick'|'play'|'won'|'lost', slot: 1..8, color: '#rrggbb',
  heroes: [{ id, name, role, color }], pick: heroId|null, ready, count, total,   // ekran izbora
  hero: { id, name, lvl, xp, xpMax, hp, maxHp, gold, dead, respawn /* s */, transformed },
  abil: [{ name, cd /* preostalo s */, cdMax, lvl, on }] × 4,                      // slot 3 = ultimate
  inv: [null | { id, name, desc, stats: { dmg: 12, ... }, n, use, sell }] × 6,
  potion: indeks mesta u inv za brzo dugme | null,
  shop: { near, items: [{ id, name, desc, stats, cost, book, can? }] },
  map: { w, h, me: [qx, qz], al: [...], en: [...], bo: [...], well: [qx, qz], shop: [qx, qz], tg: [qx, qz] },
  target: null | { id, name, hp, maxHp },
  vote: null | { opts: [{ id, name, desc }] × 3, left /* s */, mine: indeks|null, counts: [n, n, n],
          dur /* s ukupno */, voted /* koliko je glasalo */, of /* koliko se čeka */ },
  tal: null | { p /* poena */, got: [koliko puta po čvoru], can: [indeksi čvorova], need: [nivo], first, left /* s */ },
  tree: [{ id, branch, type, slot, max, name, desc, icon, el }] /* SAMO u prvoj poruci partije i posle hello */,
  wish: null | { name, desc } /* izabrana želja, par sekundi posle glasanja */,
  well: { hp, maxHp }, stage, msg,
  auto /* true = bot domaćina vodi ovog junaka (dugme Auto) */ }
```

### Gameplay v2 (`parseView` ih uvek vraća, prazne kad ih nema)

```js
  shops: [{ id, kind, name, far, items: [{ id, name, desc, stats, cost, book, can, owned,
            from: [{ id, name, have }] /* recept: „iz: ..." */ }] }],   // SAMO kule u dometu → dugme „Prodavnica"
  quick: [slot, ...],                  // mesta u inv sa potrošnim predmetima (brza dugmad); upotreba = item { slot, act: 'use' }
  recall: null | { state: 'ready'|'channel'|'cooldown', t /* s preostalo */, max, pad /* na ploči = odmah */, can },
  choice: null | { lvl, left /* s do auto izbora */, more /* još ponuda u redu */, opts: [{ id, name, desc }] },
  gates:  [{ id, hp /* 0..1 */, broken, lvl: 0, near, busy, repair /* cena | null */, upgrade: null }],
  towers: [{ id, hp, broken, lvl /* 1..3 */, near, busy, repair /* cena | null */, upgrade /* cena | null = max */ }],
  job: null | { id, left },             // popravka u toku (prekida je palica ili šteta)
  // TD rezim (null u opsadi); telefon ga cita kroz parseViewExt (granice, najvise 8 vrsta)
  td: null | { state: 'build'|'wave'|'done', t /* s do talasa */, wave, of, boss /* sledeci je boss */,
               spot: { ok, reason } /* mesto ispred junaka */, types: [{ id, name, cost, can }],
               here: null | { id, name, level, max, up /* cena | null */, sell /* povrat | null */ } },
  // bosovi u oblasti (traka ispod gornje trake, oba prikaza); stari domacin ne salje = []
  boss: [{ id, name, hp /* udeo 0..1 */, ph /* faza od 0 */, of /* broj faza */, pn /* ime faze */, im /* oklop */ }],
```

- „Prodavnica": prikaži dugme dok je `shops` neprazan; panel se otvara/zatvara lokalno (bez poruke domaćinu); kupovina
  `{ k: 'buy', item, shop: shops[i].id }`. Recept bez delova ima `can: false` i `from[].have`.
- „Popravi" kad je `near && repair !== null && !busy` (srušena = „Podigni"); „Unapredi" kad je `near && upgrade !== null`.
- Glasanje: traka gore, igra teče. Dodir samo označi (lokalno), OK ili dupli dodir (`engine/ui/double.js`, dupli tap
  browsera je ugašen) šalje `{ k: 'vote', option }`; posle toga ostaje jedan red sa odbrojavanjem. Računar:
  `siege/vote-panel.js` (klik ili 7/8/9, pa OK, Enter ili dupli klik).
- Izbor poboljšanja: ista traka gore (posle glasanja, ako su oba otvorena); `{ k: 'choose', option: indeks }`.
- Mini-mapa (deo za mapu prevodi iz `viewFor().minimap`, mreža 64): `shops [qx, qz, vrsta, daleka]`,
  `farms [qx, qz, tier, živa]`, `keys [qx, qz, id]` (ptica bosa, plen lova), `teleports [qx, qz]`,
  `gates [qx, qz, živa]`, `towers [qx, qz, nivo | 0]`.

Mini-mapa: tačke su **kvantizovane na 0..255 po osi** (`packPoints(list, w, h)`), ravan niz `[qx, qz, qx, qz, ...]`,
najviše 600 po vrsti. Tap na mini-mapi telefon vraća u jedinice sveta (`target.tap`). Statovi: ključevi
`hp dmg armor speed atkSpd range regen heal str vit wis agi crit steal cdr` imaju prevod; nepoznat ključ se prikaže
kakav jeste.

## 6. Moduli (kako domaćin vezuje unos)

- `engine/net/protocol.js`: `parsePhoneMsg`, `parseView`, `newerSeq`, `quantStick`, `quantAim`, `q05`, `packPoints`,
  `quantPoint`, `unquantPoint`, `safeId`, `LIMITS`.
- `engine/input/sticks.js`: `createSticks({ width, radius, dead })` (čisto: `down/move/up(id, x, y)`, `output()`,
  `aim()`, `snapshot()`) i `bindSticks(layer, { onInput })`.
- `engine/input/sender.js`: `createInputSender({ send })` (čisto, vreme spolja) i `timedSender(send)` (za browser).
- `engine/input/desktop.js`: `createDesktop({ send, heroScreen, pick, quickSlot, onPanel, aimMode, active })` i
  `bindDesktop(canvas, core)`. U režimu samo računar `send` ide direktno u simulaciju (iste poruke). Gledalac:
  `createWatch()` (čisto: `keyDown(code, { shift })` → radnja kamere, `pan()`), `cycleFollow`, `stepSpeed`, `edgePan`,
  mape `KEYS`, `WATCH`, `GAME_KEYS` i oznake `CAST_LABELS` / `QUICK_LABELS` za HUD.
- `engine/sim/bot.js`: `botPlan`, `createBots(s, pids, { plan, recall, push })`, `botsThink(s, bots, { fieldBudget })`,
  `playMatch`, `pickBotHeroes`, `joinMidMatch`, `THINK_EVERY` (vidi 2.5).
- `public/phone/`: stranica `/phone/?room=ABCD` (QR treba da vodi ovde: `joinUrl({ ..., path: '/phone/' })`).
- `public/dev/pad.html?s=play|pick|shop|full|vote|dead|won|empty|join&panel=inv|shop&item=1&lang=sr`: telefon sa
  lažnim view-om, bez domaćina.

Provera u pravom browseru (dva istovremena dodira preko CDP-a, screenshot-ovi u `docs/img/phone-*.png`):
`TDA_BROWSER=1 SHOTS=docs/img node --test test/input-browser.test.js`.

## 7. Telefon v2: dva prikaza, podešavanja, prodavnice, povratak, izbor, zamak

### 7.1 Prikazi A i B (jedno dugme)

Ikonica u traci gore (kocka = u 3D, džojped = u kontroler; uspravno samo u ⚙) menja prikaz usred partije; telefon javlja `{ k: 'mode', v: 'A' | 'B' }`
(i posle svakog ponovnog ulaska, posle `hello`). U istoj partiji jedni mogu biti u A, drugi u B. Izbor se pamti
(`localStorage 'tda.phone.view'`).

- **A = kontroler** (gleda se veliki ekran): kao do sada (odeljak 1) + dopune ispod.
- **B = igra na telefonu**: položeno, ceo ekran je 3D svet (isti modeli, teren i renderer kao veliki ekran,
  `public/phone/game3d.js` + `draw-snap.js`), kamera prati **tvog** junaka. Raspored isti kao A (odeljak 1): palice,
  luk magija i traka sa ikonicama; traka je providnija. **Kratak dodir na neprijatelja** (< 250 ms, bez pomeranja):
  `pickGround` + najbliži živ neprijatelj u krugu 2,2 polja → `target { id }`; bez neprijatelja `target { tap }`.
  Uspravno: natpis „Okreni telefon” (iOS Safari ne da zaključavanje); gde browser dozvoljava (Android Chrome) prelazak
  u B traži ceo ekran i `screen.orientation.lock('landscape')`. Kapije zamka se crtaju (žive: vrata sa trakom života,
  srušene: kamenje).
- **Grafika B** (`localStorage 'tda.gfx'`, isti ključ kao veliki ekran): telefon podrazumevano crta **brzo**
  (`low`: rezolucija 1 piksel po CSS pikselu, bez kontura, horda i elitni u LOD-u, bez senki horde); `high` =
  konture, do 1,75 piksela po CSS pikselu, puni modeli. Menja se u podešavanjima bez prekida igre.
- **Zum B** (`public/phone/zoom.js`, `test/phone-zoom.test.js`, `tools/zoom-check.cjs`): zum stranice ostaje ugašen,
  zumira se samo kamera igre. Na nekadašnjem pogledu (19 polja u širinu) igrač je bio preblizu, pa je podrazumevani
  pogled (zum 1) **1,3×** širi u opsadi (~25 polja na 844x390) i **1,6×** u Odbrani kulama (~31 polje, vidi se
  lavirint). Opseg ide pretežno ka odaljavanju: **0,7 – 2,2** od podrazumevanog (opsada ~18 – 56 polja, kule
  ~22 – 69). Veliko dugme **−** (odalji, 56 px, zlatni okvir) i manje **+** ispod njega stoje pored mini-mape; korak
  1,22, uz 1 se zalepi. **Dva prsta** zumiraju samo kad oba slete u slobodan deo ekrana (ispod trake, iznad palčeva,
  između mini-mape i magija/torbe), skoro istovremeno (350 ms) i dok prvi prst miruje; palac koji vodi palicu nikad
  ne postaje zum. Na računaru točkić, isti korak kao veliki ekran. Kamera ide glatko i ne gleda više od 2 polja van
  igrive oblasti. Zum se pamti po uređaju (`localStorage 'tda.zoom'`). Telefon javlja domaćinu širinu pogleda
  `{ k: 'zoom', v }` (množilac 19 polja, 0,9 – 3,6, na desetinku; bez poruke domaćin računa 1,3), a domaćin po njoj
  širi snimke (odeljak 8).

### 7.2 Podešavanja (⚙, bilo kad, igra teče)

Mali panel u sredini (palice levo i desno i dalje rade; ulaz teče). Pamti se u `localStorage 'tda.sticks'` (JSON) i
važi odmah, u oba prikaza i na izboru junaka:

| Podešavanje     | Vrednosti                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------ |
| Palica          | `floating` (centar gde palac sleti, kao do sada) · `fixed` (centar uvek na istom mestu, vidi se) |
| Veličina        | mala 0,8 · srednja 1 · velika 1,25 × poluprečnik po ekranu                                       |
| Ruke            | dešnjak · **levak**: hodanje desno, nišan i magije levo (i luk magija i mini-mapa u B)           |
| Palica za nišan | da · **ne**: nema desne palice, junak samo automatski napada; ceo ekran je palica za hodanje     |
| Prikaz, grafika | A / B; brzo / lepo                                                                               |

Opcije su u čistom jezgru palica (`createSticks({ mode, radius, swap, aim, anchors })`, `setOptions`, `roleAt`) i
`bindSticks(..., { mode, swap, aim, size, anchors })` → `setOptions`, `relayout`. Bez nišana `output()` nikad nema
`ax/ay`. Testovi: `test/phone-sticks.test.js`.

### 7.3 Izbor junaka (veliki 3D junak, prevlacenje, magije, trake, traka portreta)

Ekran izbora je jedan ekran bez detalja i filtera (`public/phone/pick-screen.js`). Uspravno (360x780 je glavna
mera), odozgo nadole:

- **Zaglavlje**: slot (`P3` u boji igrača), „Izaberi junaka”, ispod „Spremno: n/m · Tvoj: ime”, jezik i ⚙.
- **Pozornica**: veliki 3D junak (voxel model iz igre, idle animacija, zlatni krug i senka pod nogama) preko većeg
  dela ekrana; preko slike ime, uloga · družina, oznaka **BLIZU / DALEKO**, „Već ga je uzeo P2 Mile” i „7 / 20”.
  **Prevlačenje**: brz potez (≥ 36 px, ≥ 0,45 px/ms) ili dug potez (≥ 38 % širine) levo/desno menja junaka (u krug,
  novi klizi sa strane); sporo vučenje okreće model (pušten, posle 2,5 s se sam vrati iskosa i blago njiše).
  Strelice ‹ › (44x72 px) rade isto. Hint „Prevuci za sledećeg · vuci polako da okreneš” nestaje posle prvog poteza.
- **Magije**: pasiva (okrugla, manja) i 4 ikonice (ultimate sa zlatnim okvirom i ★). Dodir otvara opis (ime, oznaka
  pasivno / Magija n / ultimate, ceo tekst) preko donjeg dela pozornice; dodir opisa, pozornice ili iste ikonice ga
  zatvara. Ikonica i boja dolaze sa domaćina (vidi niže).
- **Trake**: Život, Snaga (šteta u sekundi osnovnog napada), Domet, Brzina (relativno među junacima, najslabiji ima
  15 % trake, najjači punu) i Težina (lako / srednje / teško, apsolutno 1..3), sa brojem pored trake.
- **Traka portreta** po družinama (naslov i linija u boji družine), vodoravni skrol; trenutni junak je zlatno
  uokviren i traka se sama centrira na njega; zauzeti su posivljeni sa „P2”, moj izbor ima „✓”. Dodir (klik, pa
  skrolovanje ne bira) skače na junaka.
- **Dno**: ⚄ **Nasumično** (malo; slobodan junak, pokaže ga i odmah izabere), veliko pozlaćeno **Izaberi**
  (`pick { hero }`); kad je prikazan moj junak dugme je zeleno „✓ Izabran” a pozornica dobija zlatni sjaj; posle
  izbora pojavi se **Spreman?** / „✓ Spreman!” (`ready`).

Položeno: pozornica levo (46 %), sve ostalo desno. Duh se ne vodi palicom (nema `in` na izboru). Izbor se pamti
(`localStorage 'tda.pick'`) i posle ponovnog ulaska telefon ga sam pošalje (`pick` posle `hello`; domaćin ga
prihvata samo na ekranu izbora).

3D i portreti dele **jedno WebGL platno** (`public/phone/portrait.js`): pozornica crta ~30 kadrova u sekundi kad se
ništa ne dira (60 dok prst vuče ili traje prelaz), rezolucija do 2 piksela po CSS pikselu. Portreti trake se crtaju
u istom platnu, jedan na svaka četiri kadra pozornice (kvadrat iz sredine prenet u malo 2D platno), i pamte kao slika
u `sessionStorage`; dok se ne nacrtaju, inicijali u boji družine. Kad ekran izbora nestane, WebGL se oslobađa (slike
ostaju). Bez WebGL-a pozornica pokazuje veliki portret ili inicijale. Odluke su čiste i testirane:
`public/phone/pick-carousel.js` (krug indeksa, redosled po družinama, prevlačenje, trake 0..1).

![izbor](img/phone-pick2-main.png) ![opis magije](img/phone-pick2-ability.png)
![traka](img/phone-pick2-strip.png) ![izabran](img/phone-pick2-picked.png)
![položeno](img/phone-pick2-landscape.png)

Slike pravi `node tools/pick-shots.cjs` (jedan headless Chrome, server u istom procesu, dev stranica
`/dev/pad.html?s=pick|picked&hero=id&abil=p|0..3`). Lažni pogled (`public/dev/pad-mock.js`) šalje svih 20 junaka
sa tekstovima, ikonicama i vrednostima; `s=picked` = izabran Tesla i spreman.

Podaci (domaćin, čisto: `public/siege/pick-view.js` → `pickView(content, players, me, { full })`):

```js
heroes: [{ id, name, role, cls: 'melee'|'ranged', group, model, color, takenBy: slot|null, takenName }],
heroInfo: [{ // samo kad je full
  id,
  abilities: [{ name, desc, ult, icon, el }],
  passive: { name, desc, icon, el },
  stats: { hp, dps, range, speed, diff }, // osnovne vrednosti na 1. nivou; diff 1..3
}],
```

Sadržaj nema sličice magija, pa `abilityIcon(a)` izvodi **ikonicu** iz efekata na vrhu magije (juriš → `dash`, skok
→ `leap`, prizivanje → `summon`, zid → `wall`, projektil → `missile` ili znak stihije, lečenje → `heal`, štit →
`shield`, polje → `zone`, aura → `aura`, inače znak stihije ili `strike`) i **stihiju** iz oznaka (`lightning`,
`fire`, `wind`, `dark`, `water`, `nature`, `earth`, `light`, `thread`, `heavy`). Telefon ih crta kao pixel ikonice
14x14 (`public/phone/ability-icons.js`, isti oblik kao ikonice predmeta), stihija boji ikonicu. **Težina** je
`hero.difficulty` ako postoji u sadržaju, inače po ulozi (tenk i strelac 1, borac i podrška 2, čarobnjak i lukavac 3).

Tekstovi magija sa ikonicama i vrednostima (`heroInfo`, ~22 KB za 20 junaka) idu **jednom** po ekranu izbora i posle
ponovnog ulaska telefona, lak spisak (~3 KB) ide u svakom pogledu; telefon pamti tekstove po id-u. `parseView` sve
ograničava (opis do 260 znakova, najviše 24 junaka, 4 magije, ikonica i stihija samo sa spiska `ABILITY_ICONS` /
`ABILITY_ELEMENTS`, vrednosti u granicama; stari domaćin bez `stats` = bez traka). Testovi:
`test/phone-pick.test.js` (svih 20 junaka, po 4 magije sa ikonicom, vrednosti, zauzeti, veličina, granice) i
`test/phone-pick-carousel.test.js` (vrteška, potezi, trake, ikonice).

**Integrator, `public/siege/main.js`** (bez drugih izmena):

```js
import { pickView } from './pick-view.js';
// viewOf(), grana za lobi: umesto linije `heroes: HEROES.map(...)`
      ...pickView(HEROES, players, id, { full: !p.pickInfo && (p.pickInfo = true) }),
// onMessage, posle `if (l.k === 'hello') lastSeq.delete(id);` - ponovni ulazak dobija tekstove ponovo
    if (l.k === 'hello') p.pickInfo = false;
```

### 7.4 Prodavnice-kule, napici, povratak, izbor, kapije i kule zamka

Polja pogleda prave GAMEPLAY i HUD (ENGINE.md 7.1-7.4, 7.10, 7.11); telefon ih čita preko
`parseViewExt` (`public/phone/view-ext.js`, isti oblik i kad polja nema, pa radi i sa starim domaćinom):

```js
shops: [{ id, kind, name, near, items: [{ id, name, desc, stats, cost, canAfford, book, icon?, rarity?, recipe? }] }],
quick: [slot, ...],                       // brza dugmad (najviše 3); bez polja: staro dugme `potion`
recall: { cd, cdMax, chan, on } | null,   // chan = preostalo kanalisanje (s); bez polja dugme je uvek spremno
choice: { level, options: [{ id, name, desc }] } | null,
gates: [{ id, hp, maxHp?, near, broken?, cost? }],                 // hp bez maxHp = udeo 0..1
towers: [{ id, name?, hp, maxHp?, level, near, upgradeCost, repairCost }],
// predmeti (inv, shop, shops): icon (id iz content/icons), rarity 'obican'|'redak'|'epski'|'legendarni',
// recipe: [id | { id, name }]
```

| Šta                      | Telefon (oba prikaza)                                                                                                                                                                  | Poruka                                  |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Kula-prodavnica u dometu | ikonica **Prodavnica** postane zlatna i trepće (NE otvara se sama); panel se zatvara ručno ili sam kad se udaljiš (poruka „zatvorena”). U B je panel u sredini, palice ostaju slobodne | `buy { item, shop }`                    |
| Napici                   | mesta u torbi iznad magija sa brojem i hlađenjem, 1 dodir, rade u borbi                                                                                                                | `item { slot, act: 'use' }`             |
| Povratak                 | **Kući** (hlađenje kao senka, „Vraćam se… N” dok kanališe)                                                                                                                             | `recall`                                |
| Izbor na nivou           | prozor sa 3 kartice u sredini; posle dodira se skriva do sledećeg izbora                                                                                                               | `choose { option }`                     |
| Kapija blizu, oštećena   | **Popravi kapiju ● cena** (srušena: **Podigni kapiju**)                                                                                                                                | `repair { gate }`                       |
| Kula zamka blizu         | **Popravi kulu ● cena** (kad je oštećena), **Unapredi (nivo) ● cena**; sivo bez zlata                                                                                                  | `repair { tower }`, `upgrade { tower }` |

Popravke i unapređenja su iza ikonice alata (čekić, broj = koliko akcija), koja se vidi samo kad je nešto blizu. Predmeti u prodavnici i torbi
imaju **pixel ikonicu** (`content/icons/<id>.js`, redovi + paleta; učitava se kad zatreba i crta jednom; bez nje opšta
kesa), **okvir u boji retkosti** i red „iz: Mač ✓, Čizme” (✓ = deo je već u torbi). Izgled: tamna fantastika
(prigušene boje, okviri od stare bronze), tekst ostaje kontrastan.

Napomena: `parsePhoneMsg` za `recall`, `choose`, `repair`, `upgrade` i `buy.shop` dodaje GAMEPLAY; dok toga nema,
domaćin te poruke odbacuje (dev pad ih beleži kao „ODBIJENO”).

## 8. Snimci za prikaz B i ograničenja (domaćin → telefon)

Format je u `public/engine/net/snapshot.js` (čisto, `test/snapshot*.test.js`):

```js
{ k: 'snap', m: partija, t: ms domaćina, q: redni broj, me: id mog junaka, mp: mapa (indeks niske),
  s0?, sd?: [nove niske],   // tabela niski po partiji: model, animacija, boja i mapa idu samo jednom
  e: [id, vrsta, model, x·16, z·16, smer 0..255, animacija, animT·100, život 0..100, zastavice, dodatak] × N }
```

- Vrsta: 0 junak, 1 neprijatelj, 2 prizvani, 3 zgrada (i kapija `gate`), 4 projektil, 5 zona. Zastavice: 1 mrtav,
  2 boss, 4 elitni, 8 leti, 16 preobražen, 32 moja meta, 64 ja, 128 neprijatelj. Dodatak: junak = boja (niska),
  jedinica/zgrada = poluprečnik·100, zona = poluprečnik·10 (život zone = preostalo vreme).
- Domaćin (`public/siege/snapshots.js`, `createSnapshotter({ content })`): samo okolina **mog** junaka (24 polja; zgrade
  +6; moja meta i junaci do 36 polja), poređano po važnosti (ja, moja meta, junaci i bosovi, pa najbliži), najviše
  **8 KB** (JSON) i **12 Hz** po telefonu. Izmereno (`phone-b-check`, prava simulacija): sam junak ~90 B, junak sa
  ~20 neprijatelja ~0,8 KB, horda od 250 oko junaka: 7,99 KB (najviše 8,0 KB sa omotom servera), ~220 entiteta po
  snimku. 8 telefona x 12 Hz x 8 KB ~ 770 KB/s po sobi.
- **Širina po zumu** (`radiusFor`, `budgetFor`): krug je `max(24, 15·v + 7)` polja (podrazumevano 27, najdalje 61) i
  pokriva sve uglove ekrana na svakom zumu (test na četiri odnosa ekrana); budžet raste sporije od površine, od 8,6 KB
  (podrazumevano) do najviše 10,8 KB, jer najbliži entiteti idu prvi. Najgore: 8 telefona × 12 Hz × 10,8 KB + pogledi
  ~1,36 MB/s, ispod opsega sobe (1,5 MB/s). Teren telefon crta sam iz mape, pa daleki pogled nema praznih ivica; u
  gustoj hordi na najdaljem zumu mogu da izostanu samo najdalji entiteti.
- Telefon: `decodeSnap` proverava sve (loš broj se ograniči, loša niska postaje prazna); kad fale niske (propušten
  snimak sa tabelom) javlja `{ k: 'mode', v: 'B' }` (najviše 1/s) i domaćin šalje celu tabelu. `createInterp` crta
  **100 ms iza** domaćina: glatko između dva snimka (najkraći put za ugao), nov entitet se pojavi na mestu, nestali
  ostaje još jedan korak, kad snimci kasne predviđa do 200 ms pa stoji.
- **Server** (`server.cjs`, `rooms.cjs` `byteBucket`): po sobi opseg domaćin → telefoni `ROOM_BW_KBPS` (podrazumevano
  1500 KB/s, rafal isto toliko). Preko opsega se odbacuju **samo snimci**; pogled i ostalo prolaze (odbacuju se tek
  kad je dug veći od rafala, tj. dugo duplo preko). Telefonu sa punim baferom (> 512 KB, spor wifi) snimci se ne
  šalju. Domaćin ima 400 poruka/s (rafal 800) i **nikad se ne prekida** zbog brzine (višak se odbaci); telefon i dalje
  20/s i prekid posle 400 odbačenih. Test: saobraćaj 8 telefona × 12 snimaka/s × 8 KB + pogledi prolazi ceo
  (`test/server-snap.test.js`).

### Vezivanje u `public/siege/main.js` (integrator)

```js
import { createSnapshotter } from './snapshots.js';
const snaps = createSnapshotter({ content });
const phoneMode = new Map(); // id igraca -> 'A' | 'B'

// onMessage(id, raw), odmah posle `const m = parsePhoneMsg(...)`, PRE `route(m)`:
if (m?.k === 'mode') {
  phoneMode.set(id, m.v);
  snaps.reset(id); // (ponovo) u B ili mu fale niske: sledeci snimak nosi celu tabelu
  return;
}

// frame(ms), u grani `mode === 'game' && s`, posle sendViews(ms):
for (const [id, v] of phoneMode) {
  const p = players.get(id);
  if (v !== 'B' || p?.pid === null || p?.pid === undefined) continue;
  const snap = snaps.forPlayer(s, id, ms); // null kad nije vreme (12 Hz) ili junak ne postoji
  if (snap) net.to(p.pid, snap);
}

// window.__siege: dodati `snapshotter: snaps` (tools/phone-b-check.cjs tada meri pravo vezivanje)
```

`onLeave` u lobiju može i `phoneMode.delete(id)`. Nova partija ne traži ništa: snapshotter vidi novo stanje simulacije
kao novu partiju (nova tabela niski).

### Provera

- `node --test test/snapshot*.test.js test/phone*.test.js test/server-snap.test.js`
- `node tools/phone-b-check.cjs` (headless Chrome, jedan): domaćin + telefon 844×390 sa dodirom, izbor junaka, prelazak
  u B, palica pomera junaka, dodir na neprijatelja zaključava metu, merenje snimaka, podešavanja usred igre,
  uspravno („Okreni telefon”), nazad u A; bez grešaka u konzoli. Slike: `docs/img/phone-b-*.png`,
  `docs/img/phone-settings-*.png`. Dok main.js nije vezan, alat sam ubaci isto vezivanje u stranicu domaćina.
- `/dev/pad.html?s=tower|choice&view=B&panel=shop&set=1`: telefon bez domaćina, lažni snimci (palica pomera junaka).

## 12. Igranje sa svog računara u tuđoj igri

Računar koji uđe u sobu (Svet lobi, kod ili link) otvara istu stranicu kao telefon (`/phone/?room=KOD`), ali bez palica:
kad je glavni pokazivač miš, `phone.js` uključi `desk` (ručno: `&desk=1` / `&desk=0`). Uvek je prikaz B (3D iz snimaka
domaćina, 12 u sekundi), a tasteri i miš su **ista mapa** kao na računaru domaćina (2.1, `engine/input/desktop.js`).
Oznake tastera stoje na magijama i mestima u torbi. Izbor junaka: strelice ili A/D, Enter izabere, pa Enter = spreman.

- **Ulazak usred partije**: igrač bira junaka, a na „Spreman“ ulazi sa prosečnim nivoom tima. Kad je već osam junaka,
  preuzima junaka igrača koji je otišao (njega do tada vodi bot).
- **Domaćin u pozadini**: crtanje stoji, ali simulaciju i slanje nastavlja radnik (`engine/ui/ticker.js`), pa drugima igra
  ne stane. Zatvoren tab ili ugašen telefon domaćina prekida igru posle 2 minuta.
- **Domaćin na telefonu**: stranica vodi igru, a preko nje stoji njegov ekran igrača; dugme „Soba“ prikazuje lobi.
- **Natpisi iznad junaka** (`engine/ui/name-tags.js`): nadimak, „LEVEL N!“ i zlatna oznaka „★ N · Izaberi magiju“ dok
  poeni ne budu potrošeni. Zvezdica stoji i na mini-mapama i na kartici junaka. Telefon ih dobija u `view.team`:
  `[id entiteta, nadimak, boja, nivo, poeni]`, a zvezdice na mapi u `map.mk`.
