# TD redizajn: heroj i kule (eksperiment)

Grana `exp/td-heroj-i-kule`. Ovaj prvi deo je napisan tako da može da se prenese u opis PR-a.

## Cilj

„Odbrana kulama“ je klasičan lavirint preko cele mape, ali igrač u njemu **igra kao heroj**, isto kao u Hero Siege-u:
kreće se, napada, baca 4 magije, skuplja iskustvo, talente i predmete. Tim od zidova i kula pravi lavirint koji
čudovišta što duže zadržava, a junaci i kule ih u njemu ubijaju.

## Šta je novo

- **Jedna zajednička mapa, `td-centar`.** Bunar i svi junaci su u sredini, čudovišta dolaze sa najviše 8 ulaza. Nema zona.
- **Slobodna gradnja svuda.** Svaki junak gradi bilo gde na prohodnom tlu, gde god stigne (odeljak 2.1). Čudovišta idu najkraćim putem. Put sme i **potpuno da se zatvori**: tada idu na najslabiju i
  najbližu prepreku, ruše je i prolaze kroz ruševinu.
- **Junak prolazi kroz kule** i može da stoji na njima; čudovišta ga i tada napadaju.
- **15 vrsta kula i Junakov kip.** Jeftin **zid** (15 zlata) se broji posebno. Pet načina usporavanja se nadovezuje.
- **Prikaz puta** (taster Q, dugme na telefonu): linija kroz lavirint, dužina u poljima i koliko je produžen.
- **Junak i kule rade zajedno**: blizina, omiljene vrste, punjenje magijom, i štit bosa koji traži oboje.

## Kako se proverava

- Testovi: `test/td-maze.test.js` (lavirint), `test/td-flow.test.js` (put), `test/td-mode.test.js`, `test/td-towers.test.js`, `test/map-td-centar.test.js`, `test/td-phone.test.js`,
  `test/sim-td-bot.test.js`; sve zajedno `make check`.
- Balans botovima: `node tools/bot-balance.mjs --mode=td --levels=1,5,10 --players=1,4,8` (rezultati su na dnu).
- U browseru, bez servera: `node tools/td-check.cjs` i `node tools/phone-shots.cjs --only=phone-td` (slike u `docs/img/`).
- Rukom: `make dev`, na `/siege/` izaberi „Odbrana kulama“. Pogled na mapu: `/dev/map-editor.html?map=td-centar`.
- Hero Siege: sadržaj i pravila nisu menjani. Zajednički engine ima male dodatke koji rade samo u TD modu (odeljak 8.2 u
  `ENGINE.md`); njegovi testovi balansa prolaze bez izmene. Deploy fajlovi nisu menjani.

---

## 1. Mapa `td-centar`

176×176 polja. Sa 8 ulaza na rubu vode prilazi široki 12 polja, pa dva prstena sa račvanjima i 8 zraka do kamenog kruga sa
Bunarom. Najkraći put je oko 90 polja. Gradi se na svakom prohodnom polju (11.108 polja); izuzeci su samo 16 polja tik uz
Bunar i polja samih ulaza (odeljak 2.1).

- **Ulazi se otvaraju postepeno** (odeljak 6), a novi se najavi pre talasa.
- **Prilaz ulaza** (34 polja) je najbolje mesto za cik-cak, jer tu nema drugog puta. Ceo prilaz produži put za oko 45 polja.
- Stara mapa `td-hodnici` je samo u editoru. Mod više nema zone po igraču.

## 2. Lavirint

| Pravilo              | Kako radi                                                                                                  |
| -------------------- | ---------------------------------------------------------------------------------------------------------- |
| **najkraći put**     | jedno polje puta za celu mapu; kosi korak ne seče ćošak kule, pa dve kule koje se dodiruju uglom zatvaraju |
| **zatvoren put**     | polje sa kulom ima ogromnu cenu koja raste sa životom: prvo najmanje kula, pa najslabija, pa najbliža      |
| **rušenje**          | čudovište stane i udara tu kulu (strelci izdaleka); bos udara jače i zahvata susedne kule                  |
| **ruševina**         | vidi se, ne radi i prolazi se; obnavlja se za do 35% uloženog, ali ne dok neko stoji na njoj               |
| **otvoren lavirint** | obična čudovišta ne diraju kule; bos i super usput udaraju kulu pored koje prolaze, osim dok ih drži junak |
| **junak iza zida**   | ko ne može do junaka, ne stoji zauvek: posle pola sekunde ruši zid ispred sebe                             |
| **leteći**           | ne vide ni zidove ni kule                                                                                  |
| **usporenja**        | led, blato, težina i smola se množe, najviše do 75% (bos do 45%); u Hero Siege-u i dalje važi najjače      |

