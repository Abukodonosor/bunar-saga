# Mapa „Dolina osam staza“ (raspored v3) i format mapa

Status: v3 (2026-12-10); TD mape su u odeljcima 11 (`td-centar`, igra se) i 10 (`td-hodnici`, isključena). Mapa je podatak u `public/content/maps/dolina-osam.js` (napravljen generatorom
`public/content/maps/gen/dolina-osam.gen.js`); navigacija, provera i crtanje su u `public/engine/world/` i
`public/engine/render/` i ne znaju za ovu mapu po imenu (vidi [ENGINE.md](ENGINE.md), odeljci 3, 7.1, 7.6 i 7.10).

![Dolina osam staza: cela mapa](img/level-after-full.png)

## 1. Raspored

Raspored je **inspirisan klasičnom hero siege mapom iz žanra** (izdužena mapa, baza dole, hodnici gore, arene), ali
je ovo **naša, šira verzija**: 8 paralelnih staza za do 8 igrača, zamak sa kapijama oko bunara, centralni trg sa
ruševinama između dva niza hodnika, tematske oblasti između hodnika, mreža soba za događaje i naša imena i izgled.
Ne kopira se 1:1 i nema slobodne gradnje lavirinta.

Mreža je **232 × 370 polja** (1 polje = 1 jedinica sveta); bojište (`play`) je **232 × 264** (z 60–323), iznad
njega je arena bosova, ispod sobe događaja. Odozgo nadole (kamera gleda sa juga, tj. odozdo na skici):

```
 z=4    ┌──────────────── VELIKA ARENA BOSOVA (120×54, 4 stuba ▓, zarovi, barjaci) ────────────────┐
        │      ▓▓                                                              ▓▓                   │
        │                        (  kameni prsten, boss gore, ulaz dole  )                          │
        │      ▓▓                                                              ▓▓                   │
 z=57   └───────────────────────────────── samo teleportom ─────────────────────────────────────────┘
 z=60   ####################################################################################  stene
        ## [K1]|▲|[K2]|▲|[K3]|▲|[K4]|▲|[K5]|▲|[K6]|▲|[K7]|▲|[K8] ##   TABOR: 8 dvorišta kasarni (K),
        ##  ↓L  |  ↓L  |  ↓L  |  ↓L  |  ↓L  |  ↓L  |  ↓L  |  ↓L   ##   ledena kula (L) uz svaku, palisade,
 z=92   ##  ║   ▲   ║   ▲   ║   ▲   ║   ▲   ║   ▲   ║   ▲   ║   ▲   ║   ##   šatori, vatre, barjaci između (▲)
        ~ ~ ║ MOČVARA ║ ~ ~ ║ ~ ~ ║ ~ ║ PLANINA ║ ≈≈≈ reka u kanjonu ≈≈≈ ║ ≈ mostovi ║    8 GORNJIH HODNIKA
   farma3 ○ ║  vrbe   ║ trska, lokvanji ║ jele, stene, sneg ║ osmatračnica ║ ○ farma3      (zidovi, baklje)
 z=150  ═══════════════════════════════════════════════════════════════════════════════════
   farma2 ○ ┊ ┊ luk ┊ ┊ stubovi ┊ ┊   ( KIP ) [RETKA]   ┊ ┊ ruševine ┊ ┊ ○ farma2    CENTRALNI TRG (ruševine):
        T   ┊ ┊     ┊ ┊         ┊ ┊   fenjeri, teleport  ┊ ┊         ┊ ┊   T         8 pravih puteva gore→dole
 z=196  ═══════════════════════════════════════════════════════════════════════════════════
        ║ ŠUMA: hrast, bor, breza ║ STARI HRAST ║ T ║ ║ POLJE: njive, kuće ║ VETRENJAČA ║    8 DONJIH HODNIKA
   farma1 ○ ║ pečurke, paprat ║  T  ║  T  ║ T ║ ║ ograde, voćke ║ ║ ║ ○ farma1      teleport u sredini svakog
 z=256  ┌══════╪══════╪══════╪══════╪══════╪══════╪══════╪══════╪══════┐   ╪ = kapija, ◆ = odbrambena kula
        │ ◆╪◆   ◆╪◆   ◆╪◆   ◆╪◆   ◆╪◆   ◆╪◆   ◆╪◆   ◆╪◆   (sever: viši zid)      │
        │   \      \      \     \     /     /      /      /                     │   ZAMAK (216×64):
        │      [ORUŽJE]        ( B U N A R )        [OKLOP]                       │   dvorište za borbu,
        │      [KNJIGE]      kameni trg, fenjeri    [NAPICI]                      │   4 kule-prodavnice
        │  kuće  bašte                                           kuće  bašte      │
 z=319  └──────────────────────────── (jug: najniži zid, ka kameri) ─────────────┘
 z=328  ▢ farma ▢ preživljavanje ▢ retko ▢ dvoboj ▢ farma ▢ preživljavanje ▢ retko ▢ dvoboj   SOBE DOGAĐAJA
 z=349  ▢ retko ▢ dvoboj ▢ farma ▢ preživljavanje ▢ ...                                       (2×8, samo teleportom)
```

- **Tok:** neprijatelji izlaze iz kasarni gore (`spawn`), idu svojim gornjim hodnikom, pravim putem preko trga,
  donjim hodnikom do **svoje kapije**, ruše je i napadaju bunar. Putevi su jeftiniji od trave u flow field-u
  (`GROUND[...].cost`), pa čudovišta drže svoju stazu i preko otvorenog trga (test to proverava za svaku stazu).
