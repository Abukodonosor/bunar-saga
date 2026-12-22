# Stil modela: Pixel, Realistični 3D, WC3

Grana `feat/model-styles` (od `feat/new-engine-only`, ccd445a). Menja se samo crtanje: simulacija, mreža i hitbox
ostaju isti.

## Korak 1: zatečeno stanje (2026-12-21)

### Grane

- `test/nova-verzija` (e71e1eb) je cela u `origin/main` i ima samo stari WebGL2 renderer sa voxel modelima.
- `feat/three-realistic` (578b00b) i `feat/new-engine-only` (ccd445a) nisu spojene ni u `test/nova-verzija` ni u
  `main`. Druga je nastavak prve, pa ima sve njene izmene.
- `feat/new-engine-only` je uklonila stari **engine**, ne i pixel **modele**: voxel modeli su i dalje podrazumevani,
  samo ih crta Three. Zato je ona osnova za ovu granu. Od `test/nova-verzija` se ne može: tamo nema realističnih modela.

### Kako se stil bira

- Izbor je u `siege/hud.js`: `tda.models` = `pixel` (podrazumevano) ili `hyper` (realistični), kvačica `set-models`
  ili taster V. `siege/main.js` ga svaki frejm prosleđuje u `vox.setModelStyle`.
- `render/three/voxel.js` (`add`) po stilu bira: lik junaka (`hero/index.js`), instancirano čudovište
  (`hero/instanced.js`), zaglađen voxel (`smooth.js`) ili običan voxel.

Pokrivenost realističnog stila (brojano iz registra sadržaja):

| Grupa     | Ukupno | Poseban 3D model | Zaglađen voxel                 | Ostaje voxel |
| --------- | ------ | ---------------- | ------------------------------ | ------------ |
| junaci    | 26     | 26               | 0                              | 0            |
| čudovišta | 12     | 7                | 5: bauk, ala, ant, coil, decoy | 0            |
| bosovi    | 8      | 5                | 3: zmaj, ptica, ala-oluja      | 0            |
| predmeti  | 125    | 0                | 50 (kule, kasarne)             | 75           |

### Gde se izbor ne poštuje

`setModelStyle` se zove samo na velikom ekranu `/siege/`. Ovi ekrani su zato uvek pixel:

- prikaz B na telefonu i drugom računaru (`phone/game3d.js`),
- portreti i pozornica u izboru junaka (`phone/portrait.js`; slike se keširaju po modelu, bez stila u ključu),
- naslovna scena (`lobby/scene.js`), galerija modela, horda i editor mape (`public/dev`).

### Prijava: „pixel modeli ne rade kad se uđe u igru“

Crtanje **nije pokvareno** na velikom ekranu. Provereno u headless Chrome-u (RTX 2060), lobi pa partija: nov profil,
zapamćen pixel i prelazak realistični → pixel u lobiju (Hero Siege), i zapamćen pixel u TD-u. Voxel junaci, čudovišta i
bosovi su nacrtani, bez grešaka u konzoli.

Nađena je greška koja odgovara opisu: **stil ne može da se promeni tokom partije**. Taster V se obrađuje samo kad je
`mode === 'lobby'` (`siege/hud.js`), a podešavanja su sakrivena van lobija. Provera sa V: u lobiju menja `hyper` ↔
`pixel` odmah, u partiji ne menja ništa. Ko uđe sa realističnim modelima ne može da se vrati na pixel.

Nije potvrđeno da je korisnik video baš ovo. Prikaz B i pravi telefon nisu probani.

### Usput nađeno, važno za sledeće korake

- `warm()` uvek pravi pixel mreže, bez obzira na stil.
- Budžet od 6 ms po frejmu (`setMeshBudget`) važi za voxel i zaglađene mreže, ali ne za 3D junake i čudovišta: oni se
  prave odjednom, u frejmu kad se prvi put pojave.

## Urađeno (2026-12-21)

