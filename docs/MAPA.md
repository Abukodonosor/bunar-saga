# Mapa „Dolina osam staza“ (raspored v4) i format mapa

Status: v4 (2026-12-15: krivudave staze, račve, sela, predstraže, zamak sa 4 kapije); TD mape su u odeljcima 11
(`td-centar`, igra se) i 10 (`td-hodnici`, isključena). Mapa je podatak u `public/content/maps/dolina-osam.js`
(napravljen generatorom `public/content/maps/gen/dolina-osam.gen.js`); navigacija, provera i crtanje su u
`public/engine/world/` i `public/engine/render/` i ne znaju za ovu mapu po imenu (vidi [ENGINE.md](ENGINE.md), odeljci
3, 7.1, 7.6, 7.10 i 7.12).

![Dolina osam staza v4: cela mapa](img/hs-map-after-full.png)

Pre (v3, prave paralelne staze) i posle (v4):

![Pre: cela mapa](img/hs-map-before-full.png) ![Posle: cela mapa](img/hs-map-after-full.png)

## 1. Raspored

Raspored je **inspirisan klasičnom hero siege mapom iz žanra**, ali je ovo **naša, šira verzija**: 8 staza za do 8
igrača, koje **ne idu pravo na bunar**. Mreža je **232 × 370 polja** (1 polje = 1 jedinica sveta); bojište (`play`)
je **232 × 264** (z 60–323), iznad njega je arena bosova, ispod sobe događaja. Odozgo nadole (kamera gleda sa juga):

```
 z=4    ┌──────────────── VELIKA ARENA BOSOVA (120×54, samo teleportom) ────────────────┐
 z=60   ## [K1] [K2] [K3] [K4] [K5] [K6] [K7] [K8] ##   TABOR: 8 dvorišta kasarni, ledene kule, šatori
 z=92    ╲   ╲    ╲    ╲    ╲    ╲    ╲    ╲          MOČVARA (levo) / PLANINA (desno): sve staze
          )   )    )    )    )    )    )    )         krivudaju zajedno (serpentine), između njih
         ╱   ╱    ╱    ╱    ╱    ╱    ╱    ╱          bare, vrbe, stene, jele; vodopad u planini
 z=158  ≈≈≈╪≈≈≈╪≈≈≈≈╪≈≈≈≈╪≈≈≈≈╪≈≈≈≈╪≈≈≈≈╪≈≈≈≈╪≈≈≈≈≈    REKA preko cele mape, most na svakoj stazi
 z=184   │   │   ┌┴┐   │    │   ┌┴┐   │    │          ŠUMA │ RUŠEVINE │ BRDA: račva 3. staze oko
         │   │   │S│   │    │   │▲│   │    │          ostrva sa selom Brezje (S), račva 6. staze
         │   │   └┬┘   │    │   └┬┘   │    │          oko brda sa osmatračnicom (▲); sela uz staze
 z=236   ╲   ╲    │    │    │    │   ╱    ╱           ZGARIŠTE: spaljene kuće, pepeo, ruševine,
          ╲   ╲    ╲  ╱      ╲  ╱   ╱    ╱            kip junaka; staze se spajaju po dve
 z=266   │    ╲    ┌──╪────────────╪──┐   ╱   │       ZAMAK: 4 kapije (╪): dve na severu,
         └─────╪═══│    ( BUNAR )    │═══╪───┘       zapadna i istočna; 4 kule-prodavnice
 z=319             └─────────────────┘
 z=328  ▢ sobe događaja (2×8, samo teleportom)
```

- **Tok:** neprijatelji izlaze iz kasarni gore (`spawn`), idu svojom stazom (krivine, most preko reke, račva), a tek
  pred zamkom se staze spajaju po dve na istu kapiju (`kapija-zapad`: 1 i 2, `kapija-sever-z`: 3 i 4,
  `kapija-sever-i`: 5 i 6, `kapija-istok`: 7 i 8). Ruše kapiju i napadaju bunar.
- **Staze su odvojene:** oko svake staze je pojas prepreke (drveće, stene ili voda, `RING = 2,5` polja iza trave), pa
  čudovište nikad ne pređe na tuđu stazu; test proverava da se od kasarne ne stiže do druge staze osim pred kapijom.
- **Dužine:** krajnje staze idu oko zamka do bočnih kapija i duže su (~40% duže od prave linije, „duge, sigurnije“),
  unutrašnje idu na severne kapije (~15–25% duže, „kratke, rizične“):