**Šta igrač vidi:** plava linija je put, sa crticama koje putuju u smeru kretanja. Kad je zatvoren, linija je crvena i bez
pritiska na dugme, kula koja je meta je obeležena, a piše „Put zatvoren: napadaju ovu kulu“. Pri gradnji žuti okvir i
tekst upozoravaju da bi kula zatvorila put. Za svaku kulu piše koliko polja puta pokriva (na zavojima više) i koliko
produžava put.

### 2.0 Kontrolne tačke, koridori i lutalice

**Problem:** jedno zajedničko polje puta do Bunara pretraži celu mapu. Jedan zid u lavirintu može da pošalje sva
čudovišta na sasvim drugi prsten ili zrak, pa ceo izgrađeni lavirint prestane da važi.

**Rešenje:** čudovišta idu po svojoj ruti, deo po deo, i u svakom delu traže put samo kroz koridor tog dela.

- **Kontrolne tačke.** Ruta je niz delova puta iz mape (`paths`, na `td-centar` 80 delova). Kraj svakog dela je
  kontrolna tačka: račvanje, spajanje ili ulaz u kameni krug.
  - Na tlu je par kamenih stubova sa runom koji zasvetli dok talas prolazi; na mini-mapi je tačka.
  - Čudovište mora da prođe tačke redom: put računa samo do sledeće tačke, ne do Bunara. Zato se lavirint između
    dve tačke ne može zaobići.
- **Koridor.** Koridor dela su polja do 8 polja od linije tog dela (širina 16: pod od 12 polja i ivica), plus
  krug od 4 polja oko obe tačke. Van koridora čudovišta ne hodaju. Gradi se i dalje svuda, ali lavirint važi u
  koridoru.
  - Put u delu je isto polje najkraćeg puta kao do sada (2 pravo, 3 dijagonalno, kula je skup prolaz), samo na
    isečku mape oko koridora i sa ciljem na sledećoj tački.
  - Posle gradnje, rušenja ili popravke računa se samo izmenjeni deo, i to samo u poljima čiji koridor sadrži to
    polje.
  - Koridor se blago vidi na tlu (tamnija staza) i na mini-mapi.
- **Ruta čudovišta.** Grana se bira pri pojavi, kao i do sada (`routeFor`, iz semena). Posle poslednje tačke (ulaz u
  kameni krug) ide zajedničkim poljem do Bunara.
- **Zatvoren deo.** Ako u delu nema slobodnog puta, polje vodi kroz najmanje kula, najslabiju i najbližu. Čudovište
  staje i ruši je, kao i do sada.
- **Tačke se ne zazidavaju.** U krugu od 2 polja oko kontrolne tačke ne gradi se, razlog je „Kontrolna tačka“.
- **Stabilnost (histereza).** Čudovište pri ulasku u deo zapamti svoj put (niz polja) i drži ga dok važi. Novi put
  uzima tek kad mu je stari zatvoren (kula na njemu), kad ga guranje odvede više od 2,5 polja od puta, ili kad je
  novi kraći za bar 18%. Tako jedan novi zid ne okreće sve čudovišta odjednom: ona koja su već prošla nastavljaju
  svojim putem, a ona iza njega uzimaju novi.
- **Lutalice (samo kad je gužva).** Čudovište koje stoji u gužvi može da napusti koridor.
  - Gužva: ispred njega (do 5 polja, u smeru kretanja) ima bar 8 čudovišta prosečne brzine ispod 50% njihove
    pune, ili čeka iza drugog duže od 2 s.
  - Tada svake sekunde ima šansu da postane lutalica (`s.rng`, deterministički). Šansa raste sa gužvom, najviše
    25% u sekundi.
  - Lutalica ide najkraćim slobodnim putem (bez koridora) do sledeće kontrolne tačke, pa dalje po ruti, i ostaje
    lutalica do kraja.
  - Granica: najviše 15% živih čudovišta talasa je lutalica u istom trenutku. Kad se gužva razredi, niko ne izlazi.
  - Bosovi i vrste sa `stray: false` nikad ne skreću. Letači i dalje prelaze preko svega.
  - Igrač ih vidi: ikonica iznad lutalice, isprekidana linija njenog puta i poruka „Gužva: lutalice izlaze na bok“
    (jednom po talasu).
  - Posledica: dobar lavirint sa mnogo usporenja pravi gužvu, pa ga deo čudovišta zaobilazi; bokove treba čuvati
    kulama. Udeo je mali, pa se lavirint i dalje isplati.
- **Prikaz puta.** Linija po delovima, sa dužinom po delu i ukupno; zatvoren deo je crven.
- **Podaci.** Tačke i koridori se računaju iz `paths` u mapi, pa svaka mapa sa putevima ih ima bez dodatnog rada.
  Editor ih crta.
- **Urađeno** (`engine/sim/td-route.js`, `engine/sim/td-crowd.js`, `engine/world/td.js`):
  - polja delova, koridori, histereza i zabrana gradnje oko tačaka;
  - lutalice u gužvi sa granicom od 15%;
  - stubovi na svakoj kontrolnoj tački u podacima mape (generator), sjaj kad talas prolazi (veliki ekran i
    telefon), tačke na mini-mapi velikog ekrana i krugovi u editoru;
  - linija puta po delovima;
  - oznaka lutalice (i na telefonu) i isprekidan put lutalice na velikom ekranu.

  Na `td-centar` pod je baš koridor (12 polja), pa se koridor vidi kao staza bez posebnog bojenja.

