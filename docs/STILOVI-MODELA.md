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

## Predlog za korake 2–5

1. Taster V i izbor stila rade i u partiji, uz regresioni test.
2. Registar stilova (`pixel`, `realistic`, `wc3`) umesto poređenja sa `'hyper'` u `voxel.js`; stara vrednost `hyper`
   se čita kao `realistic`. Zapamćen izbor čitaju svi ekrani; portreti dobijaju stil u ključu keša.
3. Izbor od tri vrednosti u odeljku Grafika, SR i EN.
4. WC3: isti voxel podaci i animacije, uz druge proporcije (veća glava, ramena i šake), ravne zasićene boje i grubu
   low-poly mrežu, instancirano. Redom junaci, čudovišta, bosovi.