- **Dužina staze:** od kasarne do bunara ~206–267 polja (unutrašnje staze kraće); junaci se vraćaju povratkom do
  bunara (7.3) i teleportima.
- **Prelazak između staza:** samo preko trga, kroz dvorište zamka i teleportima (hodnici su zatvoreni zidovima).

### Oblasti (teme)

| Oblast     | Gde (polja)          | Tema       | Izgled                                                                       |
| ---------- | -------------------- | ---------- | ---------------------------------------------------------------------------- |
| `tabor`    | z 60–91, cela širina | `tabor`    | tamna zgažena zemlja, palisade, šatori, žarovi, barjaci zla, stene sa strane |
| `mocvara`  | z 92–149, levo       | `mocvara`  | mutne bare, plićak sa trskom, lokvanji, vrbe i suva stabla, magla, svici     |
| `planina`  | z 92–149, desno      | `planina`  | stene sa vrhovima i snegom, jele, reka u kanjonu, mostovi, osmatračnica      |
| `rusevine` | z 150–195            | `rusevine` | centralni trg: lukovi, stubovi, zidovi, kip junaka, retka prodavnica         |
| `suma`     | z 196–255, levo      | `suma`     | gusta šuma (hrast, bor, breza), pečurke, paprat, panjevi, stari hrast        |
| `polje`    | z 196–255, desno     | `polje`    | zlatne njive u parcelama, živice, kuće sa ogradama, voćke, vetrenjača        |
| `zamak`    | z 256–323            | `dvor`     | zidine, kapije, dvorište, kameni trg oko bunara, kuće i bašte uz jug         |

Svaka oblast nosi i spisak drveća (`trees`, a `edgeTrees` = niže vrste uz puteve, da ne zaklanjaju) i sitnih ukrasa
(`decor: [[model, znakovi tla, gustina]]`); teren ih raspoređuje po poljima deterministički, pa mapa ne nosi hiljade
zapisa. Boje tla se na granici oblasti blago mešaju (uzorci do 6 polja okolo), a izgled scene (svetlo, nebo, vinjeta)
glatko prelazi na temu oblasti u kojoj je kamera.

## 2. Staze, kapije i otvaranje po broju igrača

Staze su `staza-1` … `staza-8` s leva na desno (sredina hodnika `x = 32 + 24·i`). Otvoreno je
`min(8, max(2, igrača))` staza, **redom po `order`**, tako da je svaki početni niz što ravnomernije raspoređen:

| `order` | Staza | Otvorena za | Najmanji razmak otvorenih hodnika |
| ------- | ----- | ----------- | --------------------------------- |
| 1, 2    | 3 i 6 | 1–2 igrača  | 72 polja                          |
| 3, 4    | 1 i 8 | 3–4 igrača  | 48 polja                          |
| 5, 6    | 4 i 5 | 5–6 igrača  | 24 polja                          |
| 7, 8    | 2 i 7 | 7–8 igrača  | 24 polja                          |

Svaka staza ima `gate` (id kapije) i `corridor` (pravougaonici gornjeg i donjeg hodnika). Kasarna (`barracks`) je u
dvorištu tabora, čudovišta izlaze 14 polja niže (`spawn`), ledena kula (`iceTower`) je u dvorištu, desno.

## 3. Zamak (ENGINE.md 7.10)

`castle: { rect: [8, 256, 216, 64], gates: [{ id, x, z, w, rot, lane }] }` — 8 kapija širine 6 na severnom zidu,
svaka naspram svog hodnika (`rot = π`: lice modela kapije gleda ka stazi). Zidine su 2 polja debele (`Z`, ne prolazi
se), kapije su polja `k` (prohodna u terenu; zatvara ih simulacija dinamičkim blokom).

- **Navigacija:** `gateCells(gate)` daje polja kapije; simulacija dok je kapija živa zove
  `nav.setBlock(gate.id, gateCells(gate), MASK_ENEMY)`, a kad padne `nav.clearBlock(gate.id)`. Neprijatelji se kreću
  sa `nav.move(x, z, dx, dz, r, MASK_ENEMY)` i staju pred zatvorenom kapijom; junaci (`MASK_HERO` ili bez maske)
  prolaze. Flow field ne gleda dinamičke blokove, pa vodi **kroz** kapije; `nav.blockedAt(x, z, mask)` kaže da li je
  tačka u bloku. `gateFront(gate, d)` je tačka ispred kapije (napolje). Sve je O(1) po pozivu.
- **Validator:** svaka staza ima kapiju, od kasarne se stiže do svoje kapije, od kapije do bunara, a kad su sve
  kapije zatvorene do bunara se spolja ne stiže (zidine su zatvorene).
- **Odbrambene kule:** `towers: [{ id, x, z, kind: 'odbrana', wall: gateId }]`, po dve uz svaku kapiju (16), na zidu.
  Modeli `kula-odbrana-1/2/3` (nivoi). Ugaone kule zamka (`kula-zamak`) su samo ukras.
- **Ne zaklanja junake:** zid je visok 1,05 na severu (iza su kapije i čudovišta), 0,8 sa strane i 0,55 na jugu (ka
  kameri); kule su niske (1,8–2,6), bunar je otvoren, bez krova.
