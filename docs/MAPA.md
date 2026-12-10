# Mapa „Dolina osam staza“ i format mapa

Status: v1 (2026-12-10). Mapa je podatak u `public/content/maps/dolina-osam.js`; navigacija, provera i crtanje su u
`public/engine/world/` i `public/engine/render/` i ne znaju za ovu mapu po imenu (vidi [ENGINE.md](ENGINE.md), odeljak 3).

![Dolina osam staza](img/map-dolina-osam.png)

## 1. Dizajn

Dolina je **96×96 polja** (1 polje = 1 jedinica sveta). U sredini je trg sa **Bunarom dobrih želja** i
prodavnicom; iz trga se zrakasto pruža **8 staza** do kasarni: 4 iz uglova i 4 sa sredina strana. Između staza su
četiri tematske oblasti koje su gust „zid“ (voda, šuma, stene, živice), pa čudovišta idu stazom, a junaci prelaze
sa staze na stazu preko trga. Desno od doline, odvojene prazninom, su **4 arene** do kojih se stiže samo teleportom.

```
 z=0                                   sever (1)
  +-----------------------------------------+-----------------------------------------+   +--------+
  | K8 .                MOČVARA         .   |   .      PLANINA  ~reka~        .  K5   |   | arena-1|
  |    .  ~~~ voda, plićak, vrbe  ~~~ .     K1     . stene, vrhovi, bor  ~~ .           |   |močvara |
  |       .     nasip kroz močvaru  .       |       .   kanjon i most   .               |   +--------+
  |          .                   .          |          .  ~~      .                   |   +--------+
  |             .             .        rr  ,,,  rr        .    ~~ .                   |   | arena-2|
  |                .  ~~~  .          ,,=========,,          . ~~                     |   |  šuma  |
 K4 , , , , , , , , , , , , , , , , , ,==== W =====,, , , , , , ,=most= , , , , , , , K3  +--------+
  |                .        .         ,,====S====,,          .  ~~                    |   +--------+
  |             .     ŠUMA     .       rr   ,,,   rr      .  POLJE ~~   kuće, njive  |   | arena-3|
  |          .   gusto drveće,    .         |          .    ~~ jezero ~~  .           |   |planina |
  |       .   brda, ruševine         .      |       .      ~~~~~~~~        .          |   +--------+
  |    .                                .   K2   .                             .      |   +--------+
  | K6                                      |                                    K7   |   | arena-4|
  +-----------------------------------------+-----------------------------------------+   | polje  |
 z=95                                   jug (2)                                       x=95 +--------+
  W bunar   S prodavnica   ==== kameni trg   , staza   K kasarna (broj = red otvaranja)   rr ruševine
```

- **Trg:** kameni krug poluprečnika ~8 oko bunara (bunar je blok 4×4 polja, prepreka), travnati rub do ~12,
  ruševine-stubovi između ulaza staza i 4 fenjera. Prodavnica je tezga južno od bunara (`shop`, krug `r = 3`).
- **Staze:** široke ~3 polja (zemljani put) + po ~2 polja trave sa strane; blago krivudaju. Na kraju svake staze je
  **dvorište kasarne** (kameni krug); kasarna (`barracks`) stoji na kraju, čudovišta izlaze 4 polja bliže bunaru
  (`spawn`), a **ledena kula** (`iceTower`) je 6 polja bliže i 3 u stranu.
- **Visine (0–4):** voda je na nivou 0, dolina na 1, brda šume na 2–3, planina 2–4 sa vrhovima. Staze kroz planinu se
  penju stepenicima od jednog nivoa (rampa); razlika veća od 1 je **litica** i ne prelazi se.
- **Voda:** reka teče od planine (kanjon) kroz polje do jezera; preko nje vode **mostovi**. U močvari su bare
  (duboko, ne hoda se) i **plićak** (hoda se). Staza kroz močvaru je nasip.

![Trg sa bunarom i prodavnicom](img/map-dolina-osam-trg.png)

### Oblasti (teme)

| Oblast    | Gde (polja)       | Tema      | Izgled                                                       |
| --------- | ----------------- | --------- | ------------------------------------------------------------ |
| `mocvara` | severozapad 48×48 | `mocvara` | bare, plićak sa trskom, lokvanji, vrbe, ruševine             |
| `planina` | severoistok 48×48 | `planina` | stene sa snežnim vrhovima, borovi, kanjon reke, osmatračnice |
| `suma`    | jugozapad 48×48   | `suma`    | gusta mešana šuma (bor + listopadno), brda, ruševine         |
| `polje`   | jugoistok 48×48   | `polje`   | njive, žito, živice, kuće sa crvenim krovom, jezero          |

