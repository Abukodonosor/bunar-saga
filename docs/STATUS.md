# Status: Bunar Saga (grana `hero-siege`)

Stanje na dan 2026-12-12. Kod je na GitHub-u (`origin/main`); na server još nije postavljen.
Stara 2D TD igra je u istoriji repoa (commit `0a8f34e`).

## Za probu: grana `test/nova-verzija` (2026-12-15)

Lokalna integraciona grana za jedan PR (`test/nova-verzija` → `main`): `origin/main` + `feat/phone-zoom` +
`exp/td-heroj-i-kule` + `fix/phone-camera` + `fix/boss-oneshot` (bosovi, `docs/BOSOVI.md`) + `feat/kombo-parry` (parry i kombo, podrazumevano isključeno, `docs/KOMBO.md`) + `feat/hs-mapa` (Hero Siege mapa v4). Grane se spajaju ovde čim su zelene i prođu brzi auto-test. Opis PR-a:
`docs/PR-OPIS.md`. Ručna proba: `docs/PROBA.md`. Nije na GitHub-u.

**Brzi auto-test** (`node tools/quick-check.mjs`, 5 min simulacije):

| Mapa        | Igrača | Greške | Zaglavljeni              | Bunar | Ubistava | Korak (prosek / najgori) | Prvi talas / događaj / boss |
| ----------- | ------ | ------ | ------------------------ | ----- | -------- | ------------------------ | --------------------------- |
| dolina-osam | 1      | nema   | 0                        | 100%  | 188      | 0,11 / 4 ms              | 8 s / 96 s / posle 5 min    |
| dolina-osam | 4      | nema   | 0                        | 100%  | 398      | 0,3 / 8,5 ms             | 8 s / 96 s / posle 5 min    |
| td-centar   | 1      | nema   | 0 (junak-bot čeka)       | 100%  | 118      | 0,03 / 2,6 ms            | 44 s / 160 s / 223 s        |
| td-centar   | 4      | nema   | 0 (junaci-botovi čekaju) | 82%   | 338      | 0,11 / 7,3 ms            | 44 s / 160 s / 225 s        |

Obe mape prolaze validaciju. „Junaci čekaju“ u TD-u su botovi koji stoje uz stazu duže od 20 s, a ne zaglavljivanje.
`td-hodnici` sada nije izbor u lobiju.

**Posle spajanja bosova** (brzi auto-test isti, bez grešaka i zaglavljenih; TD sa 4 igrača Bunar 100%). Celih
partija opsade botovima: težina 1 pobeda za 24,7 / 23,6 / 20,6 min (1 / 4 / 8 igrača), težina 3 za 26,2 / 22,2 min
(1 / 4). TD: 19,9 min sam, 23,8 min sa 4. Proba bosa: `/siege/?boss=babaroga` ili `?boss=bascelik`.

**Posle spajanja parry/kombo**: `make check` 725 testova (724 prošlo, 1 preskočen), 9/9 merenja brzine. Brzi
auto-test bez grešaka i zaglavljenih, Bunar 100% na obe mape. Najgori korak je u tom merenju bio 25-45 ms, a i
prosek je bio 2-3 puta veći nego ranije, jer je mašina bila opterećena paralelnim radom.

**Posle spajanja Hero Siege mape v4** (sve grane zajedno): `make check` 738 testova (737 prošlo, 1 preskočen),
9/9 merenja brzine. Brzi auto-test bez grešaka i zaglavljenih, Bunar 100% na obe mape. Najgori korak je opet
2,3-4 ms (prosek 0,03-0,25 ms), pa su ranijih 25-45 ms bili od opterećenja mašine.

Cele partije botovima:

| Mod    | Težina | 1 igrač         | 4 igrača        | 8 igrača        |
| ------ | ------ | --------------- | --------------- | --------------- |
| Opsada | 1      | pobeda 21,3 min | pobeda 23,6 min | pobeda 22,6 min |
| Opsada | 3      | pobeda 23,5 min | pobeda 26,2 min | —               |
| TD     | 1      | pobeda 19,9 min | pobeda 23,8 min | —               |

```sh
git switch test/nova-verzija && make start      # igra na portu 5577 (pre toga, ako treba: npm ci)
```

**Šta je novo**

- **Zum na telefonu (prikaz B):**
  - Podrazumevani pogled je širi: 1,3× u Hero Siege-u, 1,6× u Odbrani kulama.
  - Odaljava se do 2,2× tog pogleda; približava se samo malo više nego ranije.
  - Veliko dugme **−** i manje **+** stoje pored mini-mape.
  - Zumira i pinch sa dva prsta van palica, a na računaru točkić. Zum se pamti po uređaju.
  - Domaćin šalje šire snimke.
