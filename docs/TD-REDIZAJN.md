# TD redizajn: heroj i kule (eksperiment)

Grana `exp/td-heroj-i-kule`. Ovaj prvi deo je napisan tako da može da se prenese u opis PR-a.

## Cilj

U modu „Odbrana kulama“ igrač **igra kao heroj**, isto kao u Hero Siege-u: kreće se, napada, baca 4 magije, skuplja
iskustvo, nivoe, talente i predmete. Kule su **dodatno oružje** koje tim gradi i unapređuje. Lavirint više nije poenta.

## Šta je novo

- **Jedna zajednička mapa, `td-centar`.** Bunar i početak svih junaka su u sredini. Čudovišta dolaze spolja sa najviše 8
  ulaza, rutama koje se dvaput račvaju i spajaju i sve vode ka centru. Nema zona ni boja po igraču.
- **13 vrsta kula**: 12 zajedničkih i jedan „Junakov kip“. Svaka ima 5 nivoa, a na 3. nivou bira se jedna od dve grane.
- **Junak i kule rade zajedno**: kula blizu junaka je jača, svaki junak ima dve omiljene vrste, a njegove magije
  pune kule iste prirode (Perunova munja puni Perunov hrast).
- **Bos i super-čudovište imaju štit** koji slabi samo kad ih udaraju **i** junak **i** kula. Oni i ruše kule.
- **Popravka, unapređenje i zajedničko ograničenje** broja kula. Lično zlato, ali svako ubistvo plaća ceo tim.
- **Brza gradnja**: na telefonu traka sa kategorijama, na računaru H i brojevi, sa vidljivim dometom i cenom.

## Kako se proverava

- Testovi: `test/td-mode.test.js`, `test/td-towers.test.js`, `test/map-td-centar.test.js`, `test/td-phone.test.js`,
  `test/sim-td-bot.test.js`; sve zajedno `make check`.
- Balans botovima: `node tools/bot-balance.mjs --mode=td --levels=1,5,10 --players=1,4,8` (rezultati su na dnu).
- U browseru, bez servera: `node tools/td-check.cjs` i `node tools/phone-shots.cjs --only=phone-td` (slike u `docs/img/`).
- Rukom: `make dev`, na `/siege/` izaberi „Odbrana kulama“. Pogled na mapu: `/dev/map-editor.html?map=td-centar`.
- Hero Siege: sadržaj i pravila nisu menjani. Zajednički engine ima male dodatke koji rade samo u TD modu (odeljak 8.2 u
  `ENGINE.md`); njegovi testovi balansa prolaze bez izmene. Deploy fajlovi nisu menjani.

---

## 1. Mapa `td-centar`

```
            ulaz 1                     8 ulaza na rubu (portali)
              │
   ┌───●──────┴──────●───┐            spoljni prsten: račvanje levo/desno
   │   │             │   │            8 prolaza ka unutra, deli ih po dva susedna ulaza
   │   └──●───┬───●──┘   │            unutrašnji prsten: drugo račvanje i spajanje
   │      │ KAMENI │     │
 ──●──────●  KRUG  ●─────●── ulaz 3   kameni krug (r 15): Bunar, junaci, prodavnice; tu se ne gradi
   │      │ BUNAR  │     │
```

- 176×176 polja, ruta je oko 120 polja. Sa svakog ulaza ima 4 putanje; čudovišta se dele ravnomerno.
- **Gradnja:** bilo gde do 6 polja od puta, osim na samom putu (2 polja od sredine) i u kamenom krugu. Pošto je put
  zabranjen, kula ga ne može zatvoriti; stara provera „put do Bunara ostaje otvoren“ ostaje kao osigurač.
- **Ulazi se otvaraju postepeno:** broj zavisi od igrača i talasa (tabela u odeljku 6). Novi ulaz se najavi pre talasa.
- **Stara mapa `td-hodnici`** sa zonama po igraču ostaje u repou i radi ako je mod izabere (`map: 'td-hodnici'`), ali je
  isključena.

## 2. Kule

Brojke su nivo 1 → nivo 5. „Šteta“ je po udaru. Tačne vrednosti su podaci u `public/content/td/kule.js`.