- **Crtanje:** dok simulacija ne crta kapije i kule kao zgrade, teren ih crta iz podataka (`kapija` u stanju `idle`,
  `kula-odbrana-1`); kad ih simulacija crta sama, `createTerrain(r, map, { castleStructures: false })`. Model
  `kapija` ima animacije `idle` (zatvorena), `open`, `hit` i `broken` (srušena).

![Zamak](img/level-after-castle.png)

![Junak uz severni zid i kapiju](img/level-after-courtyard.png)

## 4. Prodavnice, teleporti, farme, orijentiri, sobe

| Polje       | Sadržaj                                                                                                        |
| ----------- | -------------------------------------------------------------------------------------------------------------- |
| `shops`     | `oruzje`, `oklop`, `knjige`, `napici` oko bunara u dvorištu (~20 polja od bunara), `retko` na trgu (~110)      |
| `shop`      | stari oblik (jedna prodavnica) = kula napitaka, dok simulacija ne pređe na `shops`                             |
| `teleports` | 15 kamenih ploča: po jedna u sredini svakog donjeg hodnika, 3 uz farme sa svake strane, jedna na trgu          |
| `farms`     | 6 logora (vatra, šator/koliba): `tier` 1 dole (šuma, polje), 2 na krilima trga, 3 gore (močvara, planina)      |
| `landmarks` | kip junaka, retka prodavnica, stari hrast (šuma), vetrenjača (polje), osmatračnica (planina), koliba (močvara) |
| `plaza`     | `{ rect, x, z }` centralnog trga                                                                               |
| `arenas`    | `arena-bosova` 120×54 iznad tabora, `pillars` (4 stuba), `entry` dole, `bossSpawn` gore                        |
| `rooms`     | 16 soba 24×19 (2 reda × 8) ispod zamka: `farma`, `prezivljavanje`, `retko`, `dvoboj`; `entry` i `theme`        |

Do farmi se stiže bočnim stazama sa krila trga (gore u močvaru/planinu, dole u šumu/polje). Arena i sobe su zatvorene
i dostupne samo teleportom (validator proverava).

## 5. Format mape

```js
export default {
  id: 'dolina-osam',
  name: 'Dolina osam staza',
  layout: 'siege-v3',
  size: [232, 370], // cela mreža (bojište + arena + sobe), polja; najviše 512
  play: [0, 60, 232, 264], // bojište (kamera, staze); arena i sobe su van njega
  regions: [{ id, theme, rect, trees?, edgeTrees?, decor? }], // ne preklapaju se; pokrivaju svako prohodno polje
  well: { x, z },
  shop: { x, z, r }, // stari oblik
  castle: { rect, gates: [{ id, x, z, w, rot, lane }] },
  plaza: { rect, x, z },
  shops: [{ id, kind, x, z, r }],
  towers: [{ id, x, z, kind: 'odbrana', wall }],
  lanes: [{ id, order, spawn, barracks, iceTower, gate, corridor: [[x, z, w, h], ...] }],
  teleports: [{ id, x, z }],
  farms: [{ id, x, z, r, tier }],
  landmarks: [{ id, kind, x, z, name }],
  arenas: [{ id, theme, rect, entry, bossSpawn, pillars }],
  rooms: [{ id, kind, theme, rect, entry }],
  props: [{ model, x, z, rot, far?, fx? }], // voxel modeli; far = crta se i u širokom pogledu, fx: 'dim' = dim
  terrain: { ground: ['...'], height: ['...'] }, // size[1] redova po size[0] znakova / cifara 0..4
};
```

Polje `(cx, cz)` pokriva svet `[cx, cx+1) × [cz, cz+1)`; tačke su u jedinicama sveta, centar polja je `cx + 0.5`.
Nivo `n` je na visini `n × 0.5`.

| Znak | Tlo        | Hoda se | Cena | Crta se kao                                                            |
| ---- | ---------- | ------- | ---- | ---------------------------------------------------------------------- |
| `.`  | trava      | da      | 2,5  | trava u mrljama (bez šahovnice), čuperci, cveće; ukrasi oblasti        |
| `,`  | staza      | da      | 1    | utisnut zemljani put (tanka stepenica trave uz ivicu), kamenčići       |
| `c`  | kaldrma    | da      | 1    | 4 kamena po polju sa fugom (ivice hodnika, putevi u dvorištu)          |
| `k`  | kapija     | da      | 1    | tamnija kaldrma ispod kapije                                           |
| `=`  | kamen      | da      | 1    | kamene ploče sa fugom, prstenovi tona oko bunara                       |
| `f`  | njiva      | da      | 3    | redovi klasja                                                          |
| `s`  | plićak     | da      | 3    | dno ispod plitke vode, pena uz obalu, trska u močvari                  |
| `b`  | most       | da      | 1    | voda ispod (nivo reke), most je prop `most`                            |
| `~`  | voda       | ne      | –    | voda koja se talasa, odsjaji, lokvanji u močvari                       |
| `T`  | drvo       | ne      | –    | voxel drvo iz spiska oblasti (u širokom pogledu jedna kocka)           |
| `#`  | stena      | ne      | –    | stena/litica; raste ka sredini gomile (vrhovi, sneg iznad 2,8)         |
| `Z`  | zid        | ne      | –    | zid od kamena sa vencem i zupcima (u taboru niska osnova palisade)     |
| `X`  | prepreka   | ne      | –    | tlo ispod props-a koji blokira (ruševine, šatori, stubovi, orijentiri) |
| `B`  | kuća       | ne      | –    | tlo ispod kuće (prop `kuca`/`kuca-mala`)                               |
| `S`  | prodavnica | ne      | –    | kamen ispod kule-prodavnice                                            |
| `W`  | bunar      | ne      | –    | kamen ispod bunara (prop `well`), voda bunara crta teren               |
| `R`  | ruševina   | ne      | –    | stari komadi zida (zadržano zbog starih mapa)                          |
| `_`  | praznina   | ne      | –    | ne crta se                                                             |