- **Odbrana kulama (TD redizajn):**
  - Zajednička mapa `td-centar`, Bunar u sredini, do 8 ulaza.
  - Junak gradi kule i zidove **bilo gde** na prohodnom tlu, do 3,5 polja od sebe. Ne gradi se samo u malom krugu oko
    Bunara i na samom ulazu.
  - Lavirint preko cele mape: zatvoren put znači da čudovišta ruše kulu.
  - 15 vrsta kula, 5 nivoa, grane, jeftin zid, usporavanja i prikaz puta (Q / „Put“).
  - Crveno polje kaže razlog. Krug dometa oko junaka i crveni krug oko Bunara vide se dok je gradnja otvorena.
  - **Panel kule na klik/tap** (traka gradnje zatvorena): ime, nivo, život, šta donosi sledeći nivo i krug dometa na
    tlu. Dugmad: **Prodaj +iznos** (70%, jedan klik; nivo 4+ traži drugi klik), **Unapredi ● cena** ili dve grane,
    i **Popravi** kad je oštećena. Na računaru `X`/`Delete` prodaje, `U` unapređuje, `Esc` ili klik pored zatvara.
    Na telefonu panel stoji levo od torbe i magija.
  - **Put po kontrolnim tačkama**: čudovišta prolaze krajeve delova puta redom (kameni stubovi koji zasvetle kad
    talas prođe) i traže put samo kroz koridor dela. Jedan zid više ne šalje sve na drugi prsten. Svako drži svoj put
    dok ga zid ne preseče ili dok novi nije bar 18% kraći. Oko tačaka se ne gradi.
  - **Lutalice**: samo kad je u koridoru gužva, najviše 15% čudovišta izlazi na bok (žuta oznaka, poruka „Gužva:
    lutalice izlaze na bok“). Bosovi nikad.
  - **Kolona akcija na računaru** (levo): T talenti, G gradnja (samo TD), E prodavnica, F torba, R povratak. Male,
    poluprovidne, mala tačka kad nešto traži pažnju, skuplja se strelicom. Na telefonu čekić pokazuje broj kula.
  - Detalji su u `docs/TD-REDIZAJN.md`. Predlog za ekonomiju (knjige za kule, prah, knjige junaka sa granicom) i
    više mapa je u odeljcima 10 i 11 i **čeka odluku posle probe**.
- **Parry, izmicanje i kombo** (grana `feat/kombo-parry`, prototip, `docs/KOMBO.md`): kontekstno dugme uz desni
  palac i **Space** na računaru, samo za najavljene udarce (bosovi, teški udarac elitnih i super-creep-a), prozor
  0,36 s + 0,12 s tolerancije za kašnjenje, kombo brojač (jače magije, završni udarac po ulozi), botovi ga koriste.
  **Podrazumevano isključeno**; domaćin ga uključuje u lobiju („Parry i kombo (eksperimentalno)“), pamti se u
  pregledaču i važi za celu partiju. Isključeno je igra ista kao pre (`test/kombo-off.test.js`).
- **Hero Siege mapa v4 (`feat/hs-mapa`)**: `dolina-osam` sa krivudavim stazama, dve račve, rekom i mostovima,
  4 kapije zamka (staze se spajaju po dve tek pred kapijom), 8 sela i 22 naše predstraže. Predstraže gađaju hordu,
  čudovišta ruše predstraže i kuće pored svoje staze, srušeno gori pa ostaje pepeo, poruke „Selo … gori“ i
  „Predstraža … pada“. Živo selo daje zlato svakog talasa i jača predstraže; spaljeno to gubi, ništa ne oduzima.
  Junak podiže zlatom (čekić / G), ili tim plati posle 3 talasa. Mini-mapa sa ikonama, editor sa otiscima. Detalji:
  `docs/MAPA.md` (odeljci 1–3a) i `docs/ENGINE.md` 7.12; slike `docs/img/hs-map-before-*.png` i `hs-map-after-*.png`.
- Na `main` još nisu dva ranija commita sa `hero-siege` (nadimak, pozadina telefona); ovde jesu, jer obe grane
  polaze od njih.

**Provereno**

- Hero Siege mapa v4, balans botovima (`node tools/bot-balance.mjs --mode=opsada --levels=1,3,5 --players=1,4,8`,
  seme 7), trajanje partije u minutima (pre → posle):

  | Težina | 1 igrač                        | 4 igrača    | 8 igrača    |
  | ------ | ------------------------------ | ----------- | ----------- |
  | 1      | 22,8 → 22,8                    | 22,0 → 22,4 | 20,7 → 22,3 |
  | 3      | 24,8 → 23,9 (bunar 64%)        | 22,3 → 23,7 | 30,3 → 24,1 |
  | 5      | poraz 28,6 → poraz 27,5 (isto) | 30,1 → 23,9 | 28,4 → 26,9 |