Boje tla se na granici oblasti blago mešaju (uzorci do 6 polja okolo), pa granica nije oštra linija. Tema `polje`
je nova (dodata u `engine/render/terrain-themes.js`); ostale dolaze iz `render/themes.js`.

![Planina: kanjon, most, snežni vrhovi](img/map-dolina-osam-planina.png)

## 2. Otvaranje staza po broju igrača

Otvoreno je `min(8, max(2, igrača))` staza, **redom po `order`** (`openLanes(map, n)` u `engine/world/lanes.js`).
Red je izabran tako da je svaki početni niz što ravnomernije raspoređen (suprotne prvo):

| `order` | Staza         | Kraj (polje) | Otvorena za igrača |
| ------- | ------------- | ------------ | ------------------ |
| 1       | `sever`       | (48, 5)      | 1+ (uvek)          |
| 2       | `jug`         | (48, 90)     | 1+ (uvek)          |
| 3       | `istok`       | (90, 48)     | 3+                 |
| 4       | `zapad`       | (5, 48)      | 4+                 |
| 5       | `severoistok` | (87, 8)      | 5+                 |
| 6       | `jugozapad`   | (8, 87)      | 6+                 |
| 7       | `jugoistok`   | (87, 87)     | 7+                 |
| 8       | `severozapad` | (8, 8)       | 8                  |

Najmanji ugao između otvorenih staza je 180° za 2 igrača, 90° za 3 i 4 i 45° za 5–8 — najbolje što se može sa 8
pravaca (test `map-dolina-osam.test.js` to proverava).

## 3. Arene

Četiri sobe 22×22 polja desno od doline (`x` 99–120), svaka sa svojom temom: `arena-1` močvara (bare u podu),
`arena-2` šuma (zid od drveća), `arena-3` planina (kameni pod, stubovi, uzvišenje za bosa), `arena-4` polje
(kameni pod, ruševine). Zidovi su na nivou 3, pod na 1. Svaka ima `entry` (gde se junaci pojave, dole) i
`bossSpawn` (gore). Validator proverava da su **zatvorene** (iz ulaza se ne izlazi iz sobe) i da do njih ne
može peške od bunara, tj. samo teleportom.

![Arene](img/map-editor.png)

## 4. Format mape

```js
export default {
  id: 'dolina-osam',
  name: 'Dolina osam staza',
  size: [122, 96], // cela mreža (dolina + arene), polja
  play: [0, 0, 96, 96], // glavni deo (kamera, staze); arene su van njega
  regions: [{ id, theme, rect: [x, z, w, h] }], // ne preklapaju se; pokrivaju svako prohodno polje doline
  well: { x, z },
  shop: { x, z, r },
  lanes: [{ id, order, spawn: { x, z }, barracks: { x, z }, iceTower: { x, z } }],
  arenas: [{ id, theme, rect: [x, z, w, h], entry: { x, z }, bossSpawn: { x, z } }],
  props: [{ model, x, z, rot }], // voxel modeli iz content/models/props
  terrain: {
    ground: ['...'], // size[1] redova po size[0] znakova: vrsta tla
    height: ['...'], // isto, cifre 0..4: nivo
  },
};
```

Polje `(cx, cz)` pokriva svet `[cx, cx+1) × [cz, cz+1)`; tačke (`well`, `spawn`...) su u jedinicama sveta, centar
polja je `cx + 0.5`. Nivo `n` je na visini `n × 0.5` (`HEIGHT_STEP`).

| Znak | Tlo        | Hoda se | Crta se kao                                            |
| ---- | ---------- | ------- | ------------------------------------------------------ |
| `.`  | trava      | da      | trava (dva tona + čuperci, cveće, žito u polju)        |
| `,`  | staza      | da      | zemljani put                                           |
| `=`  | kamen      | da      | kamene ploče (trg, dvorišta, pod arena)                |
| `s`  | plićak     | da      | pesak ispod plitke vode (trska u močvari)              |
| `b`  | most       | da      | daske i ograda iznad vode                              |
| `~`  | voda       | ne      | duboka voda (lokvanji u močvari)                       |
| `T`  | drvo       | ne      | voxel drvo po temi (bor, listopadno, vrba, suvo)       |
| `#`  | stena      | ne      | stena/litica; raste ka sredini gomile (vrhovi, sneg)   |
| `B`  | kuća       | ne      | susedna `B` polja = jedna kuća (zidovi, krov, prozori) |
| `R`  | ruševina   | ne      | komadi kamenog zida                                    |
| `W`  | bunar      | ne      | susedna `W` polja = bunar                              |
| `S`  | prodavnica | ne      | susedna `S` polja = tezga                              |
| `_`  | praznina   | ne      | ne crta se (prostor između doline i arena)             |