Između dva susedna prohodna polja razlika nivoa ≤ 1 je stepenik, veća je litica. Novi znakovi se dodaju na kraj
`GROUND` (kodovi postojećih se ne menjaju).

## 6. Navigacija (`engine/world/nav.js`)

| Funkcija                                    | Šta radi                                                                    |
| ------------------------------------------- | --------------------------------------------------------------------------- |
| `walkable(x, z)`                            | prohodno polje (van mape = ne)                                              |
| `height(x, z)`                              | visina tla; glatko preko stepenika, ravno uz liticu i vodu                  |
| `move(x, z, dx, dz, radius, mask?)`         | pomeraj sa kolizijom; `mask` = ko se kreće (dinamički blokovi kapija)       |
| `flowToWell()`                              | flow field ka bunaru (Dijkstra u 8 pravaca sa cenom tla), keširan           |
| `dirToWell(field, x, z, out?)`              | jedinični smer `{ x, z }` (bilinearno između polja); `{0, 0}` ako nema puta |
| `flowTo(x, z)` / `dirTo(field, x, z, out?)` | isto ka bilo kojoj tački; keš po ciljnom polju (48 poslednjih)              |
| `distTo(field, x, z)`                       | cena puta do cilja (u poljima puta; trava skuplja); `Infinity` ako ne stiže |
| `regionAt(x, z)` / `themeAt(x, z)`          | id oblasti, arene ili sobe / njena tema                                     |
| `setBlock(id, cells, mask)` / `clearBlock`  | dinamička prepreka (kapija): polja `[[cx, cz]]` ili indeksi, maska strana   |
| `blockedAt(x, z, mask?)`                    | da li je tačka u dinamičkoj prepreci te maske                               |

Izvozi i `MASK_ENEMY = 1`, `MASK_HERO = 2`, `gateCells(gate)`, `gateFront(gate, d)`, `validateMap(map)`.

## 7. Crtanje (`engine/render/terrain.js`) i brzina

- **Blizu** (pogled uži od 64 polja): komadi 16×16 polja sa punim detaljima (`staticLayer('box')`), prave se lenjo
  (do 5 ms po frejmu za vidljive, dok se ne naprave crta se grubi sloj; 1 u slobodnim frejmovima, prvo oko bunara); po frejmu se uključe samo vidljivi komadi,
  dodaju voxel props (drveće i ukrasi oblasti + `props` mape, najviše 2200), voda koja se talasa sa penom (najviše
  2600 polja), magla u močvari, svici, prašina na trgu, dim nad vatrama i sjaj teleporta.
- **Daleko** (cela mapa): grubi slojevi 32×32 (spojeni redovi istog tla, jedna kocka po drvetu, voda bez
  animacije), od props-a samo veliki (`far: 1`: kuće, kule, prodavnice, bunar, mostovi, orijentiri) i kapije/kule.
- **Senke i dubina:** polja iza visokih suseda (prema suncu) su tamnija, AO u dnu litica i zidova, bočne strane
  slojevite i tamnije ka dnu, putevi utisnuti 0,06.

- **Materijali (ENGINE.md 7.11):** svaka kocka terena ima `mat` (0 ravno, 1 zemlja, 2 kamen, 3 sneg, 4 blato, 5 trava,
  6 kaldrma, 7 drvo, 8 voda; `MAT` i `cellMat` u `terrain.js`). Statični sloj dobija `layer.set(data, n, mats)`
  (`mats` = `Uint8Array` po instanci), voda i bunar `mat` kao poslednji argument `r.shape(...)`; stariji `gl.js` ih
  ignoriše. Prelazi su meki: trava uz put je delom zemlja, u močvari trava prelazi u blato, na planini u sneg, sve
  po šumu (rasuta polja, ne ravna linija). Šahovnice nema: ton tla je iz blagih mrlja.
- **Svetla:** props sa svetlom nose `light: { color, r, flicker }` (baklje na zidovima, žarovi i vatre u taboru i na
  farmama, fenjeri, bunar, teleporti, prozori kuća, kule-prodavnice); `terrain.lights({ max })` vraća svetla u
  vidnom polju (najbliža sredini kamere prva), `{ all: true }` sva svetla mape.
- **Izgled:** dark fantasy sumrak po oblasti (`terrain-themes.js`): nisko toplo sunce, hladan tamni ambijent,
  prigušene boje, sneg na planini, crvenkast tabor, zelenkasta mutna močvara; prelazi glatko sa kamerom.

Merenja (headless Chrome, softversko crtanje, 1600×900; JS vreme po frejmu):