- Hero Siege mapa v4: `make check` 710 testova (709 prošlo, 1 preskočen), 9/9 merenja brzine; brzi auto-test za
  `dolina-osam` bez grešaka i bez zaglavljenih (1 igrač: 232 ubistva, 4 igrača: 422), najgori korak 3,4 ms. Grubi
  sloj cele mape je 58 372 kocke (stara mapa 63 431).
- `make check` na ovoj grani: 697 testova (696 prošlo, 1 preskočen), 9/9 merenja brzine, lint i format čisti.
- U headless Chrome-u, bez servera:
  - `node tools/zoom-check.cjs`: zum, dva prsta, palice, pamćenje.
  - `node tools/td-check.cjs`: traka, lavirint, zatvoren put, grane, partija botova.
  - `node tools/td-sel-check.cjs`: pravi klik mišem na kulu (1920x891), `U`, `X`, grana mišem, klik pored, `Esc`.
  - `node tools/hud-col-check.cjs`: kolona akcija bez preklapanja, G otvara traku, skupljanje se pamti.
- Balans TD posle puta po kontrolnim tačkama (seme 7):
  - težina 1: pobeda sam (19,6 min) i sa 4 igrača (22,5 min);
  - težina 5: sam gubi na talasu 17, a 4 igrača dobijaju (29,1 min).
  - `node tools/phone-shots.cjs --only=phone-td`.
- Balans TD botovima: težine 1-3 se dobijaju, 5 uglavnom, 7-10 uglavnom gube.
- Parry/kombo: `test/kombo.test.js`, raspored dugmeta (10 ekrana), `node tools/kombo-shots.cjs` (844x390, A i B),
  botovi sa kombom pobeđuju na težini 1 (1/4/8) i 3 (1 i 4 igrača).

**Nije provereno**

- Nova Hero Siege mapa: izgled je viđen samo na slikama iz headless Chrome-a (softverski renderer); stanja zgrada na
  telefonu (prikaz B) i dugme „Podigni ponovo“ su provereni node testovima, ne na pravom telefonu.
- Pravi telefoni i prava soba (telefon - server - domaćin preko mreže), ni za zum ni za TD.
- Igranje ljudi u TD-u. Botovi grade samo uz prilaze ulaza.
- Domet gradnje je smanjen sa 5 na 3,5 polja; balans botova posle toga nije ponovo meren.
- Tap na kulu na telefonu: provereni su model panela, komanda i slika iz dev stranice; pravi tap na kulu u igri sa
  telefona nije (lažni svet dev stranice nema naše kule).

**Poznato da ne radi ili fali**

- Kad je TD traka otvorena na telefonu, pokriva dugmad zuma (zatvori traku pa zumiraj).
- Meni za brzu gradnju i rušenje (linija zidova, „Ruši“, „Vrati“), desni klik kao brza prodaja, dugme Info i kule
  na nosačima još nisu urađeni; plan je u `docs/TD-REDIZAJN.md`, odeljak 7.1.
- Knjige za kule, prah, granica za knjige junaka i izbor mape u lobiju još nisu urađeni (samo predlog).
- U prikazu A (kontroler) nema tapa na kulu; tamo važi „kula u blizini“ u traci gradnje.
- Na težinama 7-10 TD je za botove pretežak.
- TD: najgori korak simulacije sa 4 igrača je oko 28 ms (prosek 0,3 ms), kad se posle rušenja preračunaju putevi
  mnogih čudovišta odjednom; u igri to može da bude kratko zastajanje.
- Kontrolne tačke se ne vide na mini-mapi telefona, a dužina pojedinačnog dela puta se ne ispisuje.
- Kamera telefona u arenama i sobama je popravljena (junak je bio uz ivicu, ispod trake); ćoškovi i ivice su
  pokriveni testom (`test/phone-camera.test.js`).
- Voxel modeli kula po nivoima i granama (traženo) još nisu urađeni.
- Parry/kombo: nije probano na pravom telefonu ni sa ljudima; u uspravnom položaju dugme stoji na sredini ekrana;
  kasni pritisak vraća samo štetu (ne i omamu); nema posebne animacije junaka.
