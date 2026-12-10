# Tower Defense Alliance — plan

Status: nacrt v1 (2026-12-10). Ovaj dokument je izvor istine za dizajn i arhitekturu; tiketi su u
[TICKETS.md](TICKETS.md).

## 1. Problem i šta znači „gotovo"

Želimo kooperativnu igru za jedan veliki ekran i više telefona: igrači zajedno grade lavirint od kula oko
**Bunara dobrih želja** i ne daju čudovištima da ga zapuše. Sve radi u browseru, bez instalacije i naloga, kao
Adventure Pack.

**Prva igriva verzija (cilj ove faze) je gotova kada:**

- `npm start` pokrene server; računar otvori `/host/` i vidi 3D mapu sa bunarom u sredini i kapijama.
- Telefoni skeniraju QR (ili upišu kod sobe), izaberu ime i čuvara i pritisnu SPREMAN.
- Domaćin pokrene igru; svaki igrač ima svoj kursor na mapi i sa telefona gradi i prodaje 3 vrste kula.
- Dolazi nekoliko talasa (najmanje 8) zemaljskih i letećih čudovišta; pobeda kad prežive svi talasi, poraz kad
  čistoća bunara padne na 0.
- Put do bunara se nikad ne može potpuno zatvoriti (proverava logika, ne render).
- `npm run check` (lint + format + testovi) prolazi.

Van ove faze: pravi hub u Pokémon stilu (šetanje), više mapa, nadogradnje kula, zvuk, PWA, deploy.

## 2. Dizajn igre

### 2.1 Priča i ton

U sredini doline je Bunar dobrih želja. Čudovišta od blata, prašine i čađi dolaze kroz stare kapije da ga zapuše.
Čuvari (likovi igrača) grade kule koje čudovišta odbijaju. Ton: topao, crtani, bez krvi — pobeđeno čudovište se
„raspline" u oblačić.

### 2.2 Osnovna petlja