| Staza | Otvara se (`order`) | Kapija      | Dužina puta | Račva                   | Predstraže | Sela                     |
| ----- | ------------------- | ----------- | ----------- | ----------------------- | ---------- | ------------------------ |
| 1     | 3                   | zapad       | 272         | –                       | 3          | Vrbica (mirno), Selište  |
| 2     | 7                   | zapad       | 258         | –                       | 2          | –                        |
| 3     | 1                   | sever-zapad | 218         | oko sela Brezje         | 4          | Brezje (ostrvo), Dubrava |
| 4     | 5                   | sever-zapad | 233         | –                       | 2          | –                        |
| 5     | 6                   | sever-istok | 229         | –                       | 2          | Lipovac                  |
| 6     | 2                   | sever-istok | 217         | oko brda (osmatračnica) | 4          | Zabrđe (mirno), Rakita   |
| 7     | 8                   | istok       | 264         | –                       | 2          | –                        |
| 8     | 4                   | istok       | 276         | –                       | 3          | Jasenovo (mirno)         |

(dužina u poljima od izlaza iz tabora do kapije, `lanes[].length`; ceo put čudovišta do bunara je 250–325)

- **Prelazak između staza:** samo kroz zamak (junaci prolaze kroz žive kapije) i teleportima (po jedan na svakoj
  stazi i uz svaku farmu).

### Oblasti (teme)

| Oblast     | Gde (polja)          | Tema       | Izgled                                                                 |
| ---------- | -------------------- | ---------- | ---------------------------------------------------------------------- |
| `tabor`    | z 60–91, cela širina | `tabor`    | tamna zgažena zemlja, palisade, šatori, žarovi, barjaci zla            |
| `mocvara`  | z 92–157, levo       | `mocvara`  | bare, nasipi sa plićakom, vrbe, trska, lokvanji, magla, svici          |
| `planina`  | z 92–157, desno      | `planina`  | stene sa snegom, jele, staze na višem nivou, vodopad, stara stražara   |
| `reka`     | z 158–183            | `reka`     | reka preko cele mape, mostovi, vrbe; hladno plavičasto svetlo          |
| `suma`     | z 184–235, levo      | `suma`     | gusta šuma, stari hrast, retka prodavnica uz 2. stazu                  |
| `rusevine` | z 184–235, sredina   | `rusevine` | stubovi, lukovi i zidovi ruševina između 4. i 5. staze                 |
| `brda`     | z 184–235, desno     | `polje`    | brda i stene, sela Zabrđe i Rakita, osmatračnica na ostrvu račve       |
| `zgariste` | z 236–265            | `zgariste` | pepeo, spaljene kuće, suva stabla, crven dimni odsjaj; kip junaka      |
| `zapad`    | z 266–323, levo      | `suma`     | prilaz zapadnoj kapiji, selo Selište                                   |
| `zamak`    | z 266–323, sredina   | `dvor`     | zidine, 4 kapije, dvorište, kameni trg oko bunara, kuće i bašte uz jug |
| `istok`    | z 266–323, desno     | `polje`    | prilaz istočnoj kapiji, selo Jasenovo                                  |

Svaka oblast nosi spisak drveća (`trees`, a `edgeTrees` = niže vrste uz puteve) i sitnih ukrasa (`decor`); teren ih
raspoređuje po poljima deterministički. Izgled scene (svetlo, nebo, magla, vinjeta) glatko prelazi na temu oblasti u
kojoj je kamera.

Uz puteve: put (`,`) sa ivicom od kaldrme (`c`) se jasno razlikuje od trave i šume, baklje na stubu (`baklja-stub`)
naizmenično levo i desno na ~16 polja, plave zastave uz predstraže, ograde i fenjeri u selima, mostovi (`most`).

## 2. Staze, kapije i otvaranje po broju igrača

Staze su `staza-1` … `staza-8` s leva na desno (izlaz iz tabora `x = 32 + 24·i`). Mod `opsada` otvara
`max(1, ⌈igrača / 2⌉)` staza **redom po `order`**: 3 (sever-zapad), 6 (sever-istok), 1 (zapad), 8 (istok), pa
4, 5, 2, 7. Prve četiri su na četiri različite kapije.

