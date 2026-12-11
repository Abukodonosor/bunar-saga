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
- **Kad server mora ponovo da se pokrene**: posle izmene `server.cjs` ili `rooms.cjs`. Ostali fajlovi su statični i vide se
  posle osvežavanja stranice. Browser ih sada proverava preko ETag-a, pa izmena odmah stiže.
- **Provera**: `npm run check` (lint, prettier, ~520 testova i serijski perf testovi).
  - Alati sa browserom (`npm run smoke`, `tools/*.cjs`) pokreću headless Chrome sa `--mute-audio` i gase ga i kad test padne.
  - Pokreći ih jedan po jedan, i ne dok neko igra na istoj mašini.

## Šta radi (provereno testovima)

**Igra i mapa**

- **Opsada bunara** na mapi `dolina-osam` (232×370):
  - zamak sa 8 kapija koje se ruše i popravljaju, 16 odbrambenih kula i kule-prodavnice;
  - 16 soba sa događajima, farme, arena bosova;
  - faze: staze → ledene kule → finalni talas → bosovi.
- **20 junaka** sa po 4 magije (V = ultimate), pasivama, rangovima, transformacijama i kombinacijama statusa.
- **42 predmeta** sa retkošću, ikonama i 10 recepata.

**Botovi i gledanje**

- **Bot partije** se završavaju za 22,5 / 22,0 / 21,9 min sa 1 / 4 / 8 igrača. To je bot test na test-mapi.
- **Gledalac (spektator)**:
  - slobodna kamera, praćenje junaka (Tab, 1-8), automatska kamera (razmak);
  - brzina 1x/2x/4x, samo dok u partiji nema telefona;
  - „Igram“ / „Samo gledam“ se menja i usred partije (T).
- **Auto**: botovi u lobiju (broj botova, „Popuni botovima“, Auto play). Svaki igrač ima i lični Auto:
  - na računaru F2, na telefonu dugme AUTO;
  - bot vodi junaka, a svaki pokret palicom ili taster vraća kontrolu igraču.

**Telefon**

- **Komande**: dve palice i 4 velika dugmeta za magije, a sve ostalo su male ikonice (napici, povratak, čekić, prodavnica,
  torba, mapa, podešavanja). Prikaz A (dugmad) ili B (3D oko junaka, snimci 12 Hz).
- **Izbor junaka**:
  - kartice svih 20 junaka (portret, ime, uloga, Blizu/Daleko) i filteri;
  - detalj sa 3D modelom, pasivom i 4 magije, pa veliko „Izaberi“; dugmad „Nasumično“ i „Spreman“;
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
- **Balans na velikoj mapi**: bot test radi na test-mapi. Na `dolina-osam` botovi u Auto play-u brane bunar (nivo 30), ali ne
  probiju kasarne za 45 min, pa se **Auto play partija na pravoj mapi ne završava**. Treba doraditi botove.
- **Mogući zastoj na 4x** sa ogromnim hordama: najgore razmišljanje bota je ~215 ms, nije izmereno do kraja.

## Šta NIJE urađeno

- **TD mod** (junaci grade kule na mapi `td-hodnici`) je u izradi. Mapa, pravilo „gradnja nikad ne zatvara sve puteve“ i alati
  editora postoje od ranije.
- **Lenja izgradnja modela** pri uvozu sadržaja (~0,4 s pri startu). Za to treba promeniti svih ~66 fajlova modela, pa je
  ostavljeno.
- **Dropovi bosova** `kosa-morane` i `pero-ptice` nisu povezani.
- `tools/phone-b-check.cjs` treba prilagoditi novom izboru junaka: kartica sada otvara detalj, a bira se dugmetom „Izaberi“.
- **Čišćenje** starih `/tmp/tda-*` profila Chrome-a čeka korisnika (ništa nije brisano bez dozvole). Neprateći fajlovi
  `docs/img/spectator-follow-4x.png` i `docs/img/spectator-lobby.png` su nastali greškom jednog agenta. Nisu u git-u i mogu da
  se obrišu.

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