- Hero Siege mapa v4: zgrade ne postaju providne kad je junak iza njih; zato visoke zgrade (zvonik, vetrenjača,
  krčma) stoje samo u selima, najmanje 6 polja od sredine puta. Predstraže ne pokazuju animaciju pucanja na velikom
  ekranu (crta ih teren u mirovanju).

## Kako probati

```sh
npm ci
make dev             # server na portu 5577, adrese i QR; `make` ispisuje sve komande
```

- **Početna strana** (`/`): nadimak, „Svet lobi“ (javne igre ovog servera), „Napravi igru“ (javna ili privatna), „Uđi
  kodom“ i „Veliki ekran“ (`/siege/`).
  Pozadina je živa 3D scena istog engine-a (`lobby/scene.js`), a na telefonu, slabom ili sporom uređaju slika iste scene.
  Slike pravi `node tools/title-shots.cjs`, a `--check` proverava stranu (`test/title.test.js`). Muzika: dugme ♫.
- **Sa drugog računara** ili telefona: ista adresa, pa „Uđi“. Računar igra tastaturom i mišem, telefon dodirom.
- **Bez drugih igrača**: na `/siege/` izaberi „Igram sa računara“ ili **Auto play** (taster B u lobiju).
- **Posle izmene `server.cjs` ili `rooms.cjs`** server mora ponovo da se pokrene (`make stop`, `make start`). Ostalo se vidi
  posle osvežavanja stranice.
- **Provera**: `make check`. Alati sa browserom rade jedan po jedan, sa `--mute-audio`, i ne dok neko igra.

## Šta radi (provereno testovima)

**Svet lobi i igranje sa više uređaja**

- Lista javnih igara sa slobodnim mestom (`/rooms`): ime, mod, težina, igrači, da li je u toku. Vide je samo oni koji
  dođu na isti server. Privatna igra se ne vidi; ulazi se kodom ili linkom, uz PIN ako ga domaćin postavi.
- Domaćin menja javno/privatno, PIN, zaključava sobu, izbacuje igrače, kopira link. Nadimak je 2-16 znakova, čist, a
  zauzet dobija broj; vidi se u sobi, iznad junaka, u glasanju i na rezultatima.
- Računar u tuđoj igri ima prikaz B i iste tastere kao domaćin. Može da se uđe i **usred partije**; junaka igrača koji je
  otišao vodi bot dok ga neko ne preuzme. Igra ne staje kad je domaćinov tab u pozadini.
- Domaćin može da bude i telefon (njegov ekran igrača stoji preko igre, dugme „Soba“ vodi u lobi).
- Testovi: `test/rooms.test.js`, `test/server.test.js`, `test/names.test.js`. U browseru, bez servera (lažni relej):
  `tools/world-check.cjs`, `tools/pc-check.cjs`, `tools/pad-check.cjs`.

**Tasteri**: magije 1-4, torba Z X C V B N, E prodavnica, F torba, T talenti, R povratak, G gradnja, M zvuk, O
igram/gledam (`docs/KONTROLE.md`, test `test/input-keymap.test.js`).

**Novi nivo**: „LEVEL N!“ iznad junaka sa zvukom, pa zlatna oznaka „★ N · Izaberi magiju“ dok poeni ne budu potrošeni,
na svim ekranima, mini-mapama i kartici junaka (`test/name-tags.test.js`).

**Postavljanje**: na serveru se klonira repo i pokrene jedna komanda, `make server-up`. Igra radi na `0.0.0.0:8845` kao
Podman pod koji vodi `systemctl --user` (i za root), a na kraju se ispiše Caddy blok za postojeći proxy, ovde ili na drugoj
mašini. Ista komanda kasnije ažurira i sama vraća staru verziju ako nova ne radi. Samo za prazan server:
`CADDY_MODE=bundled` (Caddy u istom podu). Uputstvo: `deploy/README.md`, test: `test/deploy.test.js`.

- Probano kao **root na Ubuntu 24.04 sa Podmanom 4.9.3** (izolovana mašina u kontejneru) i kao **običan korisnik** sa
  Podmanom 6.2: prvo postavljanje, ponavljanje bez prekida, pokvarena verzija sa povratkom, rollback, stop i restart,
  restart cele mašine, tuđi servis na 80 (ostaje netaknut), ručno pokrenut kontejner na 8845, `127.0.0.1`, `bundled`,
  uklanjanje.
- **Nije probano**: pravi server, pravi domen, udaljeni proxy i Let's Encrypt; običan korisnik sa Podmanom 4.9.

**Tempo**: cela igra (oba moda) ide **1,25x** brže. Jedna konstanta: `TEMPO` u `public/engine/sim/tempo.js`. Brojke u
sadržaju i opisima magija ostaju u „sekundama igre“; odbrojavanja, hlađenja i sat partije na ekranima su prave sekunde.