| Pogled (300 čudovišta osim gde piše)       | Režim  | JS po frejmu (medijana / p90) | Draw poziva | Instanci | Trouglova |
| ------------------------------------------ | ------ | ----------------------------- | ----------- | -------- | --------- |
| blizu, dvorište zamka (širina 40)          | blizu  | 27 / 36 ms                    | 66          | 12 700   | 1,0 M     |
| srednje (širina 80)                        | daleko | 36 / 48 ms                    | 55          | 16 400   | 0,68 M    |
| cela mapa (širina 470)                     | daleko | 34 / 40 ms                    | 164         | 65 000   | 2,1 M     |
| blizu, gusta šuma, 0 čudovišta (širina 40) | blizu  | 20 / 39 ms                    | 66          | 11 900   | 3,2 M     |

JS vreme uključuje simulaciju (300 čudovišta), voxel modele i predaju GL poziva softverskom rasterizeru
(SwiftShader), pa je to gornja granica; na mašini sa GPU-om rasterizacija nije u JS-u. Sam teren (`terrain.draw`,
merenje u node-u sa lažnim rendererom) je 0,1–0,3 ms po frejmu: blizu ~230 props-a u dvorištu, ~1100 u šumi,
daleko ~120 velikih props-a i 88 grubih komada. Na pogledu širine 80 pre uvođenja granice od 64 polja (bliski režim)
bilo je 82 ms i 3,0 M trouglova; grubi režim ga je spustio na 36 ms i 0,68 M. Pokretanje terena (grubi slojevi +
komadi oko bunara) traje ~0,7 s jednom; ostali bliski komadi se prave usput (~5–10 ms po komadu, najviše 5 ms po
frejmu). Gusta šuma ostaje najskuplji bliski pogled (3,2 M trouglova): sledeći korak je LOD drveća (jednostavniji
model za drveće dalje od kamere).

`npm test` meri i u node-u: `test/world-terrain.test.js` (gradnja terena, komad), `test/world-perf.test.js`
(400 čudovišta × 300 tikova `dirToWell + move + height`).

## 8. Editor i izmene mape

`/dev/map-editor.html` (`npm start`, pa `http://localhost:8080/dev/map-editor.html`): plan odozgo (tlo, visina,
oznake, putevi čudovišta od svakog `spawn`-a, kapije, prodavnice, teleporti, farme, orijentiri, kule), 3D prikaz sa
pravim voxel modelima, greške provere uživo i izvoz JS modula. Adresa `?map=<id>&shot=1&cx=&cz=&view=` daje samo 3D
preko celog ekrana.

Mapa se pravi generatorom: `node public/content/maps/gen/build.mjs && npx prettier --write
public/content/maps/dolina-osam.js`. Ručne izmene iz editora se lepe u `dolina-osam.js`, ali ih generator pregazi
ako se ponovo pokrene: trajne izmene idu u generator.

## 9. Pre i posle

Pre (v1, 96×96, vedra paleta): trg, staza i cela mapa.

![Pre: trg](img/level-before-plaza.png) ![Pre: staza](img/level-before-lane.png)
![Pre: cela mapa](img/level-before-full.png)

Posle (v3, 232×370, dark fantasy):

| Slika                                                      | Šta pokazuje                                                         |
| ---------------------------------------------------------- | -------------------------------------------------------------------- |
| [level-after-full.png](img/level-after-full.png)           | cela mapa: arena, tabor, hodnici, trg, zamak (grubi režim)           |
| [level-after-castle.png](img/level-after-castle.png)       | zamak: dvorište, putevi od kapija, bunar, 4 kule-prodavnice          |
| [level-after-courtyard.png](img/level-after-courtyard.png) | junak tik uz severni zid kod kapije: zid i kule ga ne zaklanjaju     |
| [level-after-horde.png](img/level-after-horde.png)         | 300 čudovišta u dvorištu: drže se puteva ka bunaru                   |
| [level-after-shop.png](img/level-after-shop.png)           | kula napitaka izbliza                                                |
| [level-after-lane.png](img/level-after-lane.png)           | donji hodnik u šumi: utisnut put, ivice od kaldrme, zidovi, teleport |
| [level-after-plaza.png](img/level-after-plaza.png)         | centralni trg: kip, retka prodavnica, ruševine                       |
| [level-after-ruins.png](img/level-after-ruins.png)         | ruševine na krilu trga, farma                                        |
| [level-after-swamp.png](img/level-after-swamp.png)         | močvara: nasip, vrbe, bare, trska, lokvanji                          |
| [level-after-mountain.png](img/level-after-mountain.png)   | planina: kanjon, mostovi, sneg, jele, osmatračnica                   |
| [level-after-forest.png](img/level-after-forest.png)       | šuma i stari hrast                                                   |
| [level-after-fields.png](img/level-after-fields.png)       | polje: njive, vetrenjača, kuće, voćke                                |
| [level-after-spawner.png](img/level-after-spawner.png)     | tabor: kasarna, palisade, šatori, žarovi sa dimom                    |
| [level-after-arena.png](img/level-after-arena.png)         | arena bosova: 4 stuba, podijum, ruševine uz zidove                   |
| [level-after-rooms.png](img/level-after-rooms.png)         | sobe događaja: preživljavanje, retko (škrinja), dvoboj, farma        |

Iskreno poređenje: tlo više nije šahovnica, staze se čitaju na prvi pogled (utisnut put + kaldrma + zidovi), sve
ukrasne stvari su pravi voxel modeli, bunar je otvoren i ne zaklanja nikoga. Ono što još fali: senke, tekstura po
materijalu, tačkasta svetla i bloom (shader, ENGINE.md 7.11) još nisu u ovoj grani, pa je noć ravna i siva —
materijali i svetla su u podacima i čekaju shader. Veliki ravni delovi (dvorište, arena, kameni trg) su monotoni dok
ne stigne tekstura po materijalu.