Između dva susedna prohodna polja razlika nivoa ≤ 1 je stepenik, a veća je litica. Prohodnost je po polju, a
litica po ivici, pa ista mapa može imati platoe dostupne samo rampom.

## 5. Navigacija (`engine/world/nav.js`)

`createNav(map)` vraća:

| Funkcija                                    | Šta radi                                                                    |
| ------------------------------------------- | --------------------------------------------------------------------------- |
| `walkable(x, z)`                            | prohodno polje (van mape = ne)                                              |
| `height(x, z)`                              | visina tla; glatko preko stepenika, ravno uz liticu i vodu                  |
| `move(x, z, dx, dz, radius)`                | `{ x, z }` posle pomeraja sa kolizijom (krug, klizanje uz zid, podkoraci)   |
| `flowToWell()`                              | flow field ka bunaru (Dijkstra u 8 pravaca, bez sečenja uglova), keširan    |
| `dirToWell(field, x, z, out?)`              | jedinični smer `{ x, z }` (bilinearno između polja); `{0, 0}` ako nema puta |
| `flowTo(x, z)` / `dirTo(field, x, z, out?)` | isto ka bilo kojoj tački; keš po ciljnom polju (48 poslednjih)              |
| `distTo(field, x, z)`                       | dužina puta do cilja u poljima (`Infinity` ako se ne stiže)                 |
| `regionAt(x, z)` / `themeAt(x, z)`          | id oblasti ili arene / njena tema (`null` van svih)                         |

`move`, `dirToWell`, `height` i `walkable` su O(1). Test performansi (400 čudovišta × 300 tikova) na razvojnoj
mašini: ~50–100 ms za 120 000 poziva `dirToWell + move + height` (≈0,2–0,3 ms po tiku); `createNav + flowToWell`
~15–40 ms; `flowTo` ~2–4 ms po novom cilju.

`validateMap(map)` (izvoz iz `nav.js` i `validate.js`) vraća niz poruka: veličine i znakovi terena, jedinstveni
kebab-case id-evi, oblasti bez preklapanja koje pokrivaju dolinu, `order` 1..n, svaki `spawn`/`barracks`/`iceTower`
prohodan i povezan sa bunarom, prodavnica dostupna, arene zatvorene i van `play` dela.

## 6. Crtanje i kamera

- `engine/render/terrain.js`: `createTerrain(r, map, { look, drawProp })` gradi voxel teren jednom u komade
  16×16 polja i šalje ih GPU-u kao statične slojeve (`r.staticLayer('box')`, dodato u `render/gl.js`); po frejmu
  `draw(cam, t, cleanness)` uključi samo komade koje kamera vidi i doda vodu koja se talasa i bunar (voda mutnija
  kad je čistoća niska). `buildTerrain(map)` je čist i testira se u node-u (~33 000 kocki, ~200 ms).
- `engine/render/camera.js`: `createCamera(opts)`, `updateCamera(cam, { points, focus, aspect, dt })` uklapa sve
  žive junake uz glatko praćenje i granice zuma (`minView` 22×16 polja, `maxView`), `pickGround(cam, ndcX, ndcY,
nav.height)` vraća tačku `{ x, z }` na tlu ispod kursora/prsta, `groundRect(cam)` vidljivi deo tla.

## 7. Editor i izmene mape

`/dev/map-editor.html` (`npm start`, pa `http://localhost:8080/dev/map-editor.html`): plan odozgo (tlo, visina,
oznake, putevi čudovišta od svakog `spawn`-a), 3D prikaz, greške provere uživo i izvoz JS modula. Adresa
`?map=<id>&shot=1&cx=&cz=&view=` daje samo 3D preko celog ekrana (tako su napravljeni screenshot-ovi).

Mapa je nastala generatorom `public/content/maps/gen/dolina-osam.gen.js` (deterministički, komanda u zaglavlju
fajla); posle se može doterivati u editoru i izvezeni tekst nalepiti u `dolina-osam.js` (`npm run format`).