**Igra i mapa**

- **Hero Siege** na mapi `dolina-osam` (232×370):
  - zamak sa 8 kapija koje se ruše i popravljaju, 16 odbrambenih kula i kule-prodavnice;
  - 16 soba sa događajima, farme, arena bosova;
  - faze: staze → ledene kule → finalni talas → bosovi;
  - staze po broju igrača: sam igrač 1, inače jedna staza na dva junaka (jedan brani, drugi napada), najviše 8.
- **Odbrana kulama (TD)** na mapi `td-centar` (176×176), eksperiment na grani `exp/td-heroj-i-kule`
  ([TD-REDIZAJN.md](TD-REDIZAJN.md)):
  - Bunar i svi junaci su u sredini, čudovišta sa do 8 ulaza idu najkraćim putem kroz lavirint koji tim gradi bilo gde;
  - put sme da se zatvori: tada ruše najslabiju kulu na putu i prolaze kroz ruševinu, koja može da se obnovi;
  - 15 vrsta kula (jeftin zid, pet usporavanja, napad, magija, podrška) i Junakov kip, 5 nivoa, dve grane;
  - junak prolazi kroz kule, kule su jače uz njega, a bosovi imaju štit koji traži i junaka i kulu;
  - telefon: čekić otvara traku, dugme „Put“; računar: H i brojevi, Q prikazuje put.
- **20 junaka** sa po 4 magije (V = ultimate), pasivama, rangovima, transformacijama i kombinacijama statusa.
- **42 predmeta** sa retkošću, ikonama i 10 recepata.

**Težine 1-10** (zamenjuju lako / normalno / teško / ekstrem)

- Težina 1 je osnovna igra, bez ijednog pojačanja. Od 2 naviše talasi su jači: dodatne čete (brzi, strelci, letači,
  tenkovi sa isceliteljima, jurišnici, vampiri), elitna čudovišta, jači i češći super-creep, horde sa zatvorenih staza
  koje idu na kapije, bosovi sa dodatnim magijama i bržim hlađenjem. U TD modu svaka grana staze dobija svoju četu.
- Raste i sa brojem igrača. Nagrade: predmet bosa dobija više junaka, uz ime stoji oznaka `T5` (najveća pobeda).
- Lobi: dugmad 1-10 (taster G), sledeća se otključava pobedom na prethodnoj, posebno po modu, pamti se u browseru
  domaćina; „Otključaj sve“ je za probu. Težina je na HUD-u i na kraju partije. Partija samih botova ne otključava ništa.
- Slike: `docs/img/siege-lobi-tezine.png`, `siege-kraj-tezina.png` (`tools/lobby-shot.cjs`).

Botovi, opsada, sa talentima (`tools/bot-balance.mjs`, seme 7; W = pobeda, L = poraz, pravi minuti):

| Težina | 1 igrač | 4 igrača | 8 igrača |
| ------ | ------- | -------- | -------- |
| 1      | W 22,8  | W 22,0   | W 20,7   |
| 2      | W 23,5  | W 24,1   | W 20,5   |
| 3      | W 24,8  | W 22,3   | W 30,3   |
| 5      | L 28,6  | W 30,1   | W 28,4   |
| 7      | L 23,7  | W 22,6   | W 24,2   |
| 10     | L 5,0   | L 3,3    | W 21,9   |

TD (1 / 4 igrača, semena 3 i 4): težina 1 W 13,8 / 13,6; 2 W 14,0 / 14,0; 5 W 14,2-14,4 / 14,6-15,0; 7 i 10 poraz.

Na težini 1 sa semenima 1, 2, 3: sam igrač 21,6 / 22,6 / poraz, 4 igrača 22,5 / 21,5 / 21,2 (sam bot i dalje gubi 1 od 4
partije, kao i pre). Najviše živih čudovišta: 504 (8 igrača, težina 10), prosečan korak simulacije ispod 1 ms.

**Talent stablo** (`docs/TALENTI.md`)

- Nivo daje poen. Na početku igrač bira jednu od tri magije, ostale se otključavaju redom (nivoi 2 i 4), ultimate od 6.
  Rangovi magija, pasiva, dva svoja čvora i preobražaj (od 10) su čvorovi. Svih 20 junaka, ista šema, u
  `content/talents/`.
- Telefon: zvezda gore zasvetli kad ima poen; ekran sa 5 grana, dodir pa „Uzmi“ ili dupli dodir. Računar: taster **T**,
  prva magija 7 / 8 / 9. Igra teče sve vreme. Botovi i Auto sami troše poene.