## 10. TD mapa „Hodnici osam zastava“ (`td-hodnici`, raspored `td-v1`)

**Isključena opcija** od redizajna (odeljak 11): TD mod sada igra na `td-centar`. Ova mapa sa zonama po igraču ostaje u
repou i radi kad mod izabere `map: 'td-hodnici'` (`test/td-mode.test.js`, poslednji test).

Ranije: mod „Odbrana kulama" (`content/modes/td.js`, `map: 'td-hodnici'`) se bira u lobiju (dugme Mod,
taster Y) i `siege/main.js` tada pravi svet ove mape (teren bez kapija zamka, nav, kamera, mini-mapa). Pravila
(talasi po rutama, gradnja kula u zonama, curenje u bunar) su u `docs/ENGINE.md`, odeljak 8. Pregled:
`/dev/map-editor.html?map=td-hodnici` (plan + 3D, TD alati, vidi [KAKO-DODATI.md](KAKO-DODATI.md), „TD mapa u
editoru“). Mapa: `public/content/maps/td-hodnici.js`, generator `gen/td-hodnici.gen.js`
(`node public/content/maps/gen/build.mjs td-hodnici && npx prettier --write public/content/maps/td-hodnici.js`).

![TD mapa: mini-mapa velikog ekrana](img/map-td-minimap.png) ![TD mapa: cela mapa](img/map-td-full.png)

### Raspored (168 × 256 polja; skica nije u razmeri)

```
 z=0   ◆g ◆o   ◆r            ◆w           ◆b          ◆t            ◆p ◆y   ◆ = portal (izvor čudovišta)
       ║  ║  ┌──║──┐       ┌──║──┐        ║        ┌──║──┐          ║  ║   ║ = uski prolaz 5 polja (ne gradi se)
       ║  ║  │ ╱ ╲ │ blato │ ╱ ╲ │ ruš.   ║ četin. │ ╱ ╲ │ četinari ║  ║   ┌┐ = SOBA igrača (gradi se)
       ║  ║  │▓▓ ▓▓│ voda  │▓ ▓ ▓│        ║        │▓▓ ▓▓│          ║  ║   ▓ = ostrvo (puna masa): put se RACVA
       ║  ║  │ ╲X╱ │       │ ╲X╱ │        ║        │ ╲X╱ │          ║  ║       oko njega i SPAJA ispod u grlu
 z=66  ║  ║  └──╥──┘       └──╥──┘        ║        └──╥──┘          ║  ║
       ║  ║     ╚═════╗ ╔═════╝   ╔═══════╝           ╚═════╗       ║  ║
 z=100 ║ ┌╨─────────┐ ║ ║   ┌─────╨─────────┐   ┌───────────╨┐      ║  ║
       ║ │ ╱  ╲     │ ║ ║   │ ╱    │    ╲   │   │     ╱  ╲   │      ║  ║   sredina: narandžasta (levo, grane
       ║ │▓▓  ▓▓    │ ║ ║   │▓ ▓  ▓ ▓   ▓ ▓ │   │    ▓▓  ▓▓  │      ║  ║   14:10), plava (tri grane),
       ║ │ ╲X ╱     │ ║ ║   │ ╲   X│    ╱   │   │     ╲X ╱   │      ║  ║   ljubičasta (desno, 10:14)
 z=150 ║ └────╥─────┘ ║ ║   └──────╥────────┘   └──────╥─────┘      ║  ║
 z=160 ║      ╚══╗ ┏━━╪━╪━━━━━━━━━━╪━━━━━━━━━━━━━━━━━━━╪━━━━━┓ ╔════╝  ║   ┏━┓ zidine baze, ╪ kapija = grlo
       ║         ╪ ┃                                          ┃ ╪       ║   (5-6 polja), uz svaku 2 kule
 z=186 ┌──────┐    ┃   ╲   ╲   (unutrašnji zid)  ╱     ╱      ┃    ┌──────┐
       │ ╱  ╲ │    ┃      ╲   ╲   prolazi    ╱  ╱             ┃    │ ╱  ╲ │
       │▓▓  ▓▓│    ┃        ═══  ( B U N A R )  ═══           ┃    │▓▓  ▓▓│   dole: zelena (levo), žuta (desno)
       │ ╲X ╱ │    ┃      ╱   prodavnice $ $ $ $  ╲           ┃    │ ╲X ╱ │
 z=245 └──────┘════╪  kuće                           kuće     ╪════└──────┘
                   ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
```

Svaka od 8 staza ide istim redom: **portal gore → uski prolaz → soba igrača (racvanje u 2-3 grane oko ostrva) →
spajanje u uskom grlu → prolaz do svoje kapije → unutrašnji zid oko bunara (uski prolazi samo gde idu putevi) →
bunar.** Staze se međusobno ne dodiruju (zidovi i pune mase između njih; test to proverava), pa svaki igrač pravi
lavirint samo za svoju stazu. Sobe su raspoređene kao pozicije igrača na uzoru: tri gore (crvena, bela, tirkizna),
tri na srednjoj visini (narandžasta levo, plava u sredini, ljubičasta desno) i dve dole pored baze (zelena, žuta).
Spoljni prolazi idu uz same ivice mape do donjih i bočnih soba (kao tanki spoljni hodnici na uzoru).