- **Nije urađeno:**
  - natpis dužine na svakom delu (zbir po stazi piše u traci);
  - tačke na mini-mapi telefona;
  - balans botovima posle ove promene nije ponovo meren.
- **Testovi** (`test/td-route.test.js`, `test/td-crowd.test.js`, `test/map-td-centar.test.js`):
  - jedan nov zid ne menja put čudovišta koje je već iza njega;
  - lavirint u delu produžava put;
  - kroz drugi prsten se ne zaobilazi direktno ka Bunaru;
  - histereza (18%);
  - zatvoren deo vodi na kulu;
  - lutalice: bez gužve niko, sa gužvom deo, granica od 15%, bosovi nikad;
  - determinizam.

### 2.1 Gde se gradi

Nema zona, koridora, pojaseva ni mesta po igraču: **svi grade svuda**, a lavirint ide preko cele mape. Polje mora biti:

| Uslov                      | Razlog na crvenom polju (sr / en)                                      |
| -------------------------- | ---------------------------------------------------------------------- |
| junak dovoljno blizu       | „Predaleko od junaka (najviše 3,5 polja)“ / „Too far from your hero …“ |
| prohodno tlo               | „Ne gradi se na vodi ni litici“ (voda, litica, zid mape, sam Bunar)    |
| van malog kruga oko Bunara | „Zabranjena zona oko Bunara“                                           |
| nije sam ulaz čudovišta    | „Ulaz čudovišta“ (samo polje gde se pojavljuju)                        |
| slobodno                   | „Zauzeto“ (druga kula), „Čudovište je na mestu“                        |
| zlato i ograničenje tima   | „Nema zlata“, „Dostignut limit kula“, „Dostignut limit zidova“         |

- **Krug oko Bunara** je mali (poluprečnik 3,5 polja od sredine, a Bunar je 4×4): uz Bunar ostaje prsten od oko 1,5
  polja, pa se on ne može zazidati sasvim uz kamen, a već 3 polja od njegove ivice se gradi. Da li je put zatvoren
  odlučuje lavirint (gore), ne ovaj krug.
- **Domet gradnje** je 3,5 polja od junaka do sredine kule (`td.build.reach`). Junak šeta svuda, pa gradi gde stigne.
- **Početak junaka** je nebitan za gradnju. Podrazumevano je krug oko Bunara. Mapa sme da zada `heroStarts`
  (samo mesta `{ x, z }`, bez vlasnika), pa se igrači raspoređuju po njima redom, a više igrača na istoj tački se
  malo razmakne.
  - Nigde ne postoji veza igrač ↔ deo mape: validator odbija `owner` i `build` na stazi i stare `starts` po slotu.
  - Stara mapa `td-hodnici` ih više nema; njene sobe su samo geometrija (`parts`).
  - Mini-mapa ne boji ništa bojom igrača, a editor ima alat „početak junaka“ (klik dodaje, klik na tačku briše).
  - Test: `test/td-starts.test.js` (junaci sa četiri strane grade na istom mestu).
- Dok je gradnja otvorena, na tlu se vide **plavi krug dometa oko junaka** i **crveni krug zabranjene zone oko Bunara**,
  na velikom ekranu i na telefonu (prikaz B). Razlog piše na dugmetu „Gradi“ u traci.
- Podaci: `build: { keep: 3.5, spawn: 1 }` u mapi (`engine/world/td.js`, `createTdGrid`, `cellWhy`). Zone po trakama i
  vlasnici iz stare mape `td-hodnici` se više ne gledaju, a editor više nema alat „zona“; crta samo krug oko Bunara.
- Testovi (`test/td-mode.test.js`, `test/map-td-centar.test.js`): gradnja na četiri ugla i sredinama ivica, u svih
  25 delova mape i uz svaku rutu uspeva; voda, polje tik uz Bunar i sam ulaz se odbijaju; svaki razlog ima svoj tekst.

**Brzina:** posle gradnje se ponovo računaju samo polja čiji je put išao preko izmenjenih. Jedna kula košta oko 0,3 ms, a
rezultat je isti kao računanje iz početka (test sa 300 nasumičnih izmena).

## 3. Kule

Cena i domet su za nivo 1. Tačne vrednosti su podaci u `public/content/td/kule.js`. Sve imaju 5 nivoa i granu od nivoa 3.