| Commit                  | Šta                                                                                                                                                                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fix(siege)`            | Stil se menja i usred partije: dugme uz dugmad za zvuk i F4 (V je u partiji predmet u torbi). Regresioni test u `test/model-style.test.js`.                                                                                                                                                 |
| `feat(render)` registar | `render/model-style.js`: stilovi, pamćenje (`tda.models`, staro `hyper` se čita kao `realistic`) i `STYLE_PLANS`. Prikaz B, portreti (keš po stilu), naslovna scena i dev alati prate izbor; telefon ima red „Stil modela". Kvačica u Grafici je sada izbor Pixel / Realistični 3D (/ WC3). |
| `feat(render)` WC3      | `render/three/lowpoly.js` i `WC3_SHAPE`, za sada samo junaci.                                                                                                                                                                                                                               |

Opis WC3 stila i registra je u `docs/ENGINE.md` 2.1.

Junaci, Pixel pa WC3 (ista poza, isti voxel podaci):

![Pixel](img/stilovi/junaci-pixel.png)
![WC3](img/stilovi/junaci-wc3.png)

WC3 junaci u partiji (čudovišta su još pixel): `img/stilovi/wc3-partija.png`.

### Merenja

- Mreže WC3 junaka (svih 26, node): 1,4 s, a voxel 0,7 s. Trouglova je 163 k, a voxel ima 223 k. Mreža se pravi
  jednom po delu i ide u budžet od 6 ms po frejmu kao i voxel; prvo pojavljivanje junaka u WC3 stilu kratko koči duže.
- fps u partiji nije pouzdano izmeren: mašina je bila pod tuđim opterećenjem (load ~17). Pixel i WC3 su u istoj
  proveri bili oko 30 fps. Treba izmeriti kad mašina miruje (`TDA_GPU=1 node tools/perf-check.cjs`).
- `npm run test:perf` (simulacija, navigacija, teren) je zelen; stil na to ne utiče.

### Nije provereno

- Pravi telefon (prikaz B, red „Stil modela", portreti po stilu); provereno je samo u kodu i testovima.

## WC3 čudovišta, bosovi i oružje (2026-12-22)

- Korisnik je odobrio WC3 junake. Isti mesher i proporcije sada važe i za čudovišta (i njihov LOD `horde`) i bosove;
  bosovi sa više glava (zmaj) imaju i veće glave. Predmeti i kule ostaju voxel. Pixel i realistični su isti.
  Slike: `img/stilovi/cudovista-wc3.png`, `img/stilovi/bosovi-wc3.png`.
- Nijedan deo se ne gubi u WC3 mreži (provereno za sve modele i LOD-ove), a trouglova je isto ili manje (bosovi
  oko pola).
- **Oružje preko lica:** veće WC3 glave su stavljale oružje podignuto uz rame ispred lica (Marko 26%, Marko-T 34%
  lica pokriveno u mirovanju). U mirovanju i hodu sada drška ide nazad preko ramena, a ruka koja drži visi niže
  (`WC3_REST` u `render/model-style.js`); napad i magija su isti. Merenje lica je `test/helpers/face-cover.js`
  (pogled spreda i odozgo, do 40 stepeni sa strane), test `test/wc3-faces.test.js`: najviše 15% za svakog junaka,
  Marko najviše 10%. Bez ispravke test pada (proveren). Čudovišta i bosovi u WC3 ne pokrivaju lice više nego u
  pixel stilu. Slika: `img/stilovi/wc3-oruzje-mirovanje.png`.
- **Mreže kroz više frejmova:** budžet od 6 ms se sada meri po delu modela, ne po modelu, pa boss (130–200 ms za
  WC3 mrežu) ne zaustavlja jedan frejm; model se crta kad su svi delovi gotovi (test u `voxel.test.js`).
- **Horda od 300:** `tools/horde-bench.cjs --styles=pixel,realistic,wc3` (stranice sa diska, bez servera igre).
  Test u `voxel.test.js`: WC3 horda ima isti broj poziva crtanja (50) i instanci kao pixel i ne više trouglova.
  Pod tuđim opterećenjem (load 17–23) WC3 je jednom dao 60 fps kao pixel, a u ponovljenom merenju 20, pa fps
  tada nije pouzdan. Merenje na mirnoj mašini čeka (vidi izveštaj).

## Realistični stil uklonjen (2026-12-22)

Odluka korisnika. Obrisano: `public/render/three/hero/` (3D junaci po opisu i Marko i Perun izrađeni ručno, alat
za tela i teksture, instancirana realistična čudovišta i bosovi), put `smooth` (zaglađen voxel za čudovišta, bosove i
kule) u `render/three/voxel.js`, natpisi stila na oba jezika i test prototipa Peruna. Ostaje: okruženje (livada,
materijali, svetlo), Three.js engine, `render/three/smooth.js` (WC3 mreža ga koristi). Zapamćen realistični izbor
se čita kao pixel.

## Igra crta samo WC3, izbori su sakriveni (2026-12-22)

Odluka korisnika: igrači ne biraju stil modela ni grafiku. `render/choices.js` (`PLAYER_CHOICES`) je jedno mesto:

- Uvek WC3 (junaci, čudovišta, bosovi; predmeti i kule ostaju voxel) i sve grafičke opcije uključene. Zapamćeni izbori
  (`tda.models`, `tda.gfxOpts`, `tda.fx`, Grafika na telefonu) se ne čitaju.
- Sakriveno: odeljak Grafika (stil i kvačice), dugme Efekti, dugme stila uz zvuk, tasteri F4, V i F u lobiju, redovi
  „Stil modela" i „Grafika (3D)" na telefonu, pomoć za te tastere.
- Kod ostaje i radi (Pixel stil, kvačice, Efekti, telefon): `true` u `PLAYER_CHOICES` ga vraća; testovi starog
  ponašanja čitaju zapamćeno preko `readSavedModelStyle` i `readSavedGfxOptions`. Test sakrivenog:
  `test/hidden-choices.test.js`.
- Automatski kvalitet ostaje: veliki ekran (`auto`) i telefon (prikaz B, cilj 30 fps, slab uređaj počinje na `low`)
  i dalje spuštaju nivo kad uređaj ne stiže. Nivo `tda.gfx` koji postavljaju alati za merenje i dalje važi.

**Telefon bez kvačica:** telefon ih nikad nije ni imao (kvačice su bile samo u lobiju velikog ekrana), pa se za njega
ništa ne menja. Jedina razlika je da igrač više ne može ručno da izabere „Brzo" u prikazu B; automatski kvalitet to
radi sam (spušta na `low` kad fps padne ispod 30). Na pravom telefonu to nije provereno.