1. **Faza gradnje** (odbrojavanje, podrazumevano 25 s; bilo ko može da pritisne „Kreni" ranije).
2. **Talas**: čudovišta izlaze iz kapija po rasporedu talasa. Kule pucaju same.
3. Kad su sva čudovišta talasa pobeđena ili su stigla do bunara: bonus želja, nazad na fazu gradnje.
4. Posle poslednjeg talasa: **pobeda**. Čistoća 0: **poraz**. Ekran sa rezultatom, Enter vraća u lobby (telefoni
   ostaju u sobi).

### 2.3 Mapa i mreža

- Mapa je mreža polja (prva mapa 23×17). Tipovi polja: slobodno, stena (ne može se graditi ni hodati), kula,
  bunar (cilj), kapija (izvor čudovišta).
- Bunar zauzima 3×3 polja u sredini. Kapije su na ivicama (2-4 po mapi).
- Mapa je tekst (ASCII) u JS modulu, pa se lako čita u testovima i kasnije u editoru:
  `.` slobodno, `#` stena, `W` bunar, `G` kapija, `T` kula (samo u testovima).

### 2.4 Kretanje i lavirint

- Zemaljska čudovišta prate **flow field**: BFS od svih polja bunara daje svakom polju udaljenost i sledeće polje
  ka bunaru. Kretanje je u 4 pravca (N, E, S, W), od centra do centra polja, sa fiksnim redom proveravanja suseda
  (deterministički).
- Kada se kula postavi ili proda, flow field se preračuna (mreža je mala, BFS je O(polja)).
- **Pravilo lavirinta:** kula se ne sme postaviti ako bi posle toga bilo koja kapija ili bilo koje zemaljsko
  čudovište na mapi ostalo bez puta do bunara. Takođe ne na polje na kome je ili ka kome ide zemaljsko čudovište
  (zato čudovišta nikad ne „zaglave" u kuli).
- **Leteća čudovišta** ignorišu lavirint: lete pravom linijom od kapije do centra bunara.

### 2.5 Ekonomija i život baze

- Valuta su **želje** (početno 70, +25 za svakog igrača posle prvog, jer su želje zajedničke). Dobijaju se za svako pobeđeno čudovište i kao bonus posle talasa.
- Prodaja kule vraća 70% cene (tokom faze gradnje 100%, da se greške lako ispravljaju).
- **Čistoća bunara** je život baze (100). Čudovište koje stigne do bunara oduzima svoju „prljavštinu".
- Želje su zajedničke za ceo tim (koop, bez svađe oko para). Otvoreno pitanje 9.1.

### 2.6 Kule (prva verzija: 3)

| Kula         | Cena | Domet | Šta radi                                     | Pogađa          |
| ------------ | ---- | ----- | -------------------------------------------- | --------------- |
| Praćka       | 10   | 3,0   | brzo, jedna meta                             | zemlja + vazduh |
| Kamenomet    | 25   | 3,5   | sporo, šteta u krugu (splash)                | samo zemlja     |
| Ledeni izvor | 20   | 2,5   | puls: mala šteta + usporavanje svih u dometu | zemlja + vazduh |

Kula zauzima tačno jedno polje (1×1). Ciljanje: „prvo čudovište" = najbliže bunaru.

### 2.7 Čudovišta (prva verzija: 4)

| Čudovište | Život | Brzina (polja/s) | Prljavština | Nagrada | Napomena   |
| --------- | ----- | ---------------- | ----------- | ------- | ---------- |
| Blatnjak  | 30    | 1,2              | 5           | 2       | osnovno    |
| Brzac     | 18    | 2,2              | 4           | 2       | brz, krhak |
| Oklopnik  | 130   | 0,7              | 15          | 6       | tenk       |
| Čađavko   | 24    | 1,5              | 6           | 3       | leti       |

Život čudovišta raste sa rednim brojem talasa (+16% po talasu) i blago sa brojem igrača (+15% po igraču posle
prvog). Prvo odbrojavanje traje 40 s (vreme za prvi lavirint), ostala 25 s. Balans proverava test-bot
(`test/bot.js`): mora da pobedi svih 10 talasa sa 1, 2 i 4 igrača.

### 2.8 Igrači, čuvari i kontrole

- Svaki igrač ima **kursor** na mapi (polje obeleženo njegovom bojom) i iznad njega svog čuvara (pixel sprite).
- Telefon: strelice (držanje ponavlja korak), dugmad za 3 kule (cena, sivo ako nema dovoljno želja ili polje nije
  dozvoljeno), PRODAJ, KRENI (počni talas odmah).
- Računar (domaćin) može i sam da igra tastaturom: strelice, 1/2/3, X prodaj, Enter kreni. Tako se igra testira
  bez telefona.
- Čuvari prve verzije: Ježa, Roda, Lija, Meda (pixel sprite-ovi crtani u kodu, kao u Adventure Pack-u).

### 2.9 Hub (posle prve verzije)

Pokémon-stil hub: mala 3D livada oko bunara, čuvari šetaju (telefon = strelice), prilaze kamenim pločama da
izaberu lika ili mapu. Za prvu verziju lobby je statičan ekran (QR + spisak igrača + čuvari oko bunara), jer hub ne
menja suštinu igre, a nosi rizik vremena.

## 3. Arhitektura

### 3.1 Principi (preuzeti iz Adventure Pack-a)

- **Veliki ekran je autoritet.** Sva pravila igre teku u browseru domaćina. Server je samo relej (sobe, tokeni,
  rate limit) i statički server.
- **Logika je čist JS bez DOM-a i GL-a** (`public/logic/`), deterministička (fiksni korak, seed RNG), testira se u
  node-u. Render samo čita stanje.
- **Bez build koraka i bez biblioteka u browseru.** ES moduli direktno iz `public/`. Zavisnosti servera: samo `ws` i
  `qrcode`.
- **Spoljni podaci se uvek validiraju**: poruke sa telefona (`logic/net.js`) i na serveru (veličina, rate limit).

### 3.2 Struktura foldera

```
server.cjs            HTTP (statički public/, /qr, /info, /health) + WebSocket relej
rooms.cjs             sobe: čista logika (kod sobe, tokeni, povratak posle prekida, istek)
public/
  index.html          početna: "Veliki ekran" ili "Telefon"
  logic/              ČISTO (testira se u node-u)
    grid.js           mreža, ASCII mape, BFS flow field, pravilo "put se ne zatvara"
    rng.js            seed RNG (mulberry32)
    maps.js           mape (prva: Dolina bunara) + validacija
    mobs.js           tipovi čudovišta, kretanje (zemlja po polju, vazduh pravo)
    towers.js         tipovi kula, ciljanje, projektili, usporavanje
    waves.js          definicije talasa i raspored izlazaka
    game.js           stanje partije: faze, želje, čistoća, komande igrača, tick(dt), događaji
    lobby.js          igrači u sobi: ime, čuvar, spremnost, boja
    net.js            validacija poruka telefon -> domaćin i obrnuto
    names.js          pravila imena (deli ih i server)
    chars.js          čuvari (podaci) + pixel crteži (čisti nizovi piksela)
    i18n.js, lang/    sr (latinica) / en
  render/             SAMO crtanje (WebGL2)
    mat4.js           matrice (perspektiva, lookAt) — čisto, testira se
    meshes.js         low-poly oblici (kocka, valjak, kupa, oktaedar) — čisto, testira se
    gl.js             shaderi, instancirano crtanje, blob senke, billboard sprite-ovi
    scene.js          stanje igre -> instance (teren, mreža, bunar, kapije, kule, čudovišta, kursori)
    sprites.js        atlas pixel sprite-ova (canvas -> tekstura)
  host/               veliki ekran: lobby + igra + HUD (HTML preko canvasa)
  pad/                telefon kontroler
test/                 node:test
```

### 3.3 Tok podataka na domaćinu

```
telefon --ws--> server (relej) --ws--> host/net.js --parsePhoneMsg--> game.command(pid, cmd)
                                                                  |
requestAnimationFrame: akumulator -> game.tick(1/60) x N -> scene.build(state) -> gl.draw()
                                                                  |
                        game.events (pogodak, kula, talas...) -> efekti, HUD, poruke telefonima
```

- Fiksni korak logike: 1/60 s; najviše 5 koraka po frejmu (posle pauze taba igra ne „preskače").
- Stanje telefona (želje, faza, šta je dozvoljeno na kursoru) šalje se samo kad se promeni, najviše 5×/s.

### 3.4 Render (vlastiti mini engine)

- WebGL2 (instancing je u jezgru). Jedan program za osvetljene oblike: po instanci pozicija, veličina, rotacija
  oko Y i boja; jedno usmereno svetlo + ambijent, flat shading (normale po trouglu).
- Blob senke: instancirani kvadrati na tlu, krug sa mekom ivicom računat u fragment shaderu (bez tekstura).
- Billboard sprite-ovi: kvadrati okrenuti ka kameri, tekstura je atlas napravljen iz pixel nizova (nearest
  filter). Isti program crta i trake života (beli piksel + boja).
- Kamera: perspektiva, fiksni ugao (~55°) sa juga, automatski uklapa celu mapu u ekran.
- HUD i lobby su HTML preko canvasa (lakše za tekst i i18n).

## 4. Protokol poruka

Omotač (server, isti kao Adventure Pack):

| Smer             | Poruka                                                                  | Značenje                                                  |
| ---------------- | ----------------------------------------------------------------------- | --------------------------------------------------------- |
| host → server    | `{t:'to', pid, data}` / `{t:'all', data}`                               | poruka jednom telefonu / svima                            |
| host → server    | `{t:'kick', pid}`, `{t:'close'}`                                        | izbaci telefon / zatvori sobu                             |
| server → host    | `{t:'room', code, token, resumed?}`                                     | soba otvorena / preuzeta                                  |
| server → host    | `{t:'join'\|'away'\|'leave', pid}`                                      | telefon ušao / pao / otišao                               |
| server → host    | `{t:'from', pid, data}`                                                 | poruka sa telefona                                        |
| server → telefon | `{t:'hello', pid, room, token, resumed}`                                | ušao si                                                   |
| server → telefon | `{t:'data', data}`, `{t:'wait'}`, `{t:'error', reason}`, `{t:'resync'}` | relej / domaćin se vraća / greška / ponovo pošalji stanje |
| telefon → server | `{t:'leave'}`, ostalo se prosleđuje domaćinu                            |                                                           |

Sadržaj (`data`) telefon → domaćin (validira `parsePhoneMsg`, nepoznato se odbacuje):

| `k`     | Polja                            | Značenje                  |
| ------- | -------------------------------- | ------------------------- |
| `name`  | `v` (string ≤ 12)                | nadimak                   |
| `char`  | `i` (indeks čuvara)              | izbor čuvara              |
| `ready` | `v` (bool)                       | spreman u lobiju          |
| `move`  | `dx`, `dy` ∈ {-1,0,1}, jedna osa | pomeri kursor jedno polje |
| `build` | `tower` ∈ id-jevi kula           | sagradi na kursoru        |
| `sell`  | —                                | prodaj kulu na kursoru    |
| `go`    | —                                | počni talas odmah         |

Domaćin → telefon:

| `k`     | Polja                                                                                | Značenje                          |
| ------- | ------------------------------------------------------------------------------------ | --------------------------------- |
| `slot`  | `n`, `color`                                                                         | tvoj broj i boja                  |
| `lobby` | `taken: [i...]`, `phase`                                                             | zauzeti čuvari, faza (lobby/game) |
| `state` | `phase`, `wishes`, `clean`, `wave`, `waves`, `timer`, `can: {towerId: bool}`, `sell` | HUD telefona                      |
| `end`   | `won`, `wave`                                                                        | kraj partije                      |

Bezbednost: server ograničava veličinu poruke (2 KB) i broj poruka (token bucket), ime se validira i na serveru.
Domaćin nikad ne veruje telefonu: komanda se uvek proverava u `game.js` (želje, pravilo puta, faza).

## 5. Šta se preuzima iz Adventure Pack-a

| Odakle                       | Šta                                                           | Kako                                                       |
| ---------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------- |
| `rooms.cjs`                  | sobe, tokeni, povratak posle prekida, istek, rate limiter     | kopija, skraćeno (bez javne liste soba i meta podešavanja) |
| `server.cjs`                 | statički server, `/qr`, `/info`, `/health`, ws relej, gašenje | kopija, skraćeno                                           |
| `public/engine/net.js`       | `hostRoom` (ponovno povezivanje, sesija), `parseRoomCode`     | prilagođeno: nove poruke                                   |
| `public/engine/qrlink.js`    | `joinUrl` (LAN IP kad je host na localhost)                   | kopija, putanja `/pad/`                                    |
| `public/engine/names.js`     | pravila nadimka                                               | pojednostavljeno                                           |
| `public/engine/lobby.js`     | ideja: brojevi mesta, boje, spremnost                         | nova implementacija                                        |
| `public/engine/i18n.js`      | `t()`, sr/en, detekcija jezika                                | pojednostavljeno (bez množine u v1)                        |
| `characters.js`, `pixels.js` | ideja: pixel likovi crtani kodom                              | novi likovi, isti pristup                                  |
| `overworld.js`               | ideja za hub (kasnije)                                        | nije u v1                                                  |
| testovi                      | `node:test` + `assert/strict`, ubrizgano vreme/RNG            | isti stil                                                  |

Referentni repo se ne menja.

## 6. Rizici

| Rizik                                                | Uticaj  | Ublažavanje                                                                             |
| ---------------------------------------------------- | ------- | --------------------------------------------------------------------------------------- |
| WebGL2 nije dostupan (stari telefon/TV browser)      | srednji | Host je računar; jasna poruka greške. Telefon ne koristi WebGL.                         |
| Vlastiti engine pojede vreme                         | visok   | Samo instancirani oblici + sprite-ovi; bez senki iz mape svetla, bez modela iz fajlova. |
| Dva igrača grade istovremeno i zatvore put           | visok   | Domaćin obrađuje komande redom; svaka proverava pravilo puta nad trenutnim stanjem.     |
| Čudovište zaglavi kad se kula postavi ispred njega   | visok   | Zabrana gradnje na polju gde jeste ili ka kom ide zemaljsko čudovište; test.            |
| Performanse na integrisanoj grafici                  | srednji | Instancing, ~5 draw poziva po frejmu, mala mreža.                                       |
| Balans (prelako / preteško)                          | srednji | Brojke u jednom fajlu; test „bot" kasnije (kao `bot.js`).                               |
| Telefon gubi vezu (zaključan ekran)                  | srednji | Token + povratak na isto mesto (iz `rooms.cjs`).                                        |
| Kontrola kursora strelicama je spora na velikoj mapi | srednji | Ponavljanje dok se drži; kasnije džojstik ili tap-na-mapu.                              |

## 7. Testiranje

- Čista logika (grid, game, mobs, towers, waves, lobby, net, rooms, mat4, meshes) u `node:test`.
- Svaki bug dobija test. `npm run check` mora da prođe pre svakog commita.
- Render i telefon: ručna provera u browseru; dodatno dim-test (headless Chrome otvori `/host/` i proveri da
  nema grešaka u konzoli) — alat van repoa dok ne zatreba CI.

## 8. Redosled gradnje

Vidi [TICKETS.md](TICKETS.md). Ukratko: mreža → scena → mapa/čudovišta/kule/talasi (logika) → render igre +
tastatura → server/sobe → lobby + telefon → poliranje i provera.

## 9. Otvorena pitanja

1. Zajedničke želje za ceo tim ili svako svoje? (v1: zajedničke.)
2. Da li kula sme da bude 2×2 (klasični mazing) ili ostaje 1×1? (v1: 1×1.)
3. Dijagonalno kretanje čudovišta? (v1: ne, 4 pravca — lavirint je čitljiviji.)
4. Nadogradnje kula i specijalne moći čuvara (svaki čuvar sa svojom sposobnošću)?
5. Koliko igrača najviše? (v1: domaćin + do 7 telefona, kao Adventure Pack.)
6. Da li i telefon može da bude ekran (igra na jednom telefonu)?
7. Hub: zaseban ekran ili ista mapa pre početka talasa?
8. Teškoća: jedan nivo ili izbor (lako/normalno/teško)?
9. Kako se ponaša odsutan igrač (pao telefon)? (v1: kursor ostaje, ništa ne radi.)

## 10. Faza 2 — hub, zone, bosovi, moći, grafika, zvuk

Status: nacrt (2026-12-10), posle prve igrive verzije.

### 10.1 Tok igre

```
lobby (QR, ulazak) -> HUB (šetnja) -> zona (partija sa bosom) -> HUB (zona označena kao očišćena) -> ...
```

- **Hub** je mala 3D livada oko velikog bunara (pogled isti kao u igri). Svaki igrač vodi svog čuvara po poljima
  (strelice na telefonu / tastaturi). Na livadi su:
  - 4 **postolja čuvara**: kad staneš na postolje, postaješ taj čuvar (Pokémon-stil izbor lika). Telefon i dalje
    može da bira i u lobiju.
  - **Kapije zona**: Dolina (slobodna igra), Močvara, Šuma, Planina. Zona je otključana kad je prethodna očišćena
    (Dolina je uvek otvorena). Kad SVI prisutni igrači stanu na istu otključanu kapiju, kreće odbrojavanje 3 s i
    zatim partija u toj zoni. Ko siđe, odbrojavanje staje.
- Napredak (očišćene zone) čuva domaćin u `localStorage` (bez servera, bez naloga).

### 10.2 Zone

| Zona    | Mapa                           | Kapije | Talasa | Boss (poslednji talas)                                         |
| ------- | ------------------------------ | ------ | ------ | -------------------------------------------------------------- |
| Dolina  | postojeća                      | 4      | 10     | — (slobodna igra)                                              |
| Močvara | voda (`~`) deli mapu na ostrva | 2      | 6      | **Kraljica Žabokrečina**: spora, jaka, rađa blatnjake          |
| Šuma    | drveće (`t`), uske staze       | 3      | 7      | **Stari Panj**: povremeno „ukoreni" kule u krugu (ne pucaju)   |
| Planina | litice (`^`), dugačak put      | 4      | 8      | **Gromoorao**: leti, povremeno ga štiti oluja (ne prima štetu) |

- `~`, `t`, `^` su u logici obična stena (ne hoda se, ne gradi); razlikuje ih samo crtanje (tema zone).
- Svaka zona ima temu za render: boje tla, neba, dekor i svetlo (`render/themes.js`).

### 10.3 Bosovi (logika u `logic/bosses.js`)

| id      | Ime                  | Život | Brzina | Prljavština | Leti | Sposobnost                                |
| ------- | -------------------- | ----- | ------ | ----------- | ---- | ----------------------------------------- |
| `queen` | Kraljica Žabokrečina | 900   | 0,45   | 40          | ne   | na 6 s rađa 2 blatnjaka na svom polju     |
| `stump` | Stari Panj           | 1100  | 0,4    | 40          | ne   | na 8 s ukoreni sve kule u dometu 3 na 3 s |
| `eagle` | Gromoorao            | 700   | 0,8    | 40          | da   | na 7 s oluja: 2 s ne prima štetu          |

Bosovi su obična čudovišta sa poljem `boss` i stanjem sposobnosti; kule ih gađaju kao i ostale. Život bosa raste
samo sa brojem igrača (ne i sa rednim brojem talasa), jer je već zadat za poslednji talas zone.

### 10.4 Moći čuvara (`logic/powers.js`)

Svaki čuvar ima jednu aktivnu moć (telefon: dugme MOĆ, tastatura: `Q`), deluje oko kursora, ima hlađenje.

| Čuvar | Moć        | Efekat                                    | Hlađenje |
| ----- | ---------- | ----------------------------------------- | -------- |
| Ježa  | Bodlje     | 40 štete svim čudovištima u krugu 2       | 25 s     |
| Roda  | Kap vode   | +10 čistoće bunara                        | 60 s     |
| Lija  | Zlatni rep | +20 želja                                 | 50 s     |
| Meda  | Rika       | zemaljska čudovišta u krugu 3 stoje 2,5 s | 30 s     |

Moć se koristi samo tokom partije (faza gradnje ili talasa). Domaćin proverava hlađenje.

### 10.5 Grafika i efekti

- Teme po zoni (tlo, nebo, dekor: trska i lokvanji, drveće, sneg i litice).
- Sistem čestica (instancirani mali oblici sa brzinom, gravitacijom i bledenjem): prašina pri udarcu, iskre, para
  leda, oblačić pobeđenog čudovišta, kapljice iz bunara.
- Detaljniji modeli kula i čudovišta (više delova, animacija), posebni modeli bosova, animirana voda bunara.
- Render i dalje samo čita stanje; efekti se prave iz `takeEvents`.

### 10.6 Zvuk (`public/audio/`)

- Samo WebAudio sinteza, bez fajlova (kao Adventure Pack). Efekti: pucanj, kamen, led, pogodak, pobeda nad
  čudovištem, prolazak do bunara, gradnja, prodaja, početak talasa, boss, moć, pobeda, poraz, korak u hubu.
- Muzika: kratke generativne petlje po zoni i za hub. Zvuk svira samo veliki ekran (telefon vibrira).
- Prvi zvuk tek posle prvog pritiska tastera/klika (pravilo browsera); jačina i isključivanje u lobiju (`M`).

### 10.7 Balans

Test-bot mora da pobedi svaku zonu sa 1, 2 i 4 igrača, a igra bez kula mora da izgubi (`test/zones.test.js`).
Bot pokriva i stazu i prave linije letača (kapija → bunar), kao razuman igrač; moći ne koristi. Rezultat
podešavanja (čistoća na kraju, 1/2/4 igrača): Dolina 100/100/100, Močvara 85/75/53, Šuma 85/60/30,
Planina 100/100/60. Planina je dobila manje letača. Brojke su u jednom mestu po
modulu (`RULES`, `MOB_TYPES`, `TOWER_TYPES`, `BOSSES`, `POWERS`, `ZONES`).

### 10.8 Nove poruke

| Smer              | `k`     | Polja                                      | Značenje                          |
| ----------------- | ------- | ------------------------------------------ | --------------------------------- |
| telefon → domaćin | `power` | —                                          | upotrebi moć                      |
| domaćin → telefon | `state` | + `power: {id, ready, cd}`, `scene: 'hub'` | moć i hlađenje; telefon je u hubu |
| domaćin → telefon | `hub`   | `zone`, `ch`, `count`                      | na kojoj si kapiji, tvoj čuvar    |
