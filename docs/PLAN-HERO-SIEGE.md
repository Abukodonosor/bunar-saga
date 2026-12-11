# Hero Siege — plan (grana `hero-siege`)

Status: nacrt v2 (2026-12-10). Igra je kooperativni **hero siege** za 1-8 igrača. Žanr i mehanike (heroji, staze,
kasarne, horde, nivoi, magije, knjige statova, događaji, arene sa bosovima) su opšti i služe kao inspiracija; imena,
likovi, mapa, grafika i zvuk su naši. Grana `main` ostaje tower defense verzija.

Izvor za mehanike: opis koncepta od korisnika. Wiki stranice žanra nisu bile dostupne za čitanje (402/403), pa
ništa ovde ne potiče sa njih.

## 1. Suština

- Svaki igrač vodi svog **heroja** telefonom (QR kod kao do sada): virtuelni džojstik, 3 magije + ultimate, napitak,
  prodavnica.
- Heroj **sam napada** najbliže neprijatelje u dometu; kad igrač ne pomera džojstik, sam prilazi bliskom neprijatelju.
- **XP i nivoi** (do 30), **zlato** od ubistava, **prodavnica** kod bunara: predmeti (4 mesta) i **knjige** za trajne
  statove (Snaga, Vitalnost, Mudrost, Brzina) bez gornje granice — visok plafon snage, heroji postaju apsurdno jaki,
  a magije i kontrola gomile brišu cele horde.
- Tim brani **Bunar dobrih želja**. **Poraz: bunar padne** (čistoća 0). **Pobeda: poslednji boss u arenama je mrtav.**
- Partija traje **16-24 minuta** (20-30 pre tempa 1,25x).

## 2. Mapa „Dolina osam staza"

- Mreža 41×31: šuma deli mapu na **8 staza** (4 iz uglova, 4 sa sredina strana) koje vode do čistine sa bunarom u
  sredini. Heroji prelaze sa staze na stazu kroz centar.
- Na kraju svake staze je **kasarna** (neprijateljska zgrada sa životom) iz koje izlaze talasi.
- **Otvorene staze se skaliraju po broju igrača:** otvoreno = min(8, max(2, broj igrača)), redom tako da su otvorene
  staze ravnomerno raspoređene (suprotne prvo). Zatvorene staze nemaju kasarnu ni talase.
- Kamera prati tim: uklapa sve žive heroje (najmanje 22×16 polja vidljivo), da mapa od 8 staza stane na jedan ekran.
- **Arene** su posebne male mape (teleport). Dok je tim u areni, glavno bojište **miruje** (ništa ne izlazi i ništa se
  ne pomera), jer svi gledaju isti ekran.

## 3. Faze (luk partije, ciljano ~25 min)

| Faza                           | Šta se dešava                                                                                                                                                                                                                                                                          | Kraj faze                               | Okvirno   |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | --------- |
| 1. Staze                       | Talasi iz svih otvorenih kasarni na 20 s, jačaju s vremenom; svaki 4. talas staze ima **super-creepa** (Oklopni div). Igrači se razdvoje po stazama, farme, brane bunar. Kasarne imaju mnogo života; ruše se kad je tim dovoljno jak. Srušena kasarna gasi stazu i daje nagradu svima. | sve otvorene kasarne srušene            | 10-14 min |
| 2. Ledene kule + finalni talas | Kod svake srušene kasarne niče **ledena kula** (gađa heroje, usporava). Kad padnu sve kule, kreće **finalni talas**: velika horda sa svih otvorenih staza i **Gospodar Mulja**.                                                                                                        | finalni talas i Gospodar Mulja pobeđeni | 5-7 min   |
| 3. Arene bosova                | Tim se teleportuje u **niz od 3 arene**, svaka sa svojim bosom (Kraljica Žabokrečina, Stari Panj, Gromoorao — svaki jači i sa sposobnostima). Između arena kratka pauza za prodavnicu (prodavnica radi u areni).                                                                       | treći boss pobeđen = **pobeda**         | 4-6 min   |

## 4. Događaji (teleport u arenu, glavno bojište miruje)

| Događaj             | Kada                                  | Šta                                                                                       | Nagrada                                                                                          |
| ------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **Nepobedivi boss** | posle 8. minuta (jednom)              | boss koji ne prima štetu; tim samo **preživljava 2 min** (pali heroji ne ustaju do kraja) | zlato svakom ko je živ na kraju, i manje svima ostalima                                          |
| **Farma**           | posle 5. i 15. minuta                 | 60 s arena puna slabih čudovišta koja stalno izlaze                                       | zlato i XP od ubistava (pojačano)                                                                |
| **Retki predmet**   | posle **500** i **750** ubistava tima | arena sa jakim čuvarom                                                                    | retki predmet (jedan po događaju: Krilo Rode, Medeno srce) najzaslužnijem heroju, ostalima zlato |