- Da partija ostane 20-30 min: kasarna 30000 (bilo 22000), ledena kula 27000 (23000), bosovi rastu 0,8 (0,5), pauza
  pred arenu 15 s (12). Zato težina 1 više nije broj po broj isto što i staro „normalno“.
- Slike: `docs/img/phone-*-talenti-*.png`, `siege-talenti.png`, `siege-prva-magija.png`.
- Provera: `test/talents.test.js`, `node tools/talent-check.cjs`.

**Glasanje za želju (bunar)**: igra teče sve vreme.

- Ranije je telefon preko celog ekrana (i palica) držao prozor do isteka vremena, pa je izgledalo da je igra stala, a
  igrač na računaru nije mogao da glasa.
- Sada: traka gore, dodir ili klik označi, OK ili dupli dodir/klik potvrdi (računar i 7/8/9 + Enter), veliko
  odbrojavanje (12 s) i „glasalo n/m“. Kad svi ljudi glasaju odmah se zatvara; botovi se ne čekaju.
- Posle izbora oba ekrana pišu koja je želja izabrana i da važi do kraja partije. Test: `test/vote.test.js`.
- Provera u browseru pravim dodirima i klikovima: `node tools/vote-check.cjs` (bez servera).

**Botovi i gledanje**

- **Bot partije na pravoj mapi `dolina-osam`** (test `test/sim-bot-*.test.js`):
  - cilj: pobeda za **20-30 pravih minuta** na težini 1;
  - 1 / 4 / 8 igrača pobede za 22,8 / 22,0 / 20,7 min (tabela po težinama je gore);
  - junaci bez akcije izgube za ~6 min.
- **TD bot partije** (`test/sim-td-bot.test.js`): cilj 12-20 min; 1 i 4 igrača
  pobede svih 20 talasa za 13,8 / 13,6 min; bez akcije poraz u 8. talasu (5,0 min).
- **Gledalac (spektator)**:
  - slobodna kamera, praćenje junaka (Tab, 1-8), automatska kamera (razmak);
  - brzina 1x/2x/4x, samo dok u partiji nema telefona;
  - „Igram“ / „Samo gledam“ se menja i usred partije (O).
- **Auto**: botovi u lobiju (broj botova, „Popuni botovima“, Auto play). Svaki igrač ima i lični Auto:
  - na računaru F2, na telefonu dugme AUTO;
  - bot vodi junaka, a svaki pokret palicom ili taster vraća kontrolu igraču.

**Telefon**

- **Komande**: dve palice i 4 velika dugmeta za magije u luku; **torba (6 mesta) je tik iznad magija**: dodir na napitak
  ga popije, dodir na drugi predmet (ili duže držanje napitka) otvara malu karticu sa opisom i prodajom. Providna
  mini-mapa je u uglu (dodir je uvećava). Slike: `docs/img/phone-A-*.png`, `phone-B-*.png` (`tools/phone-shots.cjs`). Gore su samo
  ikonice: povratak, čekić, prodavnica, mapa, podešavanja. Prikaz A (dugmad) ili B (3D oko junaka, snimci 12 Hz).
- **Ispravljeno**: izbor poboljšanja na nivou, hlađenje povratka i cene popravke sada se zaista vide (telefon ih je
  čitao pod pogrešnim imenima).
- **Izbor junaka**:
  - veliki 3D junak preko ekrana, prevlačenje levo-desno kroz svih 20, sporo vučenje okreće model;
  - 4 magije i pasiva kao ikone (dodir otvara opis), statovi kao trake (Život, Snaga, Domet, Brzina, Težina);
  - traka portreta po družinama dole (zauzeti označeni), veliko „Izaberi“, pa „Spreman“; „Nasumično“ sa strane;
  - slike 360×780: `docs/img/phone-pick2-*.png`;
  - izbor se pamti i posle ponovnog ulaska.
- **Bez zumiranja**: pinch i dupli tap ne rade (i na iOS Safari-ju), nema selekcije teksta ni povlačenja za osvežavanje.
  Liste i dalje skroluju.
- **Veza**: telefon ne ispada usred partije. Postoji heartbeat, a svako zatvaranje veze se loguje sa razlogom (vidi dole).

**Zvuk**

- **Nova muzika** (sintetizovana, originalna):
  - lobi: miran motiv;
  - staze: gusle, tapan;
  - napad: „Pesma o bunaru“, fantasy metal ~3,4 min;
  - boss: metal tema;
  - pobeda i poraz: kratke teme.
  - Slojevi se pojačavaju sa žestinom borbe.