| `order` | Staza              | Slot (boja)             | Soba (polja)       | Grane                 | Ruta (polja) |
| ------- | ------------------ | ----------------------- | ------------------ | --------------------- | ------------ |
| 1       | `staza-zapad-dno`  | 3 (zelena #8bd45c)      | [2, 186, 30, 60]   | 2, `even`             | 334          |
| 2       | `staza-istok-gore` | 6 (tirkizna #5ee0c8)    | [123, 14, 29, 52]  | 2, `even`             | 237          |
| 3       | `staza-istok-dno`  | 0 (žuta #f2c14e)        | [136, 186, 30, 60] | 2, `even`             | 334          |
| 4       | `staza-zapad-gore` | 2 (crvena #ef5b7b)      | [16, 14, 29, 52]   | 2, `even`             | 237          |
| 5       | `staza-srce`       | 1 (plava #4fc3f7)       | [66, 94, 36, 56]   | 3, `even`             | 236          |
| 6       | `staza-zapad-bok`  | 5 (narandžasta #ff9a4a) | [9, 100, 32, 50]   | 2, `weights` [14, 10] | 254          |
| 7       | `staza-istok-bok`  | 4 (ljubičasta #c08cf0)  | [127, 100, 32, 50] | 2, `weights` [10, 14] | 254          |
| 8       | `staza-sever`      | 7 (bela #f5f5f5)        | [70, 14, 28, 52]   | 2, `even`             | 234          |

Otvaranje po broju igrača (`openLanes`, najmanje 2, najviše 8) ide po `order`: generator ga bira pohlepno („najdalja
tačka“) po sredinama soba, pa je svaki početni niz što rasprostranjeniji (2 igrača: dijagonala dole-levo i gore-desno;
4: sva četiri ugla; 6: + bočne sobe; 8: + plava i bela). Ugao od bunara (`minLaneGap`) ovde ne pomaže: svi portali su
gore.

Boje su `PLAYER_COLORS[slot]` iz `public/logic/chars.js`. Zone (`build`) su sobe bez ostrva: grane su široke 8-14
polja (lavirint ima mesta), prolazi (5 polja) i dvorište baze nisu za gradnju.

### Novi podaci (opšti, ne vezani za id mape)

```js
  mode: 'td', // 'siege' (podrazumevano) ili 'td': validator ne trazi iceTower
  lanes: [{ id, order,
            owner, // slot igraca 0-7 (jedinstven)
            color, // '#rrggbb' = PLAYER_COLORS[owner]
            spawn, barracks, // barracks = portal (schema sadrzaja ga trazi na svakoj stazi)
            path, // id prvog dela puta
            gate, corridor: [sobaRect],
            build: [[x, z, w, h], ...] }], // zona gradnje: samo prohodna polja, zone se ne preklapaju
  starts: [{ slot, x, z }], // pocetna tacka igraca, u zoni njegove staze
  paths: [{ id, lane, points: [[x, z], ...],
            next: [id, ...], // prazno = kraj (do 6 polja od bunara); vise id-eva = racvanje
            split: 'even' | 'weights', weights: [...] }], // spajanje = vise delova sa istim next
```

`public/engine/world/td.js` (ČISTO, testirano u `test/map-td-hodnici.test.js`):

| Funkcija                                   | Šta radi                                                                         |
| ------------------------------------------ | -------------------------------------------------------------------------------- |
| `routeFor(map, laneId, i)`                 | ruta i-tog čudovišta `{ ids, points }`, deterministički                          |
| `allRoutes(map, laneId)`                   | sve kombinacije grana (provera, editor)                                          |
| `createTdGrid(map)`                        | mreža za gradnju: prohodno, čija zona, zauzeto, polja spawn-ova                  |
| `canBuild(g, cx, cz, { owner, occupied })` | sme li prepreka na polje; razlog `zone`, `owner`, `occupied`, `mob` ili `blocks` |
| `build` / `unbuild` / `allSpawnsReach`     | postavi/skloni prepreku, provera posle niza gradnji                              |
| `tdErrors(map, walkable)`                  | greške grafa, zona i startova (zove ga `validateMap`)                            |

- **Podela na racvanju:** `even` deli tačno ravnomerno (k % n, pa k / n za sledeće racvanje, pa su i ugnježdena
  racvanja ravnomerna); `weights` po težinama (niz zlatnog preseka, udeo teži `weights[i] / zbir`).
- **Pravilo gradnje** (kao `grid.canPlace` sa `main` grane, ali nad TD mapom): samo u zoni (i svojoj, ako je dat
  `owner`), ne na zauzetom polju ni ispod čudovišta, i posle gradnje SVAKI spawn i svako čudovište i dalje stiže do
  bunara bar jednom granom (BFS od bunara, ~0,8 ms po proveri). Jedna grana sme da se zatvori kulama; čudovišta te
  rute tada prelaze na drugu granu (`sim/td.js`: sledeća otvorena ruta iste staze, inače najkraći put). Sve grane ne
  smeju. Kula je 2x2 polja (`canBuildCells`: isto pravilo za više polja odjednom).
- **Put kroz lavirint** (`routeField(g, deny)`): polje puta do bunara nad TD mrežom (kule su prepreke), Dial sa cenom
  2 pravo / 3 dijagonalno (~2-10 ms). `laneDeny(map, g, lane)` deli polja zone po najbližem delu puta (oko racvanja i
  spajanja je zajednički prostor), pa ruta jedne grane ne sme na polja druge grane.

**Validator** za TD: svaki spawn stiže do bunara i do svoje kapije, svaki deo puta je ceo na prohodnim poljima,
delovi se nastavljaju (≤ 1,5 polja), nema petlji, svaka ruta se završava kod bunara, svaka TD staza se grana, `weights`
odgovaraju broju grana, `owner` je jedinstven 0-7, `color` je `#rrggbb`, zone su prohodne i ne preklapaju se, start je
u zoni svog slota. Zidine baze kao kod zamka (7.10): kad su sve kapije zatvorene, do bunara se spolja ne stiže.

**Mini-mape:** velika mini-mapa (`siege/minimap.js`) boji pod svake zone bojom vlasnika (`laneZones(map)`, 50%),
crta puteve u boji staze (vidi se racvanje i spajanje), portale (tamni romb sa okvirom u boji) i početne tačke (X u
boji slota) — samo ako mapa ima vlasnike, pa `dolina-osam` izgleda isto kao pre. Telefonska mini-mapa (`view.js`,
`phone-view.js`, `parseView`) za sada ne nosi zone; velika mini-mapa crta i kule igrača (kvadrat u boji vlasnika).

### Poređenje sa uzorom

Uzor (mini-mapa klasične TD mape, nije u repou) i naša mini-mapa ([map-td-minimap.png](img/map-td-minimap.png)),
gledane jedna pored druge:

- **Isto:** izdužena mapa sa bazom i bunarom (fontanom) dole u sredini; tanki spoljni hodnici uz levu i desnu ivicu
  od vrha do dna; tri kolone hodnika gore odvojene punim blokovima; uski prolazi (grla) na ulazu u bazu; početne
  tačke igrača u istom rasporedu — tri gore (kod nas crvena, bela, tirkizna), po jedna levo i desno na sredini
  (narandžasta, ljubičasta), dve dole u uglovima pored baze (zelena, žuta) i jedna u sredini (plava).
- **Drugačije, namerno:** na uzoru su gornji hodnici otvorene trake koje se ulivaju u zajedničku poprečnu halu; kod
  nas svaki igrač ima svoju zatvorenu sobu (zona u njegovoj boji) sa ostrvom oko kog se put racva i ispod kog se
  spaja, pa niko ne gradi lavirint drugome. Srednji red uzora (poprečna hala sa „zupcima“) kod nas su tri zasebne
  sobe na istoj visini. Unutar baze uzor ima poprečne staze i mostove; kod nas putevi idu zrakasto od 8 kapija ka
  bunaru kroz unutrašnji zid sa uskim prolazima (drugo grlo). Južni izlaz uzora (siva oznaka) kod nas je deo
  dvorišta sa prodavnicama i teleportom. Mase između hodnika nisu jednolične kao na uzoru: blato i voda levo,
  ruševine u sredini, četinari i stene desno, šuma i polje dole (naše teme, materijali i svetla).

### Brzina (node, `test/perf/world-td.test.js`)

400 čudovišta prati svoje rute 300 tikova (`move` + `height`): ~40-50 ms (130-170 µs po tiku; opsada u
`world-perf` ~36 ms). `canBuild` ~0,8 ms. Gradnja celog terena ~0,3 s (blizu ~96 000 kocki, daleko ~45 000).

![Editor: TD alati](img/map-td-editor.png)

## 11. Zajednička TD mapa „Bunar u sredini“ (`td-centar`, raspored `td-v2`)

Mapa moda „Odbrana kulama“ ([TD-REDIZAJN.md](TD-REDIZAJN.md)). Svi junaci kreću od Bunara u sredini i igraju na istom
prostoru; nema `owner`, `starts` ni boja po igraču. Generator: `gen/td-centar.gen.js`
(`node public/content/maps/gen/build.mjs td-centar && npx prettier --write public/content/maps/td-centar.js`), test:
`test/map-td-centar.test.js`.

| Deo               | Poluprečnik | Šta je                                                       |
| ----------------- | ----------- | ------------------------------------------------------------ |
| ulazi (8 portala) | 80          | na svakih 45°, redom otvaranja `order`: suprotne strane prvo |
| spoljni prsten    | 58          | prvo račvanje: levo ili desno do prolaza na 22,5°            |
| unutrašnji prsten | 38          | drugo račvanje; rute se spajaju, susedni ulazi dele prolaze  |
| kameni krug       | 15          | Bunar, junaci, 4 prodavnice; ovde se ne gradi                |

- Svaka staza ima 4 rute od oko 120 polja i 3 moguća završetka.
- **Gradnja bez zona:** `build: { near: 6, clear: 2, keep: 16 }`. Dozvoljeno je od `clear` do `near` polja od bilo kog puta
  i dalje od `keep` polja od Bunara. Maska puta (`createTdGrid(map).path`) prima samo zamke.
- **Rute** (`laneCorridors`): čudovište sme samo polja uz svoj put. Kule tamo ne mogu da stoje, pa se polja puta računaju
  jednom na početku i gradnja ih ne menja.
- Validator: `build` mora da ostavi bar 2 polja mesta, i ne sme zajedno sa `owner` ili `starts`.

![TD mapa „Bunar u sredini“: borba](img/td-borba.png)
