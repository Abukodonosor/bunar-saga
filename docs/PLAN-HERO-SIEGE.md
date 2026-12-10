# Hero Siege — plan (grana `hero-siege`)

Status: nacrt v1 (2026-12-10). Igra više nije tower defense nego kooperativni **hero siege**: žanr i mehanike
(heroji, horde, nivoi, magije, prodavnica) su opšti; imena, likovi, grafika i zvuk su naši. Grana `main` ostaje
tower defense verzija.

## 1. Suština i šta znači „gotovo" (prva igriva verzija)

- Svaki igrač vodi svog **heroja** telefonom: virtuelni džojstik + 4 dugmeta (3 magije i ultimate) + napitak.
- Heroj **sam napada** najbliže neprijatelje u dometu; kad igrač ne pomera džojstik, heroj sam prilazi bliskom
  neprijatelju.
- **XP i nivoi** (do 20): jače statistike i magije. **Zlato** od ubistava; **mala prodavnica** pored bunara.
- Tim brani **Bunar dobrih želja** od horde koja nadire **po 4 staze iz uglova** mape. Talasi stalno izlaze iz
  4 **spawnera** (uglovi) i jačaju s vremenom; na svaki 4. talas staza dobija **super-creepa**.
- Pobeda: finalni boss je mrtav (pojavljuje se kad padnu svi spawneri). Poraz: čistoća bunara padne na 0.

### 1.1 Tok partije (luk snage)

1. **Rana faza (farmanje):** igrači se razdvoje po stazama i čiste talase; zlato i XP idu brzo.
2. **Rast:** zlato ide na predmete i na **trajno dizanje statova** (knjige: Snaga, Vitalnost, Mudrost, Brzina) bez
   gornje granice; cena raste blago, pa heroji postaju apsurdno jaki, a magije i kontrola gomile brišu cele horde.
3. **Faza napada:** spawneri su zgrade sa mnogo života; tim kreće u napad i ruši ih. Na pola života spawner
   priziva **čuvara-bosa** (Kraljica, Panj, Gromoorao, Oklopni div). Srušen spawner gasi svoju stazu i daje nagradu
   celom timu.
4. **Specijalni događaji** (na oko 2 min, seed RNG): Zlatna kiša (duplo zlato), Roj (dodatni talas brzaca sa svih
   strana), Blago (bežeći sanduk-trkač sa mnogo zlata), Noć mulja (jači neprijatelji, više XP).
5. **Finale:** kad padnu svi spawneri, na severnoj ivici izlazi **Gospodar Mulja** (ogroman život,
   udarac u krug po herojima). Isplati se grupisanje: XP se deli u krugu, Roda leči grupu, omame se slažu.

- Nema kula ni lavirinta. Zadržano: 3D engine, sobe i QR, lobby, hub (izbor heroja na postoljima, kapije zona),
  zone (tema i težina), zvuk.
- **Performanse:** logika sa 300+ neprijatelja mora da stane u mali deo frejma (test u node-u), a igra mora da radi
  u headless Chrome-u sa 300+ neprijatelja bez grešaka.

## 2. Heroji (4, isti čuvari kao do sada)

| Heroj | Uloga   | Napad  | Q                              | W                           | E                          | R (ultimate)                       |
| ----- | ------- | ------ | ------------------------------ | --------------------------- | -------------------------- | ---------------------------------- |
| Ježa  | tenk    | blizu  | Kotrljanje (juriš)             | Bodlje (krug štete)         | Oklop (zaštita)            | Bodljikava oluja (3 kruga + omama) |
| Roda  | podrška | daleko | Kljun (linija)                 | Kap vode (leči tim i bunar) | Vetar (odbacuje, usporava) | Pljusak (zona štete + lečenje)     |
| Lija  | strelac | daleko | Zlatna strela (probija)        | Treptaj (skok napred)       | Lukavstvo (brži napad)     | Lepeza strela                      |
| Meda  | borac   | blizu  | Šapa (udarac ispred, usporava) | Rika (omama u krugu)        | Med (lečenje)              | Bes (šteta + lečenje udarcima)     |

Magije se biraju smerom džojstika (ili smerom u kom heroj gleda). Sve su sastavljene od nekoliko istih delova
(krug, linija, juriš/skok, zona, pojačanje, lečenje), pa je logika mala i testirana.