| Kula                 | Uloga                          | Cena | Domet | Grana A                                    | Grana B                                      |
| -------------------- | ------------------------------ | ---- | ----- | ------------------------------------------ | -------------------------------------------- |
| _Lavirint_           |                                |      |       |                                            |                                              |
| **Zid**              | prepreka, ne napada            | 15   | –     | **Bedem**: mnogo više života               | **Trnov zid**: bode ko prođe uz njega        |
| **Velesovo blato**   | lepljiv pod, prelazi se        | 60   | 1,9   | **Duboka močvara**: veće i gušće           | **Kipuće blato**: i peče                     |
| **Moranin kamen**    | led, usporava metu             | 70   | 6     | **Mećava**: sve oko mete                   | **Ledeni zatvor**: kratko zaledi             |
| **Svetogorov kamen** | težina: usporava ceo krug      | 110  | 4,5   | **Crna jama**: prikuje sve za zemlju       | **Zemljina stega**: i +25% štete na njima    |
| **Šiljci**           | zamka na podu, prelazi se      | 60   | 1,6   | **Krvavo trnje**: i otrov                  | **Smola**: jako usporava                     |
| _Napad_              |                                |      |       |                                            |                                              |
| **Strelara**         | brza, jedna meta, i leteće     | 50   | 7     | **Sokolovo oko**: snajper, domet do 14     | **Krilolom**: tri mete, duplo protiv letećih |
| **Kamenomet**        | zona, samo zemlja              | 120  | 8     | **Stenolom**: veći krug i omama            | **Užarena stena**: zapali pogođene           |
| **Lubarda**          | top: spor i jak                | 150  | 8     | **Probojac**: duplo protiv bosova          | **Kartača**: rasprskavanje                   |
| _Magija_             |                                |      |       |                                            |                                              |
| **Perunov hrast**    | lančana munja                  | 110  | 6,5   | **Oluja**: mnogo skokova                   | **Gromovnik**: jedan jak grom, omama         |
| **Zmijsko gnezdo**   | otrov tokom vremena            | 80   | 6     | **Guja**: jak otrov, meta prima više štete | **Otrovna magla**: sve oko mete              |
| **Svarogova vatra**  | plamen u krugu                 | 90   | 6     | **Plameni krug**: veći krug i gorenje      | **Kovačnica**: jača susedne kule             |
| _Podrška_            |                                |      |       |                                            |                                              |
| **Barjak**           | aura: susedne kule jače        | 100  | 6     | **Ratni barjak**: i junaci udaraju jače    | **Dobošar**: kule i junaci brže napadaju     |
| **Vidarica**         | leči junake i Bunar            | 90   | 7     | **Živa voda**: jače leči Bunar             | **Vilinski štit**: štiti junake              |
| **Vilinsko kolo**    | prizivač saveznika             | 130  | 7     | **Vučji čopor**: više brzih vukova         | **Kameni stražar**: tvrd, privlači udarce    |
| **Rudnik želja**     | zlato timu, 2 po igraču        | 140  | –     | **Zlatna žila**: više zlata                | **Izvor želja**: iskustvo junacima           |
| **Junakov kip**      | bonus, 1 po igraču, od nivoa 6 | 250  | 7     | bez grana: bori se po **klasi** junaka     | raste sa štetom junaka                       |

Zid je jeftin da lavirint ne bi koštao punu kulu po polju. Kule za ubijanje vrede najviše na zavojima, jer im je tu u
dometu više puta nego pored pravog hodnika.

- Cena raste približno 1 → 1,4 → 2,6 → 4,4 → 7 puta osnovne. Prodaja vraća 70%, a prodaje samo graditelj.
- Svako sme da **unapredi i popravi bilo čiju** kulu.

## 4. Sinergija junaka i kula

| Veza               | Pravilo                                                                            |
| ------------------ | ---------------------------------------------------------------------------------- |
| **Blizina**        | živ junak do 8 polja od kule: kula je 25% jača (jednom, bez obzira na broj junaka) |
| **Omiljene vrste** | svaki junak ima dve: kule koje on sagradi su 15% jače i 10% jeftinije              |
| **Punjenje**       | magija junaka puni kule iste prirode do 12 polja: 6 s su 40% jače i odmah pucaju   |
| **Štit bosa**      | vidi odeljak 5                                                                     |

Punjenje radi po oznakama magija koje već postoje (`lightning`, `fire`, `nature`…), pa novi junak ne traži novo pravilo.

## 5. Bosovi i super-čudovišta

Na svakom 5. talasu dolazi bos, od težine 2 i super-čudovište. Imaju **dvostruki štit**:

- kule im nanose samo 40% štete ako ih nijedan junak nije udario u poslednje 4 s;
- junaci im nanose samo 60% štete ako ih nijedna kula nije udarila u poslednje 4 s.

Ko se bori i junakom i kulama, nanosi punu štetu. Bos bez junaka na sebi usput ruši kule, pa posle bosa sledi popravka.

## 6. Ekonomija i talasi

**Predlog: lično zlato, zajednička zarada.** Svaki igrač ima svoj novčanik (kao u Hero Siege-u, zbog predmeta), ali
ubistvo plaća ceo tim: ko ubije dobija 100%, ostali po 35%. Ko leči ili drži bosa ne zaostaje. Kule se ne dele na moje i
tvoje kod unapređenja i popravke.

