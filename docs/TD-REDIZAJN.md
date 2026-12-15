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

## 7. Komande

| Radnja         | Telefon                                                | Računar                                        |
| -------------- | ------------------------------------------------------ | ---------------------------------------------- |
| otvori         | čekić: uska traka **gore**, palice ostaju slobodne     | `H` ili `G`                                    |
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