- **Vidljiva dugmad** na velikom ekranu (desna ivica): ♫ gasi samo muziku, 🔊 samo efekte (tasteri J / K). Izbor se pamti.
  U lobiju su i klizači jačine.
- **Sopstvena muzika**: stavi `lobby`, `staze`, `borba`, `boss`, `pobeda` ili `poraz` (`.mp3`/`.ogg`) u `public/music/`
  (vidi tamošnji README). Folder je u `.gitignore`.

**Učitavanje**

- Ekran za učitavanje se vidi odmah.
- Mreže modela se prave postepeno (najviše ~6 ms po frejmu), a daleki teren tek kad zatreba.
- Statični fajlovi se keširaju uz proveru (ETag).
- Vremena faza su u konzoli (`[ucitavanje] …`) i u `window.__loadTimes`.
- **Automatski kvalitet** (podrazumevano): veliki ekran cilja 60 fps, telefon u prikazu B 30 fps; nivo (high / medium /
  low) se spušta kad frejmovi kasne i diže posle mirnog rada. **F3** na velikom ekranu prikazuje fps, percentile frejma,
  CPU vreme, nivo i broj čudovišta. Telefon B na desktop GPU-u: 57-60 fps sa 150 čudovišta.

**Bosovi**: svaki ima svoje faze i napade, upozorenje na tlu (krug, kupa, linija) pre svakog velikog udarca, najavu,
traku života na velikom ekranu i telefonu i nagradu; Baš Čelik je neranjiv dok ptica živi; nova Ala oluje. Test
`test/bosses.test.js` pobeđuje svakog.

**Grafika**: tamna fantazija (senke, SSAO, bloom, magla, sneg, do 16 svetala), efekti magija sa opcijom „manje efekata“,
mini-mapa, kamera koja drži sve junake u kadru.

## Šta NIJE provereno

- **Zum u prikazu B** (dugmad, dva prsta, pamćenje, širi snimci) proveren je u headless Chrome-u i node testovima, ne na
  pravom telefonu ni sa pravim domaćinom preko mreže.
- **Kašnjenje preko interneta**: prikaz B dobija snimke 12 puta u sekundi od domaćina; kako se oseća na sporijoj vezi nije
  probano. Računar u tuđoj igri za sada nema zvuk.
- **Novi ekrani sa pravim telefonom**: glasanje, torba, mini-mapa i talenti su provereni u headless Chrome-u (dodiri preko
  CDP-a), a spoj telefon - server - domaćin samo node testovima poruka. To važi i za Svet lobi i igru sa drugog računara.
- **Težine 5-10 sa ljudima**: podešene su botovima, koji se ne ponašaju kao ljudi.

- **Pravi telefoni** (Android, iOS Safari) i prava mreža: sve je probano samo u headless Chrome-u i dev stranici
  `/dev/pad.html`.
- **Pravi GPU i performanse** na slabijem računaru ili telefonu (headless koristi softverski renderer). Portreti junaka na
  slabom telefonu.
- **Zvuk uživo**: niko ga nije slušao. Muzika je proverena testovima (raspored nota, nivoi, bez klipovanja na prvom renderu),
  ne ušima. Puštanje sopstvenih fajlova iz `public/music/` u pravom browseru takođe nije probano. WAV pregledi muzike nisu
  napravljeni (`node tools/render-music.cjs`).
- **Novo učitavanje** (ekran, postepene mreže, keš) nije izmereno u browseru, samo u node-u: teren ~0,26 s umesto ~0,5 s.
- **Izgled spektatorskog panela i dugmadi za zvuk** posle spajanja grana: nisu slikani.
- **Balans sa ljudima**: brojke su podešene botovima. Pravi igrači mogu da budu sporiji ili brži; posle prvih partija treba
  pogledati trajanje.
- **TD na velikom ekranu i telefonu**: modeli kula, kvadrat za gradnju, panel gradnje, kamera na visokoj TD mapi i prelaz
  između mapa nisu viđeni u browseru (samo node testovi).
- **Mogući zastoj na 4x** sa ogromnim hordama: najgore razmišljanje bota je ~215 ms, nije izmereno do kraja.

## Šta NIJE urađeno

- **60 fps na velikom ekranu nije postignuto.** Na Intel UHD (1920×1080, 300 čudovišta) izmereno je 10-13 fps, ali na
  jako opterećenoj mašini; treba ponoviti merenje kad je mašina mirna (`TDA_GPU=1 node tools/perf-check.cjs --split=1`)
  i dalje smanjivati naknadnu obradu i senke. Automatski kvalitet, F3 merač i dve CPU uštede su urađeni.