| Kula                | Uloga                        | Cena | Domet | Grana A (od nivoa 3)                                                  | Grana B (od nivoa 3)                          |
| ------------------- | ---------------------------- | ---- | ----- | --------------------------------------------------------------------- | --------------------------------------------- |
| **Strelara**        | brza, jedna meta, i leteće   | 50   | 7     | **Sokolovo oko**: snajper, domet do 14                                | **Krilolom**: tri mete, duplo protiv letećih  |
| **Kamenomet**       | zona, samo zemlja            | 120  | 8     | **Stenolom**: veći krug i omama                                       | **Užarena stena**: zapali pogođene            |
| **Moranin kamen**   | led, usporava                | 70   | 6     | **Mećava**: usporava sve oko mete                                     | **Ledeni zatvor**: kratko zaledi metu         |
| **Perunov hrast**   | lančana munja                | 110  | 6,5   | **Oluja**: mnogo skokova                                              | **Gromovnik**: jedan jak grom, omama          |
| **Zmijsko gnezdo**  | otrov tokom vremena          | 80   | 6     | **Guja**: jak otrov, meta prima više štete                            | **Otrovna magla**: truje sve oko mete         |
| **Svarogova vatra** | plamen u malom krugu         | 90   | 6     | **Plameni krug**: veći krug i gorenje                                 | **Kovačnica**: slabija, ali jača susedne kule |
| **Lubarda**         | top: spor i jak, probija bos | 150  | 8     | **Probojac**: duplo protiv bosova                                     | **Kartača**: rasprskavanje                    |
| **Barjak**          | aura: susedne kule jače      | 100  | 6     | **Ratni barjak**: i junaci udaraju jače                               | **Dobošar**: kule i junaci brže napadaju      |
| **Vidarica**        | leči junake i Bunar          | 90   | 7     | **Živa voda**: jače leči Bunar                                        | **Vilinski štit**: štiti junake               |
| **Vilinsko kolo**   | prizivač saveznika           | 130  | 7     | **Vučji čopor**: više brzih vukova                                    | **Kameni stražar**: jedan tvrd, privlači udar |
| **Šiljci**          | zamka, jedina **na putu**    | 60   | 1,6   | **Krvavo trnje**: i otrov                                             | **Smola**: jako usporava                      |
| **Rudnik želja**    | ekonomija, zlato timu        | 140  | –     | **Zlatna žila**: više zlata                                           | **Izvor želja**: iskustvo junacima            |
| **Junakov kip**     | bonus, 1 po igraču, nivo 6+  | 250  | 7     | bez grana; udar zavisi od **klase** junaka i raste sa njegovom štetom |                                               |

Snajper i protivvazdušna kula iz predloga nisu posebne vrste nego **grane Strelare**. Tako je spisak ostao na 12, a
nijedna uloga iz predloga nije izgubljena.

**Junakov kip** je jedan tip sa šest ponašanja, po klasi: tenk omamljuje u krugu, borac udara u krugu, strelac gađa
daleko, čarobnjak baca munju, lukavac truje, podrška leči. Nema 20 posebnih kula.

## 3. Unapređenje, popravka, prodaja

- 5 nivoa; cena raste približno 1 → 1,4 → 2,6 → 4,4 → 7 puta osnovne. Na nivou 3 igrač bira granu i izbor je trajan.
- Prodaja vraća 70% uloženog. Prodaje graditelj; kulu igrača koji je otišao može svako.
- Svako sme da **unapredi i popravi bilo čiju** kulu.
- Kule imaju život. Ruše ih samo **bosovi, super-čudovišta i elitna čudovišta**, i to samo kad ih ne drži junak.
  Srušena kula ne radi dok se ne popravi. Popravka košta do 35% uloženog, srazmerno šteti.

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

Ko se bori i junakom i kulama, nanosi punu štetu. Bos bez junaka na sebi usput ruši kule.

## 6. Ekonomija i talasi