Svaka staza ima `gate` (id kapije), `length`, `path` (proređen put za mini-mapu i editor, `[[x, z], ...]`) i, ako se
račva, `fork: { from, to, around }`. Kapija ima `lanes` (sve staze koje vode na nju) i `lane` (prva, stari oblik).
Generator: telo staze je `x(z)` = glatko od izlaza iz tabora do kraja + zajednički talas doline (serpentine gore,
mirnije uz reku i dole) + svoje krivine; račva je ostrvo između dve grane `±F`; rep su prave do kapije.

## 3. Zamak (ENGINE.md 7.10)

`castle: { rect: [52, 266, 128, 54], gates: [{ id, x, z, w, rot, lane, lanes }] }` — 4 kapije širine 6: dve na
severnom zidu (`rot = π`), zapadna (`rot = −π/2`) i istočna (`rot = π/2`). Uz svaku kapiju dve odbrambene kule
(`towers`, 8). Zidine su 2 polja debele (`Z`), kapije su polja `k` (zatvara ih simulacija dinamičkim blokom).

- **Navigacija i validator:** kao ranije (`gateCells`, `nav.setBlock`); validator prihvata kapiju koju deli više
  staza: staza nalazi kapiju po `gate`, od kasarne se stiže do svoje kapije, a kad su sve kapije zatvorene do bunara
  se spolja ne stiže.

![Zamak sa 4 kapije](img/hs-map-after-castle.png)

### 3a. Predstraže i sela (ENGINE.md 7.12)

- **Predstraže** (`outposts`, 22): nase drvene osmatračnice sa strelcima, 2–4 uz svaku stazu (duže staze više), na
  proplanku uz put, otisak 2×2 (zatvara polja, ali nikad put). Ime za poruke: „u močvari (3. staza)“.
- **Sela** (`villages`, 8): kuće raznih veličina (kolibica < mala kuća < kuća, štala, kovačnica < krčma, zvonik,
  vetrenjača) sa otiskom (`B`, zatvara polja) i sitnice (bunar, tezga, kola, burad, sanduci, stog, vatra: bunar i tezga
  zatvaraju polje, ostalo ne). Prednja sela su uz put (čudovišta ih vide i pale), mirna (`calm`) su dalje i do njih
  vodi stazica. Proplanak sela/farme sme da bude prohodan samo daleko od drugih staza (Voronoi sa pojasom od 3 polja),
  pa ni sela ne spajaju staze.
- **Ne zaklanjaju junake:** prozirnost iza zgrada nije urađena; zato visoke zgrade (zvonik 5,0, vetrenjača 4,5,
  krčma 3,4) stoje samo u selima, najmanje 6 polja od sredine puta, a predstraža je niska (3,4) i uz ivicu trave.
- **Mini-mapa:** predstraža plavi kvadrat (srušena crvena), selo kućica zelena / narandžasta (gori) / siva.

![Selo na ostrvu račve](img/hs-map-after-village.png) ![Zgarište pred zamkom](img/hs-map-after-front.png)

## 4. Prodavnice, teleporti, farme, orijentiri, sobe

| Polje       | Sadržaj                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------- |
| `shops`     | `oruzje`, `oklop`, `knjige`, `napici` oko bunara u dvorištu (~20 polja od bunara), `retko` uz 2. stazu  |
| `shop`      | stari oblik (jedna prodavnica) = kula napitaka                                                          |
| `teleports` | 14 kamenih ploča: po jedna na svakoj stazi i uz svaku farmu                                             |
| `farms`     | 6 logora uz krajnje staze (1 i 8), sa stazicom: `tier` 3 gore, 2 u sredini, 1 dole                      |
| `landmarks` | kip junaka, osmatračnica (ostrvo račve), stara stražara, stari hrast, koliba u močvari, vodopad         |
| `arenas`    | `arena-bosova` 120×54 iznad tabora, `pillars` (4 stuba), `entry` dole, `bossSpawn` gore                 |
| `rooms`     | 16 soba 24×19 (2 reda × 8) ispod zamka: `farma`, `prezivljavanje`, `retko`, `dvoboj`; `entry` i `theme` |

Arena i sobe su zatvorene i dostupne samo teleportom (validator proverava).

## 5. Format mape

