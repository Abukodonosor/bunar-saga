# Proba nove verzije (kontrolna lista)

```sh
git switch test/nova-verzija && make start      # igra: http://localhost:5577 (ako treba prvo: npm ci)
```

Veliki ekran: `http://localhost:5577/siege/`. Telefon: QR kod ili adresa sa ekrana lobija (ista mreža). Bez
telefona, ekran telefona se vidi na `http://localhost:5577/dev/pad.html` (stanja: `?s=play&view=B`, `?s=vote`,
`?s=tdKula`, ...).

Uz svaku stavku upiši **radi / ne radi** i kratku belešku. Stavke označene sa _(još nije u verziji)_ dolaze sa
sledećim spajanjima; ova lista se dopunjuje.

## Lobi

| Stavka             | Šta treba da se desi                                | Kako brzo        | Radi / ne radi |
| ------------------ | --------------------------------------------------- | ---------------- | -------------- |
| Naslovna i nadimak | Pozadina, logo, junaci; nadimak se ne popunjava sam | otvori `/siege/` |                |
| Soba i telefoni    | Telefon uđe preko QR koda i bira junaka             | lobi             |                |
| Izbor moda         | „Opsada“ ili „Odbrana kulama“                       | lobi, pa „Igraj“ |                |

## Hero Siege (`dolina-osam`)

| Stavka                               | Šta treba da se desi                                                                                                                                                                                                | Kako brzo                                                                                                                                         | Radi / ne radi |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| Glasanje za želju                    | Panel sa tri želje; na telefonu junak ostaje vidljiv ispod panela                                                                                                                                                   | igra sama nudi                                                                                                                                    |                |
| Izgled mape, sela, predstraže, staze | Bogatija okolina po oblastima (močvara, planina sa vodopadom, reka sa mostovima, šuma, brda, zgarište), staze krivudaju i račvaju se, spajaju se tek pred jednom od 4 kapije                                        | „Igraj“ (Opsada), pa Slobodna kamera (WASD) uz stazu; cela mapa bez partije: `/dev/map-editor.html?map=dolina-osam&shot=1&cx=116&cz=190&view=250` |                |
| Predstraže i sela pod napadom        | Čudovišta ruše predstražu uz svoju stazu („Predstraža … pada“), kuće sela gore pa ostaje pepeo („Selo … gori“), mini-mapa: plavi kvadrat / crven, kućica zelena / narandžasta / siva                                | sam igrač: prva predstraža na 3. stazi padne za ~2 min (Auto play ili samo čekaj); u konzoli: `__siege.advance(120)`                              |                |
| Podizanje i efekat sela              | Uz srušenu zgradu (posle vatre) dugme „Podigni ponovo ● cena“ (telefon: čekić, računar: G); živo selo daje zlato na početku talasa, spaljeno ne oduzima ništa; srušeno se samo podigne posle 3 talasa za zlato tima | priđi ruševini na 3. stazi (teleport „staza 3“), ili `__siege.advance(300)` pa gledaj zlato i poruke                                              |                |
| Bosovi Baba Roga i Baš Čelik         | Četiri faze i čake: kotlovi (neranjiva dok kuvaju), raširite se, plave/crvene kugle, svetli krugovi, lanac; „POMERI SE!“ pred jak udarac; prvi smrtonosan udarac junak preživi                                      | `/siege/?boss=babaroga` ili `?boss=bascelik` (arena za 3 s, junak nivo 25)                                                                        |                |

## Odbrana kulama (`td-centar`)

| Stavka                                        | Šta treba da se desi                                                                          | Kako brzo                    | Radi / ne radi |
| --------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------- | -------------- |
| Gradnja svuda                                 | Gradi se bilo gde na tlu; crveno polje kaže razlog (predaleko, Bunar, voda, zauzeto, zlato)   | `G`, broj kule, klik         |                |
| Krugovi                                       | Plavi krug dometa oko junaka, crveni krug oko Bunara dok je gradnja otvorena                  | `G`                          |                |
| Lavirint                                      | Linija puta (`Q`) se produži zidovima; zatvoren put: crvena linija i čudovišta ruše kulu      | zidovi preko staze           |                |
| Kontrolne tačke                               | Kameni stubovi koji zasvetle kad talas prođe; čudovišta ne zaobilaze lavirint drugim prstenom | prvi talas                   |                |
| Lutalice                                      | U gužvi pred lavirintom deo čudovišta izlazi na bok (žuta oznaka, poruka)                     | gust lavirint sa usporenjima |                |
| Panel kule                                    | Klik na kulu: Prodaj +iznos, Unapredi (grane na nivou 2→3), Popravi; `X`, `U`, `Esc`          | klik na kulu                 |                |
| Kolona akcija                                 | Levo male ikone T G E F R; G otvara traku; strelica skuplja i pamti                           | igraj na računaru            |                |
| Sledeća kapija                                | Traka „Talas N: otvara se … kapija za X s“, narandžast romb na mini-mapi, strelica na ivici   | početak partije              |                |
| Legenda komandi _(još nije u verziji)_        | Tasteri u okvirima, grupe, „?“                                                                |                              |                |
| Izgled kula po nivoima _(još nije u verziji)_ | Kula se menja sa nivoom i granom                                                              |                              |                |

## Telefon

| Stavka             | Šta treba da se desi                                                         | Kako brzo                | Radi / ne radi |
| ------------------ | ---------------------------------------------------------------------------- | ------------------------ | -------------- |
| Zum                | Šire od ranijeg; „−“ do 2,2×, „+“ malo bliže; dva prsta van palica; pamti se | prikaz B (kocka gore)    |                |
| Kamera             | Junak uvek u kadru: u ćoškovima, uz ivice, u areni                           | hodaj do ivice / u arenu |                |
| Panel kule (TD)    | Tap na kulu: panel levo od torbe, ne dira palice ni zum                      | prikaz B, TD             |                |
| Čekić (TD)         | Broj kula i tačka kad ima zlata                                              | gornji red               |                |
| Najava kapije (TD) | Tekst ispod mini-mape na jeziku telefona                                     | početak TD partije       |                |

## Kasnije u ovoj verziji

| Stavka                                    | Šta treba da se desi                                                                                                                             | Kako brzo                                                                                                                                                                                              | Radi / ne radi |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| Parry, izmicanje, kombo                   | Isključeno: nema dugmeta ni brojača. Uključeno: dugme uz desni palac (crveno kad pada udarac), prozor ~0,36 s, brojač na kartici, završni udarac | lobi → Podešavanja → „Parry i kombo (eksperimentalno)“ **da**; pa super-creep (oklopni div, svaki 4. talas) ili boss: kad se pojavi krug na tlu, pritisni dugme (`Space`); pun brojač: dugme „Završni“ |                |
| Editor i nove mape _(još nije u verziji)_ | `/editor`, nove TD i Hero Siege mape u lobiju                                                                                                    |                                                                                                                                                                                                        |                |