| Igrača | Kula najviše | Zidova najviše | Ulaza od talasa 1 | od talasa 7 | od talasa 13 |
| ------ | ------------ | -------------- | ----------------- | ----------- | ------------ |
| 1      | 16           | 40             | 1                 | 1           | 2            |
| 4      | 34           | 88             | 3                 | 4           | 5            |
| 8      | 58           | 152            | 4                 | 6           | 8            |

Sam igrač dobija 60% više zlata, jer mu niko ne deli zaradu. Većem timu čudovišta postaju žilavija, ali tek kasnije.

20 talasa, cilj 20-30 minuta, težine 1-10 kao u Hero Siege-u. Želje se glasaju kao i tamo.

**Sledeći ulaz** (`nextGates` u `engine/sim/td.js`, `logic/sides.js`): ulazi koji se otvaraju u najbližem kasnijem
talasu, isto pravilo kao spawn.

- **Gornja traka velikog ekrana**: pred tim talasom stoji „Talas 3: otvara se SEVERNA kapija za 20 s“, sa
  odbrojavanjem. Više kapija se nabraja („SEVERNA i JUŽNA kapije“).
- **Mini-mapa**: sledeći ulaz je veći narandžast romb sa pulsirajućim prstenom; otvoreni su ljubičasti. Uz svaki
  ulaz je slovo strane (S, SI, I, ...) prema sredini mape.
- **Svet**: kapija koja se otvara sledeća ima narandžast prsten i svetlo. Dok je van kadra, na ivici ekrana je
  strelica sa slovom strane (ispod gornjih traka i iznad donjih panela).
- **Otvaranje**: bljesak na kapiji i rog kao za talas (događaj `gate`).
- **Telefon (A i B)**: iste oznake na mini-mapi; najava ispod mini-mape na jeziku telefona.
- **Hero Siege**: sve staze su otvorene od početka, pa nema „sledećeg“. Ulazi su na mini-mapi označeni slovom strane.
- Test: `test/td-gates.test.js`. Provera u browseru: `node tools/gate-check.cjs`.

## 7. Komande

| Radnja         | Telefon                                                | Računar                                        |
| -------------- | ------------------------------------------------------ | ---------------------------------------------- |
| otvori         | čekić: uska traka **gore**, palice ostaju slobodne     | `H`, `G` ili ikona G u koloni akcija (levo)    |
| izaberi vrstu  | kategorija (Lavirint, Napad, Magija, Podrška), pa kula | `7` `8` `9` `0` kategorija, `1`-`6` kula       |
| sagradi        | „Gradi“: ispred junaka                                 | klik: na mestu kursora; zidovi se ređaju redom |
| prikaži put    | dugme „Put“ u traci                                    | `Q`, i kad je traka zatvorena                  |
| kula u blizini | popravi, unapredi ili izaberi granu, prodaj            | isto, u traci                                  |
| izabrana kula  | tap na kulu ili zid: panel uz desni palac              | klik na kulu: panel uz nju; `X`/`Delete`, `U`  |

Krug na tlu je domet: zeleno može, žuto zatvara put, crveno ne može. Dok je traka zatvorena, `1`-`4` su magije.

**Panel kule** (`engine/ui/td-sel.js`, komanda `tdSel`): dok traka gradnje nije otvorena, klik ili tap na izgrađenu
kulu ili zid otvara mali panel. Pokazuje ime, nivo, život, snagu i šta donosi sledeći nivo (šteta, domet, život), a na
tlu zlatni okvir i krug dometa.

- **Prodaj +iznos** (70% uloženog): jedan klik. Kula nivoa 4+ traži drugi klik u 2,5 s („Potvrdi: prodaj“); zid
  nikad.
- **Unapredi ● cena**. Na prelazu na granu umesto njega stoje dve grane sa imenom, cenom i opisom. Bez zlata ili na
  najvišem nivou dugme je ugašeno i kaže zašto.
- **Popravi ● cena** kad je kula oštećena.
- Zatvara se klikom na prazno tlo, sa ✕ ili `Esc`. Na računaru `X` ili `Delete` prodaje, a `U` unapređuje.
- Gledati se može bilo koja kula. Domaćin za prodaju i unapređenje proverava domet (4,5 polja od junaka), zlato i
  vlasništvo (prodaje samo graditelj), i panel to unapred piše: „Priđi bliže“, „Nema zlata“, „Prodaje je samo
  graditelj“.
- Na telefonu panel stoji levo od torbe i magija, ispod gornje trake: ne seže u donju polovinu gde su palci, a dugmad
  zuma su na drugoj strani. Uspravno je preko cele širine ispod trake. U prikazu A (kontroler) nema sveta za tap, pa tu
  i dalje važi „kula u blizini“ u traci gradnje.