```js
export default {
  id: 'dolina-osam',
  name: 'Dolina osam staza',
  layout: 'siege-v4',
  size: [232, 370], // cela mreža (bojište + arena + sobe), polja; najviše 512
  play: [0, 60, 232, 264], // bojište (kamera, staze); arena i sobe su van njega
  regions: [{ id, theme, rect, trees?, edgeTrees?, decor? }], // ne preklapaju se; pokrivaju svako prohodno polje
  well: { x, z },
  shop: { x, z, r }, // stari oblik
  castle: { rect, gates: [{ id, x, z, w, rot, lane, lanes }] },
  plaza: { rect, x, z }, // opciono (v3)
  shops: [{ id, kind, x, z, r }],
  towers: [{ id, x, z, kind: 'odbrana', wall }],
  lanes: [{ id, order, spawn, barracks, iceTower, gate, length, path: [[x, z], ...], fork? }],
  outposts: [{ id, kind, lane, name, model, ruin, light, x, z, rot }], // predstraze (ENGINE 7.12)
  villages: [{ id, name, lane, calm, x, z, r, buildings: [{ id, kind, model, ruin, x, z, rot, w, d, light?, smoke? }] }],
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

### v3 → v4 (krivudave staze, sela, predstraže; 1920×891, `node tools/hs-map-shots.cjs --tag=after`)

| Pogled      | Pre (v3)                                                 | Posle (v4)                                                                                                                                                      |
| ----------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| cela mapa   | [hs-map-before-full](img/hs-map-before-full.png)         | [hs-map-after-full](img/hs-map-after-full.png)                                                                                                                  |
| močvara     | [hs-map-before-swamp](img/hs-map-before-swamp.png)       | [hs-map-after-swamp](img/hs-map-after-swamp.png)                                                                                                                |
| planina     | [hs-map-before-mountain](img/hs-map-before-mountain.png) | [hs-map-after-mountain](img/hs-map-after-mountain.png)                                                                                                          |
| reka / trg  | [hs-map-before-river](img/hs-map-before-river.png)       | [hs-map-after-river](img/hs-map-after-river.png)                                                                                                                |
| šuma / selo | [hs-map-before-village](img/hs-map-before-village.png)   | [hs-map-after-village](img/hs-map-after-village.png)                                                                                                            |
| pred zamkom | [hs-map-before-front](img/hs-map-before-front.png)       | [hs-map-after-front](img/hs-map-after-front.png)                                                                                                                |
| zamak       | [hs-map-before-castle](img/hs-map-before-castle.png)     | [hs-map-after-castle](img/hs-map-after-castle.png)                                                                                                              |
| igra (HUD)  | [hs-map-before-game](img/hs-map-before-game.png)         | [hs-map-after-game](img/hs-map-after-game.png)                                                                                                                  |
| samo v4     |                                                          | [Brezje na ostrvu račve](img/hs-map-after-brezje.png), [vodopad](img/hs-map-after-waterfall.png), [selo gori, srušena predstraža](img/hs-map-after-burning.png) |

### v1 → v3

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
repou samo za editor i testove mape; mod više ne podržava zone.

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
            spawn, barracks, // barracks = portal (schema sadrzaja ga trazi na svakoj stazi)
            path, // id prvog dela puta
            gate, corridor: [sobaRect],
            parts: [[x, z, w, h], ...] }], // delovi sobe: samo geometrija (editor, testovi), NE zona gradnje
  heroStarts: [{ x, z }], // opciono: pocetne tacke junaka, bez vlasnika (igraci redom); bez njih krug oko Bunara
  // NEMA owner, build ni starts po slotu: staze i delovi mape ne pripadaju igracu, gradi se svuda (validator odbija)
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

| Deo               | Poluprečnik | Šta je                                                          |
| ----------------- | ----------- | --------------------------------------------------------------- |
| ulazi (8 portala) | 82          | na svakih 45°, redom otvaranja `order`: suprotne strane prvo    |
| prilaz            | 82 do 48    | 34 polja, jedini put od ulaza: ovde se najviše isplati lavirint |
| spoljni prsten    | 48          | račvanje levo ili desno do prolaza na 22,5°                     |
| unutrašnji prsten | 31          | drugo račvanje; susedni ulazi dele prolaze                      |
| kameni krug       | 15          | Bunar, junaci, 4 prodavnice                                     |

- Pod je širok 12 polja. `build: { keep: 3.5, spawn: 1 }`: gradi se na svakom prohodnom polju osim malog kruga oko Bunara (prsten od ~1,5 polja oko njega) i samog polja ulaza.
- Put čudovišta ne zavisi od nacrtanih puteva: računa ga `engine/world/td-flow.js` (najkraći kroz lavirint). Nacrtane rute
  (`paths`) prate samo letači.

![TD mapa „Bunar u sredini“: borba](img/td-borba.png)