## 3. Svet i neprijatelji

- Kontinualan svet nad mrežom polja (nova mapa „Arena", 37×27): šuma deli mapu na **4 dijagonalne staze** od uglova
  do bunara (3×3 u sredini), sa čistinom oko bunara; heroji prelaze sa staze na stazu kroz centar. Neprijatelji idu ka bunaru po postojećem **BFS flow field-u** (zaobilaze prepreke), leteći
  pravo. Kad su blizu heroja (aggro), napadaju heroja; kod bunara napadaju bunar.
- **Prostorni heš** (ćelije 2×2) za sve upite „ko je blizu" (ciljanje, magije, razmicanje), da 300+ neprijatelja
  ne bude O(n²).
- Tipovi: Blatnjak, Brzac, Oklopnik, Čađavko (leti), super-creep **Oklopni div**; čuvari spawnera (Kraljica
  Žabokrečina, Stari Panj, Gromoorao, Oklopni div-bos); finalni boss **Gospodar Mulja**.

## 4. Ekonomija, prodavnica, smrt

- Zlato dobija onaj ko ubije (+ mali deo svima); XP dele heroji u krugu od 9 polja.
- Prodavnica radi kad je heroj blizu bunara. Predmeti (4 mesta u torbi): Čizme, Mač, Oklop, Srce, Prsten brzine,
  Napitak (potrošno). **Knjige** (trajno, neograničeno, cena raste 12% po kupovini): Snaga (+napad), Vitalnost
  (+život), Mudrost (+snaga magija), Brzina (+brzina napada).
- Pali heroj se vraća kod bunara posle kratkog čekanja (raste sa nivoom).

## 4.1 Redosled izrade

1. Igriva osnova: mapa sa stazama, heroji, magije, talasi i super-creepovi, nivoi, prodavnica sa knjigama, poraz.
2. Faza napada: spawneri sa životom, čuvari-bosovi, nagrade, finalni boss i pobeda.
3. Specijalni događaji.
4. Performanse (300+ neprijatelja) i provera u headless Chrome-u.

## 5. Arhitektura

- Nova čista logika u `public/logic/siege/` (spatial, heroes, abilities, enemies, items, waves, siege), fiksni korak
  1/30 s, seed RNG, testovi u node-u (uključujući test performansi sa 400 neprijatelja).
- Render: `public/render/siege.js` (heroji kao pixel sprite-ovi, neprijatelji kroz postojeće modele, projektili i
  efekti kroz postojeći sistem čestica).
- Veliki ekran: režim `game` koristi siege umesto tower defense-a. Hub, lobby, sobe ostaju.
- Telefon: novi kontroler sa džojstikom.

## 6. Poruke (novo)

| Smer              | `k`     | Polja                                                                                                         |
| ----------------- | ------- | ------------------------------------------------------------------------------------------------------------- |
| telefon → domaćin | `stick` | `x`, `y` ∈ [-1, 1] (zaokruženo na 0,05; šalje se samo pri promeni, najviše 20×/s)                             |
| telefon → domaćin | `cast`  | `slot` ∈ 0..3                                                                                                 |
| telefon → domaćin | `buy`   | `item` (id iz prodavnice)                                                                                     |
| telefon → domaćin | `use`   | `slot` ∈ 0..3 (napitak iz torbe)                                                                              |
| domaćin → telefon | `state` | `phase: 'siege'`, hp, nivo, xp, zlato, hlađenja, torba, knjige, prodavnica dostupna, bunar, spawneri, događaj |

U hubu džojstik šalje obične `move` korake (hub je i dalje na poljima).

## 7. Rizici i otvoreno

- Softverski render u headless Chrome-u je spor: FPS tamo nije mera pravog uređaja; merimo i logiku posebno.
- Balans (zlato, XP, talasi) je prva procena; bot-test kao u TD verziji dolazi posle.
- Kod tower defense-a (kule, lavirint) ostaje na grani dok siege ne zameni sve; čišćenje je poseban korak.
- Otvoreno: lične ili zajedničke zone napretka, više mapa po zonama, nadogradnja magija (bodovi veština).