- Provera: `test/td-select.test.js` (izbor, prodaja 70%, unapređenje i grane, razlozi, domet i vlasništvo, poruke,
  determinizam, natpisi) i `node tools/td-sel-check.cjs` (pravi klik mišem na 1920x891, `U`, `X`, grana mišem, `Esc`).

## 7.1 Sledeće (traženo, NIJE urađeno)

Redosled koji je korisnik zadao. Ništa od ovoga još nije u kodu. Sve komande proverava domaćin (domet, zlato,
vlasništvo), a rezultat mora biti isti za isto seme.

1. **Meni za gradnju i rušenje**
   - Izabrana kula ostaje aktivna dok se ne otkaže (serijska gradnja); klik/tap postavlja.
   - Prevlačenje po tlu postavlja **liniju zidova**, uz pregled cele linije sa ukupnom cenom i novom dužinom puta.
   - Dugmad za 5 poslednjih kula; tasteri `1`-`9` i `Q`/`E` za prethodnu/sledeću. Prikaz puta tada mora na drugi
     taster, jer je sada na `Q`.
   - **Režim „Ruši“** (dugme i taster `X`): tap prodaje (70%). Prevlačenje ruši sve ispod, uz crvenu senku i ukupan
     povraćaj pre potvrde.
   - **„Vrati“** (undo) za poslednju gradnju ili rušenje u prvih par sekundi, sa odbrojavanjem.
   - Telefon: veliki ciljevi, meni uz desni palac iznad magija, ne prekriva palice, radi u A i B.
   - Potvrda samo za skupe radnje: kula nivoa 4+ traži kratko dvostruko potvrđivanje, zid nikad.
   - Otvoreno pitanje: domet od 3,5 polja ograničava liniju na 3-4 zida. Predlog je da početak bude u dometu, a linija
     ima do 8 delova u krugu dvostrukog dometa. To odlučuje korisnik.
2. **Panel zgrade na običan klik/tap** (kad gradnja nije aktivna). **Urađeno osnovno** (odeljak 7, „Panel kule“):
   prodaja, unapređenje i grane, popravka, potvrda za nivo 4+, `X`/`Delete`/`U`/`Esc`. Fali: dugme Info, desni klik
   kao brza prodaja i „Vrati“ (undo); to ide uz meni iz tačke 1.: mali panel iznad kule ili zida sa imenom, nivoom,
   životom i krugom dometa.
   - Velika dugmad: **Prodaj** (sa iznosom), **Unapredi** (cena i šta daje; na nivou 3 izbor grane A/B), Popravi i
     Info kad treba.
   - Zatvara se tapom van njega ili `Esc`.
   - **Prodaja je najlakša radnja**: jedan dodir bez potvrde, osim kule nivoa 4+. Na računaru još `Delete` ili `X` za
     izabranu kulu ili kulu pod kursorom, i desni klik kao brza prodaja. Na telefonu je dugme uz desni palac.
   - Testovi za sve tri putanje prodaje, liniju, masovno rušenje, povraćaj, undo, determinizam i mrežne poruke.
3. **Nosači**: zid i bedem (`mount: true`) nose kulu.
   - Kula 2×2 sme na nosače samo ako ih potpuno pokriva; plaća se samo kula.
   - Kula na nosaču dobija bonus visine (npr. +15% dometa).
   - Nosač je i dalje prepreka; čudovišta napadaju nosač, a kad padne, kula se ruši ili gubi deo života.
   - Prodaja kule ostavlja zidove. Prodaja zida ispod kule traži potvrdu i prodaje oba.
   - Pregled pokazuje „na nosaču“ i bonus; panel kule ima „Prodaj samo kulu“.
   - Jedna ili dve posebne kule nosača (npr. bedem „Svetogorov kamen“) sa više slotova.
   - Botovi postavljaju strelce iza bedema. Testovi: postavljanje, delimično pokrivanje se odbija, bonus, pad nosača,
     prodaja, put ostaje blokiran.

## 8. Razmotreno, a nije urađeno

Ovo su izbori koji bi možda bili bolji, ali menjaju zahtev. Traže odluku korisnika.

1. **Fiksna postolja umesto slobodne mreže.** Lakša za telefon i za balans, ali manje slobode. Ostala je slobodna mreža.
2. **Zajednička kasa.** Jednostavnija za dogovor, ali jedan igrač može da potroši sve. Ostalo je lično zlato.
3. **Manje vrsta.** Brži izbor na telefonu. Sada ih je 15 i kip, jer su dodati zid, blato i Svetogorov kamen.
4. **Povlačenje zida u liniji** (prst ili miš povuče ceo red). Lavirint bi se gradio mnogo brže nego polje po polje.

## 9. Balans (mereno botovima)

Po tri cele partije (seme 3, 7, 11) za svako polje: broj pobeda i trajanje pobede, ili talas na kom je tim pao.