Događaj ne počinje usred finalnog talasa ili arena bosova; čeka sledeći mirni trenutak.

## 5. Heroji (4, svako može da bira bilo kog; više igrača može isti heroj)

| Heroj | Uloga   | Napad  | Q                              | W                           | E                          | R (ultimate)                       |
| ----- | ------- | ------ | ------------------------------ | --------------------------- | -------------------------- | ---------------------------------- |
| Ježa  | tenk    | blizu  | Kotrljanje (juriš)             | Bodlje (krug štete)         | Oklop (zaštita)            | Bodljikava oluja (3 kruga + omama) |
| Roda  | podrška | daleko | Kljun (linija)                 | Kap vode (leči tim i bunar) | Vetar (odbacuje, usporava) | Pljusak (zona štete + lečenje)     |
| Lija  | strelac | daleko | Zlatna strela (probija)        | Treptaj (skok napred)       | Lukavstvo (brži napad)     | Lepeza strela                      |
| Meda  | borac   | blizu  | Šapa (udarac ispred, usporava) | Rika (omama u krugu)        | Med (lečenje)              | Bes (šteta + krađa života)         |

Magije idu u smeru džojstika (ili u smeru u kom heroj gleda); snaga raste sa nivoom i Mudrošću.

## 6. Ekonomija

- Zlato: ubica dobija pun iznos, ostali heroji 25%. XP: heroji u krugu od 10 polja dele XP.
- Predmeti (4 mesta): Čizme, Mač, Oklop, Srce, Prsten brzine, Napitak (potrošno, slaže se).
- Knjige (trajno, cena raste 10% po kupovini iste knjige): Snaga +napad, Vitalnost +život, Mudrost +snaga magija,
  Brzina +brzina napada.
- Pali heroj ustaje kod bunara posle 3 s + 0,5 s po nivou.

## 7. Arhitektura

