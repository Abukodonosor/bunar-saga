# Status: Junaci Bunara (grana `hero-siege`)

Stanje na dan 2026-12-11. Sve je lokalno: nema push-a ni deploy-a. Stara 2D TD igra je i dalje netaknuta na grani `main`.

## Kako probati

```sh
npm ci
npm start            # ili: PORT=5577 npm start (podrazumevani port je 8080)
```

- **Veliki ekran** (domaćin): `http://<adresa>:<port>/siege/`. `/` i `/host/` vode na istu stranicu.
- **Telefoni**: skeniraju QR kod iz lobija, što otvara `/phone/?room=KOD`. Kod sobe može da se ukuca i ručno.
- **Bez telefona**:
  - u lobiju izaberi „Igram sa računara“ (WASD + miš, magije Z X C V) ili „Samo gledam“;
  - **Auto play** (taster B u lobiju) pušta botove da odigraju celu partiju dok ti gledaš.
- **Režim** se bira u lobiju (dugme „Režim“, taster Y): **Opsada bunara** (mapa `dolina-osam`) ili **Odbrana kulama**
  (TD, mapa `td-hodnici`). Izbor se pamti.
- **Kad server mora ponovo da se pokrene**: posle izmene `server.cjs` ili `rooms.cjs`. Ostali fajlovi su statični i vide se
  posle osvežavanja stranice. Browser ih sada proverava preko ETag-a, pa izmena odmah stiže.
- **Provera**: `npm run check` (lint, prettier, 538 testova i 9 serijskih perf testova; prolazi).
  - Alati sa browserom (`npm run smoke`, `tools/*.cjs`) pokreću headless Chrome sa `--mute-audio` i gase ga i kad test padne.
  - Pokreći ih jedan po jedan, i ne dok neko igra na istoj mašini.

## Šta radi (provereno testovima)

**Tempo**: cela igra (oba moda) ide **1,25x** brže. Jedna konstanta: `TEMPO` u `public/engine/sim/tempo.js`. Brojke u
sadržaju i opisima magija ostaju u „sekundama igre“; odbrojavanja, hlađenja i sat partije na ekranima su prave sekunde.

**Igra i mapa**

- **Opsada bunara** na mapi `dolina-osam` (232×370):
  - zamak sa 8 kapija koje se ruše i popravljaju, 16 odbrambenih kula i kule-prodavnice;
  - 16 soba sa događajima, farme, arena bosova;
  - faze: staze → ledene kule → finalni talas → bosovi;
  - staze po broju igrača: sam igrač 1, inače jedna staza na dva junaka (jedan brani, drugi napada), najviše 8.
- **Odbrana kulama (TD)** na mapi `td-hodnici` (168×256):
  - 20 talasa, boss svaki 5.; čudovišta idu svojim rutama koje se račvaju i spajaju;
  - junaci grade 5 vrsta kula (3 nivoa, prodaja vraća 70%) u zoni svoje staze;
  - kule prave lavirint, a gradnja nikad ne zatvara sve puteve do bunara;
  - telefon: čekić nudi gradnju, unapređenje i prodaju; računar: H otvara gradnju, klik na tlo gradi.
- **20 junaka** sa po 4 magije (V = ultimate), pasivama, rangovima, transformacijama i kombinacijama statusa.
- **42 predmeta** sa retkošću, ikonama i 10 recepata.

**Težine 1-10** (zamenjuju lako / normalno / teško / ekstrem)

- Težina 1 je ranije „normalno“, bez ijedne izmene. Od 2 naviše talasi su jači: dodatne čete (brzi, strelci, letači,
  tenkovi sa isceliteljima, jurišnici, vampiri), elitna čudovišta, jači i češći super-creep, horde sa zatvorenih staza
  koje idu na kapije, bosovi sa dodatnim magijama i bržim hlađenjem. U TD modu svaka grana staze dobija svoju četu.
- Raste i sa brojem igrača. Nagrade: predmet bosa dobija više junaka, uz ime stoji oznaka `T5` (najveća pobeda).
- Lobi: dugmad 1-10 (taster G), sledeća se otključava pobedom na prethodnoj, posebno po modu, pamti se u browseru
  domaćina; „Otključaj sve“ je za probu. Težina je na HUD-u i na kraju partije. Partija samih botova ne otključava ništa.
- Slike: `docs/img/siege-lobi-tezine.png`, `siege-kraj-tezina.png` (`tools/lobby-shot.cjs`).

Botovi, opsada (`tools/bot-balance.mjs`, više semena; W = pobeda, L = poraz, pravi minuti):

| Težina | 1 igrač                | 4 igrača    | 8 igrača |
| ------ | ---------------------- | ----------- | -------- |
| 1      | W 19,0-22,5 (1 od 4 L) | W 20,5-23,2 | W 19,2   |
| 3      | W 19,9-23,1            | W 20,6-21,4 | W 23,6   |
| 5      | L                      | W 28,5-28,9 | W 26,3   |
| 7      |                        | W 20,1      | W 24,0   |
| 10     | L                      | L           | W 21,6   |

TD (1 / 4 igrača): težina 1 W 13,8 / 13,5; 3 W 14,0 / 15,7; 5 W 14,3 / 14,4; 7 i 10 poraz. Najviše živih čudovišta: 436
(8 igrača, težina 7), prosečan korak simulacije 0,25 ms.

**Glasanje za želju (bunar)**: igra teče sve vreme.

- Ranije je telefon preko celog ekrana (i palica) držao prozor do isteka vremena, pa je izgledalo da je igra stala, a
  igrač na računaru nije mogao da glasa.
- Sada: traka gore, dodir ili klik označi, OK ili dupli dodir/klik potvrdi (računar i 7/8/9 + Enter), veliko
  odbrojavanje (12 s) i „glasalo n/m“. Kad svi ljudi glasaju odmah se zatvara; botovi se ne čekaju.
- Posle izbora oba ekrana pišu koja je želja izabrana i da važi do kraja partije. Test: `test/vote.test.js`.
- Provera u browseru pravim dodirima i klikovima: `node tools/vote-check.cjs` (bez servera).

**Botovi i gledanje**

- **Bot partije na pravoj mapi `dolina-osam`** (test `test/sim-bot-*.test.js`):
  - cilj: pobeda za **16-24 min** (ranije 20-30, pre tempa 1,25x);
  - 1 / 4 / 8 igrača pobede za 20,0 / 23,2 / 19,2 min (pre tempa 25,0 / 29,0 / 24,1);
  - na drugim semenima, pre tempa, izmereno 24-26 / 27-30,5 / 25-27 min (sa jednim igračem je 1 od 4 probana semena izgubio);
  - junaci bez akcije izgube za ~6 min.
- **TD bot partije** (`test/sim-td-bot.test.js`): cilj 12-20 min; 1 i 4 igrača
  pobede svih 20 talasa za 13,8 / 13,5 min; bez akcije poraz u 8. talasu (5,0 min).
- **Gledalac (spektator)**:
  - slobodna kamera, praćenje junaka (Tab, 1-8), automatska kamera (razmak);
  - brzina 1x/2x/4x, samo dok u partiji nema telefona;
  - „Igram“ / „Samo gledam“ se menja i usred partije (T).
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