| Težina | 1 igrač                  | 4 igrača               | 8 igrača       |
| ------ | ------------------------ | ---------------------- | -------------- |
| 1      | 3/3, 20-21 min           | 3/3, 22-23 min         | 3/3, 24-26 min |
| 3      | 3/3, 22-24 min           | 3/3, 25-28 min         | 3/3, 27-28 min |
| 5      | 2/3, 24-25 min; talas 19 | 3/3, 26-28 min         | 3/3, 29-30 min |
| 7      | 0/3; talas 11-16         | 1/3, 28 min; talas 7-9 | 0/3; talas 7   |
| 8      | 0/3; talas 11-13         | 0/3; talas 8-9         | 0/3; talas 6-7 |
| 9      | 0/3; talas 11-13         | 0/3; talas 7           | 0/3; talas 7   |
| 10     | 0/3; talas 8-9           | 0/3; talas 6-7         | 0/3; talas 5-7 |

- **Lavirint botova:** put na prilazima produže sa oko 90 na 115-136 polja. Grade i obnavljaju zidove sami.
- **Udeo štete junaka:** 28-64% sam, 27-92% u četvoro, 39-74% u osmoro; ostatak su kule.
- **Brzina:** najviše 330 čudovišta odjednom, korak simulacije u proseku oko 0,3 ms.

**Šta brojke ne govore:** botovi koriste samo prilaze ulaza, a ne i prstene, i ne dogovaraju se. Dobar ljudski lavirint
može da bude mnogo duži, pa su težine 7-10 ostavljene teške. To treba proveriti igranjem.

## 10. Ekonomija i napredovanje (PREDLOG, čeka potvrdu kroz probu)

Ništa iz ovog odeljka još nije u kodu. Predlog se oslanja na ono što već postoji: kule u `content/td/kule.js` sa
cenom po nivou i granama, četiri knjige junaka u `content/items/knjiga-*.js` (trajne, svaka sledeća 10% skuplja,
bez gornje granice) i prodavnice-kule (`content/shops/`). Gde treba odluka korisnika, piše **Odluka**.

### 10.1 Cene po kuli

Svaka kula već ima svoje cene po nivou i grani. Novo je da se to vidi i da skupe kule budu namerno skupe.

- U podacima kule dodaju se `refund` (podrazumevano 0,7 iz `td.build.refund`) i `maxLevel` (podrazumevano 5), pa se
  oba mogu menjati po kuli. Panel kule (odeljak 7) već pokazuje cenu, povraćaj i najviši nivo.
- Skupe kule: top (`lubarda`), snajper (nova, ista čudovišta i modeli), prizivač, Rudnik želja i kule-bedemi. Prva
  cena im je 2-3× veća od Strelare (50), a nivoi 4-5 do oko 1.500 zlata.
- Pravilo isplativosti: šteta (ili zlato, za Rudnik) po uloženom zlatu skupe kule na nivou 5 bar je jednaka
  Strelari na nivou 5. Prednost joj je u dometu, zahvatu ili posebnom efektu, ne u boljem odnosu cene i štete. To
  proverava test (tabela „zlato -> šteta po sekundi“ za sve kule).

### 10.2 Uslovi za gradnju

Uz `heroLevel` (već postoji: „Junak mora biti nivo {n}“) kula dobija `needs`:

| Uslov                      | Primer                          | Razlog u traci gradnje (sa katancem) |
| -------------------------- | ------------------------------- | ------------------------------------ |
| `level: n`                 | snajper od nivoa 8              | „Nivo 8“                             |
| `book: id`                 | top traži Knjigu o topovima     | „Traži: Knjiga o topovima“           |
| `talent: id`               | prizivač traži Znanje o kulama  | „Traži talenat: Znanje o kulama“     |
| `books: { id, n }` (nivoi) | nivoi 4-5 traže Knjigu majstora | „Nivo 4+ traži Knjigu majstora“      |

Zaključana kula se vidi u traci gradnje, sivo, sa katancem i razlogom. Domaćin isto proverava pri gradnji i
unapređenju (razlog `locked`), da telefon ne može da zaobiđe uslov.

### 10.3 Knjige za kule

Nova vrsta predmeta `kind: 'tdBook'` u `content/items/`. Kupuje se u prodavnicama za zlato, a svaka se kupuje
jednom.

- **Otključava vrstu**: Knjiga o munji (Perunov hrast i munje), Knjiga o topovima (Lubarda, top), Knjiga prizivača.
- **Otključava nivoe**: Knjiga majstora (nivoi 4-5 za sve kule).
- **Trajan bonus za jednu vrstu**: npr. Strelčeva knjiga (Strelara −15% cene, +10% štete), Zidarska knjiga (zid +30%
  života), Knjiga dometa (+10% dometa za jednu kategoriju).
- Cena: otključavanje 250-400, bonus 200-300, Knjiga majstora 600.
- **Odluka** (predlog: lično): knjiga važi samo za junaka koji ju je kupio, a zlato je i dalje zajedničko kroz
  podelu nagrada (odeljak 6). Tako svaki igrač ima svoju ulogu. Druga mogućnost je timska knjiga koja važi za sve,
  sa 1,5× većom cenom.