**Predlog: lično zlato, zajednička zarada.** Svaki igrač ima svoj novčanik (kao u Hero Siege-u, zbog predmeta), ali
ubistvo plaća ceo tim: ko ubije dobija 100%, ostali po 35%. Ko leči ili drži bosa ne zaostaje. Kule se ne dele na moje i
tvoje kod unapređenja i popravke.

| Igrača | Kula najviše | Ulaza od talasa 1 | od talasa 7 | od talasa 13 |
| ------ | ------------ | ----------------- | ----------- | ------------ |
| 1      | 16           | 1                 | 1           | 2            |
| 4      | 34           | 3                 | 4           | 5            |
| 8      | 58           | 5                 | 7           | 8            |

Sam igrač dobija 45% više zlata, jer mu niko ne deli zaradu. Većem timu čudovišta postaju žilavija, ali tek kasnije u
partiji, da početak ne bude teži.

20 talasa, cilj 20-30 minuta, težine 1-10 kao u Hero Siege-u. Želje se glasaju kao i tamo.

## 7. Komande

| Radnja         | Telefon                                               | Računar                                                     |
| -------------- | ----------------------------------------------------- | ----------------------------------------------------------- |
| otvori         | čekić: uska traka **gore**, palice ostaju slobodne    | `H` (ili `G`)                                               |
| izaberi vrstu  | kategorija (Napad, Magija, Podrška, Posebno), pa kula | `1`-`9`, `0`, `-`, `=`, za kip `K`; dok je gradnja otvorena |
| sagradi        | „Gradi“: ispred junaka                                | klik: na mestu kursora                                      |
| kula u blizini | unapredi (ili dve grane), popravi, prodaj             | isto, u panelu                                              |

Krug na tlu pokazuje domet; zeleno znači da može, crveno da ne može i zašto. Dok je gradnja zatvorena, `1`-`4` su
magije kao i uvek.

## 8. Razmotreno, a nije urađeno

Ovo su izbori koji bi možda bili bolji, ali menjaju zahtev. Traže odluku korisnika.

1. **Fiksna postolja umesto slobodne mreže.** Lakša za telefon i za balans, ali manje slobode. Ostala je slobodna mreža.
2. **Zajednička kasa.** Jednostavnija za dogovor, ali jedan igrač može da potroši sve. Ostalo je lično zlato.
3. **Jedna kula po ulozi i duplo manje vrsta.** Brži izbor na telefonu. Ostalo je 12, kako je traženo.

## 9. Balans (mereno botovima)

Po tri cele partije (seme 3, 7, 11) za svako polje: broj pobeda i trajanje pobede, ili talas na kom je tim pao.

| Težina | 1 igrač                  | 4 igrača                | 8 igrača                 |
| ------ | ------------------------ | ----------------------- | ------------------------ |
| 1      | 3/3, 22 min              | 3/3, 22-23 min          | 3/3, 21-22 min           |
| 3      | 1/3, 23 min; talas 13-19 | 3/3, 23-24 min          | 3/3, 23 min              |
| 5      | 0/3; talas 13-17         | 3/3, 24-25 min          | 3/3, 24-25 min           |
| 7      | 0/3; talas 13            | 2/3, 25 min; talas 18   | 3/3, 25-26 min           |
| 8      | 0/3; talas 9-13          | 2/3, 26 min; talas 17   | 2/3, 25-26 min; talas 11 |
| 9      | 0/3; talas 9-11          | 1/3, 25 min; talas 8-17 | 0/3; talas 6             |
| 10     | 0/3; talas 6-10          | 0/3; talas 5-7          | 0/3; talas 5-6           |

- **Udeo štete junaka:** 35-61% sam, 42-70% u četvoro, 40-77% u osmoro; ostatak su kule.
- **Brzina:** najviše 386 čudovišta odjednom, korak simulacije u proseku ispod 0,3 ms.
- **Pre redizajna:** jedna partija botova po polju, težina 1 oko 14 minuta, težina 10 izgubljena na talasu 5-10.

**Šta brojke ne govore:** botovi grade i popravljaju brže od ljudi, ali se ne dogovaraju. Prava težina za ljude se mora
proveriti igranjem, naročito sam igrač od težine 3 i početak težina 9 i 10.