- **Lenja izgradnja modela** pri uvozu sadržaja (~0,4 s pri startu). Za to treba promeniti svih ~66 fajlova modela, pa je
  ostavljeno.
- **Dropovi bosova** `kosa-morane` i `pero-ptice` nisu povezani.
- `tools/phone-b-check.cjs` treba prilagoditi novom izboru junaka: kartica sada otvara detalj, a bira se dugmetom „Izaberi“.
- **Čišćenje** starih `/tmp/tda-*` profila Chrome-a čeka korisnika (ništa nije brisano bez dozvole). Neprateći fajlovi
  `docs/img/spectator-follow-4x.png` i `docs/img/spectator-lobby.png` su nastali greškom jednog agenta. Nisu u git-u i mogu da
  se obrišu.

## Ručna proba na pravim telefonima

Treba: računar sa velikim ekranom, 2-4 telefona (bar jedan Android i jedan iPhone) na istom Wi-Fi-ju.

1. Pokreni `npm start` (posle izmena servera ponovo pokreni). Otvori `/siege/` na velikom ekranu, uključi zvuk.
2. **Ulazak**: svaki telefon skenira QR. Proveri da se ime pojavi u lobiju i da isključen ekran / zaključan telefon
   (30 s) ne izbaci igrača.
3. **Izbor junaka**: prevuci levo-desno kroz junake, okreni model sporim vučenjem, dodirni ikonu magije (opis), skroluj
   traku portreta, „Izaberi“, pa „Spreman“.
   Na uskom telefonu (~360 px) ništa ne sme da izlazi van ekrana.
4. **Zum**: probaj pinch i dupli tap na izboru i u igri (ne sme da zumira), i da liste junaka i prodavnice skroluju.
5. **Igra**: dve palice istovremeno (hod + nišan), 4 magije, napitak, povratak, prodavnica u blizini kule, torba, mapa.
   Prebaci prikaz A ↔ B (⚙) i okreni telefon u položeno.
6. **AUTO** na telefonu: junak igra sam; pokret palicom vraća kontrolu.
7. **Veza**: ugasi Wi-Fi na telefonu 10 s pa ga vrati: igrač treba da se vrati u partiju. U konzoli servera pogledaj
   `[veza] zatvoreno ... razlog=...`.
8. **Zvuk** na velikom ekranu: muzika se menja po fazi (lobi, staze, napad, boss); ♫ gasi samo muziku, 🔊 samo efekte,
   posle osvežavanja izbor ostaje.
9. **TD**: u lobiju izaberi „Odbrana kulama“ i odigraj par talasa: čekić na telefonu gradi, unapređuje i prodaje kulu.
10. Zapiši: model telefona, browser, šta ne radi i koliko je partija trajala.

## Dijagnostika veze

Server za svako zatvaranje veze piše red
`[veza] zatvoreno uloga=… soba=… pid=… razlog=… kod=… trajanje=…s`.

| Razlog                                                                                                                   | Značenje                         |
| ------------------------------------------------------------------------------------------------------------------------ | -------------------------------- |
| `klijent`                                                                                                                | browser je sam zatvorio vezu     |
| `nema-odgovora-na-ping`                                                                                                  | veza je mrtva (heartbeat)        |
| `preplavljivanje`                                                                                                        | uporno previše poruka            |
| `prevelika-poruka`                                                                                                       | poruka je prevelika              |
| `drugi-ekran-preuzeo`                                                                                                    | drugi tab je preuzeo sobu        |
| `zamenjena-novom-vezom`                                                                                                  | ista osoba se ponovo povezala    |
| `igrac-napustio`, `izbacen`                                                                                              | igrač je otišao ili je izbačen   |
| `domacin-zatvorio-sobu`, `soba-istekla`                                                                                  | soba je zatvorena ili je istekla |
| `server-se-gasi`, `ulazak-odbijen`, `previse-soba`, `server-pun`, `previse-pokusaja`, `nepoznata-uloga`, `greska-soketa` | ostali razlozi sa strane servera |

Detalji su u README.md, „Dijagnostika veze“.

## Dokumentacija

- `docs/ENGINE.md`: ugovori engine-a.
- `docs/PLAN-HERO-SIEGE.md`: plan i stanje.
- `docs/MAPA.md`: mape, sa TD mapom u odeljku 10.
- `docs/KONTROLE.md`: telefon, računar i spektator.
- `docs/KAKO-DODATI.md`: novi junak, model, mapa, TD editor.
- `docs/SVET.md`: svet i lore.
- `public/music/README.md`: sopstvena muzika.