### 10.4 Prah (potrošni predmet)

`kind: 'dust'`, ide u torbu (Z X C V B N), najviše 5 u jednom polju. Primenjuje se na kulu u dometu gradnje: tasterom
predmeta dok je kula izabrana, dugmetom „Primeni prah“ u panelu kule, ili, bez izabrane, na najbližu kulu.

| Prah         | Dejstvo na kulu                        | Traje | Hlađenje |
| ------------ | -------------------------------------- | ----- | -------- |
| Prah brzine  | +30% brzine napada                     | 20 s  | 10 s     |
| Vatreni prah | +25% štete i paljenje mete             | 20 s  | 10 s     |
| Ledeni prah  | pogodak usporava 20% (u limitu od 75%) | 20 s  | 10 s     |
| Prah leka    | popravlja 40% života odmah             | —     | 15 s     |

- Isti prah na istoj kuli **ne sabira** jačinu, već produžava trajanje do najviše 40 s. Različiti prahovi rade
  zajedno.
- Hlađenje je po junaku i po vrsti praha.
- Cena 40-80, da bude odluka „prah ili nov zid“.

### 10.5 Knjige junaka (kao „tomes“ iz X Hero Siege-a)

Već postoje četiri knjige: snaga (+15 štete), vitalnost (+120 života, +0,5 obnavljanja), mudrost (+8% jačine
magija) i brzina (+6% brzine napada, +5% kretanja). Svaka je 10% skuplja od prethodne i nema granicu. Predlog:

- Preimenovati ih po atributu i dodati dve:
  - **Snaga**: život i otpor.
  - **Spretnost**: brzina napada i kretanja.
  - **Inteligencija**: jačina magija i −2% hlađenja.
  - **Život**: HP i obnavljanje.
  - **Šteta**: DMG.
  - **Zaštita**: oklop.
- Rast cene 10% po kupovini (u rasponu 8-12% koji je tražen), sa **gornjom granicom 30 kupovina po knjizi**. Posle
  toga knjiga u prodavnici piše „Najviše“.
- Važi u oba moda (prodavnice su iste). U TD-u se u istoj prodavnici prodaju i knjige za kule (10.3).
- Talenti moraju ostati jači: test meri da 30 knjiga jedne vrste (oko 33.000 zlata) ne daju više od pune grane
  talenata za tu stvar.

### 10.6 UI

- Traka gradnje: katanac i razlog na zaključanoj kuli (10.2).
- Torba: knjige i prah sa ikonom, retkošću i opisom.
- Panel kule: dugme „Primeni prah“ (izbor praha iz torbe) i aktivni prahovi sa preostalim vremenom.

### 10.7 Balans i testovi

- Botovi kupuju knjigu kad imaju višak zlata posle gradnje, prah koriste na kuli koja je meta ili na najjačoj kuli u
  bici.
- Testovi:
  - uslovi i razlog `locked` (sim i domaćin);
  - otključavanje knjigom (lično, ne važi za druge);
  - prah: trajanje, ne sabira jačinu nego produžava, hlađenje, najviše 40 s;
  - gornja granica i rast cene knjiga junaka;
  - determinizam;
  - mrežne poruke (prah na kulu).
- Balans posle toga ponovo botovima, težine 1-10.

## 11. Više mapa po modu (PREDLOG)

Mape su već podaci (`content/maps/`, generatori u `content/maps/gen/`, editor `/dev/map-editor.html`). Mod danas ima
jednu mapu (`map:` u `content/modes/*.js`). Predlog:

- Mod dobija `maps: [id, ...]` (prva je podrazumevana). U lobiju se pored težine bira mapa: ime, kratak opis i
  minijatura (mini-mapa iz istih podataka, kao na ekranu igre). Izbor se pamti (`localStorage 'tda.map.<mod>'`).
- **Hero Siege**: `dolina-osam` (8 staza, kao X Hero Siege) ostaje.
- **Odbrana kulama**:
  - `td-centar` se uvećava za oko 35%, sa 176×176 na oko 204×204 polja. Prilazi su duži, a prsten širi.
  - Treća mapa, `td-mostovi`, manja i brža (oko 128×128): reka preko sredine i 3-4 mosta. Zid na mostu ga zatvara,
    pa se lavirint pravi oko mostova.
- Sve mape koriste ista čudovišta i bosove iz `content/` (nema novih), a talasi zavise od moda, ne od mape.
- Testovi:
  - svaka mapa prolazi validaciju i odgovara svom generatoru;
  - sa svakog ulaza se stiže do Bunara;
  - botovi mogu i da dobiju i da izgube: Hero Siege za 20-30 minuta, TD kraće (15-25 minuta).
- **Odluka**: veličina `td-centar` (35% je sredina traženih 30-40%) i da li treća mapa ide odmah ili posle probe
  prve dve.