- Čista logika u `public/logic/siege/` (fiksni korak 1/30 s, seed RNG, bez DOM-a): `defs` (brojke), `spatial`
  (prostorni heš 2×2 za upite „ko je blizu"), `world` (oblasti: bojište i arene, kretanje sa sudarom), `heroes`,
  `abilities`, `enemies`, `shop`, `director` (faze, talasi, kasarne, kule, događaji, arene), `siege` (stanje,
  komande, tick, događaji za render/zvuk).
- Neprijatelji idu ka bunaru po postojećem BFS flow field-u, razmiču se preko heša, napadaju heroje u blizini.
- Render `public/render/siege.js`: heroji su pixel sprite-ovi, neprijatelji postojeći modeli, zgrade od oblika,
  efekti kroz postojeći sistem čestica; zvuk kroz postojeće događaje.
- Telefon: kontroler sa džojstikom; u hubu džojstik šalje `move` korake.

## 8. Poruke (novo)

| Smer              | `k`     | Polja                                                                                                    |
| ----------------- | ------- | -------------------------------------------------------------------------------------------------------- |
| telefon → domaćin | `stick` | `x`, `y` ∈ [-1, 1] (zaokruženo na 0,05; samo pri promeni, najviše 20×/s)                                 |
| telefon → domaćin | `cast`  | `slot` ∈ 0..3                                                                                            |
| telefon → domaćin | `buy`   | `item` (id predmeta ili knjige)                                                                          |
| telefon → domaćin | `use`   | `slot` ∈ 0..3 (napitak iz torbe)                                                                         |
| domaćin → telefon | `state` | `phase: 'siege'`, hp, nivo, xp, zlato, hlađenja, torba, knjige, prodavnica, bunar, faza partije, događaj |

## 9. Redosled izrade (svaki korak je igriv i testiran)

1. **Osnova:** mapa sa 8 staza i skaliranjem, heroji, magije, talasi i super-creepovi, nivoi, prodavnica i knjige,
   odbrana bunara, poraz. Telefon i veliki ekran.
2. **Faza 1 do kraja:** kasarne sa životom, rušenje, nagrade.
3. **Faza 2:** ledene kule, finalni talas, Gospodar Mulja.
4. **Faza 3:** arene i teleport, niz od 3 bosa, pobeda.
5. **Događaji:** nepobedivi boss, farma, arena retkog predmeta (500/750 ubistava).
6. **Performanse** (300+ neprijatelja: test logike u node-u i provera u headless Chrome-u) i balans trajanja.

## 10. Rizici i otvoreno

- Softverski render u headless Chrome-u je spor; FPS tamo nije mera pravog uređaja, zato se logika meri posebno.
- 8 staza na jednom ekranu: kamera koja prati tim je kompromis; ako je previše sitno, sledeći korak je podela pažnje
  (mini-mapa).
- Balans trajanja (20-30 min) je prva procena; posle osnove dodaje se bot-test kao u TD verziji.
- Kod tower defense-a ostaje na grani dok siege ne zameni sve; čišćenje je poseban korak.

## 11. Dopune v3 (svet, borba, modovi)

Svet, družine, neprijatelji i poglavlja: [SVET.md](SVET.md). Ugovori engine/sadržaj: [ENGINE.md](ENGINE.md).
Uputstvo za novi sadržaj: [KAKO-DODATI.md](KAKO-DODATI.md). Mapa: [MAPA.md](MAPA.md).

- **Engine i sadržaj su odvojeni** (`public/engine`, `public/content`): nova mapa, junak, čudovište, boss, predmet ili
  mod se dodaje kao podatak i validira testom, bez izmene engine-a.
- **Junaci** su podaci (statistike, 4 magije od opštih efekata, preobražaj). **Preobražaj na 10. nivou**: jače
  statistike, pojačane magije, drugi izgled modela.
- **Kombinacije magija među junacima**: statusi + pravila (npr. Perunova munja na mokrom ili Teslinom „naelektrisanom"
  neprijatelju skače dalje i jače; Vesnino korenje + Markov zamah; mravojedov jezik skupi gomilu za Perunov grom).
- **Timske želje**: povremeno bunar nudi 3 želje; telefoni glasaju 15 s; većina pobeđuje (trajno pojačanje tima).
- **Poglavlja** su kapije na livadi (hub); svako poglavlje je cela partija čije se arene završavaju bosom poglavlja;
  finale je Baš Čelik sa pticom.
- **Borba i kontrole:** dve palice (multi-touch): leva hodanje, desna pravac pucanja; puštena desna = automatski
  napad. Tap na neprijatelja zaključava metu (heroj puca dok meta ne padne ili dok igrač ne preuzme desnom palicom);
  zaključana meta je jasno označena, a kad nestane vraća se automatsko ciljanje. Tap se radi na mini-mapi telefona
  (telefon kao kontroler) ili direktno na 3D prikazu (samo telefon). Računar: WASD hodanje, miš nišani, klik
  zaključava metu.
- **Inventar 6 mesta:** predmeti iz prodavnice i sa bosova; korišćenje, prodaja, pregled šta predmet daje (čitljivo na
  telefonu).
- **Načini igre:** (1) veliki ekran + telefoni kao kontroleri (glavni); (2) samo računar (tastatura + miš); (3) samo
  telefon (3D prikaz i dodirne kontrole na istom uređaju).
- **Izazov:** težine lako / normalno / teško / ekstrem i modifikatori partije (npr. „brze horde", „bez lečenja",
  „bunar od stakla", „dupli bosovi") — sve kao podaci moda.
- **Grafika:** voxel/pixel 3D u duhu Adventure Pack-a, ali finije: junaci ~32 voxela, bosovi više, senčenje u više
  tonova, ambient occlusion, konture, odvojeni udovi sa glatkom animacijom (idle, hod, napad), prepoznatljivo oružje;
  horde koriste jednostavniji LOD. Galerija modela: `public/dev/models.html`.

### Redosled (važi od sada)

1. Voxel engine i SVI modeli (junaci, horde, bosovi) + galerija i screenshotovi u `docs/`. (u toku, paralelno)
2. Gameplay: simulacija iz podataka, mapa i navigacija, kontrole sa dve palice, inventar. (u toku, paralelno)
3. Spajanje u igru (veliki ekran + telefon), pa načini igre (samo računar, samo telefon), pa težine i modifikatori.

### Backlog

- Ostali junaci (posle prvih 6): Gilgameš, Herkules, Kamenko, Kiklop, Patuljak, Dažbog, Vila Ravijojla, Walter Russell,
  Azazel, pa Veles, Svetovid, Stribog, Mokoš, Jarilo. Modeli za sve se prave odmah; magije redom.
- Bosovi za arene i događaje: Morana, ala, troglavi zmaj.

## 12. Raspored mape v3 (po uzoru na žanr, naša šira verzija)

Inspiracija je raspored klasične hero siege mape (izdužena mapa, baza dole, hodnici gore, arene), ali je naša verzija
šira, sa 8 staza za do 8 igrača, našim imenima i izgledom; ne kopira se 1:1. Bez slobodne gradnje lavirinta.

```
                 ┌──────────── VELIKA ARENA BOSOVA (pravougaona, 4 stuba) ────────────┐
                 │   ▓▓                                                    ▓▓         │
                 │   ▓▓                                                    ▓▓         │
                 └──────────────────────────────┬─────────────────────────────────────┘
                                              teleport
   [K1]   [K2]   [K3]   [K4]   [K5]   [K6]   [K7]   [K8]   ← 8 neprijateljskih kasarni (grupa), uz svaku ledena kula
    ║      ║      ║      ║      ║      ║      ║      ║     ← 8 paralelnih hodnika sa zidinama (staze 1-8)
    ╚══════╩══════╩══════╩══╦═══╩══════╩══════╩══════╝
                 CENTRALNI TRG (orijentiri, retka prodavnica, farme sa strane)
    ╔══════╦══════╦══════╦══╩═══╦══════╦══════╦══════╗
    ║      ║      ║      ║      ║      ║      ║      ║     ← 8 staza ka zamku (tematske oblasti levo/desno)
  ┌─────────────────────────── Z A M A K ───────────────────────────┐
  │ zidine sa odbrambenim kulama, kapije prema stazama (sa života)  │
  │      [kula-prodavnica]   [kula-prodavnica]                      │
  │                    ( B U N A R )  dvorište za borbu             │
  │      [kula-prodavnica]   [kula-prodavnica]                      │
  └──────────────────────────────────────────────────────────────────┘
     ▢ ▢ ▢ ▢ ▢ ▢ ▢ ▢   ← mreža malih soba ispod baze: arene događaja (farma, preživljavanje,
     ▢ ▢ ▢ ▢ ▢ ▢ ▢ ▢      retki predmet, dvoboji); ulaz samo teleportom
```

- **Kule (tri vrste):** (a) NAŠE odbrambene kule na kapijama i zidinama: same pucaju, imaju život, mogu da se poprave
  i unaprede zlatom (nivoi 1-3: domet, šteta, brzina; izgled se menja); (b) kule-prodavnice (4 oko bunara u dvorištu
  - retke dalje, npr. na centralnom trgu); (c) neprijateljske kasarne (faza 1) i ledene kule (faza 2) koje se ruše.
- **Tok:** neprijatelji izlaze iz kasarni na vrhu, idu hodnicima naniže preko centralnog trga do kapija zamka, ruše
  kapije pa napadaju bunar. Staze se otvaraju po broju igrača (2-8), ravnomerno raspoređene.
- **Izbor junaka (lobby):** junaci stoje u krugu oko fontane; igrač telefonom (palica) vodi svoj „duh" i priđe junaku
  kog hoće; kratko stajanje pored junaka ga bira (kao hub u TD verziji, ali u 3D).
- **Podaci:** `map.layout = 'siege-v3'`; `castle` (7.10), `towers: [{ id, x, z, kind: 'odbrana', wall?: gateId }]`,
  `shops` (7.1), `rooms: [{ id, rect, kind }]` (mreža soba = arene događaja), `arenas` (velika arena bosova sa
  `pillars`), `plaza`, `lanes[].corridor` (zidovi hodnika).

## 13. Gameplay v2 (urađeno u simulaciji)

Ugovori su u [ENGINE.md](ENGINE.md) 7.1-7.6 i 7.10, uputstvo u [KAKO-DODATI.md](KAKO-DODATI.md), polja za telefon u
[KONTROLE.md](KONTROLE.md) 4-5. Sve je opšti mehanizam + podaci (`content/shops`, `content/upgrades`, `mode.recall`,
`mode.upgrades`, `mode.farms`, `mode.castle`).

- **Kule-prodavnice:** oružje, oklop, knjige, napici oko bunara i daleka „retko"; domaćin proverava domet te kule,
  ponudu i zlato. Recepti (Junački mač, Čelični oklop, Krvavi zub; Vilinske čizme se spoje same), napici (život,
  oporavak magija, snaga) sa brzim dugmadima.
- **Povratak:** 3 s kanalisanja (prekida šteta, palica, magija), 30 s hlađenja, kamene ploče = odmah.
- **Poboljšanja na nivoima** 2, 4, 6, 8, 11, 14, 17, 20, 24, 28: 3 ponude (stat, magija, pasiva), 20 s pa prvo.
- **Farme:** logori po tier-u, čuvaju kuću, obnavljaju se; više zlata za rizik.
- **Događaji** u sobama ispod baze, svaki sa ciljem i nagradom: farma (cilj ubistava), preživljavanje, retki predmet
  (500/750 ubistava), **lov** na zlatne ptice (11. minut). Baš Čelik: ptica leti od stuba do stuba, vidi se na mini-mapi,
  ranjena je sporija, korenje i omama je obore; ubijena = Baš Čelik ranjiv + nagrada celom timu.
- **Zamak:** kapije zaustavljaju horde dok ne padnu, naše kule gađaju; popravka i podizanje zlatom (kanalisanje),
  kule se unapređuju do 3. nivoa.
- **Težine** lako / normalno / teško / ekstrem množe i ustajanje (`respawn`), život kapija i cenu popravke.
- Bot partije (1, 4, 8 igrača) i dalje traju 22-24 min; perf test u granici.

## 14. Drugi mod: Tower Defense u kom junaci grade kule (posle stabilnog Hero Siege-a)

Igra i engine imaju dva moda koja se biraju na početku: (1) **Hero Siege** (sadašnji) i (2) **Tower Defense sa
junacima**. Mod je SADRŽAJ i pravila nad istim engine-om (novi `content/modes/<id>.js` + opšti mehanizmi), ne kopija
koda. Oba moda dele junake, modele, mapu i zamak, telefone (oba prikaza), prodavnicu i mračni stil.

- Junak hoda po mapi i gradi kulu tamo gde stoji ili nišani; gradnja traje i vidi se (animacija gradnje, skela).
- Junak može i da se bori, ali slabije (modifikator moda).
- Kule se unapređuju, prodaju i popravljaju; lavirint od kula je dozvoljen uz pravilo da put do bunara nikad ne sme da
  se zatvori — logika `grid.canPlace` / flow field sa grane `main` (tower defense verzija) prenosi se u engine kao opšti
  mehanizam nad navigacijom (dinamičke prepreke iz 7.10).
- Svaki junak ima svoju posebnu kulu (podatak u junaku: `tower: { ... }`), uz zajedničke kule.
- Redosled: prvo se završi tekući posao i Hero Siege bude stabilan i commitovan, tek onda ovaj mod.

### 14.1 Status (2026-12-11): MVP igriv — „Odbrana kulama" (mod `td`, mapa `td-hodnici`)

Ugovor je u `docs/ENGINE.md` (odeljak 8), kontrole u `docs/KONTROLE.md` (2.6), mapa u `docs/MAPA.md` (10).

- **Urađeno:** izbor moda u lobiju (dugme Mod, taster Y; lobi ostaje na mapi opsade, partija prelazi na mapu moda
  bez ponovnog učitavanja stranice, pa telefoni ostaju u sobi); 5 kula (Strelara, Moranin kamen, Svarogova vatra,
  Perunov hrast, Kamenomet) × 3 nivoa sa voxel modelima; gradnja 2x2 u sobi svoje staze sa razlozima odbijanja i
  pravilom da put nikad nije zatvoren; lavirint (čudovišta idu oko kula, prelaze na drugu granu kad je jedna
  zatvorena); 20 talasa sa bosom svaki 5. (Musa, Humbaba, Baba Roga, Zmaj); curenje u bunar; pobeda/poraz; zlato i
  iskustvo za graditelja; HUD (talas, odbrojavanje, natpisi), efekti i zvuk; čekić na telefonu (oba prikaza) i panel
  H na računaru (klik na tlo gradi); kule u prikazu B; botovi grade i unapređuju (Auto play ide do kraja: test
  `test/td-mode.test.js`, ručno merenje: 2 bota na „normalno" pobede posle ~17 min).
- **Odluke:** manje od 2 igrača = druga staza je zajednička (svako gradi i prodaje); junaci prolaze kroz kule (ne
  mogu se zazidati); prodaje samo graditelj; unapređuje svako; letači prate rutu preko kula; kapije i kule zamka su
  isključene u ovom modu (`castle: { gates: false, towers: false }`).
- **Nije urađeno (sledeće):** posebna kula po junaku (`tower` u junaku), popravka kula (kule nemaju život), animacija
  gradnje/skela, prikaz dometa kule pre gradnje, telefonska mini-mapa sa zonama i kulama, balans za 4-8 igrača
  (provereno samo 1-2 junaka i botovi).
